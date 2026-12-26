/**
 * Voice layer. The app talks only to the VoiceInput and VoiceOutput interfaces, so the
 * browser implementations below can be swapped for a cloud service (Deepgram, OpenAI
 * Realtime, ElevenLabs…) without touching the scene.
 */
export type VoiceLang = "en-IN" | "hi-IN";
export type VoiceInputError = "denied" | "unsupported" | "other";

export interface VoiceInputHandlers {
  /** Live transcript of the utterance in progress. */
  onInterim(text: string): void;
  /** The finished utterance, after the end-of-turn silence, and when it began. */
  onFinal(text: string, startedAt: number): void;
  onError(kind: VoiceInputError): void;
  /** The microphone is open and the user allowed it. */
  onReady?(): void;
}
export interface VoiceInput {
  readonly supported: boolean;
  start(lang: VoiceLang, handlers: VoiceInputHandlers): void;
  stop(): void;
  /** Current microphone loudness from 0 to 1, or null when it cannot be measured. */
  level(): number | null;
}
export interface SpeakOptions {
  lang?: VoiceLang;
  /** Character index of the word now being spoken, when the engine reports it. */
  onBoundary?(charIndex: number): void;
  /** Called once when the sentence finished on its own; not called after cancel(). */
  onEnd(): void;
}
export interface VoiceOutput {
  readonly supported: boolean;
  /** Call from a tap so the browser allows speech later. */
  unlock(): void;
  speak(text: string, options: SpeakOptions): void;
  cancel(): void;
}

/** Silence that ends the user's turn. */
export const END_OF_TURN_MS = 1200;

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

/** True when what the mic heard is mostly the waiter's own voice coming back. */
export function isEcho(heard: string, spoken: string): boolean {
  const h = words(heard);
  if (!h.length) return true;
  const s = new Set(words(spoken));
  if (!s.size) return false;
  return h.filter((w) => s.has(w)).length / h.length >= 0.6;
}

interface RecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  abort(): void;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}
function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"] ?? null) as
    (new () => Recognition) | null;
}

/** Web Speech API recogniser with continuous listening and silence-based turn ends. */
class WebSpeechInput implements VoiceInput {
  private rec: Recognition | null = null;
  private active = false;
  private handlers: VoiceInputHandlers | null = null;
  private lang: VoiceLang = "en-IN";
  private timer: ReturnType<typeof setTimeout> | undefined;
  private text = "";
  private startedAt = 0;
  private failures = 0;
  private stream: MediaStream | null = null;
  private audio: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private samples = new Uint8Array(256);

  get supported() {
    return !!recognitionCtor();
  }
  start(lang: VoiceLang, handlers: VoiceInputHandlers) {
    this.stop();
    if (!recognitionCtor()) {
      handlers.onError("unsupported");
      return;
    }
    this.active = true;
    this.failures = 0;
    this.lang = lang;
    this.handlers = handlers;
    this.open();
    this.meter();
  }
  stop() {
    this.active = false;
    clearTimeout(this.timer);
    this.text = "";
    const rec = this.rec;
    this.rec = null;
    try {
      rec?.abort();
    } catch {
      /* already stopped */
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.audio?.close().catch(() => undefined);
    this.audio = null;
    this.analyser = null;
  }
  level() {
    if (!this.analyser) return null;
    this.analyser.getByteTimeDomainData(this.samples);
    let sum = 0;
    for (const v of this.samples) sum += ((v - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / this.samples.length) * 4);
  }
  private open() {
    const Ctor = recognitionCtor();
    if (!this.active || !Ctor) return;
    const rec = new Ctor();
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onstart = () => this.handlers?.onReady?.();
    rec.onresult = (event) => {
      let heard = "";
      for (let i = 0; i < event.results.length; i++)
        heard += `${event.results[i]?.[0]?.transcript ?? ""} `;
      heard = heard.replace(/\s+/g, " ").trim();
      if (!heard) return;
      this.failures = 0;
      if (!this.text) this.startedAt = Date.now();
      this.text = heard;
      this.handlers?.onInterim(heard);
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.finish(), END_OF_TURN_MS);
    };
    rec.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        this.active = false;
        this.handlers?.onError("denied");
      } else if (event.error === "audio-capture") {
        this.active = false;
        this.handlers?.onError("other");
      } else if (event.error === "network" && ++this.failures >= 3) {
        // The speech service cannot be reached: stop retrying and offer typing.
        this.active = false;
        this.handlers?.onError("unsupported");
      }
    };
    rec.onend = () => {
      if (this.rec !== rec) return;
      this.rec = null;
      if (this.active) setTimeout(() => this.open(), 200);
    };
    try {
      rec.start();
      this.rec = rec;
    } catch {
      setTimeout(() => this.open(), 400);
    }
  }
  /** Close the turn: hand over the utterance and start a clean recognition session. */
  private finish() {
    const text = this.text;
    this.text = "";
    try {
      this.rec?.abort();
    } catch {
      /* restarted by onend */
    }
    if (text) this.handlers?.onFinal(text, this.startedAt);
  }
  /** Loudness meter for the waveform. Skipped on touch devices or Bluetooth headsets,
   * where a second mic stream can block recognition or force HFP speaker fallback. */
  private meter() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    if (window.matchMedia?.("(pointer: coarse)").matches) return;
    const startMeter = async () => {
      try {
        if (navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const hasBluetoothHeadset = devices.some(
            (d) =>
              d.kind === "audioinput" &&
              /bluetooth|hands-free|airpods|buds|headset|wh-|wf-/i.test(d.label),
          );
          if (hasBluetoothHeadset) return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!this.active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        this.stream = stream;
        this.audio = new AudioContext();
        this.analyser = this.audio.createAnalyser();
        this.analyser.fftSize = 256;
        this.audio.createMediaStreamSource(stream).connect(this.analyser);
      } catch {
        /* ignore mic meter errors */
      }
    };
    void startMeter();
  }
}

/** Shows captions for as long as the sentence would take to say, without sound. */
class CaptionOnlyOutput implements VoiceOutput {
  private timer: ReturnType<typeof setTimeout> | undefined;
  readonly supported = true;
  unlock() {}
  speak(text: string, options: SpeakOptions) {
    this.cancel();
    this.timer = setTimeout(() => options.onEnd(), Math.max(900, text.length * 62));
  }
  cancel() {
    clearTimeout(this.timer);
  }
}

/** speechSynthesis with an Indian English (or Hindi) voice picked at runtime. */
class SpeechSynthesisOutput implements VoiceOutput {
  private token = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private fallback = new CaptionOnlyOutput();

  constructor() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.addEventListener?.("voiceschanged", () => {
        window.speechSynthesis.getVoices();
      });
    }
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener("devicechange", () => {
        if (!this.supported) return;
        // Refresh voice/sink binding when headphones are plugged in or switched.
        window.speechSynthesis.getVoices();
      });
    }
  }

  get supported() {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }
  unlock() {
    if (!this.supported) return;
    try {
      // Resume any suspended mobile speech queue and pre-warm voice list
      // without queueing a conflicting silent utterance right before greeting.
      window.speechSynthesis.resume();
      window.speechSynthesis.getVoices();
    } catch {
      /* ignore unlock errors */
    }
  }
  private voice(lang: VoiceLang) {
    const voices = window.speechSynthesis.getVoices();
    const code = (v: SpeechSynthesisVoice) => v.lang.replace("_", "-");
    const normalizedLang = lang.toLowerCase();
    const prefix = lang === "hi-IN" ? "hi-" : "en-";
    const exact = voices.filter((v) => code(v).toLowerCase() === normalizedLang);
    const matchingLanguage = voices.filter((v) => code(v).toLowerCase().startsWith(prefix));
    return (
      exact.find((v) => v.localService) ??
      matchingLanguage.find((v) => v.localService) ??
      exact[0] ??
      matchingLanguage[0] ??
      voices.find((v) => v.default) ??
      voices[0] ??
      null
    );
  }
  speak(text: string, options: SpeakOptions) {
    this.cancel();
    const token = ++this.token;
    if (!this.supported) {
      this.fallback.speak(text, options);
      return;
    }
    const lang = options.lang ?? "en-IN";
    const u = new SpeechSynthesisUtterance(text);
    const voice = this.voice(lang);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? lang;
    // Slightly slower, neutral pitch sounds less clipped and less synthetic on
    // the built-in voices available in Chrome and Edge.
    u.rate = 1.05;
    u.pitch = 1;
    let started = false;
    let settled = false;
    const settle = (silent: boolean) => {
      if (settled || token !== this.token) return;
      settled = true;
      this.clearTimers();
      if (silent) this.fallback.speak(text, options);
      else options.onEnd();
    };
    u.onstart = () => {
      started = true;
    };
    u.onboundary = (e) => {
      if (token === this.token) options.onBoundary?.(e.charIndex);
    };
    u.onend = () => settle(false);
    u.onerror = () => settle(!started);
    // If a mobile TTS engine is slow to start or blocked, fall back to captions
    // for this utterance without permanently disabling speech for future turns.
    this.timers.push(
      setTimeout(() => {
        if (started || settled || token !== this.token) return;
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
        settle(true);
      }, 4500),
      setTimeout(() => settle(false), text.length * 120 + 7000),
    );
    try {
      window.speechSynthesis.resume();
      window.speechSynthesis.speak(u);
    } catch {
      settle(true);
    }
  }
  cancel() {
    this.token++;
    this.clearTimers();
    this.fallback.cancel();
    if (this.supported && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      window.speechSynthesis.cancel();
    }
  }
  private clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}

export const browserVoiceInput: VoiceInput = new WebSpeechInput();
export const captionOnlyOutput: VoiceOutput = new CaptionOnlyOutput();
export const browserVoiceOutput: VoiceOutput = new SpeechSynthesisOutput();
