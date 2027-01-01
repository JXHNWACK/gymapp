"use client";

import React, { useEffect, useState } from "react";
import { Check, Loader2, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import {
  addDays,
  calculateBaseTargets,
  sumMacros,
  toIsoDate,
} from "@/lib/nutrition";
import { MacroValues, UserData } from "@/lib/types";
import { ModalDialog } from "./ui";

interface CheckInResponse {
  headline: string;
  summary: string;
  recommendedDeltaKcal: number;
  recommendedTargets: MacroValues;
  reason: string;
  source: "gemini" | "local";
}

export function WeeklyCheckInModal({
  open,
  onClose,
  user,
  onApplyTargets,
}: {
  open: boolean;
  onClose: () => void;
  user: UserData;
  onApplyTargets: (targets: MacroValues) => void;
}) {
  const [loading, setLoading] = useState(open);
  const [result, setResult] = useState<CheckInResponse | null>(null);
  const [applied, setApplied] = useState(false);

  const today = toIsoDate();
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const dailyKcals = weekDates
    .map((d) => sumMacros(user.meals.filter((m) => m.date === d)))
    .filter((m) => m.kcal > 0);

  const avgKcal7d =
    dailyKcals.length > 0
      ? dailyKcals.reduce((s, m) => s + m.kcal, 0) / dailyKcals.length
      : 0;
  const avgProtein7d =
    dailyKcals.length > 0
      ? dailyKcals.reduce((s, m) => s + m.protein, 0) / dailyKcals.length
      : 0;

  const sortedWeights = [...user.weights].sort((a, b) => a.date.localeCompare(b.date));
  const recent7Weights = sortedWeights.filter((w) => w.date >= addDays(today, -7));
  const prev7Weights = sortedWeights.filter(
    (w) => w.date < addDays(today, -7) && w.date >= addDays(today, -15)
  );
  const avgW = (arr: typeof sortedWeights) =>
    arr.length ? arr.reduce((s, x) => s + x.weightKg, 0) / arr.length : null;
  const latestAvg = avgW(recent7Weights);
  const prevAvg = avgW(prev7Weights);
  const weightDeltaKg =
    latestAvg !== null && prevAvg !== null
      ? Math.round((latestAvg - prevAvg) * 10) / 10
      : sortedWeights.length >= 2
      ? Math.round(
          (sortedWeights[sortedWeights.length - 1].weightKg -
            sortedWeights[Math.max(0, sortedWeights.length - 4)].weightKg) *
            10
        ) / 10
      : null;

  const sessions7d = user.sessions.filter((s) => s.date >= addDays(today, -6));
  const prs7d = sessions7d.reduce((s, sess) => s + sess.prCount, 0);
  const currentTargets = calculateBaseTargets(user.profile);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/weekly-checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: user.profile.name,
        goal: user.profile.goal,
        currentTargets,
        avgKcal7d,
        avgProtein7d,
        daysLogged: dailyKcals.length,
        weightDeltaKg,
        workouts7d: sessions7d.length,
        prs7d,
      }),
    })
      .then((r) => r.json())
      .then((d: CheckInResponse) => {
        if (!cancelled) setResult(d);
      })
      .catch(() => {
        if (!cancelled) setResult(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="weekly-checkin-title"
      title="Weekly Adaptive Check-In"
      subtitle="Smart calorie & training review from your last 7 days"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {/* 4-metric Snapshot */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-white/[0.07] bg-black/35 p-3">
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">Avg kcal</p>
            <p className="mt-1 font-mono text-base font-semibold text-zinc-50 tabular-nums">
              {dailyKcals.length ? Math.round(avgKcal7d) : "—"}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-black/35 p-3">
            <p className="text-[10px] uppercase tracking-wider text-emerald-400">Avg Protein</p>
            <p className="mt-1 font-mono text-base font-semibold text-zinc-50 tabular-nums">
              {dailyKcals.length ? `${Math.round(avgProtein7d)}g` : "—"}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-black/35 p-3">
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">Weight Δ</p>
            <p className="mt-1 inline-flex items-center gap-1 font-mono text-base font-semibold text-zinc-50 tabular-nums">
              {weightDeltaKg !== null ? (
                <>
                  {weightDeltaKg <= 0 ? (
                    <TrendingDown className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <TrendingUp className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  )}
                  {weightDeltaKg > 0 ? `+${weightDeltaKg}` : weightDeltaKg} kg
                </>
              ) : (
                "—"
              )}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-black/35 p-3">
            <p className="text-[10px] uppercase tracking-wider text-sky-400">Workouts</p>
            <p className="mt-1 font-mono text-base font-semibold text-zinc-50 tabular-nums">
              {sessions7d.length} · {prs7d} PR
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] py-10 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" aria-hidden="true" />
            Analysing your 7-day trend...
          </div>
        ) : result ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-zinc-50">
                  <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  {result.headline}
                </p>
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  {result.source === "gemini" ? "Gemini" : "Auto"}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-zinc-200">{result.summary}</p>
              <p className="text-[11px] text-zinc-400">{result.reason}</p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-black/35 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-zinc-400">Recommended Rest-Day Target</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-zinc-50 tabular-nums">
                  {result.recommendedTargets.kcal} kcal
                  {result.recommendedDeltaKcal !== 0 && (
                    <span className="ml-2 text-xs font-medium text-emerald-400">
                      ({result.recommendedDeltaKcal > 0 ? "+" : ""}
                      {result.recommendedDeltaKcal})
                    </span>
                  )}
                </p>
                <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  {result.recommendedTargets.protein}P · {result.recommendedTargets.carbs}C ·{" "}
                  {result.recommendedTargets.fat}F
                </p>
              </div>

              {result.recommendedDeltaKcal !== 0 && (
                <button
                  type="button"
                  disabled={applied}
                  onClick={() => {
                    onApplyTargets(result.recommendedTargets);
                    setApplied(true);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                    applied
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                      : "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                  }`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {applied ? "Target Applied" : "Apply New Target"}
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-zinc-400">Could not run check-in right now.</p>
        )}
      </div>
    </ModalDialog>
  );
}
