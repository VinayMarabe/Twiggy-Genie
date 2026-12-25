import { ApiError } from "../domain/errors.js";

const windows = new Map<string, number[]>();
const windowMs = 60_000;

export function enforceIpRateLimit(key: string, limit: number, now = Date.now()) {
  for (const [existingKey, timestamps] of windows) {
    const active = timestamps.filter((at) => now - at < windowMs);
    if (active.length) windows.set(existingKey, active);
    else windows.delete(existingKey);
  }

  const recent = windows.get(key) ?? [];
  if (recent.length >= limit) {
    throw new ApiError("RATE_LIMITED", "Too many requests. Please wait a minute and try again.");
  }
  recent.push(now);
  if (!windows.has(key) && windows.size >= 20_000) {
    windows.delete(windows.keys().next().value!);
  }
  windows.set(key, recent);
}
