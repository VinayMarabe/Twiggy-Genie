import type { SpeakOptions, VoiceOutput } from "./voice";

type WorkerMessage = {
  type: "ready" | "chunk" | "done" | "error" | "progress";
  id?: number;
  audio?: Float32Array;
  message?: string;
};

/** Mithi Tiny runs its ONNX/Pyodide inference locally in a browser worker. */
export class MithiTinyOutput implements VoiceOutput {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private chunks: Float32Array[] = [];
  private pending = new Map<number, { resolve: () => void; reject: (error: Error) => void }>();
  private sequence = 0;
  private token = 0;
  private source: AudioBufferSourceNode | null = null;
  private context: AudioContext | null = null;
  private captionFallback: VoiceOutput;
  private clipDb: Promise<IDBDatabase | null> | null = null;

  constructor(fallback: VoiceOutput) {
    this.captionFallback = fallback;
  }

  get supported() {
    return typeof window !== "undefined" && typeof Worker !== "undefined" && typeof AudioContext !== "undefined";
  }

  unlock() {
    if (!this.supported) return;
    this.context ??= new AudioContext();
    void this.context.resume().catch(() => undefined);
    void this.startWorker().catch(() => undefined);
  }

  private database() {
    if (this.clipDb) return this.clipDb;
    this.clipDb = new Promise((resolve) => {
      if (typeof indexedDB === "undefined") return resolve(null);
      const request = indexedDB.open("twiggy-mithi-clips", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("clips");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });
    return this.clipDb;
  }

  private async readClip(text: string) {
    const db = await this.database();
    if (!db) return null;
    return new Promise<Float32Array | null>((resolve) => {
      const request = db.transaction("clips", "readonly").objectStore("clips").get(text);
      request.onsuccess = () => resolve(request.result instanceof ArrayBuffer ? new Float32Array(request.result) : null);
      request.onerror = () => resolve(null);
    });
  }

  private async saveClip(text: string, audio: Float32Array) {
    const db = await this.database();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const copy = audio.slice().buffer;
      const request = db.transaction("clips", "readwrite").objectStore("clips").put(copy, text);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
    });
  }

  private play(pcm: Float32Array, options: SpeakOptions, token: number) {
    if (token !== this.token || !this.context || pcm.length === 0) return;
    const buffer = this.context.createBuffer(1, pcm.length, 24_000);
    buffer.copyToChannel(new Float32Array(pcm), 0);
    const source = this.context.createBufferSource();
    this.source = source;
    source.buffer = buffer;
    source.connect(this.context.destination);
    options.onBoundary?.(0);
    source.onended = () => {
      if (token !== this.token) return;
      this.source = null;
      options.onEnd();
    };
    source.start();
  }

  private startWorker() {
    if (this.ready) return this.ready;
    this.ready = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Mithi Tiny took too long to load.")), 45_000);
      try {
        this.worker = new Worker(new URL("/mithi/worker.mjs", window.location.origin), { type: "module" });
        this.worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
          const message = event.data;
          if (message.type === "ready") { clearTimeout(timeout); resolve(); }
          if (message.type === "chunk" && message.id != null && message.audio) this.chunks.push(message.audio);
          if (message.type === "done" && message.id != null) this.pending.get(message.id)?.resolve();
          if (message.type === "error") {
            const error = new Error(message.message ?? "Mithi Tiny synthesis failed.");
            if (message.id == null) { clearTimeout(timeout); reject(error); }
            else this.pending.get(message.id)?.reject(error);
          }
        };
        this.worker.onerror = () => { clearTimeout(timeout); reject(new Error("Mithi Tiny could not start in this browser.")); };
        this.worker.postMessage({
          type: "init",
          base: "https://huggingface.co/Oomni/mithi-tiny/resolve/main/",
          threads: 1,
        });
      } catch (error) {
        clearTimeout(timeout);
        reject(error instanceof Error ? error : new Error("Mithi Tiny could not start."));
      }
    });
    return this.ready;
  }

  async speak(text: string, options: SpeakOptions) {
    this.cancel();
    const token = ++this.token;
    if (!this.supported) {
      this.captionFallback.speak(text, options);
      return;
    }
    try {
      const cached = await this.readClip(text);
      if (token !== this.token) return;
      if (cached) {
        this.play(cached, options, token);
        return;
      }
      // Keep the first welcome audible while the on-device model downloads and warms up.
      await Promise.race([
        this.startWorker(),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Mithi Tiny is still warming up.")), 6_000)),
      ]);
      if (token !== this.token || !this.worker) return;
      this.chunks = [];
      const id = ++this.sequence;
      await new Promise<void>((resolve, reject) => {
        this.pending.set(id, { resolve, reject });
        const isHindi = options.lang === "hi-IN" || /[\u0900-\u097f]/.test(text);
        this.worker?.postMessage({
          type: "synth",
          id,
          text,
          lang: isHindi ? "hi" : "en",
          voice: "satvik",
          opts: { speed: 0.96 },
        });
      });
      this.pending.delete(id);
      if (token !== this.token || !this.context || this.chunks.length === 0) return;
      const sampleCount = this.chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const pcm = new Float32Array(sampleCount);
      let offset = 0;
      for (const chunk of this.chunks) {
        pcm.set(chunk, offset);
        offset += chunk.length;
      }
      await this.saveClip(text, pcm);
      this.play(pcm, options, token);
    } catch {
      if (token === this.token) {
        this.pending.clear();
        this.captionFallback.speak(text, options);
      }
    }
  }

  cancel() {
    this.token++;
    this.source?.stop();
    this.source = null;
    this.worker?.postMessage({ type: "stop" });
    for (const pending of this.pending.values()) pending.reject(new Error("Speech cancelled."));
    this.pending.clear();
    this.captionFallback.cancel();
  }
}
