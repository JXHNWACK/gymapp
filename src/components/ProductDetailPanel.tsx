"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  Loader2,
  MapPin,
  Scale,
  Star,
  Zap,
} from "lucide-react";
import { scaleMacros } from "@/lib/nutrition";
import { FoodItem, FoodPer100g, MacroValues } from "@/lib/types";
import { BrandAvatar } from "./BrandAvatar";
import { SourceBadge } from "./ui";

interface ProductDetailPanelProps {
  food: FoodItem;
  loadingDetails?: boolean;
  servings: string;
  onServingsChange?: (v: string) => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onBack?: () => void;
  dailyTargets?: MacroValues;
  remainingKcal?: number;
  remainingProtein?: number;
  dailyCaffeineMg?: number;
  children?: React.ReactNode; // Action button(s) slot
}

type TrafficLevel = "low" | "med" | "high";

/** Official UK Food Standards Agency (FSA) front-of-pack thresholds per 100g */
function getTrafficLevel(
  metric: "fat" | "saturatedFat" | "sugars" | "salt",
  per100: number
): TrafficLevel {
  if (metric === "fat") return per100 <= 3 ? "low" : per100 <= 17.5 ? "med" : "high";
  if (metric === "saturatedFat")
    return per100 <= 1.5 ? "low" : per100 <= 5 ? "med" : "high";
  if (metric === "sugars")
    return per100 <= 5 ? "low" : per100 <= 22.5 ? "med" : "high";
  return per100 <= 0.3 ? "low" : per100 <= 1.5 ? "med" : "high";
}

const TRAFFIC_STYLE: Record<TrafficLevel, { badge: string; dot: string; label: string }> = {
  low: {
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
    dot: "bg-emerald-400",
    label: "Low",
  },
  med: {
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-200",
    dot: "bg-amber-400",
    label: "Med",
  },
  high: {
    badge: "border-rose-500/30 bg-rose-500/10 text-rose-200",
    dot: "bg-rose-400",
    label: "High",
  },
};

const NUTRI_STYLE: Record<string, string> = {
  a: "bg-emerald-500 text-zinc-950",
  b: "bg-lime-400 text-zinc-950",
  c: "bg-amber-400 text-zinc-950",
  d: "bg-orange-500 text-zinc-950",
  e: "bg-rose-500 text-zinc-950",
};

const NOVA_LABEL: Record<1 | 2 | 3 | 4, { text: string; tone: string }> = {
  1: { text: "NOVA 1 · Unprocessed", tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" },
  2: { text: "NOVA 2 · Culinary", tone: "border-sky-500/30 bg-sky-500/10 text-sky-300" },
  3: { text: "NOVA 3 · Processed", tone: "border-amber-500/30 bg-amber-500/10 text-amber-300" },
  4: { text: "NOVA 4 · Ultra-processed", tone: "border-rose-500/30 bg-rose-500/10 text-rose-300" },
};

export function ProductDetailPanel({
  food,
  loadingDetails = false,
  servings,
  onServingsChange,
  isFavorite,
  onToggleFavorite,
  onBack,
  dailyTargets,
  remainingKcal,
  remainingProtein,
  dailyCaffeineMg = 0,
  children,
}: ProductDetailPanelProps) {
  const [viewMode, setViewMode] = useState<"serving" | "100g">("serving");
  const [inputMode, setInputMode] = useState<"servings" | "grams">("servings");
  const [showIngredients, setShowIngredients] = useState(true);

  const mult = Math.max(0.1, parseFloat(servings) || 1);
  const servingGrams = Math.max(1, food.servingGrams || 100);
  const currentGrams = Math.round(servingGrams * mult);

  const basePer100: FoodPer100g = food.per100g ?? {
    kcal: Math.round((food.macros.kcal / servingGrams) * 100),
    protein: Math.round(((food.macros.protein / servingGrams) * 100) * 10) / 10,
    carbs: Math.round(((food.macros.carbs / servingGrams) * 100) * 10) / 10,
    fat: Math.round(((food.macros.fat / servingGrams) * 100) * 10) / 10,
    fiber:
      food.macros.fiber !== undefined
        ? Math.round(((food.macros.fiber / servingGrams) * 100) * 10) / 10
        : undefined,
    caffeineMg:
      food.macros.caffeineMg !== undefined
        ? Math.round((food.macros.caffeineMg / servingGrams) * 100)
        : undefined,
  };

  const portionTotals = scaleMacros(food.macros, mult);
  const displayMacros: MacroValues =
    viewMode === "100g"
      ? {
          kcal: basePer100.kcal,
          protein: basePer100.protein,
          carbs: basePer100.carbs,
          fat: basePer100.fat,
          fiber: basePer100.fiber,
          caffeineMg: basePer100.caffeineMg,
        }
      : portionTotals;

  // Macro energy split (% of kcal)
  const pKcal = displayMacros.protein * 4;
  const cKcal = displayMacros.carbs * 4;
  const fKcal = displayMacros.fat * 9;
  const macroSumKcal = Math.max(1, pKcal + cKcal + fKcal);
  const pPct = Math.round((pKcal / macroSumKcal) * 100);
  const cPct = Math.round((cKcal / macroSumKcal) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  // Protein efficiency (grams per 100 kcal — the #1 gym check)
  const pPer100Kcal =
    food.macros.kcal > 0
      ? Math.round((food.macros.protein / food.macros.kcal) * 100 * 10) / 10
      : 0;
  const proteinTier =
    food.macros.kcal <= 25
      ? null
      : pPer100Kcal >= 12
      ? { label: "Elite Protein", tone: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300" }
      : pPer100Kcal >= 8
      ? { label: "High Protein", tone: "border-sky-500/35 bg-sky-500/12 text-sky-300" }
      : pPer100Kcal >= 4
      ? { label: "Balanced", tone: "border-white/[0.12] bg-white/[0.05] text-zinc-300" }
      : { label: "Energy Dense", tone: "border-amber-500/30 bg-amber-500/10 text-amber-300" };

  const kcalPer25P =
    food.macros.protein >= 2 && food.macros.kcal > 25
      ? Math.round((food.macros.kcal / food.macros.protein) * 25)
      : null;

  // Portion extra nutrients (scaled)
  const extraSugars =
    basePer100.sugars !== undefined
      ? viewMode === "100g"
        ? basePer100.sugars
        : Math.round(((basePer100.sugars * currentGrams) / 100) * 10) / 10
      : undefined;
  const extraSatFat =
    basePer100.saturatedFat !== undefined
      ? viewMode === "100g"
        ? basePer100.saturatedFat
        : Math.round(((basePer100.saturatedFat * currentGrams) / 100) * 10) / 10
      : undefined;
  const extraSalt =
    basePer100.salt !== undefined
      ? viewMode === "100g"
        ? basePer100.salt
        : Math.round(((basePer100.salt * currentGrams) / 100) * 100) / 100
      : undefined;

  const hasTrafficLights =
    basePer100.sugars !== undefined ||
    basePer100.saturatedFat !== undefined ||
    basePer100.salt !== undefined;

  const offProductUrl = food.barcode
    ? `https://world.openfoodfacts.org/product/${encodeURIComponent(food.barcode)}`
    : null;

  return (
    <div className="surface-card rounded-2xl p-4 space-y-4">
      {/* Top Product Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <BrandAvatar
            brand={food.brand}
            name={food.name}
            imageUrl={food.imageUrl}
            size={60}
          />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-base font-semibold leading-snug text-zinc-50">
                {food.name}
              </h2>
              <SourceBadge source={food.source} />
            </div>
            <p className="text-xs text-zinc-400">
              {food.brand ? `${food.brand} · ` : ""}
              {food.servingLabel}
              {food.quantity ? ` · Pack ${food.quantity}` : ""}
            </p>
            {food.barcode && (
              <p className="font-mono text-[10px] text-zinc-500">EAN {food.barcode}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onToggleFavorite && (
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label={isFavorite ? "Remove from favourites" : "Save to favourites"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-amber-300"
            >
              <Star
                className={`h-3.5 w-3.5 ${isFavorite ? "fill-amber-400 text-amber-400" : ""}`}
                aria-hidden="true"
              />
            </button>
          )}
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-50"
            >
              Back
            </button>
          )}
        </div>
      </div>

      {/* Fitness & Quality Badges */}
      {(proteinTier || food.nutriScore || food.novaGroup) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {proteinTier && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${proteinTier.tone}`}
            >
              {proteinTier.label}
              <span className="font-mono opacity-80">{pPer100Kcal}g P / 100 kcal</span>
            </span>
          )}
          {food.nutriScore && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-black/40 pl-2 pr-0.5 py-0.5 text-[10px] font-medium text-zinc-300">
              Nutri-Score
              <span
                className={`inline-flex h-4 w-4 items-center justify-center rounded-full font-mono text-[10px] font-bold uppercase ${NUTRI_STYLE[food.nutriScore]}`}
              >
                {food.nutriScore}
              </span>
            </span>
          )}
          {food.novaGroup && (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${NOVA_LABEL[food.novaGroup].tone}`}
            >
              {NOVA_LABEL[food.novaGroup].text}
            </span>
          )}
        </div>
      )}

      {/* Interactive Serving / Grams Controls */}
      {onServingsChange && (
        <div className="space-y-2 rounded-xl border border-white/[0.06] bg-black/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-white/[0.04] p-0.5 border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setInputMode("servings")}
                className={`rounded-md px-2.5 py-1 text-[10.5px] font-medium ${
                  inputMode === "servings" ? "bg-white/[0.14] text-zinc-50" : "text-zinc-400"
                }`}
              >
                Servings
              </button>
              <button
                type="button"
                onClick={() => setInputMode("grams")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10.5px] font-medium ${
                  inputMode === "grams" ? "bg-white/[0.14] text-zinc-50" : "text-zinc-400"
                }`}
              >
                <Scale className="h-3 w-3" aria-hidden="true" />
                By g / ml
              </button>
            </div>
            <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
              ≈ {currentGrams}g / ml total
            </span>
          </div>

          {inputMode === "servings" ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {["0.5", "1", "1.5", "2"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onServingsChange(preset)}
                  className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                    servings === preset
                      ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                      : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]"
                  }`}
                >
                  {preset}×
                </button>
              ))}
              <input
                type="number"
                step="0.25"
                min="0.1"
                inputMode="decimal"
                aria-label="Custom servings multiplier"
                value={servings}
                onChange={(e) => onServingsChange(e.target.value)}
                className="w-20 rounded-lg border border-white/[0.09] bg-black/45 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {[50, 100, 150, 200, 250].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onServingsChange(String(Math.round((g / servingGrams) * 100) / 100))}
                  className={`rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
                    Math.abs(currentGrams - g) <= 2
                      ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                      : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]"
                  }`}
                >
                  {g}g
                </button>
              ))}
              <input
                type="number"
                inputMode="numeric"
                min="5"
                aria-label="Custom weight in grams"
                value={currentGrams}
                onChange={(e) => {
                  const g = Math.max(1, parseFloat(e.target.value) || 1);
                  onServingsChange(String(Math.round((g / servingGrams) * 100) / 100));
                }}
                className="w-20 rounded-lg border border-white/[0.09] bg-black/45 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
          )}
        </div>
      )}

      {/* Serving vs Per 100g Toggle + Macro Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-500">
            Nutrition Breakdown
          </p>
          <div className="flex rounded-lg border border-white/[0.08] bg-black/40 p-0.5 text-[10.5px]">
            <button
              type="button"
              onClick={() => setViewMode("serving")}
              className={`rounded-md px-2 py-0.5 ${
                viewMode === "serving" ? "bg-white/[0.14] text-zinc-50" : "text-zinc-500"
              }`}
            >
              This portion
            </button>
            <button
              type="button"
              onClick={() => setViewMode("100g")}
              className={`rounded-md px-2 py-0.5 ${
                viewMode === "100g" ? "bg-white/[0.14] text-zinc-50" : "text-zinc-500"
              }`}
            >
              Per 100g
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 rounded-xl bg-black/35 p-3 border border-white/[0.06] text-center">
          <div>
            <p className="font-mono text-lg font-semibold text-zinc-50 tabular-nums">
              {Math.round(displayMacros.kcal)}
            </p>
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">kcal</p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-emerald-400 tabular-nums">
              {displayMacros.protein}g
            </p>
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">
              Protein · {pPct}%
            </p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-sky-400 tabular-nums">
              {displayMacros.carbs}g
            </p>
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">
              Carbs · {cPct}%
            </p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-amber-400 tabular-nums">
              {displayMacros.fat}g
            </p>
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">
              Fat · {fPct}%
            </p>
          </div>
        </div>

        {/* Stacked Macro Energy Bar */}
        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div className="bg-emerald-400 transition-all" style={{ width: `${pPct}%` }} />
          <div className="bg-sky-400 transition-all" style={{ width: `${cPct}%` }} />
          <div className="bg-amber-400 transition-all" style={{ width: `${fPct}%` }} />
        </div>

        {/* Extra Nutrient Pills (Fibre, Sugar, Sat Fat, Salt, Caffeine) */}
        {(displayMacros.fiber !== undefined ||
          displayMacros.caffeineMg !== undefined ||
          extraSugars !== undefined ||
          extraSatFat !== undefined ||
          extraSalt !== undefined ||
          kcalPer25P !== null) && (
          <div className="flex flex-wrap gap-1.5 text-[10.5px] font-mono">
            {displayMacros.fiber !== undefined && (
              <span className="rounded-lg border border-violet-500/25 bg-violet-500/10 px-2 py-1 text-violet-200">
                Fibre {displayMacros.fiber}g
              </span>
            )}
            {extraSugars !== undefined && (
              <span className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-zinc-300">
                Sugar {extraSugars}g
              </span>
            )}
            {extraSatFat !== undefined && (
              <span className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-zinc-300">
                Sat Fat {extraSatFat}g
              </span>
            )}
            {extraSalt !== undefined && (
              <span className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-zinc-300">
                Salt {extraSalt}g
              </span>
            )}
            {displayMacros.caffeineMg !== undefined && displayMacros.caffeineMg > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-amber-200">
                <Zap className="h-3 w-3" aria-hidden="true" />
                {displayMacros.caffeineMg}mg caffeine
              </span>
            )}
            {kcalPer25P !== null && (
              <span className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-2 py-1 text-zinc-400">
                {kcalPer25P} kcal per 25g P
              </span>
            )}
          </div>
        )}
      </div>

      {/* UK FSA Traffic Light Label (Per 100g) */}
      {hasTrafficLights && (
        <div className="space-y-1.5">
          <p className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-zinc-500">
            UK Traffic Lights (per 100g)
          </p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(
              [
                { key: "fat", label: "Fat", val: basePer100.fat },
                basePer100.saturatedFat !== undefined
                  ? { key: "saturatedFat", label: "Saturates", val: basePer100.saturatedFat }
                  : null,
                basePer100.sugars !== undefined
                  ? { key: "sugars", label: "Sugars", val: basePer100.sugars }
                  : null,
                basePer100.salt !== undefined
                  ? { key: "salt", label: "Salt", val: basePer100.salt }
                  : null,
              ].filter(Boolean) as Array<{
                key: "fat" | "saturatedFat" | "sugars" | "salt";
                label: string;
                val: number;
              }>
            ).map((item) => {
              const st = TRAFFIC_STYLE[getTrafficLevel(item.key, item.val)];
              return (
                <div
                  key={item.key}
                  className={`rounded-xl border px-2.5 py-2 text-center ${st.badge}`}
                >
                  <p className="flex items-center justify-center gap-1 text-[10px] font-medium opacity-85">
                    <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} aria-hidden="true" />
                    {item.label}
                  </p>
                  <p className="font-mono text-xs font-bold tabular-nums mt-0.5">
                    {item.val}g
                  </p>
                  <p className="text-[9.5px] uppercase tracking-wider opacity-75">
                    {st.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Daily Budget Impact Preview */}
      {dailyTargets && remainingKcal !== undefined && remainingProtein !== undefined && (
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5 space-y-1 text-xs">
          {(() => {
            const afterKcal = Math.round(remainingKcal - portionTotals.kcal);
            const afterP = Math.round(remainingProtein - portionTotals.protein);
            const kcalShare =
              dailyTargets.kcal > 0
                ? Math.round((portionTotals.kcal / dailyTargets.kcal) * 100)
                : 0;
            const pShare =
              dailyTargets.protein > 0
                ? Math.round((portionTotals.protein / dailyTargets.protein) * 100)
                : 0;
            const totalCaff = Math.round(dailyCaffeineMg + (portionTotals.caffeineMg ?? 0));
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-zinc-300">
                    After adding:{" "}
                    <strong className={afterKcal < 0 ? "text-amber-300" : "text-zinc-50"}>
                      {afterKcal >= 0 ? `${afterKcal} kcal left` : `${Math.abs(afterKcal)} kcal over`}
                    </strong>
                    {" · "}
                    <strong className="text-emerald-300">
                      {afterP >= 0 ? `${afterP}g P left` : "Protein hit!"}
                    </strong>
                  </span>
                  <span className="font-mono text-[10.5px] text-zinc-500">
                    {kcalShare}% kcal · {pShare}% P
                  </span>
                </div>
                {totalCaff > 400 && (portionTotals.caffeineMg ?? 0) > 0 && (
                  <p className="text-[11px] text-amber-300">
                    Heads up: this takes today&apos;s caffeine to {totalCaff}mg (above the 400mg daily guideline).
                  </p>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* Curated Note */}
      {food.notes && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2 text-xs text-emerald-100/90">
          <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-emerald-400" aria-hidden="true" />
          <p>{food.notes}</p>
        </div>
      )}

      {/* Allergens & Dietary Labels */}
      {(food.allergens?.length || food.labels?.length) && (
        <div className="space-y-2">
          {food.allergens && food.allergens.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-rose-300 mr-0.5">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                Allergens:
              </span>
              {food.allergens.map((a) => (
                <span
                  key={a}
                  className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-200"
                >
                  {a}
                </span>
              ))}
            </div>
          )}
          {food.labels && food.labels.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {food.labels.map((l) => (
                <span
                  key={l}
                  className="rounded-full border border-white/[0.09] bg-white/[0.03] px-2 py-0.5 text-[10px] text-zinc-300"
                >
                  {l}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Ingredients & Live Detail Loader */}
      {(loadingDetails || food.ingredientsText) && (
        <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3 space-y-1.5">
          <button
            type="button"
            onClick={() => setShowIngredients((v) => !v)}
            className="flex w-full items-center justify-between text-left text-[11px] font-semibold text-zinc-200"
          >
            <span className="flex items-center gap-1.5">
              Ingredients &amp; Label Details
              {loadingDetails && (
                <Loader2 className="h-3 w-3 animate-spin text-emerald-400" aria-hidden="true" />
              )}
            </span>
            {showIngredients ? (
              <ChevronUp className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
            )}
          </button>
          {showIngredients && (
            <p className="text-[11px] leading-relaxed text-zinc-400">
              {food.ingredientsText || "Loading full ingredients & UK traffic lights..."}
            </p>
          )}
        </div>
      )}

      {/* Action button slot (Add to slot / Save edits) */}
      {children}

      {/* Stores & Verified Link */}
      {(food.stores || offProductUrl) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[10.5px] text-zinc-500">
          {food.stores ? (
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              {food.stores}
            </span>
          ) : (
            <span />
          )}
          {offProductUrl && (
            <a
              href={offProductUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-emerald-400/90 hover:text-emerald-300"
            >
              Open Food Facts UK
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
