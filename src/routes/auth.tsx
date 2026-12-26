import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Loader2, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useSession } from "@/hooks/use-session";

const searchSchema = z.object({
  mode: z.enum(["login", "signup"]).optional(),
});

type AuthView = "login" | "signup" | "reset";

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Sign in to YouCut AI" },
      {
        name: "description",
        content:
          "Log in or create a free YouCut AI account to remove image backgrounds and track your credits.",
      },
      { property: "og:title", content: "Sign in to YouCut AI" },
      {
        property: "og:description",
        content: "Log in or create a free YouCut AI account to remove image backgrounds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const { user, loading: sessionLoading } = useSession();
  const [view, setView] = useState<AuthView>(mode === "signup" ? "signup" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setView(mode === "signup" ? "signup" : "login");
  }, [mode]);

  useEffect(() => {
    if (!sessionLoading && user) navigate({ to: "/dashboard", replace: true });
  }, [user, sessionLoading, navigate]);

  const isSignup = view === "signup";
  const isReset = view === "reset";

  function switchView(next: AuthView) {
    setView(next);
    setError(null);
    setMessage(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || googleBusy) return;
    setBusy(true);
    setError(null);
    setMessage(null);

    const normalizedEmail = email.trim();

    if (isReset) {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: window.location.origin,
      });
      if (resetError) setError("Could not send reset email. Please check the address and retry.");
      else setMessage("If an account exists for that email, a reset link is on the way.");
    } else if (isSignup) {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (signUpError) setError(signUpError.message);
      else if (!data.session) setMessage("Check your email to confirm your account.");
    } else {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (signInError) setError("Those details didn't match. Please try again.");
    }
    setBusy(false);
  }

  async function google() {
    if (busy || googleBusy) return;
    setGoogleBusy(true);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        setError("Google sign-in didn't work. Please try again.");
        return;
      }
      if (result.redirected) return;
      navigate({ to: "/dashboard" });
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-12">
      <Link to="/" className="mb-8 flex items-center gap-2">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Scissors className="size-5" />
        </span>
        <span className="font-display text-lg font-bold">YouCut AI</span>
      </Link>

      <div className="card-soft w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-bold">
          {isReset ? "Reset your password" : isSignup ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isReset
            ? "We'll email you a link to reset your password."
            : isSignup
              ? "Start with 5 free background removals."
              : "Sign in to continue removing backgrounds."}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {!isReset ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {!isSignup ? (
                  <button
                    type="button"
                    className="text-xs font-medium text-primary hover:underline"
                    onClick={() => switchView("reset")}
                  >
                    Forgot password?
                  </button>
                ) : null}
              </div>
              <Input
                id="password"
                type="password"
                autoComplete={isSignup ? "new-password" : "current-password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {message ? (
            <p role="status" className="text-sm text-primary">
              {message}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={busy || googleBusy}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : isReset ? (
              "Send reset link"
            ) : isSignup ? (
              "Create account"
            ) : (
              "Log in"
            )}
          </Button>
        </form>

        {!isReset ? (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> or{" "}
              <span className="h-px flex-1 bg-border" />
            </div>

            <Button
              variant="outline"
              className="w-full"
              onClick={google}
              disabled={busy || googleBusy}
            >
              {googleBusy ? <Loader2 className="size-4 animate-spin" /> : "Continue with Google"}
            </Button>
          </>
        ) : null}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {isReset ? (
            <>
              Remembered it?{" "}
              <button
                type="button"
                className="font-semibold text-primary hover:underline"
                onClick={() => switchView("login")}
              >
                Back to log in
              </button>
            </>
          ) : (
            <>
              {isSignup ? "Already have an account?" : "New to YouCut AI?"}{" "}
              <button
                type="button"
                className="font-semibold text-primary hover:underline"
                onClick={() => switchView(isSignup ? "login" : "signup")}
              >
                {isSignup ? "Log in" : "Create one"}
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
