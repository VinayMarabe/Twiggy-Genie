import { createFileRoute } from "@tanstack/react-router";
import { OrdersScreen } from "@/components/twiggy/account";
import { metadata } from "@/lib/metadata";
import { ProtectedRoute } from "@/components/twiggy/protected-route";
export const Route = createFileRoute("/orders")({
  head: () =>
    metadata(
      "Your orders",
      "Twiggy Genie — a thoughtful food companion for your tastes, preferences and every delicious craving.",
    ),
  component: () => <ProtectedRoute><OrdersScreen /></ProtectedRoute>,
});
