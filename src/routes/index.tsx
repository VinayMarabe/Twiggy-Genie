import { createFileRoute } from "@tanstack/react-router";
import { Scene } from "@/components/twiggy/scene/Scene";
import { metadata } from "@/lib/metadata";
import { ProtectedRoute } from "@/components/twiggy/protected-route";
export const Route = createFileRoute("/")({
  head: () =>
    metadata(
      "Your table is ready",
      "Sit down with Raju, your friendly waiter. Just say what you are craving and he keeps it safe for your diet and allergens.",
    ),
  component: () => <ProtectedRoute><Scene /></ProtectedRoute>,
});
