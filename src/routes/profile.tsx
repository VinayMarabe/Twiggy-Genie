import { createFileRoute } from "@tanstack/react-router";
import { ProfileScreen } from "@/components/twiggy/account";
import { metadata } from "@/lib/metadata";
import { ProtectedRoute } from "@/components/twiggy/protected-route";
export const Route = createFileRoute("/profile")({
  head: () =>
    metadata(
      "Made for you",
      "Twiggy Genie — a thoughtful food companion for your tastes, preferences and every delicious craving.",
    ),
  component: () => <ProtectedRoute><ProfileScreen /></ProtectedRoute>,
});
