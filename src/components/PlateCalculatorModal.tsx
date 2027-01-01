"use client";

import React, { useMemo, useState } from "react";
import { WeightUnit } from "@/lib/types";
import { ModalDialog } from "./ui";

const KG_PLATES = [
  { kg: 25, color: "#dc2626", h: 92, w: 18 },
  { kg: 20, color: "#2563eb", h: 86, w: 16 },
  { kg: 15, color: "#eab308", h: 78, w: 14 },
  { kg: 10, color: "#16a34a", h: 70, w: 13 },
  { kg: 5, color: "#e4e4e7", h: 58, w: 11 },
  { kg: 2.5, color: "#3f3f46", h: 48, w: 10 },
  { kg: 1.25, color: "#94a3b8", h: 38, w: 8 },
];

const LB_PLATES = [
  { kg: 45, color: "#2563eb", h: 90, w: 18 },
  { kg: 35, color: "#eab308", h: 80, w: 15 },
  { kg: 25, color: "#16a34a", h: 72, w: 14 },
  { kg: 10, color: "#e4e4e7", h: 58, w: 11 },
  { kg: 5, color: "#3f3f46", h: 48, w: 10 },
  { kg: 2.5, color: "#94a3b8", h: 38, w: 8 },
];

export function PlateCalculatorModal({
  open,
  onClose,
  initialWeight,
  unit,
}: {
  open: boolean;
  onClose: () => void;
  initialWeight: number;
  unit: WeightUnit;
}) {
  const defaultBar = unit === "lb" ? 45 : 20;
  const [barWeight, setBarWeight] = useState(defaultBar);
  const [targetDraft, setTargetDraft] = useState(String(initialWeight || (unit === "lb" ? 135 : 80)));

  const target = parseFloat(targetDraft) || 0;
  const plates = unit === "lb" ? LB_PLATES : KG_PLATES;

  const breakdown = useMemo(() => {
    const perSideRaw = Math.max(0, (target - barWeight) / 2);
    let remaining = perSideRaw;
    const loaded: Array<{ val: number; color: string; h: number; w: number }> = [];
    for (const pl of plates) {
      while (remaining + 0.001 >= pl.kg) {
        loaded.push({ val: pl.kg, color: pl.color, h: pl.h, w: pl.w });
        remaining -= pl.kg;
      }
    }
    const actualPerSide = loaded.reduce((s, x) => s + x.val, 0);
    return {
      loaded,
      actualTotal: barWeight + actualPerSide * 2,
      leftover: Math.max(0, Math.round(remaining * 100) / 100),
    };
  }, [target, barWeight, plates]);

  function bump(delta: number) {
    const next = Math.max(barWeight, Math.round((target + delta) * 4) / 4);
    setTargetDraft(String(next));
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="plate-calc-title"
      title="Barbell Plate Calculator"
      subtitle={`Exact ${unit === "lb" ? "lb" : "UK kg"} plates per side`}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {/* Bar picker */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-zinc-400">Barbell weight:</span>
          <div className="inline-flex rounded-xl border border-white/[0.08] bg-black/40 p-1">
            {(unit === "lb" ? [45, 35] : [20, 15, 10]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBarWeight(b)}
                className={`rounded-lg px-2.5 py-1 font-mono text-xs font-medium ${
                  barWeight === b
                    ? "bg-white/[0.14] text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {b} {unit}
              </button>
            ))}
          </div>
        </div>

        {/* Target weight input + quick steps */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => bump(unit === "lb" ? -5 : -2.5)}
            className="rounded-xl border border-white/[0.09] bg-white/[0.04] px-3 py-2.5 font-mono text-xs font-semibold text-zinc-200 hover:bg-white/[0.09]"
          >
            −{unit === "lb" ? "5" : "2.5"}
          </button>
          <input
            type="text"
            inputMode="decimal"
            aria-label={`Target barbell weight in ${unit}`}
            value={targetDraft}
            onChange={(e) =>
              setTargetDraft(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))
            }
            className="min-w-0 flex-1 rounded-xl border border-white/[0.12] bg-black/50 py-2.5 text-center font-mono text-lg font-semibold text-zinc-50 tabular-nums focus:border-emerald-500/60 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => bump(unit === "lb" ? 5 : 2.5)}
            className="rounded-xl border border-white/[0.09] bg-white/[0.04] px-3 py-2.5 font-mono text-xs font-semibold text-zinc-200 hover:bg-white/[0.09]"
          >
            +{unit === "lb" ? "5" : "2.5"}
          </button>
        </div>

        {/* Visual Barbell Sleeve */}
        <div className="flex min-h-[126px] items-center justify-center rounded-2xl border border-white/[0.07] bg-black/45 px-4 py-5 overflow-x-auto">
          <div className="flex items-center">
            {/* Bar shaft */}
            <div className="h-3 w-12 rounded-l-sm bg-zinc-400/80" />
            {/* Collar */}
            <div className="h-8 w-2.5 rounded-sm bg-zinc-200/90 mr-0.5" />
            {/* Loaded plates */}
            {breakdown.loaded.length === 0 ? (
              <span className="px-3 font-mono text-xs text-zinc-500">Empty bar</span>
            ) : (
              <div className="flex items-center gap-[3px]">
                {breakdown.loaded.map((pl, idx) => (
                  <div
                    key={`${pl.val}_${idx}`}
                    style={{
                      backgroundColor: pl.color,
                      height: `${pl.h}px`,
                      width: `${pl.w}px`,
                    }}
                    className="flex items-center justify-center rounded-[4px] border border-black/35 shadow-sm"
                    title={`${pl.val} ${unit}`}
                  />
                ))}
              </div>
            )}
            {/* Sleeve end */}
            <div className="h-3.5 w-10 rounded-r-sm bg-zinc-500/70 ml-0.5" />
          </div>
        </div>

        {/* Exact summary list */}
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Load on each side:</span>
            <span className="font-mono font-semibold text-zinc-100 tabular-nums">
              {breakdown.actualTotal} {unit} total
            </span>
          </div>
          {breakdown.loaded.length === 0 ? (
            <p className="text-xs text-zinc-500">Just the {barWeight} {unit} bar.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(
                breakdown.loaded.reduce<Record<string, number>>((acc, pl) => {
                  const key = String(pl.val);
                  acc[key] = (acc[key] ?? 0) + 1;
                  return acc;
                }, {})
              ).map(([val, count]) => (
                <span
                  key={val}
                  className="rounded-lg border border-white/[0.1] bg-black/40 px-2.5 py-1 font-mono text-xs text-emerald-300"
                >
                  {count}× {val} {unit}
                </span>
              ))}
            </div>
          )}
          {breakdown.leftover > 0 && (
            <p className="text-[11px] text-amber-300">
              Rounded down by {breakdown.leftover} {unit}/side (smaller plate unavailable).
            </p>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
