import { createFileRoute } from "@tanstack/react-router";
import { Scene } from "@/components/twiggy/scene/Scene";
import { LandingPage } from "@/components/landing/LandingPage";
import { metadata } from "@/lib/metadata";
import { useApp } from "@/lib/store";

function HomeRoute() {
  const user = useApp((s) => s.user);
  const loading = useApp((s) => s.sessionLoading);

  if (loading) {
    return (
      <main className="auth-page" aria-busy="true">
        <p className="muted">Checking your session…</p>
      </main>
    );
  }
  return user ? <Scene /> : <LandingPage />;
}

export const Route = createFileRoute("/")({
  head: () =>
    metadata(
      "Twiggy Genie — Your AI Food Assistant",
      "Meet Raju, your personal AI food assistant. Tell him what you're craving and discover safe, delicious meals matching your taste and budget.",
    ),
  component: HomeRoute,
});
