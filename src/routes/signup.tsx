import { useEffect } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Logo } from "@/components/twiggy/brand";

function LegacySignupRedirect() {
  useEffect(() => { window.location.replace("/register"); }, []);
  return <main className="auth-page"><Logo /><p>Registration moved. <Link to="/login">Log in</Link> or continue to <a href="/register">create an account</a>.</p></main>;
}

export const Route = createFileRoute("/signup")({ component: LegacySignupRedirect });
