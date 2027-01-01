"use client";

import React, { useMemo, useState } from "react";
import { Check, Plus, Trash2, UtensilsCrossed } from "lucide-react";
import { createId } from "@/lib/storage";
import { FoodItem, MacroValues, MealSlot, SavedRecipe } from "@/lib/types";
import { UK_REFERENCE_FOODS } from "@/lib/uk-foods";
import { ModalDialog } from "./ui";

interface RecipeBuilderModalProps {
  open: boolean;
  onClose: () => void;
  customFoods: FoodItem[];
  onSaveRecipe: (recipe: SavedRecipe) => void;
}

export function RecipeBuilderModal({
  open,
  onClose,
  customFoods,
  onSaveRecipe,
}: RecipeBuilderModalProps) {
  const [name, setName] = useState("");
  const [servings, setServings] = useState("4");
  const [slot, setSlot] = useState<MealSlot>("dinner");
  const [ingredients, setIngredients] = useState<
    Array<{ id: string; name: string; macros: MacroValues }>
  >([]);
  const [ingQuery, setIngQuery] = useState("");
  const [mName, setMName] = useState("");
  const [mKcal, setMKcal] = useState("");
  const [mP, setMP] = useState("");
  const [mC, setMC] = useState("");
  const [mF, setMF] = useState("");
  const [mFiber, setMFiber] = useState("");

  const searchMatches = useMemo(() => {
    const q = ingQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return [...customFoods, ...UK_REFERENCE_FOODS]
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          (f.brand ?? "").toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [ingQuery, customFoods]);

  const totalMacros = useMemo<MacroValues>(
    () =>
      ingredients.reduce<MacroValues>(
        (acc, it) => ({
          kcal: acc.kcal + it.macros.kcal,
          protein: acc.protein + it.macros.protein,
          carbs: acc.carbs + it.macros.carbs,
          fat: acc.fat + it.macros.fat,
          fiber: Math.round(((acc.fiber ?? 0) + (it.macros.fiber ?? 0)) * 10) / 10,
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
      ),
    [ingredients]
  );

  const servCount = Math.max(1, Math.round(Number(servings) || 1));
  const perServing: MacroValues = {
    kcal: Math.round(totalMacros.kcal / servCount),
    protein: Math.round(totalMacros.protein / servCount),
    carbs: Math.round(totalMacros.carbs / servCount),
    fat: Math.round(totalMacros.fat / servCount),
    fiber: Math.round(((totalMacros.fiber ?? 0) / servCount) * 10) / 10,
  };

  function addManualIngredient() {
    if (!mName.trim() || !Number(mKcal)) return;
    setIngredients((prev) => [
      ...prev,
      {
        id: createId("ri"),
        name: mName.trim(),
        macros: {
          kcal: Math.max(0, Math.round(Number(mKcal) || 0)),
          protein: Math.max(0, Math.round(Number(mP) || 0)),
          carbs: Math.max(0, Math.round(Number(mC) || 0)),
          fat: Math.max(0, Math.round(Number(mF) || 0)),
          fiber: mFiber ? Math.max(0, Number(mFiber) || 0) : undefined,
        },
      },
    ]);
    setMName("");
    setMKcal("");
    setMP("");
    setMC("");
    setMF("");
    setMFiber("");
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || ingredients.length === 0) return;
    onSaveRecipe({
      id: createId("rcp"),
      name: name.trim(),
      servings: servCount,
      slot,
      ingredients,
      totalMacros,
    });
    setName("");
    setServings("4");
    setIngredients([]);
    setIngQuery("");
    onClose();
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="recipe-builder-title"
      title="Recipe Builder"
      subtitle="Build a batch once (e.g. 4 tubs of chilli), then log 1 serving in 1 tap"
      maxWidthClass="max-w-lg"
      fullMobile
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label htmlFor="rcp-name" className="mb-1 block text-xs text-zinc-400">
              Recipe name
            </label>
            <input
              id="rcp-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="High-Protein Beef Chilli"
              className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="rcp-servings" className="mb-1 block text-xs text-zinc-400">
              Tubs / servings
            </label>
            <input
              id="rcp-servings"
              type="text"
              inputMode="numeric"
              value={servings}
              onChange={(e) => setServings(e.target.value.replace(/[^\d]/g, "").slice(0, 2))}
              className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 font-mono text-sm text-zinc-100"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="rcp-slot" className="mb-1 block text-xs text-zinc-400">
              Default slot
            </label>
            <select
              id="rcp-slot"
              value={slot}
              onChange={(e) => setSlot(e.target.value as MealSlot)}
              className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-2.5 py-2 text-xs text-zinc-100"
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
              <option value="snack">Snack</option>
            </select>
          </div>
        </div>

        {/* Search quick ingredient */}
        <div className="surface-card rounded-2xl p-3.5 space-y-2.5">
          <p className="text-xs font-semibold text-zinc-200">Add ingredient from UK list</p>
          <input
            type="search"
            value={ingQuery}
            onChange={(e) => setIngQuery(e.target.value)}
            placeholder="Search oats, rice, chicken, beans..."
            className="w-full rounded-xl border border-white/[0.09] bg-black/45 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
          />
          {searchMatches.length > 0 && (
            <ul className="space-y-1">
              {searchMatches.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setIngredients((prev) => [
                        ...prev,
                        {
                          id: createId("ri"),
                          name: f.brand ? `${f.brand} ${f.name}` : f.name,
                          macros: f.macros,
                        },
                      ]);
                      setIngQuery("");
                    }}
                    className="flex w-full items-center justify-between rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-left text-xs text-zinc-200 hover:bg-emerald-500/15"
                  >
                    <span className="truncate">{f.brand ? `${f.brand} · ` : ""}{f.name}</span>
                    <span className="font-mono text-[10.5px] text-zinc-400 shrink-0 ml-2">
                      {Math.round(f.macros.kcal)} kcal · +
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-white/[0.06] pt-2.5 space-y-2">
            <p className="text-[11px] text-zinc-400">Or add custom ingredient</p>
            <input
              type="text"
              value={mName}
              onChange={(e) => setMName(e.target.value)}
              placeholder="e.g. 500g 5% beef mince"
              className="w-full rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-xs text-zinc-100"
            />
            <div className="grid grid-cols-5 gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                value={mKcal}
                onChange={(e) => setMKcal(e.target.value.replace(/[^\d]/g, ""))}
                placeholder="kcal"
                className="rounded-lg border border-white/[0.08] bg-black/40 px-2 py-1.5 font-mono text-[11px] text-zinc-100"
              />
              <input
                type="text"
                inputMode="decimal"
                value={mP}
                onChange={(e) => setMP(e.target.value.replace(/[^\d.]/g, ""))}
                placeholder="P"
                className="rounded-lg border border-white/[0.08] bg-black/40 px-2 py-1.5 font-mono text-[11px] text-zinc-100"
              />
              <input
                type="text"
                inputMode="decimal"
                value={mC}
                onChange={(e) => setMC(e.target.value.replace(/[^\d.]/g, ""))}
                placeholder="C"
                className="rounded-lg border border-white/[0.08] bg-black/40 px-2 py-1.5 font-mono text-[11px] text-zinc-100"
              />
              <input
                type="text"
                inputMode="decimal"
                value={mF}
                onChange={(e) => setMF(e.target.value.replace(/[^\d.]/g, ""))}
                placeholder="F"
                className="rounded-lg border border-white/[0.08] bg-black/40 px-2 py-1.5 font-mono text-[11px] text-zinc-100"
              />
              <input
                type="text"
                inputMode="decimal"
                value={mFiber}
                onChange={(e) => setMFiber(e.target.value.replace(/[^\d.]/g, ""))}
                placeholder="Fib"
                className="rounded-lg border border-white/[0.08] bg-black/40 px-2 py-1.5 font-mono text-[11px] text-zinc-100"
              />
            </div>
            <button
              type="button"
              onClick={addManualIngredient}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.1]"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              Add ingredient
            </button>
          </div>
        </div>

        {/* Ingredients List */}
        {ingredients.length > 0 && (
          <ul className="space-y-1.5">
            {ingredients.map((it) => (
              <li
                key={it.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs"
              >
                <span className="truncate text-zinc-200">{it.name}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[10.5px] text-zinc-400">
                    {it.macros.kcal} kcal · {it.macros.protein}P
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setIngredients((prev) => prev.filter((x) => x.id !== it.id))
                    }
                    aria-label={`Remove ${it.name}`}
                    className="text-zinc-500 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Per-serving preview */}
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3">
          <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1.5">
            <span className="flex items-center gap-1 font-medium text-emerald-300">
              <UtensilsCrossed className="h-3 w-3" aria-hidden="true" />
              Per serving (1/{servCount} batch)
            </span>
            <span className="font-mono">
              Total: {Math.round(totalMacros.kcal)} kcal
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2 text-center font-mono text-xs">
            <div>
              <p className="font-semibold text-zinc-50">{perServing.kcal}</p>
              <p className="text-[10px] text-zinc-500">kcal</p>
            </div>
            <div>
              <p className="font-semibold text-emerald-400">{perServing.protein}g</p>
              <p className="text-[10px] text-zinc-500">P</p>
            </div>
            <div>
              <p className="font-semibold text-sky-400">{perServing.carbs}g</p>
              <p className="text-[10px] text-zinc-500">C</p>
            </div>
            <div>
              <p className="font-semibold text-amber-400">{perServing.fat}g</p>
              <p className="text-[10px] text-zinc-500">F</p>
            </div>
            <div>
              <p className="font-semibold text-violet-300">{perServing.fiber ?? 0}g</p>
              <p className="text-[10px] text-zinc-500">Fib</p>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={!name.trim() || ingredients.length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-45"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          Save Recipe
        </button>
      </form>
    </ModalDialog>
  );
}
