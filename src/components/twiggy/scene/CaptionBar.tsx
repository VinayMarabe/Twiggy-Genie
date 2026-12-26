import { useEffect, useState } from "react";
import { ArrowRight, CloudRain, Clock3, Sun, Thermometer } from "lucide-react";
import { WAITER_NAME } from "@/lib/config";
import {
  buildContextSuggestions,
  fetchCityWeather,
  type WeatherInfo,
} from "@/lib/context-suggestions";
import { usePrefs } from "@/lib/prefs";
import { useApp } from "@/lib/store";
import { useVoice } from "@/lib/voice-state";

/** Subtitles: the waiter's current sentence, and the user's words as they speak. */
export function CaptionBar() {
  const caption = useVoice((s) => s.caption);
  const interim = useVoice((s) => s.interim);
  const options = useApp((s) => s.options);
  const boardCount = useApp((s) => s.board.length);
  const pending = useApp((s) => s.pending);
  const seated = useApp((s) => s.seated);
  const busy = useApp((s) => s.busy);
  const send = useApp((s) => s.send);
  const profile = useApp((s) => s.profile);
  const currentTime = usePrefs((s) => s.currentTime);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCityWeather(profile.city).then((info) => {
      if (active && info) setWeather(info);
    });
    return () => {
      active = false;
    };
  }, [profile.city]);

  const contextBundle = buildContextSuggestions({
    city: profile.city,
    diet: profile.diet,
    budget: profile.budget,
    currentTime,
    weather,
  });

  const chips =
    options.length > 0
      ? options
      : seated && boardCount === 0 && !pending
        ? contextBundle.prompts
        : [];

  const WeatherIcon =
    weather?.mood === "rainy"
      ? CloudRain
      : weather?.mood === "hot"
        ? Sun
        : weather?.mood === "cool"
          ? Thermometer
          : Clock3;

  return (
    <div className="caption-bar">
      {chips.length > 0 && (
        <div className="quick-replies-wrap">
          {options.length === 0 && (
            <div className="context-pill" title="Tailored to time of day and weather">
              <WeatherIcon size={12} aria-hidden="true" />
              <span>{contextBundle.badgeLabel}</span>
            </div>
          )}
          <div className="quick-replies" aria-label="Quick answers">
            {chips.map((option) => (
              <button
                type="button"
                className="chip"
                key={option}
                disabled={busy}
                onClick={() => void send(option)}
              >
                {option}
                <ArrowRight size={12} />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="captions">
        <p className="caption-waiter" aria-live="polite">
          {caption && (
            <>
              <span className="caption-name">{WAITER_NAME}</span>
              {caption}
            </>
          )}
        </p>
        <p className="caption-user" aria-live="off">
          {interim}
        </p>
      </div>
    </div>
  );
}
