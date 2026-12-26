"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { Lock, Mail, User as UserIcon, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

function LoginFormContent() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [isConfigured, setIsConfigured] = useState(true);

  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  useEffect(() => {
    const env = getSupabaseEnv();
    setIsConfigured(env.isConfigured);

    if (searchParams.get("error") === "auth_callback_failed") {
      setErrorMsg("Sign-in link expired or invalid. Please try again.");
    }
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isConfigured) {
      setErrorMsg(
        "Supabase environment variables are missing. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel and redeploy."
      );
      setLoading(false);
      return;
    }

    try {
      if (mode === "signup") {
        if (!name.trim()) {
          setErrorMsg("Please enter your name.");
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setErrorMsg("Password must be at least 6 characters.");
          setLoading(false);
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { name: name.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (error) {
          setErrorMsg(error.message);
        } else if (data.session) {
          router.push("/");
          router.refresh();
        } else {
          setInfoMsg("Account created. Check your email for the confirmation link.");
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setErrorMsg(
            error.message.includes("Invalid login credentials")
              ? "Incorrect email or password."
              : error.message
          );
        } else if (data.session) {
          router.push("/");
          router.refresh();
        }
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm p-7 rounded-2xl border border-border-subtle bg-surface">
      <div className="text-center mb-6">
        <div className="w-11 h-11 mx-auto mb-3 rounded-xl bg-butter text-[#262013] flex items-center justify-center font-bold text-lg">
          M
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-fg-primary">
          {mode === "login" ? "Welcome back" : "Create account"}
        </h1>
        <p className="text-xs text-fg-muted mt-1">
          Student Money Tracker
        </p>
      </div>

      {!isConfigured && (
        <div className="mb-4 p-3.5 rounded-xl bg-butter-soft border border-border-strong text-fg-primary text-xs space-y-1">
          <p className="font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Supabase not connected
          </p>
          <p className="text-fg-muted leading-relaxed">
            Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in your environment and redeploy.
          </p>
        </div>
      )}

      <div className="flex p-1 mb-6 rounded-xl bg-surface-sunken border border-border-subtle">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setErrorMsg(null);
            setInfoMsg(null);
          }}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
            mode === "login"
              ? "bg-surface text-fg-primary border border-border-subtle"
              : "text-fg-muted hover:text-fg-primary"
          }`}
        >
          Log in
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setErrorMsg(null);
            setInfoMsg(null);
          }}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
            mode === "signup"
              ? "bg-surface text-fg-primary border border-border-subtle"
              : "text-fg-muted hover:text-fg-primary"
          }`}
        >
          Sign up
        </button>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 rounded-xl bg-negative-soft text-negative text-xs font-medium flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && (
        <div className="mb-4 p-3 rounded-xl bg-positive-soft text-positive text-xs font-medium flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{infoMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "signup" && (
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-fg-muted">Full name</span>
            <div className="relative">
              <UserIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivers"
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary placeholder:text-fg-muted/70 min-h-[44px]"
              />
            </div>
          </label>
        )}

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-fg-muted">Email address</span>
          <div className="relative">
            <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary placeholder:text-fg-muted/70 min-h-[44px]"
            />
          </div>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-fg-muted">Password</span>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary placeholder:text-fg-muted/70 min-h-[44px]"
            />
          </div>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 rounded-xl text-sm font-semibold bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px] mt-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{mode === "login" ? "Logging in..." : "Creating account..."}</span>
            </>
          ) : (
            <span>{mode === "login" ? "Log in" : "Create account"}</span>
          )}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-8rem)] py-6">
      <Suspense
        fallback={
          <div className="flex items-center justify-center p-8">
            <Loader2 className="w-6 h-6 animate-spin text-fg-primary" />
          </div>
        }
      >
        <LoginFormContent />
      </Suspense>
    </div>
  );
}
