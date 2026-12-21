import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/components/twiggy/account";
import { metadata } from "@/lib/metadata";
export const Route = createFileRoute("/signup")({
  head: () =>
    metadata(
      "Join the magic",
      "Twiggy Genie — a thoughtful food companion for your tastes, preferences and every delicious craving.",
    ),
  component: () => <AuthScreen signup />,
});
