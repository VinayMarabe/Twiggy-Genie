import { useEffect, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useApp } from "@/lib/store";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const user = useApp((state) => state.user);
  const loading = useApp((state) => state.sessionLoading);
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/login", replace: true });
  }, [loading, user, navigate]);

  if (loading || !user) {
    return <main className="auth-page" aria-busy="true"><p className="muted">Checking your session…</p></main>;
  }
  return children;
}
