import type { Diet } from "./api";

export type TimeSlot = "morning" | "lunch" | "snacks" | "dinner" | "late-night";
export type WeatherMood = "rainy" | "cool" | "warm" | "hot" | "clear";

export interface WeatherInfo {
  tempC: number;
  mood: WeatherMood;
  label: string;
}

export interface ContextSuggestionBundle {
  slot: TimeSlot;
  slotLabel: string;
  badgeLabel: string;
  weather: WeatherInfo | null;
  prompts: string[];
}

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  pune: { lat: 18.5204, lng: 73.8567 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
};

const weatherCache = new Map<string, { fetchedAt: number; data: WeatherInfo }>();

export function getTimeSlot(clock?: string): { slot: TimeSlot; label: string } {
  let minutes = new Date().getHours() * 60 + new Date().getMinutes();
  if (clock && /^\d{1,2}:\d{2}$/.test(clock)) {
    const [h, m] = clock.split(":").map(Number);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      minutes = h * 60 + m;
    }
  }

  if (minutes >= 5 * 60 && minutes < 11 * 60 + 30) {
    return { slot: "morning", label: "Morning" };
  }
  if (minutes >= 11 * 60 + 30 && minutes < 15 * 60 + 30) {
    return { slot: "lunch", label: "Lunchtime" };
  }
  if (minutes >= 15 * 60 + 30 && minutes < 18 * 60 + 30) {
    return { slot: "snacks", label: "Evening snacks" };
  }
  if (minutes >= 18 * 60 + 30 && minutes < 22 * 60 + 30) {
    return { slot: "dinner", label: "Dinner time" };
  }
  return { slot: "late-night", label: "Late night" };
}

function classifyWeather(tempC: number, code: number): WeatherInfo {
  const isRain =
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82) ||
    (code >= 95 && code <= 99);
  if (isRain) {
    return { tempC, mood: "rainy", label: `${Math.round(tempC)}°C · Rainy` };
  }
  if (tempC <= 20) {
    return { tempC, mood: "cool", label: `${Math.round(tempC)}°C · Cool` };
  }
  if (tempC >= 31) {
    return { tempC, mood: "hot", label: `${Math.round(tempC)}°C · Warm & sunny` };
  }
  return { tempC, mood: "clear", label: `${Math.round(tempC)}°C · Pleasant` };
}

export async function fetchCityWeather(city?: string): Promise<WeatherInfo | null> {
  const key = (city || "Bengaluru").trim().toLowerCase();
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < 10 * 60 * 1000) {
    return cached.data;
  }

  const coords = CITY_COORDS[key] ?? CITY_COORDS.bengaluru;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}&current=temperature_2m,weather_code`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };
    const temp = json.current?.temperature_2m;
    const code = json.current?.weather_code ?? 0;
    if (typeof temp !== "number") return null;
    const info = classifyWeather(temp, code);
    weatherCache.set(key, { fetchedAt: Date.now(), data: info });
    return info;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function buildContextSuggestions(params: {
  city?: string;
  diet?: Diet;
  budget?: number;
  currentTime?: string;
  weather?: WeatherInfo | null;
}): ContextSuggestionBundle {
  const { slot, label: slotLabel } = getTimeSlot(params.currentTime);
  const weather = params.weather ?? null;
  const budgetCap = params.budget && params.budget > 0 ? Math.min(params.budget, 450) : 400;
  const dietPrefix = params.diet === "jain" ? "Jain " : params.diet === "veg" ? "Veg " : "";

  const weatherPrompt =
    weather?.mood === "rainy"
      ? `Warm ${dietPrefix.toLowerCase()}chai & crispy bites for the rain`
      : weather?.mood === "cool"
        ? `Hot comforting ${dietPrefix.toLowerCase()}curry or soup for cool weather`
        : weather?.mood === "hot"
          ? `Light & refreshing ${dietPrefix.toLowerCase()}meal under ₹${budgetCap}`
          : null;

  const slotPrompts: Record<TimeSlot, string[]> = {
    morning: [
      `Fresh masala dosa & coffee for morning`,
      `Light ${dietPrefix}breakfast under ₹${budgetCap}`.trim(),
      "Something sweet to start the day",
    ],
    lunch: [
      `${dietPrefix}thali or biryani for lunch`.trim(),
      `Quick ${dietPrefix}lunch under ₹${budgetCap}`.trim(),
      "Something spicy",
    ],
    snacks: [
      `Crispy evening snacks & chai`,
      `Light ${dietPrefix}bites under ₹300`.trim(),
      "Sweet dessert treat",
    ],
    dinner: [
      `${dietPrefix}Biryani for two`.trim(),
      `Light ${dietPrefix}dinner under ₹${budgetCap}`.trim(),
      "Something spicy",
    ],
    "late-night": [
      `Comforting ${dietPrefix}late-night meal`.trim(),
      `Quick bites under ₹${budgetCap}`,
      "Warm dessert or gulab jamun",
    ],
  };

  const base = slotPrompts[slot];
  const prompts = weatherPrompt
    ? [weatherPrompt, base[0], base[1]].slice(0, 3)
    : base;

  const cityLabel = params.city ? ` · ${params.city}` : "";
  const badgeLabel = weather
    ? `${slotLabel}${cityLabel} · ${weather.label}`
    : `${slotLabel}${cityLabel}`;

  return {
    slot,
    slotLabel,
    badgeLabel,
    weather,
    prompts,
  };
}
