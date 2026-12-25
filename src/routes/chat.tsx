import { createFileRoute } from "@tanstack/react-router";
import { Scene } from "@/components/twiggy/scene/Scene";
import { metadata } from "@/lib/metadata";
import { ProtectedRoute } from "@/components/twiggy/protected-route";
export const Route = createFileRoute("/chat")({
  head: () =>
    metadata(
      "Talk to Raju",
      "Order by voice with Raju, your waiter: safe dish picks, a clear bill and live tracking, hands-free.",
    ),
  component: () => <ProtectedRoute><Scene /></ProtectedRoute>,
});
