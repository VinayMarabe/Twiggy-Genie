import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/components/twiggy/account";
import { metadata } from "@/lib/metadata";

export const Route = createFileRoute("/register")({
  head: () => metadata("Create your account", "Create a Twiggy Genie account and set up your food preferences."),
  component: () => <AuthScreen signup />,
});
