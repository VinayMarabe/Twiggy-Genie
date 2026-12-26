/** Optional restaurant ambience, generated in the browser: a soft murmur and a bell. */
let ctx: AudioContext | null = null;
let murmur: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

function syncHeadphoneSink(audio: AudioContext) {
  const sinkable = audio as AudioContext & { setSinkId?: (id: string) => Promise<void> };
  if (typeof sinkable.setSinkId !== "function") return;
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return;
  void navigator.mediaDevices
    .enumerateDevices()
    .then((devices) => {
      const outputs = devices.filter((d) => d.kind === "audiooutput" && d.deviceId);
      const headphone = outputs.find((d) =>
        /headphone|headset|earphone|airpods|buds|bluetooth/i.test(d.label),
      );
      const targetId = headphone?.deviceId ?? "default";
      return sinkable.setSinkId!(targetId);
    })
    .catch(() => undefined);
}

function context() {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  if (!ctx) {
    ctx = new AudioContext();
    syncHeadphoneSink(ctx);
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener("devicechange", () => {
        if (ctx) syncHeadphoneSink(ctx);
      });
    }
  }
  return ctx;
}
export const ambient = {
  /** Call from a tap so the browser allows sound later. */
  unlock() {
    void context()
      ?.resume()
      .catch(() => undefined);
  },
  setMurmur(on: boolean) {
    const audio = context();
    if (!audio) return;
    if (!on) {
      murmur?.gain.gain.linearRampToValueAtTime(0, audio.currentTime + 0.4);
      const old = murmur;
      murmur = null;
      setTimeout(() => old?.source.stop(), 500);
      return;
    }
    if (murmur) return;
    const buffer = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 480;
    filter.Q.value = 0.5;
    const gain = audio.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.05, audio.currentTime + 1.2);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
    murmur = { source, gain };
  },
  bell() {
    const audio = context();
    if (!audio) return;
    for (const [frequency, volume] of [
      [1320, 0.12],
      [1980, 0.06],
    ] as const) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 1.4);
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + 1.5);
    }
  },
};
