"use client";

import React, { useState } from "react";
import {
  BookmarkPlus,
  Camera,
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Copy,
  Droplets,
  Mic,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  ScanBarcode,
  Search,
  Star,
  Trash2,
  Zap,
} from "lucide-react";
import {
  addDays,
  formatShortDate,
  getTargetsForDate,
  scaleMacros,
  sumMacros,
  toIsoDate,
} from "@/lib/nutrition";
import { createId } from "@/lib/storage";
import {
  FoodItem,
  MealLogEntry,
  MealSlot,
  SavedMealCombo,
  UserData,
} from "@/lib/types";
import { UK_REFERENCE_FOODS } from "@/lib/uk-foods";
import { BrandAvatar } from "./BrandAvatar";
import { ProductDetailPanel } from "./ProductDetailPanel";
import { ModalDialog, SourceBadge } from "./ui";

interface NutritionViewProps {
  user: UserData;
  onOpenSpotlight: (
    mode: "search" | "barcode" | "photo" | "voice" | "custom",
    slot: MealSlot | undefined,
    dateStr: string
  ) => void;
  onQuickLogFood: (entry: MealLogEntry) => void;
  onUpdateMeal: (meal: MealLogEntry) => void;
  onDeleteMeal: (mealId: string) => void;
  onSaveCombo: (combo: SavedMealCombo) => void;
  onDeleteCombo: (comboId: string) => void;
  onOpenRecipeBuilder: () => void;
  onDeleteRecipe: (recipeId: string) => void;
  onToggleFavorite?: (foodId: string) => void;
  onCopyMeals: (entries: MealLogEntry[]) => void;
  onChangeWater: (dateStr: string, deltaMl: number) => void;
  onResetWater: (dateStr: string) => void;
}

const SLOTS: Array<{ key: MealSlot; label: string }> = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "snack", label: "Snacks" },
  { key: "drinks", label: "Drinks" },
];

const QUICK_DRINK_IDS = [
  "uk-coke-zero",
  "uk-monster-ultra",
  "uk-costa-flat-white",
  "uk-starbucks-protein-box",
  "uk-clear-whey",
  "uk-lucozade-sport",
];

export function NutritionView({
  user,
  onOpenSpotlight,
  onQuickLogFood,
  onUpdateMeal,
  onDeleteMeal,
  onSaveCombo,
  onDeleteCombo,
  onOpenRecipeBuilder,
  onDeleteRecipe,
  onToggleFavorite,
  onCopyMeals,
  onChangeWater,
  onResetWater,
}: NutritionViewProps) {
  const today = toIsoDate();
  const [selectedDate, setSelectedDate] = useState(today);
  const [editingMeal, setEditingMeal] = useState<MealLogEntry | null>(null);
  const [editingDetail, setEditingDetail] = useState<FoodItem | null>(null);
  const [editingLoadingDetail, setEditingLoadingDetail] = useState(false);
  const [editServings, setEditServings] = useState("1");
  const [editSlot, setEditSlot] = useState<MealSlot>("lunch");
  const [comboDraftSlot, setComboDraftSlot] = useState<MealSlot | null>(null);
  const [comboName, setComboName] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const yesterdayDate = addDays(selectedDate, -1);
  const yesterdayMeals = user.meals.filter((m) => m.date === yesterdayDate);
  const meals = user.meals.filter((m) => m.date === selectedDate);
  const savedCombos = user.savedCombos ?? [];
  const savedRecipes = user.savedRecipes ?? [];
  const tomorrow = addDays(today, 1);

  function openMealDetail(m: MealLogEntry) {
    setEditingMeal(m);
    setEditServings(String(m.servings));
    setEditSlot(m.slot);
    const matched = m.foodId ? allFoods.find((f) => f.id === m.foodId) : undefined;
    const baseServ = Math.max(0.1, m.servings || 1);
    const fallbackItem: FoodItem = matched ?? {
      id: m.foodId ?? m.id,
      name: m.name,
      brand: m.brand,
      category: m.slot === "drinks" ? "supermarket" : "meal",
      source: m.source,
      servingLabel: m.servingLabel,
      servingGrams: 100,
      macros: scaleMacros(m.macros, 1 / baseServ),
      imageUrl: m.photoDataUrl || m.imageUrl,
      notes: m.notes,
    };
    setEditingDetail(fallbackItem);
    const barcode = fallbackItem.barcode ?? (m.foodId?.startsWith("off_") ? m.foodId.slice(4) : undefined);
    if (barcode && !fallbackItem.ingredientsText) {
      setEditingLoadingDetail(true);
      fetch(`/api/foods/search?barcode=${encodeURIComponent(barcode)}`)
        .then((r) => r.json())
        .then((json: { items?: FoodItem[] }) => {
          const full = json.items?.[0];
          if (full) {
            setEditingDetail((prev) => (prev ? { ...prev, ...full } : prev));
          }
        })
        .catch(() => undefined)
        .finally(() => setEditingLoadingDetail(false));
    } else {
      setEditingLoadingDetail(false);
    }
  }

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 1800);
  }
  const consumed = sumMacros(meals);
  const { targets, isTrainingDay } = getTargetsForDate(
    user.profile,
    user.plan,
    selectedDate
  );

  const allFoods = [...user.customFoods, ...UK_REFERENCE_FOODS];
  const favorites: FoodItem[] = user.favoriteFoodIds
    .map((id) => allFoods.find((f) => f.id === id))
    .filter((f): f is FoodItem => Boolean(f));
  const quickDrinks: FoodItem[] = QUICK_DRINK_IDS
    .map((id) => allFoods.find((f) => f.id === id))
    .filter((f): f is FoodItem => Boolean(f));

  const waterMl = user.waterByDate[selectedDate] ?? 0;
  const waterGoalMl = user.profile.dailyWaterGoalMl || 2500;
  const waterPct = Math.min(100, Math.round((waterMl / waterGoalMl) * 100));

  function quickReLog(food: FoodItem, forcedSlot?: MealSlot) {
    const slot: MealSlot =
      forcedSlot ??
      (new Date().getHours() < 11
        ? "breakfast"
        : new Date().getHours() < 16
        ? "lunch"
        : "dinner");
    onQuickLogFood({
      id: createId("meal"),
      date: selectedDate,
      slot,
      name: food.name,
      brand: food.brand,
      source: food.source,
      servings: 1,
      servingLabel: food.servingLabel,
      macros: scaleMacros(food.macros, 1),
      imageUrl: food.imageUrl,
      loggedAt: new Date().toISOString(),
      foodId: food.id,
    });
  }

  return (
    <div className="space-y-5 fade-up">
      {/* Visual Food Header Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-food.jpg"
          alt="High protein meal bowl"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="relative bg-gradient-to-r from-[#09090b]/95 via-[#09090b]/80 to-[#09090b]/45 p-5 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-emerald-400">
              {selectedDate === today ? "Today" : formatShortDate(selectedDate)} ·{" "}
              {isTrainingDay ? "Training Day" : "Rest Day"}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
              {Math.max(0, Math.round(targets.kcal - consumed.kcal))} kcal left
            </h1>
            <p className="text-xs text-zinc-300">
              {Math.round(consumed.kcal)} eaten of {targets.kcal} kcal ·{" "}
              <span className="text-emerald-300 font-medium">
                {Math.max(0, Math.round(targets.protein - consumed.protein))}g protein to go
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedDate === today && meals.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onCopyMeals(
                    meals.map((m) => ({
                      ...m,
                      id: createId("meal"),
                      date: tomorrow,
                      loggedAt: new Date().toISOString(),
                    }))
                  );
                  setSelectedDate(tomorrow);
                  flash("Copied today's plan to tomorrow");
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-white/[0.12] bg-black/50 px-2.5 py-2 text-[11px] font-medium text-zinc-200 backdrop-blur hover:bg-black/70"
              >
                <Copy className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                Copy to Tomorrow
              </button>
            )}
            <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.12] bg-black/50 p-1 backdrop-blur">
              <button
                type="button"
                aria-label="Previous day"
                onClick={() => setSelectedDate((d) => addDays(d, -1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/[0.1]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[96px] text-center font-mono text-xs font-medium text-zinc-100">
                {selectedDate === today
                  ? "Today"
                  : selectedDate === tomorrow
                  ? "Tomorrow"
                  : formatShortDate(selectedDate)}
              </span>
              <button
                type="button"
                aria-label="Next day"
                onClick={() => setSelectedDate((d) => addDays(d, 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/[0.1]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Spotlight Search + Voice + Barcode + Camera */}
      <div className="grid gap-2 sm:grid-cols-12">
        <button
          type="button"
          onClick={() => onOpenSpotlight("search", undefined, selectedDate)}
          className="surface-card sm:col-span-6 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-left text-sm text-zinc-400 transition-colors hover:border-white/[0.16] hover:text-zinc-200"
        >
          <Search className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span className="truncate">What did you eat or drink?</span>
        </button>
        <div className="grid grid-cols-3 gap-2 sm:col-span-6">
          <button
            type="button"
            onClick={() => onOpenSpotlight("voice", undefined, selectedDate)}
            className="surface-card flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-medium text-zinc-200 hover:border-white/[0.16] hover:bg-elevated"
          >
            <Mic className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Voice
          </button>
          <button
            type="button"
            onClick={() => onOpenSpotlight("barcode", undefined, selectedDate)}
            className="surface-card flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-medium text-zinc-200 hover:border-white/[0.16] hover:bg-elevated"
          >
            <ScanBarcode className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Barcode
          </button>
          <button
            type="button"
            onClick={() => onOpenSpotlight("photo", undefined, selectedDate)}
            className="surface-card flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-medium text-zinc-200 hover:border-white/[0.16] hover:bg-elevated"
          >
            <Camera className="h-4 w-4 text-amber-400" aria-hidden="true" />
            Photo
          </button>
        </div>
      </div>

      {/* Macro Summary Strip with hairline progress bars + Fibre & Caffeine */}
      <section className="surface-card rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: `Calories ${isTrainingDay ? "· Train" : "· Rest"}`, val: consumed.kcal, target: targets.kcal, unit: "", text: "text-zinc-300", bar: "bg-zinc-200" },
            { label: "Protein", val: consumed.protein, target: targets.protein, unit: "g", text: "text-emerald-400", bar: "bg-emerald-400" },
            { label: "Carbs", val: consumed.carbs, target: targets.carbs, unit: "g", text: "text-sky-400", bar: "bg-sky-400" },
            { label: "Fat", val: consumed.fat, target: targets.fat, unit: "g", text: "text-amber-400", bar: "bg-amber-400" },
          ].map((item) => {
            const pct = item.target > 0 ? Math.min(100, Math.round((item.val / item.target) * 100)) : 0;
            return (
              <div key={item.label} className="space-y-1.5">
                <p className={`text-[11px] font-medium uppercase tracking-[0.08em] ${item.text}`}>
                  {item.label}
                </p>
                <p className="font-mono text-lg font-semibold text-zinc-50 tabular-nums leading-none">
                  {Math.round(item.val)}
                  {item.unit}{" "}
                  <span className="text-[11px] font-normal text-zinc-500">
                    / {item.target}
                    {item.unit}
                  </span>
                </p>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${item.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] font-mono text-zinc-400">
          <span>
            Fibre:{" "}
            <strong className="text-violet-300">
              {Math.round((consumed.fiber ?? 0) * 10) / 10}g
            </strong>{" "}
            <span className="text-zinc-500">/ 30g goal</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Zap className="h-3 w-3 text-amber-400" aria-hidden="true" />
            Caffeine:{" "}
            <strong className={Math.round(consumed.caffeineMg ?? 0) > 400 ? "text-rose-300" : "text-amber-300"}>
              {Math.round(consumed.caffeineMg ?? 0)}mg
            </strong>{" "}
            <span className="text-zinc-500">/ 400mg max</span>
          </span>
        </div>
      </section>

      {/* Meal-Prep Recipes */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-500">
            <ChefHat className="h-3 w-3 text-emerald-400" aria-hidden="true" />
            Meal-Prep Recipes
          </h2>
          <button
            type="button"
            onClick={onOpenRecipeBuilder}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            New Recipe
          </button>
        </div>
        {savedRecipes.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 px-0.5 scroll-fade-x pr-4">
            {savedRecipes.map((rcp) => {
              const perServ = {
                kcal: Math.round(rcp.totalMacros.kcal / Math.max(1, rcp.servings)),
                protein: Math.round(rcp.totalMacros.protein / Math.max(1, rcp.servings)),
                carbs: Math.round(rcp.totalMacros.carbs / Math.max(1, rcp.servings)),
                fat: Math.round(rcp.totalMacros.fat / Math.max(1, rcp.servings)),
                fiber: rcp.totalMacros.fiber
                  ? Math.round((rcp.totalMacros.fiber / Math.max(1, rcp.servings)) * 10) / 10
                  : undefined,
              };
              return (
                <div
                  key={rcp.id}
                  className="surface-card flex shrink-0 items-center gap-2 rounded-xl px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onQuickLogFood({
                        id: createId("meal"),
                        date: selectedDate,
                        slot: rcp.slot,
                        name: `${rcp.name} (1/${rcp.servings} batch)`,
                        brand: "Recipe",
                        source: "custom",
                        servings: 1,
                        servingLabel: `1 of ${rcp.servings} servings`,
                        macros: perServ,
                        loggedAt: new Date().toISOString(),
                      });
                      flash(`Logged 1 serving of ${rcp.name}`);
                    }}
                    className="text-left"
                  >
                    <p className="text-xs font-semibold text-zinc-100 whitespace-nowrap">
                      {rcp.name}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
                      1/{rcp.servings} batch · {perServ.kcal} kcal ·{" "}
                      <span className="text-emerald-400">{perServ.protein}g P</span>
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRecipe(rcp.id)}
                    aria-label={`Delete recipe ${rcp.name}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved Meal Combos (1-tap full meal log) */}
      {savedCombos.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-500">
            <BookmarkPlus className="h-3 w-3 text-emerald-400" aria-hidden="true" />
            Saved Meal Combos
          </h2>
          <div className="flex gap-2 overflow-x-auto pb-1 px-0.5 scroll-fade-x pr-4">
            {savedCombos.map((combo) => (
              <div
                key={combo.id}
                className="surface-card flex shrink-0 items-center gap-2 rounded-xl px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => {
                    const copies: MealLogEntry[] = combo.items.map((it) => ({
                      id: createId("meal"),
                      date: selectedDate,
                      slot: combo.slot,
                      name: it.name,
                      brand: it.brand,
                      source: it.source,
                      servings: it.servings,
                      servingLabel: it.servingLabel,
                      macros: it.macros,
                      imageUrl: it.imageUrl,
                      loggedAt: new Date().toISOString(),
                    }));
                    onCopyMeals(copies);
                    flash(`Logged ${combo.name}`);
                  }}
                  className="text-left"
                >
                  <p className="text-xs font-semibold text-zinc-100 whitespace-nowrap">
                    {combo.name}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
                    {combo.items.length} items · {Math.round(combo.totalMacros.kcal)} kcal ·{" "}
                    <span className="text-emerald-400">
                      {Math.round(combo.totalMacros.protein)}g P
                    </span>
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCombo(combo.id)}
                  aria-label={`Delete combo ${combo.name}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:text-rose-300"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {toast && (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-300">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          {toast}
        </div>
      )}

      {/* 1-Tap Favourites — strictly foods you starred yourself */}
      {favorites.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-500">
            <Star className="h-3 w-3 text-amber-400" aria-hidden="true" />
            Your Favourites
          </h2>
          <div className="flex gap-2 overflow-x-auto pb-2 px-0.5 scroll-fade-x pr-4">
            {favorites.map((food) => (
              <div
                key={food.id}
                className="surface-card flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 transition-colors hover:border-emerald-500/35 hover:bg-elevated"
              >
                <button
                  type="button"
                  onClick={() => quickReLog(food)}
                  className="flex items-center gap-2.5 text-left"
                >
                  <BrandAvatar
                    brand={food.brand}
                    name={food.name}
                    imageUrl={food.imageUrl}
                    size={34}
                  />
                  <div>
                    <p className="text-xs font-medium text-zinc-100 whitespace-nowrap">
                      {food.brand ? `${food.brand} · ` : ""}
                      {food.name.slice(0, 22)}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-zinc-400 tabular-nums">
                      {Math.round(food.macros.kcal)} kcal ·{" "}
                      <span className="text-emerald-400">{Math.round(food.macros.protein)}g P</span>
                    </p>
                  </div>
                </button>
                {onToggleFavorite && (
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(food.id)}
                    aria-label={`Remove ${food.name} from favourites`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.08] hover:text-amber-300"
                  >
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Dedicated Water & Drinks Hydration Card */}
      <section className="surface-card rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/12 text-sky-400">
              <Droplets className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Water &amp; Drinks</h2>
              <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                <strong className="text-sky-300">{(waterMl / 1000).toFixed(2)}L</strong> /{" "}
                {(waterGoalMl / 1000).toFixed(1)}L water
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={waterMl <= 0}
              onClick={() => onChangeWater(selectedDate, -250)}
              aria-label="Remove 250ml water"
              className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 font-mono text-[11px] text-zinc-200 hover:bg-white/[0.1] disabled:opacity-35"
            >
              <Minus className="h-3 w-3" aria-hidden="true" />
              250ml
            </button>
            <button
              type="button"
              onClick={() => onChangeWater(selectedDate, 250)}
              className="rounded-lg border border-sky-500/25 bg-sky-500/10 px-2.5 py-1.5 font-mono text-[11px] font-medium text-sky-300 hover:bg-sky-500/20"
            >
              +250ml
            </button>
            <button
              type="button"
              onClick={() => onChangeWater(selectedDate, 500)}
              className="rounded-lg border border-sky-500/25 bg-sky-500/10 px-2.5 py-1.5 font-mono text-[11px] font-medium text-sky-300 hover:bg-sky-500/20"
            >
              +500ml
            </button>
            {waterMl > 0 && (
              <button
                type="button"
                onClick={() => onResetWater(selectedDate)}
                aria-label="Reset water for this day"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-sky-400 transition-all duration-500"
            style={{ width: `${waterPct}%` }}
          />
        </div>

        {quickDrinks.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 px-0.5 scroll-fade-x pr-4">
            {quickDrinks.map((drink) => (
              <button
                key={drink.id}
                type="button"
                onClick={() => quickReLog(drink, "drinks")}
                className="flex shrink-0 items-center gap-2 rounded-xl border border-white/[0.07] bg-black/30 px-2.5 py-2 text-left transition-colors hover:border-sky-500/35"
              >
                <BrandAvatar
                  brand={drink.brand}
                  name={drink.name}
                  imageUrl={drink.imageUrl}
                  size={28}
                />
                <div>
                  <p className="text-[11px] font-medium text-zinc-100 whitespace-nowrap">
                    {drink.brand} · {drink.name.slice(0, 14)}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
                    {Math.round(drink.macros.kcal)} kcal
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Meal Slots Diary */}
      <div className="grid gap-4 lg:grid-cols-2">
        {SLOTS.map(({ key, label }) => {
          const items = meals.filter((m) => m.slot === key);
          const slotTotals = sumMacros(items);
          const ySlotItems = yesterdayMeals.filter((m) => m.slot === key);
          return (
            <section key={key} className="surface-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">{label}</h2>
                  <p className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    {Math.round(slotTotals.kcal)} kcal · {Math.round(slotTotals.protein)}P{" "}
                    {Math.round(slotTotals.carbs)}C {Math.round(slotTotals.fat)}F
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {ySlotItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onCopyMeals(
                          ySlotItems.map((m) => ({
                            ...m,
                            id: createId("meal"),
                            date: selectedDate,
                            loggedAt: new Date().toISOString(),
                          }))
                        );
                        flash(`Copied yesterday's ${label.toLowerCase()}`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2 py-1.5 text-[10.5px] text-zinc-400 hover:bg-white/[0.07] hover:text-zinc-200"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Yesterday
                    </button>
                  )}
                  {items.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        setComboDraftSlot(key);
                        setComboName(`My ${label}`);
                      }}
                      aria-label={`Save ${label} as combo`}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2 py-1.5 text-[10.5px] text-zinc-400 hover:border-emerald-500/35 hover:text-emerald-300"
                    >
                      <BookmarkPlus className="h-3 w-3" aria-hidden="true" />
                      Combo
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenSpotlight("search", key, selectedDate)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.09]"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    Add
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <button
                  type="button"
                  onClick={() => onOpenSpotlight("search", key, selectedDate)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/[0.08] bg-white/[0.015] py-4 text-xs text-zinc-500 transition-colors hover:border-emerald-500/35 hover:text-zinc-300"
                >
                  <Plus className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  Add {label.toLowerCase()}
                </button>
              ) : (
                <ul className="space-y-2">
                  {items.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center gap-3 rounded-xl bg-white/[0.02] px-3 py-2 border border-white/[0.04]"
                    >
                      <button
                        type="button"
                        onClick={() => openMealDetail(m)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <BrandAvatar
                          brand={m.brand}
                          name={m.name}
                          imageUrl={m.photoDataUrl || m.imageUrl}
                          size={38}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-medium text-zinc-100 truncate">
                              {m.name}
                            </span>
                            <SourceBadge source={m.source} />
                          </div>
                          <p className="mt-0.5 text-[11px] text-zinc-400 truncate">
                            {m.brand ? `${m.brand} · ` : ""}
                            {m.servings !== 1 ? `${m.servings}× ` : ""}
                            {m.servingLabel}
                          </p>
                        </div>
                      </button>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-xs font-semibold text-zinc-100 tabular-nums">
                          {Math.round(m.macros.kcal)}
                        </p>
                        <p className="font-mono text-[10px] text-zinc-500 tabular-nums">
                          {Math.round(m.macros.protein)}P
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openMealDetail(m)}
                        aria-label={`View & edit ${m.name}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-200"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMeal(m.id)}
                        aria-label={`Remove ${m.name}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <p className="text-[11px] text-zinc-500">
        Note: Live supermarket/barcode lookups pull from Open Food Facts UK. Curated chain
        entries are tagged <strong className="text-zinc-400">Menu Ref</strong> as general
        reference guides — confirm exact sauces/portions when ordering. General nutrition
        tracking only, not medical advice.
      </p>

      {/* Rich Product Detail & Edit Logged Meal Modal */}
      <ModalDialog
        open={Boolean(editingMeal)}
        onClose={() => {
          setEditingMeal(null);
          setEditingDetail(null);
          setEditingLoadingDetail(false);
        }}
        titleId="edit-meal-title"
        title="Product Details"
        subtitle={editingMeal ? `Logged in ${editingMeal.slot}` : undefined}
        maxWidthClass="max-w-lg"
        fullMobile
      >
        {editingMeal && editingDetail && (
          <ProductDetailPanel
            food={editingDetail}
            loadingDetails={editingLoadingDetail}
            servings={editServings}
            onServingsChange={setEditServings}
            dailyTargets={targets}
            remainingKcal={targets.kcal - (consumed.kcal - editingMeal.macros.kcal)}
            remainingProtein={targets.protein - (consumed.protein - editingMeal.macros.protein)}
            dailyCaffeineMg={(consumed.caffeineMg ?? 0) - (editingMeal.macros.caffeineMg ?? 0)}
          >
            <div className="space-y-3 border-t border-white/[0.07] pt-3">
              <div className="space-y-1.5">
                <label htmlFor="edit-meal-slot" className="block text-xs text-zinc-400">
                  Meal section
                </label>
                <select
                  id="edit-meal-slot"
                  value={editSlot}
                  onChange={(e) => setEditSlot(e.target.value as MealSlot)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 text-xs text-zinc-100"
                >
                  {SLOTS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteMeal(editingMeal.id);
                    setEditingMeal(null);
                    setEditingDetail(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextServ = Math.max(0.1, parseFloat(editServings) || 1);
                    const updated = scaleMacros(editingDetail.macros, nextServ);
                    onUpdateMeal({
                      ...editingMeal,
                      servings: nextServ,
                      slot: editSlot,
                      macros: updated,
                    });
                    setEditingMeal(null);
                    setEditingDetail(null);
                    flash("Meal updated");
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Save Changes
                </button>
              </div>
            </div>
          </ProductDetailPanel>
        )}
      </ModalDialog>

      {/* Save Meal Combo Modal */}
      <ModalDialog
        open={Boolean(comboDraftSlot)}
        onClose={() => setComboDraftSlot(null)}
        titleId="save-combo-title"
        title="Save Meal Combo"
        subtitle="Log all these items together in 1 tap next time"
        maxWidthClass="max-w-sm"
      >
        {comboDraftSlot && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const slotItems = meals.filter((m) => m.slot === comboDraftSlot);
              if (!comboName.trim() || slotItems.length === 0) return;
              onSaveCombo({
                id: createId("combo"),
                name: comboName.trim(),
                slot: comboDraftSlot,
                items: slotItems.map((m) => ({
                  name: m.name,
                  brand: m.brand,
                  source: m.source,
                  servings: m.servings,
                  servingLabel: m.servingLabel,
                  macros: m.macros,
                  imageUrl: m.imageUrl,
                })),
                totalMacros: sumMacros(slotItems),
              });
              setComboDraftSlot(null);
              flash("Combo saved!");
            }}
            className="space-y-3"
          >
            <div>
              <label htmlFor="combo-name" className="mb-1 block text-xs text-zinc-400">
                Combo name
              </label>
              <input
                id="combo-name"
                required
                value={comboName}
                onChange={(e) => setComboName(e.target.value)}
                placeholder="My Usual Breakfast"
                className="w-full rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2.5 text-sm text-zinc-100"
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              Save Combo
            </button>
          </form>
        )}
      </ModalDialog>
    </div>
  );
}
