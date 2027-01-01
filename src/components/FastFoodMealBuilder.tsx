"use client";

import React, { useMemo, useState } from "react";
import { Check, CupSoda, UtensilsCrossed, Zap } from "lucide-react";
import { createId } from "@/lib/storage";
import {
  ChainMealConfig,
  combineMacros,
  scaleOptionMacros,
} from "@/lib/uk-meals";
import { FoodItem, MealLogEntry, MealSlot } from "@/lib/types";

interface FastFoodMealBuilderProps {
  food: FoodItem;
  config: ChainMealConfig;
  slot: MealSlot;
  dateStr: string;
  remainingKcal?: number;
  remainingProtein?: number;
  dailyCaffeineMg?: number;
  onLogEntries: (entries: MealLogEntry[]) => void;
}

export function FastFoodMealBuilder({
  food,
  config,
  slot,
  dateStr,
  remainingKcal,
  remainingProtein,
  dailyCaffeineMg = 0,
  onLogEntries,
}: FastFoodMealBuilderProps) {
  const [sizeId, setSizeId] = useState(config.sizes[0]?.id ?? "reg");
  const [sideId, setSideId] = useState(config.sides[0]?.id ?? "none");
  const [side2Id, setSide2Id] = useState<string>("none");
  const [drinkId, setDrinkId] = useState(config.drinks[0]?.id ?? "coke-zero");
  const [dipId, setDipId] = useState(config.dips[0]?.id ?? "none");
  const [logSeparately, setLogSeparately] = useState(false);

  const size = config.sizes.find((s) => s.id === sizeId) ?? config.sizes[0];
  const side = config.sides.find((s) => s.id === sideId);
  const side2 =
    config.allowSecondSide && side2Id !== "none"
      ? config.sides.find((s) => s.id === side2Id)
      : undefined;
  const drink = config.drinks.find((d) => d.id === drinkId);
  const dip = config.dips.find((d) => d.id === dipId);

  const scaledSide = side ? scaleOptionMacros(side.macros, size.sideMult) : null;
  const scaledSide2 = side2 ? scaleOptionMacros(side2.macros, size.sideMult) : null;
  const scaledDrink = drink ? scaleOptionMacros(drink.macros, size.drinkMult) : null;

  const totals = useMemo(() => {
    const list = [food.macros];
    if (scaledSide && side && side.macros.kcal > 0) list.push(scaledSide);
    if (scaledSide2 && side2 && side2.macros.kcal > 0) list.push(scaledSide2);
    if (scaledDrink && drink) list.push(scaledDrink);
    if (dip && dip.id !== "none") list.push(dip.macros);
    return combineMacros(list);
  }, [food.macros, scaledSide, scaledSide2, scaledDrink, side, side2, drink, dip]);

  function handleAddMeal() {
    const now = new Date().toISOString();
    if (logSeparately) {
      const entries: MealLogEntry[] = [
        {
          id: createId("meal"),
          date: dateStr,
          slot,
          name: food.name,
          brand: food.brand,
          source: food.source,
          servings: 1,
          servingLabel: food.servingLabel,
          macros: food.macros,
          loggedAt: now,
          foodId: food.id,
        },
      ];
      if (side && scaledSide && side.id !== "no-side") {
        entries.push({
          id: createId("meal"),
          date: dateStr,
          slot,
          name: `${side.name} (${size.label})`,
          brand: food.brand,
          source: "uk_reference",
          servings: 1,
          servingLabel: side.servingLabel ?? size.label,
          macros: scaledSide,
          loggedAt: now,
        });
      }
      if (side2 && scaledSide2) {
        entries.push({
          id: createId("meal"),
          date: dateStr,
          slot,
          name: `${side2.name} (${size.label})`,
          brand: food.brand,
          source: "uk_reference",
          servings: 1,
          servingLabel: side2.servingLabel ?? size.label,
          macros: scaledSide2,
          loggedAt: now,
        });
      }
      if (drink && scaledDrink) {
        entries.push({
          id: createId("meal"),
          date: dateStr,
          slot: "drinks",
          name: `${drink.name} (${size.label})`,
          brand: food.brand,
          source: "uk_reference",
          servings: 1,
          servingLabel: drink.servingLabel ?? size.label,
          macros: scaledDrink,
          loggedAt: now,
        });
      }
      if (dip && dip.id !== "none") {
        entries.push({
          id: createId("meal"),
          date: dateStr,
          slot,
          name: dip.name,
          brand: food.brand,
          source: "uk_reference",
          servings: 1,
          servingLabel: "1 dip / extra",
          macros: dip.macros,
          loggedAt: now,
        });
      }
      onLogEntries(entries);
      return;
    }

    const parts = [
      food.name,
      side && side.id !== "no-side" ? `${size.label} ${side.name}` : null,
      side2 ? `${size.label} ${side2.name}` : null,
      drink ? drink.name : null,
      dip && dip.id !== "none" ? dip.name : null,
    ].filter(Boolean);

    onLogEntries([
      {
        id: createId("meal"),
        date: dateStr,
        slot,
        name: `${food.name} Meal (${size.label})`,
        brand: food.brand,
        source: "uk_reference",
        servings: 1,
        servingLabel: parts.slice(1).join(" + ") || food.servingLabel,
        macros: totals,
        loggedAt: now,
        foodId: food.id,
        notes: parts.join(" · "),
      },
    ]);
  }

  const afterKcal =
    remainingKcal !== undefined ? Math.round(remainingKcal - totals.kcal) : null;
  const afterP =
    remainingProtein !== undefined ? Math.round(remainingProtein - totals.protein) : null;
  const totalCaff = Math.round(dailyCaffeineMg + (totals.caffeineMg ?? 0));

  return (
    <div className="surface-card rounded-2xl p-4 space-y-4 border-emerald-500/20">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-50">
            <UtensilsCrossed className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Build your {config.chain} meal
          </h3>
          <p className="text-[11px] text-zinc-400">
            Includes {food.name} ({Math.round(food.macros.kcal)} kcal)
          </p>
        </div>

        {config.sizes.length > 1 && (
          <div className="flex rounded-lg border border-white/[0.1] bg-black/45 p-0.5 text-[11px]">
            {config.sizes.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSizeId(s.id)}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  sizeId === s.id ? "bg-emerald-500 text-zinc-950" : "text-zinc-400"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Side Picker */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-zinc-300">
          {config.allowSecondSide ? "Side 1" : "Choose side"}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {config.sides.map((opt) => {
            const sc = scaleOptionMacros(opt.macros, size.sideMult);
            const active = sideId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSideId(opt.id)}
                className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "border-emerald-500/55 bg-emerald-500/15 text-emerald-200"
                    : "border-white/[0.08] bg-black/35 text-zinc-300 hover:border-white/[0.18]"
                }`}
              >
                {opt.name}
                {sc.kcal > 0 && (
                  <span className="ml-1 font-mono text-[10px] opacity-75">
                    +{sc.kcal}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional 2nd Side (Nando's UK classic!) */}
      {config.allowSecondSide && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-zinc-300">Side 2 (optional)</p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSide2Id("none")}
              className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-medium ${
                side2Id === "none"
                  ? "border-emerald-500/55 bg-emerald-500/15 text-emerald-200"
                  : "border-white/[0.08] bg-black/35 text-zinc-300"
              }`}
            >
              No 2nd side
            </button>
            {config.sides.map((opt) => {
              const sc = scaleOptionMacros(opt.macros, size.sideMult);
              const active = side2Id === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSide2Id(opt.id)}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-medium ${
                    active
                      ? "border-emerald-500/55 bg-emerald-500/15 text-emerald-200"
                      : "border-white/[0.08] bg-black/35 text-zinc-300"
                  }`}
                >
                  {opt.name}
                  <span className="ml-1 font-mono text-[10px] opacity-75">+{sc.kcal}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Drink Picker */}
      <div className="space-y-1.5">
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
          <CupSoda className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          Choose drink
        </p>
        <div className="flex flex-wrap gap-1.5">
          {config.drinks.map((opt) => {
            const sc = scaleOptionMacros(opt.macros, size.drinkMult);
            const active = drinkId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDrinkId(opt.id)}
                className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "border-sky-400/55 bg-sky-500/15 text-sky-100"
                    : "border-white/[0.08] bg-black/35 text-zinc-300 hover:border-white/[0.18]"
                }`}
              >
                {opt.name}
                <span className="ml-1 font-mono text-[10px] opacity-75">
                  {sc.kcal === 0 ? "0" : `+${sc.kcal}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dip / Sauce / Extra Picker */}
      {config.dips.length > 1 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-zinc-300">Sauce / dip / extra</p>
          <div className="flex flex-wrap gap-1.5">
            {config.dips.map((opt) => {
              const active = dipId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDipId(opt.id)}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-medium ${
                    active
                      ? "border-amber-400/55 bg-amber-500/15 text-amber-100"
                      : "border-white/[0.08] bg-black/35 text-zinc-300"
                  }`}
                >
                  {opt.name}
                  {opt.macros.kcal > 0 && (
                    <span className="ml-1 font-mono text-[10px] opacity-75">
                      +{opt.macros.kcal}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Combined Meal Totals */}
      <div className="rounded-xl border border-white/[0.08] bg-black/45 p-3 space-y-2">
        <div className="grid grid-cols-4 gap-2 text-center font-mono">
          <div>
            <p className="text-lg font-semibold text-zinc-50 tabular-nums">{totals.kcal}</p>
            <p className="text-[10px] font-sans uppercase text-zinc-500">kcal</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-emerald-400 tabular-nums">{totals.protein}g</p>
            <p className="text-[10px] font-sans uppercase text-zinc-500">Protein</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-sky-400 tabular-nums">{totals.carbs}g</p>
            <p className="text-[10px] font-sans uppercase text-zinc-500">Carbs</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-amber-400 tabular-nums">{totals.fat}g</p>
            <p className="text-[10px] font-sans uppercase text-zinc-500">Fat</p>
          </div>
        </div>

        {(totals.caffeineMg || afterKcal !== null) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[11px]">
            {afterKcal !== null && afterP !== null ? (
              <span className="text-zinc-300">
                After adding:{" "}
                <strong className={afterKcal < 0 ? "text-amber-300" : "text-zinc-50"}>
                  {afterKcal >= 0 ? `${afterKcal} kcal left` : `${Math.abs(afterKcal)} kcal over`}
                </strong>{" "}
                · <strong className="text-emerald-300">{afterP >= 0 ? `${afterP}g P left` : "Protein hit!"}</strong>
              </span>
            ) : (
              <span />
            )}
            {totals.caffeineMg && totals.caffeineMg > 0 && (
              <span
                className={`inline-flex items-center gap-1 font-mono text-[10.5px] ${
                  totalCaff > 400 ? "text-amber-300" : "text-zinc-400"
                }`}
              >
                <Zap className="h-3 w-3 text-amber-400" aria-hidden="true" />
                {totals.caffeineMg}mg caff
              </span>
            )}
          </div>
        )}
      </div>

      {/* Log mode toggle + Add button */}
      <label className="flex items-center gap-2 text-[11.5px] text-zinc-400 cursor-pointer">
        <input
          type="checkbox"
          checked={logSeparately}
          onChange={(e) => setLogSeparately(e.target.checked)}
          className="h-4 w-4 accent-emerald-500"
        />
        Log burger, side &amp; drink as separate diary rows (drink goes under Drinks)
      </label>

      <button
        type="button"
        onClick={handleAddMeal}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
      >
        <Check className="h-4 w-4" aria-hidden="true" />
        Add {food.name} Meal ({size.label}) to {slot}
      </button>
    </div>
  );
}
