"use client";

import React, { useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { goalLabel } from "@/lib/nutrition";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { AppState, UserData } from "@/lib/types";
import { OnboardingPayload, OnboardingWizard } from "./OnboardingWizard";
import { BrandMark } from "./ui";

interface AuthGateProps {
  appState: AppState;
  onSelectLocalUser: (userId: string) => void;
  onCreateLocalUser: (payload: OnboardingPayload) => void;
  onSupabaseSignIn: (user: {
    id: string;
    email: string;
    name: string;
    onboardingPayload?: OnboardingPayload;
  }) => void;
}

export function AuthGate({
  appState,
  onSelectLocalUser,
  onCreateLocalUser,
  onSupabaseSignIn,
}: AuthGateProps) {
  const [authMethod, setAuthMethod] = useState<"otp" | "password">("otp");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const usersList: UserData[] = Object.values(appState.users);

  async function handleSignInSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (isSupabaseConfigured) {
      const sb = getSupabaseClient();
      if (!sb) return;
      setSubmitting(true);
      try {
        if (authMethod === "otp") {
          if (!otpSent) {
            const { error: otpErr } = await sb.auth.signInWithOtp({
              email: normalizedEmail,
              options: { shouldCreateUser: true },
            });
            if (otpErr) {
              setError(otpErr.message);
              return;
            }
            setOtpSent(true);
            setInfo("Sent! Enter the 6-digit code from your email.");
            return;
          }
          const { data, error: verifyErr } = await sb.auth.verifyOtp({
            email: normalizedEmail,
            token: otpCode.trim(),
            type: "email",
          });
          if (verifyErr || !data.user) {
            setError(verifyErr?.message ?? "Invalid code. Please try again.");
            return;
          }
          onSupabaseSignIn({
            id: data.user.id,
            email: data.user.email ?? normalizedEmail,
            name:
              (data.user.user_metadata?.name as string | undefined) ||
              normalizedEmail.split("@")[0],
          });
          return;
        }
        const { data, error: authErr } = await sb.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (authErr || !data.user) {
          setError(authErr?.message ?? "Sign-in failed.");
          return;
        }
        onSupabaseSignIn({
          id: data.user.id,
          email: data.user.email ?? normalizedEmail,
          name:
            (data.user.user_metadata?.name as string | undefined) ||
            normalizedEmail.split("@")[0],
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const existing = usersList.find(
      (u) => u.profile.email.toLowerCase() === normalizedEmail
    );
    if (existing) {
      onSelectLocalUser(existing.profile.id);
    } else {
      setError(
        "No profile found with that email yet. Tap Request Access above to complete the quick setup."
      );
    }
  }

  async function handleOnboardingComplete(payload: OnboardingPayload) {
    setError(null);
    setInfo(null);

    if (isSupabaseConfigured) {
      const sb = getSupabaseClient();
      if (!sb) return;
      setSubmitting(true);
      try {
        const { data, error: authErr } = await sb.auth.signUp({
          email: payload.email,
          password: payload.password || "",
          options: {
            data: {
              name: payload.name,
              inviteCode: payload.inviteCode,
            },
          },
        });
        if (authErr) {
          setError(authErr.message);
          return;
        }
        if (data.user && data.session) {
          onSupabaseSignIn({
            id: data.user.id,
            email: payload.email,
            name: payload.name,
            onboardingPayload: payload,
          });
        } else {
          setMode("signin");
          setInfo("Check your inbox to confirm your email address, then sign in.");
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const existing = usersList.find(
      (u) => u.profile.email.toLowerCase() === payload.email
    );
    if (existing) {
      onSelectLocalUser(existing.profile.id);
      return;
    }
    onCreateLocalUser(payload);
  }

  return (
    <div className="min-h-[100dvh] flex flex-col justify-center px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-md space-y-5 fade-up">
        {/* Visual Hero Header */}
        <div className="relative overflow-hidden rounded-3xl border border-white/[0.09] bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-gym.jpg"
            alt="Minimalist dark gym"
            className={mode === "signup" ? "h-28 w-full object-cover opacity-70" : "h-44 w-full object-cover opacity-75"}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/55 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center p-4 text-center">
            <BrandMark size={mode === "signup" ? 30 : 38} />
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 lowercase">
              {BRAND.name}
            </h1>
            {mode === "signin" && (
              <p className="mt-0.5 text-xs text-zinc-300">
                Your gym diary, UK food lookup &amp; AI coach.
              </p>
            )}
          </div>
        </div>

        {/* One-tap friend profiles (Sign In view only) */}
        {mode === "signin" && !isSupabaseConfigured && usersList.length > 0 && (
          <div className="space-y-2">
            <p className="px-1 text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-500">
              Tap to jump in
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {usersList.map((u) => {
                const status = u.profile.approvalStatus ?? "approved";
                return (
                  <button
                    key={u.profile.id}
                    type="button"
                    onClick={() => onSelectLocalUser(u.profile.id)}
                    className="surface-card flex items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:border-emerald-500/40 hover:bg-elevated"
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-mono text-sm font-bold text-zinc-950"
                      style={{ backgroundColor: u.profile.accentHex }}
                    >
                      {u.profile.avatarInitials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-zinc-100 truncate">
                          {u.profile.name}
                        </p>
                        {status !== "approved" && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                              status === "pending"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            {status}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {goalLabel(u.profile.goal)} · {u.profile.currentWeightKg} kg
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-5">
          {mode === "signup" ? (
            <OnboardingWizard
              mode="signup"
              requirePassword={isSupabaseConfigured}
              submitting={submitting}
              error={error}
              onCancel={() => {
                setMode("signin");
                setError(null);
              }}
              onComplete={handleOnboardingComplete}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 rounded-xl bg-white/[0.03] p-1 border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setOtpSent(false);
                    setError(null);
                    setInfo(null);
                  }}
                  className="rounded-lg bg-white/[0.1] px-3 py-2 text-xs font-medium text-zinc-50"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setOtpSent(false);
                    setError(null);
                    setInfo(null);
                  }}
                  className="rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200"
                >
                  Request Access
                </button>
              </div>

              {isSupabaseConfigured && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const sb = getSupabaseClient();
                      if (!sb) return;
                      await sb.auth.signInWithOAuth({
                        provider: "google",
                        options: { redirectTo: window.location.origin },
                      });
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-zinc-100 hover:bg-white/[0.1]"
                  >
                    Continue with Google
                  </button>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/35 p-0.5 border border-white/[0.06] text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMethod("otp");
                        setError(null);
                      }}
                      className={`rounded-md py-1 ${
                        authMethod === "otp" ? "bg-white/[0.12] text-zinc-50" : "text-zinc-500"
                      }`}
                    >
                      6-digit email code
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMethod("password");
                        setError(null);
                      }}
                      className={`rounded-md py-1 ${
                        authMethod === "password" ? "bg-white/[0.12] text-zinc-50" : "text-zinc-500"
                      }`}
                    >
                      Password
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleSignInSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-medium text-zinc-300"
                  >
                    Email
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    spellCheck={false}
                    enterKeyHint={isSupabaseConfigured ? "next" : "done"}
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.co.uk"
                    className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                {isSupabaseConfigured && authMethod === "otp" && otpSent && (
                  <div>
                    <label
                      htmlFor="auth-otp"
                      className="mb-1.5 block text-xs font-medium text-zinc-300"
                    >
                      6-digit code
                    </label>
                    <input
                      id="auth-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      value={otpCode}
                      onChange={(e) =>
                        setOtpCode(e.target.value.replace(/[^\d]/g, "").slice(0, 6))
                      }
                      placeholder="123456"
                      className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-3.5 py-2.5 text-center font-mono text-base tracking-[0.25em] text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                    />
                  </div>
                )}

                {isSupabaseConfigured && authMethod === "password" && (
                  <div>
                    <label
                      htmlFor="auth-password"
                      className="mb-1.5 block text-xs font-medium text-zinc-300"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        enterKeyHint="done"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-3.5 py-2.5 pr-11 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-200"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </p>
                )}
                {info && (
                  <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                    {info}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
                >
                  Sign In
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              {!isSupabaseConfigured && (
                <p className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  Profiles save on this device. Cloud sign-in activates with Supabase.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
