import { createFileRoute } from "@tanstack/react-router";
import { OnboardingScreen } from "@/components/twiggy/account";
import { metadata } from "@/lib/metadata";
export const Route = createFileRoute("/onboarding")({
  head: () =>
    metadata(
      "Your food preferences",
      "Twiggy Genie — a thoughtful food companion for your tastes, preferences and every delicious craving.",
    ),
  component: OnboardingScreen,
});
