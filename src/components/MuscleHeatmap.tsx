"use client";

import React, { useMemo } from "react";
import { addDays, toIsoDate } from "@/lib/nutrition";
import { MuscleGroup, WorkoutSessionLog } from "@/lib/types";

const WEEKLY_SET_TARGETS: Array<{ muscle: MuscleGroup; target: number }> = [
  { muscle: "Chest", target: 12 },
  { muscle: "Back", target: 14 },
  { muscle: "Shoulders", target: 12 },
  { muscle: "Quads", target: 10 },
  { muscle: "Hamstrings", target: 8 },
  { muscle: "Glutes", target: 8 },
  { muscle: "Biceps", target: 8 },
  { muscle: "Triceps", target: 8 },
  { muscle: "Core", target: 6 },
];

export function MuscleHeatmap({ sessions }: { sessions: WorkoutSessionLog[] }) {
  const today = toIsoDate();
  const sevenDaysAgo = addDays(today, -6);

  const stats = useMemo(() => {
    const setsByMuscle = new Map<MuscleGroup, number>();
    const lastDateByMuscle = new Map<MuscleGroup, string>();

    for (const sess of sessions) {
      for (const ex of sess.exercises) {
        const hardSets = ex.sets.filter((s) => s.completed && s.type !== "warmup").length;
        if (hardSets === 0) continue;
        const prevDate = lastDateByMuscle.get(ex.muscle);
        if (!prevDate || sess.date > prevDate) {
          lastDateByMuscle.set(ex.muscle, sess.date);
        }
        if (sess.date >= sevenDaysAgo) {
          setsByMuscle.set(ex.muscle, (setsByMuscle.get(ex.muscle) ?? 0) + hardSets);
        }
      }
    }

    const daysAgo = (dateStr?: string) => {
      if (!dateStr) return 99;
      const [y1, m1, d1] = today.split("-").map(Number);
      const [y2, m2, d2] = dateStr.split("-").map(Number);
      return Math.max(
        0,
        Math.round(
          (new Date(y1, m1 - 1, d1).getTime() - new Date(y2, m2 - 1, d2).getTime()) /
            86_400_000
        )
      );
    };

    const getColor = (m: MuscleGroup) => {
      const ago = daysAgo(lastDateByMuscle.get(m));
      if (ago <= 1) return { fill: "#f59e0b", status: "Fatigued" }; // amber
      if (ago === 2) return { fill: "#38bdf8", status: "Recovering" }; // sky
      return { fill: "#10b981", status: "Fresh" }; // emerald
    };

    return { setsByMuscle, getColor };
  }, [sessions, today, sevenDaysAgo]);

  return (
    <section className="surface-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            Muscle Recovery &amp; Weekly Sets
          </h2>
          <p className="text-xs text-zinc-500">Based on your last 7 days of training</p>
        </div>
        <div className="flex items-center gap-2.5 text-[10px] text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Fresh
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> Recovering
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> Fatigued
          </span>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-12 items-center">
        {/* Minimal Anatomical Front & Back Silhouettes */}
        <div className="sm:col-span-5 flex items-center justify-center gap-4 rounded-xl border border-white/[0.06] bg-black/35 py-4 px-2">
          {/* Front */}
          <div className="flex flex-col items-center gap-1">
            <svg viewBox="0 0 100 185" className="h-44 w-auto" aria-label="Front muscle recovery">
              {/* Head & neck */}
              <circle cx="50" cy="18" r="11" fill="#27272a" />
              <rect x="45" y="29" width="10" height="8" rx="3" fill="#27272a" />
              {/* Shoulders */}
              <ellipse cx="26" cy="46" rx="9" ry="7" fill={stats.getColor("Shoulders").fill} opacity="0.9" />
              <ellipse cx="74" cy="46" rx="9" ry="7" fill={stats.getColor("Shoulders").fill} opacity="0.9" />
              {/* Chest */}
              <rect x="31" y="38" width="18" height="19" rx="5" fill={stats.getColor("Chest").fill} opacity="0.9" />
              <rect x="51" y="38" width="18" height="19" rx="5" fill={stats.getColor("Chest").fill} opacity="0.9" />
              {/* Biceps */}
              <rect x="17" y="54" width="9" height="24" rx="4.5" fill={stats.getColor("Biceps").fill} opacity="0.88" />
              <rect x="74" y="54" width="9" height="24" rx="4.5" fill={stats.getColor("Biceps").fill} opacity="0.88" />
              {/* Forearms */}
              <rect x="14" y="81" width="8" height="25" rx="4" fill="#27272a" />
              <rect x="78" y="81" width="8" height="25" rx="4" fill="#27272a" />
              {/* Core */}
              <rect x="36" y="60" width="28" height="32" rx="6" fill={stats.getColor("Core").fill} opacity="0.85" />
              {/* Quads */}
              <rect x="31" y="96" width="16" height="40" rx="7" fill={stats.getColor("Quads").fill} opacity="0.9" />
              <rect x="53" y="96" width="16" height="40" rx="7" fill={stats.getColor("Quads").fill} opacity="0.9" />
              {/* Calves */}
              <rect x="34" y="140" width="11" height="32" rx="5" fill="#27272a" />
              <rect x="55" y="140" width="11" height="32" rx="5" fill="#27272a" />
            </svg>
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Front
            </span>
          </div>

          {/* Back */}
          <div className="flex flex-col items-center gap-1">
            <svg viewBox="0 0 100 185" className="h-44 w-auto" aria-label="Back muscle recovery">
              <circle cx="50" cy="18" r="11" fill="#27272a" />
              <rect x="45" y="29" width="10" height="8" rx="3" fill="#27272a" />
              <ellipse cx="26" cy="46" rx="9" ry="7" fill={stats.getColor("Shoulders").fill} opacity="0.9" />
              <ellipse cx="74" cy="46" rx="9" ry="7" fill={stats.getColor("Shoulders").fill} opacity="0.9" />
              {/* Back (lats / upper back) */}
              <path d="M31 38 L69 38 L64 78 L36 78 Z" fill={stats.getColor("Back").fill} opacity="0.9" />
              {/* Triceps */}
              <rect x="17" y="54" width="9" height="24" rx="4.5" fill={stats.getColor("Triceps").fill} opacity="0.88" />
              <rect x="74" y="54" width="9" height="24" rx="4.5" fill={stats.getColor("Triceps").fill} opacity="0.88" />
              <rect x="14" y="81" width="8" height="25" rx="4" fill="#27272a" />
              <rect x="78" y="81" width="8" height="25" rx="4" fill="#27272a" />
              {/* Glutes */}
              <rect x="31" y="81" width="38" height="19" rx="8" fill={stats.getColor("Glutes").fill} opacity="0.88" />
              {/* Hamstrings */}
              <rect x="31" y="103" width="16" height="33" rx="7" fill={stats.getColor("Hamstrings").fill} opacity="0.9" />
              <rect x="53" y="103" width="16" height="33" rx="7" fill={stats.getColor("Hamstrings").fill} opacity="0.9" />
              {/* Calves */}
              <rect x="34" y="140" width="11" height="32" rx="5" fill="#27272a" />
              <rect x="55" y="140" width="11" height="32" rx="5" fill="#27272a" />
            </svg>
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Back
            </span>
          </div>
        </div>

        {/* Weekly Hard Sets Progress Bars */}
        <div className="sm:col-span-7 grid gap-2.5 sm:grid-cols-2">
          {WEEKLY_SET_TARGETS.map(({ muscle, target }) => {
            const count = stats.setsByMuscle.get(muscle) ?? 0;
            const info = stats.getColor(muscle);
            const pct = Math.min(100, Math.round((count / target) * 100));
            return (
              <div key={muscle} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-200">{muscle}</span>
                  <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                    <strong className="text-zinc-100">{count}</strong>/{target} sets
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: info.fill }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
