"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Loader2,
  Mic,
  MicOff,
  Plus,
  ScanBarcode,
  Search,
  Sparkles,
  Star,
  Upload,
} from "lucide-react";
import { applyPhotoAdjustments, scaleMacros } from "@/lib/nutrition";
import { createId } from "@/lib/storage";
import {
  FoodItem,
  MealLogEntry,
  MealSlot,
  PhotoAnalysisResult,
} from "@/lib/types";
import { searchLocalFoods } from "@/lib/uk-foods";
import { ModalDialog, SourceBadge } from "./ui";
import { findUkBrand } from "@/lib/brands-uk";
import { getChainMealConfig } from "@/lib/uk-meals";
import { BarcodeScannerBox } from "./BarcodeScannerBox";
import { BrandAvatar, BrandMarkBadge } from "./BrandAvatar";
import { FastFoodMealBuilder } from "./FastFoodMealBuilder";
import { ProductDetailPanel } from "./ProductDetailPanel";

type SpotlightMode = "search" | "voice" | "barcode" | "photo" | "custom";

interface FoodSpotlightModalProps {
  open: boolean;
  onClose: () => void;
  initialMode?: SpotlightMode;
  defaultSlot: MealSlot;
  dateStr: string;
  customFoods: FoodItem[];
  favoriteFoodIds: string[];
  dailyTargets?: FoodItem["macros"];
  remainingKcal?: number;
  remainingProtein?: number;
  dailyCaffeineMg?: number;
  onToggleFavorite: (foodId: string) => void;
  onLogMeal: (entry: MealLogEntry, saveFood?: FoodItem) => void;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode image"));
      img.onload = () => {
        const maxW = 960;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function FoodSpotlightModal({
  open,
  onClose,
  initialMode = "search",
  defaultSlot,
  dateStr,
  customFoods,
  favoriteFoodIds,
  dailyTargets,
  remainingKcal,
  remainingProtein,
  dailyCaffeineMg,
  onToggleFavorite,
  onLogMeal,
}: FoodSpotlightModalProps) {
  const [mode, setMode] = useState<SpotlightMode>(initialMode);
  const [slot, setSlot] = useState<MealSlot>(defaultSlot);
  const [slotLockedByUser, setSlotLockedByUser] = useState(false);
  const [query, setQuery] = useState("");
  const [liveItems, setLiveItems] = useState<FoodItem[]>([]);
  const [searchingLive, setSearchingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [mealOrderMode, setMealOrderMode] = useState<"item" | "meal">("item");
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [servings, setServings] = useState("1");

  // Barcode state
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeMsg, setBarcodeMsg] = useState<string | null>(null);

  // Photo state
  const [photoMode, setPhotoMode] = useState<"plate" | "label">("plate");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<PhotoAnalysisResult | null>(null);
  const [portionChip, setPortionChip] = useState<"small" | "normal" | "large">("normal");
  const [oilChip, setOilChip] = useState<"none" | "light" | "heavy">("light");
  const [photoNameOverride, setPhotoNameOverride] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Custom item state
  const [customName, setCustomName] = useState("");
  const [customBrand, setCustomBrand] = useState("");
  const [customServing, setCustomServing] = useState("1 serving");
  const [customKcal, setCustomKcal] = useState("");
  const [customP, setCustomP] = useState("");
  const [customC, setCustomC] = useState("");
  const [customF, setCustomF] = useState("");

  // Voice logging state
  const [voiceText, setVoiceText] = useState("");
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceParsing, setVoiceParsing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceItems, setVoiceItems] = useState<
    Array<{
      id: string;
      name: string;
      brand?: string;
      servingLabel: string;
      slot: MealSlot;
      macros: FoodItem["macros"];
      added?: boolean;
    }>
  >([]);

  async function parseVoiceText(textToParse: string) {
    const clean = textToParse.trim();
    if (clean.length < 2) return;
    setVoiceParsing(true);
    setVoiceError(null);
    try {
      const res = await fetch("/api/foods/parse-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: clean, defaultSlot: slot }),
      });
      const json = (await res.json()) as {
        items?: Array<{
          name: string;
          brand?: string;
          servingLabel: string;
          slot: MealSlot;
          macros: FoodItem["macros"];
        }>;
        error?: string;
      };
      if (!res.ok || !json.items || json.items.length === 0) {
        setVoiceError(json.error || "Couldn't match that — try naming the food and portion.");
        setVoiceItems([]);
        return;
      }
      setVoiceItems(json.items.map((it) => ({ ...it, id: createId("vi") })));
    } catch {
      setVoiceError("Could not parse right now — check connection and retry.");
    } finally {
      setVoiceParsing(false);
    }
  }

  function startVoiceCapture() {
    type SpeechRec = {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setVoiceError("Voice mic isn't supported here — type what you ate below instead.");
      return;
    }
    const rec = new SR();
    rec.lang = "en-GB";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setVoiceListening(true);
    setVoiceError(null);
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setVoiceText(spoken);
        void parseVoiceText(spoken);
      }
    };
    rec.onerror = () => setVoiceListening(false);
    rec.onend = () => setVoiceListening(false);
    try {
      rec.start();
    } catch {
      setVoiceListening(false);
    }
  }

  // Debounced live Open Food Facts UK lookup (component is re-keyed on open)
  useEffect(() => {
    if (!open || mode !== "search") return;
    const trimmed = query.trim();
    if (trimmed.length < 3) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingLive(true);
      setLiveError(null);
      try {
        const res = await fetch(
          `/api/foods/search?q=${encodeURIComponent(trimmed)}`
        );
        const json = (await res.json()) as {
          items?: FoodItem[];
          live?: boolean;
          error?: string;
        };
        if (cancelled) return;
        setLiveItems(json.items ?? []);
        if (json.error) setLiveError(json.error);
      } catch {
        if (cancelled) return;
        setLiveItems([]);
        setLiveError("Could not reach Open Food Facts UK — showing local UK catalog.");
      } finally {
        if (!cancelled) setSearchingLive(false);
      }
    }, 380);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open, mode]);

  const localResults = searchLocalFoods(query, customFoods);
  const restaurantResults = localResults.filter((f) => f.category === "restaurant");
  const groceryLocalResults = localResults.filter((f) => f.category !== "restaurant");

  const selectFood = useCallback((food: FoodItem) => {
    setSelectedFood(food);
    setMealOrderMode("item");
    setServings("1");
    if (food.source === "open_food_facts" && food.barcode && !food.ingredientsText) {
      setLoadingDetail(true);
      const barcode = food.barcode;
      fetch(`/api/foods/search?barcode=${encodeURIComponent(barcode)}`)
        .then((r) => r.json())
        .then((json: { items?: FoodItem[] }) => {
          const full = json.items?.[0];
          if (full) {
            setSelectedFood((prev) =>
              prev && prev.barcode === barcode ? { ...prev, ...full } : prev
            );
          }
        })
        .catch(() => undefined)
        .finally(() => setLoadingDetail(false));
    } else {
      setLoadingDetail(false);
    }
  }, []);

  const lookupBarcode = useCallback(async (rawCode: string) => {
    const code = rawCode.replace(/[^\d]/g, "");
    if (code.length < 6) {
      setBarcodeMsg("Enter a valid UK/EAN barcode (e.g. 5000159461122).");
      return;
    }
    setBarcodeLoading(true);
    setBarcodeMsg(null);
    try {
      const res = await fetch(
        `/api/foods/search?barcode=${encodeURIComponent(code)}`
      );
      const json = (await res.json()) as {
        items?: FoodItem[];
        notFound?: boolean;
        error?: string;
      };
      if (json.items && json.items.length > 0) {
        setSelectedFood(json.items[0]);
        setServings("1");
      } else {
        setBarcodeMsg(
          json.error ||
            "Product not found on Open Food Facts UK. Try snapping the nutrition label in Photo mode."
        );
      }
    } catch {
      setBarcodeMsg("Barcode lookup failed — try Photo → Nutrition Label instead.");
    } finally {
      setBarcodeLoading(false);
    }
  }, []);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setLiveError("Please choose an image under 12 MB.");
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      setAnalysis(null);
      setAnalyzing(true);
      const res = await fetch("/api/foods/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageDataUrl: dataUrl,
          mode: photoMode,
          note: photoNote,
        }),
      });
      const json = (await res.json()) as PhotoAnalysisResult;
      if (res.ok && json.macros) {
        setAnalysis(json);
        setPhotoNameOverride(json.name);
        setPortionChip("normal");
        setOilChip(photoMode === "label" ? "none" : "light");
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function reAnalyzePhoto() {
    if (!photoDataUrl) return;
    setAnalyzing(true);
    try {
      const res = await fetch("/api/foods/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageDataUrl: photoDataUrl,
          mode: photoMode,
          note: photoNote,
        }),
      });
      const json = (await res.json()) as PhotoAnalysisResult;
      if (res.ok && json.macros) {
        setAnalysis(json);
        setPhotoNameOverride(json.name);
      }
    } finally {
      setAnalyzing(false);
    }
  }

  function confirmLogSelected() {
    if (!selectedFood) return;
    const mult = Math.max(0.1, parseFloat(servings) || 1);
    const entry: MealLogEntry = {
      id: createId("meal"),
      date: dateStr,
      slot,
      name: selectedFood.name,
      brand: selectedFood.brand,
      source: selectedFood.source,
      servings: mult,
      servingLabel: selectedFood.servingLabel,
      macros: scaleMacros(selectedFood.macros, mult),
      imageUrl: selectedFood.imageUrl,
      loggedAt: new Date().toISOString(),
      foodId: selectedFood.id,
    };
    onLogMeal(entry, selectedFood.source === "open_food_facts" ? selectedFood : undefined);
    onClose();
  }

  function confirmLogPhoto() {
    if (!analysis) return;
    const adjusted =
      analysis.source === "label_scan"
        ? analysis.macros
        : applyPhotoAdjustments(analysis.macros, portionChip, oilChip);
    const entry: MealLogEntry = {
      id: createId("meal"),
      date: dateStr,
      slot,
      name: photoNameOverride.trim() || analysis.name,
      source: analysis.source,
      servings: 1,
      servingLabel:
        analysis.source === "label_scan"
          ? analysis.servingLabel
          : `${analysis.servingLabel} (${portionChip}${oilChip !== "none" ? `, ${oilChip} oil` : ""})`,
      macros: adjusted,
      photoDataUrl: photoDataUrl ?? undefined,
      notes: photoNote.trim() || undefined,
      loggedAt: new Date().toISOString(),
    };
    onLogMeal(entry);
    setPhotoDataUrl(null);
    setAnalysis(null);
    setPhotoNote("");
    onClose();
  }

  function confirmLogCustom(e: React.FormEvent) {
    e.preventDefault();
    const kcal = Math.max(0, Math.round(Number(customKcal) || 0));
    if (!customName.trim() || kcal === 0) return;
    const food: FoodItem = {
      id: createId("custom"),
      name: customName.trim(),
      brand: customBrand.trim() || "Custom",
      category: "meal",
      source: "custom",
      servingLabel: customServing.trim() || "1 serving",
      servingGrams: 100,
      macros: {
        kcal,
        protein: Math.max(0, Number(customP) || 0),
        carbs: Math.max(0, Number(customC) || 0),
        fat: Math.max(0, Number(customF) || 0),
      },
    };
    const entry: MealLogEntry = {
      id: createId("meal"),
      date: dateStr,
      slot,
      name: food.name,
      brand: food.brand,
      source: "custom",
      servings: 1,
      servingLabel: food.servingLabel,
      macros: food.macros,
      loggedAt: new Date().toISOString(),
      foodId: food.id,
    };
    onLogMeal(entry, food);
    setCustomName("");
    setCustomBrand("");
    setCustomKcal("");
    setCustomP("");
    setCustomC("");
    setCustomF("");
    onClose();
  }

  const renderFoodRow = (food: FoodItem) => {
    const isFav = favoriteFoodIds.includes(food.id);
    const hasMealBuilder = Boolean(getChainMealConfig(food));
    return (
      <div
        key={food.id}
        className="group flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 transition-colors hover:border-white/[0.14] hover:bg-white/[0.05]"
      >
        <button
          type="button"
          onClick={() => selectFood(food)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <BrandAvatar
            brand={food.brand}
            name={food.name}
            imageUrl={food.imageUrl}
            size={40}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-medium text-zinc-100 truncate">
                {food.name}
              </span>
              <SourceBadge source={food.source} />
              {hasMealBuilder && (
                <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[9.5px] font-medium text-sky-300">
                  Meal
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-zinc-400 truncate">
              {food.brand ? `${food.brand} · ` : ""}
              {food.servingLabel}
            </p>
          </div>
        </button>

        <div className="text-right shrink-0">
          <p className="font-mono text-sm font-semibold text-zinc-100 tabular-nums">
            {Math.round(food.macros.kcal)}
            <span className="ml-0.5 text-[10px] font-normal text-zinc-500">
              kcal
            </span>
          </p>
          <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
            <span className="text-emerald-400">{Math.round(food.macros.protein)}P</span>{" "}
            <span className="text-sky-400">{Math.round(food.macros.carbs)}C</span>{" "}
            <span className="text-amber-400">{Math.round(food.macros.fat)}F</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleFavorite(food.id)}
          aria-label={isFav ? "Remove from favourites" : "Add to favourites"}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-amber-300"
        >
          <Star
            className={`h-3.5 w-3.5 ${isFav ? "fill-amber-400 text-amber-400" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>
    );
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="food-spotlight-title"
      title="What did you eat or drink?"
      subtitle="Search UK chains, supermarkets & drinks, scan a barcode, or snap a photo."
      maxWidthClass="max-w-2xl"
      fullMobile
    >
      <div className="space-y-3">
        {/* Compact 5-up mode switcher + sleek slot selector */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid grid-cols-5 rounded-xl border border-white/[0.07] bg-black/40 p-1">
            {(["search", "voice", "barcode", "photo", "custom"] as SpotlightMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setSelectedFood(null);
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[10.5px] sm:text-xs font-medium capitalize transition-colors ${
                  mode === m
                    ? "bg-white/[0.12] text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {m === "search" && <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                {m === "voice" && <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                {m === "barcode" && <ScanBarcode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                {m === "photo" && <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                {m === "custom" && <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                <span className="truncate hidden sm:inline">{m}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto scroll-fade-x">
            {(
              [
                { key: "breakfast", label: "Breakfast" },
                { key: "lunch", label: "Lunch" },
                { key: "dinner", label: "Dinner" },
                { key: "snack", label: "Snack" },
                { key: "drinks", label: "Drinks" },
              ] as Array<{ key: MealSlot; label: string }>
            ).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setSlot(s.key);
                  setSlotLockedByUser(true);
                }}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  slot === s.key
                    ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                    : "border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Food Rich Detail Panel / Fast Food Meal Builder */}
        {selectedFood ? (
          (() => {
            const mealConfig = getChainMealConfig(selectedFood);
            return (
              <div className="space-y-3">
                {mealConfig && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="grid flex-1 grid-cols-2 rounded-xl border border-white/[0.08] bg-black/45 p-1">
                      <button
                        type="button"
                        onClick={() => setMealOrderMode("item")}
                        className={`rounded-lg py-2 text-xs font-medium transition-colors ${
                          mealOrderMode === "item"
                            ? "bg-white/[0.14] text-zinc-50"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        Item only
                      </button>
                      <button
                        type="button"
                        onClick={() => setMealOrderMode("meal")}
                        className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                          mealOrderMode === "meal"
                            ? "bg-emerald-500 text-zinc-950"
                            : "text-emerald-300 hover:bg-emerald-500/10"
                        }`}
                      >
                        Make it a meal
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFood(null);
                        setLoadingDetail(false);
                      }}
                      className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-300 hover:text-zinc-50"
                    >
                      Back
                    </button>
                  </div>
                )}

                {mealConfig && mealOrderMode === "meal" ? (
                  <FastFoodMealBuilder
                    food={selectedFood}
                    config={mealConfig}
                    slot={slot}
                    dateStr={dateStr}
                    remainingKcal={remainingKcal}
                    remainingProtein={remainingProtein}
                    dailyCaffeineMg={dailyCaffeineMg}
                    onLogEntries={(entries) => {
                      entries.forEach((entry) => onLogMeal(entry));
                      onClose();
                    }}
                  />
                ) : (
                  <ProductDetailPanel
                    food={selectedFood}
                    loadingDetails={loadingDetail}
                    servings={servings}
                    onServingsChange={setServings}
                    isFavorite={favoriteFoodIds.includes(selectedFood.id)}
                    onToggleFavorite={() => onToggleFavorite(selectedFood.id)}
                    onBack={
                      mealConfig
                        ? undefined
                        : () => {
                            setSelectedFood(null);
                            setLoadingDetail(false);
                          }
                    }
                    dailyTargets={dailyTargets}
                    remainingKcal={remainingKcal}
                    remainingProtein={remainingProtein}
                    dailyCaffeineMg={dailyCaffeineMg}
                  >
                    <button
                      type="button"
                      onClick={confirmLogSelected}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      {mealConfig
                        ? `Add item only to ${slot}`
                        : `Add to ${slot}`}
                    </button>
                  </ProductDetailPanel>
                )}
              </div>
            );
          })()
        ) : mode === "search" ? (
          <div className="space-y-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (val.trim().length < 3) {
                    setLiveItems([]);
                    setSearchingLive(false);
                    setLiveError(null);
                  }
                }}
                placeholder="What did you eat or drink?"
                className="w-full rounded-xl border border-white/[0.12] bg-black/50 py-2.5 pl-10 pr-12 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                {searchingLive && (
                  <Loader2
                    className="h-4 w-4 animate-spin text-emerald-400 mr-1"
                    aria-label="Searching Open Food Facts UK"
                  />
                )}
                {query && !searchingLive && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setLiveItems([]);
                      setSearchingLive(false);
                      setLiveError(null);
                    }}
                    aria-label="Clear search"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100"
                  >
                    <Plus className="h-4 w-4 rotate-45" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* One-tap UK chain & supermarket chips with official brand marks */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 scroll-fade-x pr-4">
              {[
                { label: "Nando's UK", q: "Nando's" },
                { label: "McDonald's UK", q: "McDonald's" },
                { label: "KFC UK", q: "KFC" },
                { label: "Burger King", q: "Burger King" },
                { label: "Popeyes UK", q: "Popeyes" },
                { label: "Greggs", q: "Greggs" },
                { label: "Pret A Manger", q: "Pret" },
                { label: "Wagamama", q: "wagamama" },
                { label: "Tesco", q: "Tesco" },
                { label: "M&S Food", q: "M&S" },
                { label: "Aldi UK", q: "Aldi" },
                { label: "Starbucks", q: "Starbucks" },
              ].map((chip) => {
                const brand = findUkBrand(chip.label);
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      setQuery(chip.q);
                      if (chip.q.length < 3) {
                        setLiveItems([]);
                        setSearchingLive(false);
                      }
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border py-1 pl-1.5 pr-3 text-[11px] font-medium transition-colors ${
                      query.toLowerCase() === chip.q.toLowerCase()
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-white/[0.08] bg-white/[0.03] text-zinc-200 hover:border-white/[0.18]"
                    }`}
                  >
                    {brand && <BrandMarkBadge brand={brand} size={18} className="rounded-full" />}
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>

            {liveError && (
              <p className="text-[11px] text-amber-300/90">{liveError}</p>
            )}

            <div className="space-y-4">
              {query.trim().length >= 3 && (
                <button
                  type="button"
                  onClick={() => {
                    setVoiceText(query.trim());
                    setMode("voice");
                    void parseVoiceText(query.trim());
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-emerald-500/15"
                >
                  <span className="flex items-center gap-2 text-emerald-200 truncate">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span className="truncate">
                      Estimate <strong className="text-zinc-50">&ldquo;{query.trim()}&rdquo;</strong> with AI
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[10.5px] font-semibold text-emerald-300">
                    Log fast →
                  </span>
                </button>
              )}

              {groceryLocalResults.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-[11px] font-medium uppercase tracking-[0.08em] text-emerald-400">
                    Everyday Foods &amp; UK Supermarkets ({groceryLocalResults.length})
                  </h2>
                  <div className="space-y-1.5">
                    {groceryLocalResults.slice(0, query ? 12 : 8).map(renderFoodRow)}
                  </div>
                </section>
              )}

              {liveItems.length > 0 && (
                <section className="space-y-2">
                  <h2 className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.08em] text-sky-400">
                    Live UK Supermarket DB (Open Food Facts)
                  </h2>
                  <div className="space-y-1.5">
                    {liveItems.map(renderFoodRow)}
                  </div>
                </section>
              )}

              {restaurantResults.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-500">
                    UK Restaurants &amp; Fast Food ({restaurantResults.length})
                  </h2>
                  <div className="space-y-1.5">
                    {restaurantResults.slice(0, query ? 10 : 6).map(renderFoodRow)}
                  </div>
                </section>
              )}

              {localResults.length === 0 && liveItems.length === 0 && !searchingLive && (
                <div className="rounded-xl border border-dashed border-white/[0.09] p-6 text-center space-y-3">
                  <p className="text-sm text-zinc-300">No match for &ldquo;{query}&rdquo;.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceText(query.trim());
                      setMode("voice");
                      void parseVoiceText(query.trim());
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Estimate with AI
                  </button>
                  <p className="text-[11px] text-zinc-500">
                    Or snap its nutrition label in Photo mode.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : mode === "voice" ? (
          <div className="space-y-4">
            <div className="surface-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-zinc-100">Say what you had</p>
                  <p className="text-[11px] text-zinc-400">
                    e.g. &ldquo;Two Weetabix with semi-skimmed milk and a Costa flat white&rdquo;
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startVoiceCapture}
                  className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition-colors ${
                    voiceListening
                      ? "border-rose-400 bg-rose-500/20 text-rose-200 animate-pulse"
                      : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                  }`}
                  aria-label={voiceListening ? "Listening..." : "Start voice food log"}
                >
                  {voiceListening ? (
                    <MicOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Mic className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void parseVoiceText(voiceText);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={voiceText}
                  onChange={(e) => setVoiceText(e.target.value)}
                  placeholder="Or type it naturally..."
                  className="min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-black/50 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={voiceParsing || !voiceText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {voiceParsing ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  )}
                  Parse
                </button>
              </form>

              {voiceError && <p className="text-xs text-amber-300">{voiceError}</p>}

              {voiceItems.length > 0 && (
                <div className="space-y-2 border-t border-white/[0.06] pt-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-400">
                      Parsed items ({voiceItems.length})
                    </p>
                    {voiceItems.some((v) => !v.added) && (
                      <button
                        type="button"
                        onClick={() => {
                          voiceItems
                            .filter((v) => !v.added)
                            .forEach((v) => {
                              onLogMeal({
                                id: createId("meal"),
                                date: dateStr,
                                slot: slotLockedByUser ? slot : v.slot,
                                name: v.name,
                                brand: v.brand,
                                source: "ai_estimate",
                                servings: 1,
                                servingLabel: v.servingLabel,
                                macros: v.macros,
                                loggedAt: new Date().toISOString(),
                              });
                            });
                          setVoiceItems((prev) => prev.map((x) => ({ ...x, added: true })));
                          onClose();
                        }}
                        className="rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-400"
                      >
                        Add All
                      </button>
                    )}
                  </div>
                  {voiceItems.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-black/35 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-100 truncate">
                          {it.name}
                        </p>
                        <p className="text-[10.5px] text-zinc-400 truncate">
                          {it.brand ? `${it.brand} · ` : ""}
                          {it.servingLabel} · {slotLockedByUser ? slot : it.slot}
                        </p>
                        <p className="font-mono text-[10.5px] text-zinc-300">
                          {it.macros.kcal} kcal · <span className="text-emerald-400">{it.macros.protein}P</span>{" "}
                          <span className="text-sky-400">{it.macros.carbs}C</span>{" "}
                          <span className="text-amber-400">{it.macros.fat}F</span>
                          {it.macros.caffeineMg ? ` · ${it.macros.caffeineMg}mg caff` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={it.added}
                        onClick={() => {
                          onLogMeal({
                            id: createId("meal"),
                            date: dateStr,
                            slot: slotLockedByUser ? slot : it.slot,
                            name: it.name,
                            brand: it.brand,
                            source: "ai_estimate",
                            servings: 1,
                            servingLabel: it.servingLabel,
                            macros: it.macros,
                            loggedAt: new Date().toISOString(),
                          });
                          setVoiceItems((prev) =>
                            prev.map((x) => (x.id === it.id ? { ...x, added: true } : x))
                          );
                        }}
                        className="shrink-0 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 disabled:opacity-50"
                      >
                        {it.added ? "Added" : "+ Add"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : mode === "barcode" ? (
          <div className="space-y-4">
            <div className="surface-card rounded-2xl p-4 space-y-3">
              <BarcodeScannerBox
                onDetected={(code) => {
                  setBarcodeInput(code);
                  void lookupBarcode(code);
                }}
              />
              <p className="text-xs text-zinc-400">
                Or type a UK supermarket EAN barcode below to pull live nutrition from{" "}
                <strong className="text-zinc-200">Open Food Facts UK</strong>.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void lookupBarcode(barcodeInput);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  enterKeyHint="search"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="e.g. 5000159461122"
                  className="min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-black/50 px-3.5 py-2.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={barcodeLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
                >
                  {barcodeLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Search className="h-4 w-4" aria-hidden="true" />
                  )}
                  Lookup
                </button>
              </form>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBarcodeInput("0248450017111");
                    void lookupBarcode("0248450017111");
                  }}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/[0.07]"
                >
                  Try Fage 0% EAN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBarcodeInput("5000159461122");
                    void lookupBarcode("5000159461122");
                  }}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/[0.07]"
                >
                  Try Snickers UK EAN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("photo");
                    setPhotoMode("label");
                  }}
                  className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/20"
                >
                  Snap nutrition label instead
                </button>
              </div>
              {barcodeMsg && (
                <p className="text-xs text-amber-300">{barcodeMsg}</p>
              )}
            </div>
          </div>
        ) : mode === "photo" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPhotoMode("plate")}
                className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                  photoMode === "plate"
                    ? "border-emerald-500/40 bg-emerald-500/10 text-zinc-100"
                    : "border-white/[0.07] bg-white/[0.02] text-zinc-400"
                }`}
              >
                <p className="text-xs font-semibold">Plated Meal</p>
                <p className="text-[11px] text-zinc-400">AI estimate + portion tweaks</p>
              </button>
              <button
                type="button"
                onClick={() => setPhotoMode("label")}
                className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                  photoMode === "label"
                    ? "border-emerald-500/40 bg-emerald-500/10 text-zinc-100"
                    : "border-white/[0.07] bg-white/[0.02] text-zinc-400"
                }`}
              >
                <p className="text-xs font-semibold">Nutrition Label</p>
                <p className="text-[11px] text-zinc-400">Exact numbers from box</p>
              </button>
            </div>

            <div>
              <label
                htmlFor="photo-note"
                className="mb-1 block text-xs text-zinc-400"
              >
                Quick context (optional — improves accuracy)
              </label>
              <input
                id="photo-note"
                type="text"
                value={photoNote}
                onChange={(e) => setPhotoNote(e.target.value)}
                placeholder={
                  photoMode === "plate"
                    ? "e.g. chicken thighs, basmati rice, no oil"
                    : "e.g. M&S ready meal per pack"
                }
                className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileSelect}
              className="hidden"
            />

            {!photoDataUrl ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/[0.16] bg-white/[0.02] px-6 py-10 text-center transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/[0.04]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="text-sm font-medium text-zinc-100">
                  Take a photo or upload image
                </p>
                <p className="text-xs text-zinc-500">
                  Opens your camera on iPhone &amp; Android · Resized securely before sending
                </p>
              </button>
            ) : (
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-black/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoDataUrl}
                    alt="Uploaded meal preview"
                    className="max-h-56 w-full object-cover"
                  />
                  <div className="absolute right-2.5 top-2.5 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-medium text-zinc-100 backdrop-blur"
                    >
                      Retake
                    </button>
                    <button
                      type="button"
                      onClick={reAnalyzePhoto}
                      className="rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-medium text-emerald-300 backdrop-blur"
                    >
                      Re-scan
                    </button>
                  </div>
                </div>

                {analyzing ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 text-sm text-zinc-300">
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-400" aria-hidden="true" />
                    Analysing {photoMode === "label" ? "nutrition label" : "plate"}...
                  </div>
                ) : analysis ? (
                  <div className="surface-card rounded-2xl p-4 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <SourceBadge source={analysis.source} />
                        <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                          {analysis.confidence} confidence
                        </span>
                      </div>
                      {analysis.isSimulated && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-amber-300">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          Preview estimate
                        </span>
                      )}
                    </div>

                    <input
                      type="text"
                      value={photoNameOverride}
                      onChange={(e) => setPhotoNameOverride(e.target.value)}
                      aria-label="Meal title"
                      className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-3 py-2 text-sm font-medium text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                    />

                    {analysis.source === "ai_estimate" && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <p className="mb-1.5 text-[11px] font-medium text-zinc-400">
                            Portion reality check
                          </p>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(["small", "normal", "large"] as const).map((p) => (
                              <button
                                key={p}
                                type="button"
                                onClick={() => setPortionChip(p)}
                                className={`rounded-lg border py-1.5 text-xs font-medium capitalize transition-colors ${
                                  portionChip === p
                                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                    : "border-white/[0.07] bg-white/[0.02] text-zinc-400"
                                }`}
                              >
                                {p}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="mb-1.5 text-[11px] font-medium text-zinc-400">
                            Hidden oil / sauce
                          </p>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(["none", "light", "heavy"] as const).map((o) => (
                              <button
                                key={o}
                                type="button"
                                onClick={() => setOilChip(o)}
                                className={`rounded-lg border py-1.5 text-xs font-medium capitalize transition-colors ${
                                  oilChip === o
                                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                    : "border-white/[0.07] bg-white/[0.02] text-zinc-400"
                                }`}
                              >
                                {o}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {(() => {
                      const adj =
                        analysis.source === "label_scan"
                          ? analysis.macros
                          : applyPhotoAdjustments(
                              analysis.macros,
                              portionChip,
                              oilChip
                            );
                      return (
                        <div className="grid grid-cols-4 gap-2 rounded-xl border border-white/[0.06] bg-black/35 p-3 text-center">
                          <div>
                            <p className="font-mono text-lg font-semibold text-zinc-50 tabular-nums">
                              {adj.kcal}
                            </p>
                            <p className="text-[10px] uppercase text-zinc-500">kcal</p>
                          </div>
                          <div>
                            <p className="font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                              {adj.protein}g
                            </p>
                            <p className="text-[10px] uppercase text-zinc-500">Protein</p>
                          </div>
                          <div>
                            <p className="font-mono text-lg font-semibold text-sky-400 tabular-nums">
                              {adj.carbs}g
                            </p>
                            <p className="text-[10px] uppercase text-zinc-500">Carbs</p>
                          </div>
                          <div>
                            <p className="font-mono text-lg font-semibold text-amber-400 tabular-nums">
                              {adj.fat}g
                            </p>
                            <p className="text-[10px] uppercase text-zinc-500">Fat</p>
                          </div>
                        </div>
                      );
                    })()}

                    <p className="text-[11px] leading-relaxed text-zinc-400">
                      {analysis.reasoning}
                    </p>

                    <button
                      type="button"
                      onClick={confirmLogPhoto}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Save to {slot}
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={confirmLogCustom} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cust-name" className="mb-1 block text-xs text-zinc-400">
                  Food / meal name
                </label>
                <input
                  id="cust-name"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Tesco Meal Deal Sandwich"
                  className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-3 py-2.5 text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cust-brand" className="mb-1 block text-xs text-zinc-400">
                  Brand / shop (optional)
                </label>
                <input
                  id="cust-brand"
                  value={customBrand}
                  onChange={(e) => setCustomBrand(e.target.value)}
                  placeholder="Tesco"
                  className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-3 py-2.5 text-sm text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="cust-serv" className="mb-1 block text-[11px] text-zinc-400">
                  Serving
                </label>
                <input
                  id="cust-serv"
                  value={customServing}
                  onChange={(e) => setCustomServing(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-2.5 py-2 text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cust-kcal" className="mb-1 block text-[11px] text-zinc-400">
                  kcal
                </label>
                <input
                  id="cust-kcal"
                  type="number"
                  required
                  inputMode="numeric"
                  value={customKcal}
                  onChange={(e) => setCustomKcal(e.target.value)}
                  placeholder="450"
                  className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-2.5 py-2 font-mono text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cust-p" className="mb-1 block text-[11px] text-emerald-400">
                  Protein (g)
                </label>
                <input
                  id="cust-p"
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={customP}
                  onChange={(e) => setCustomP(e.target.value)}
                  placeholder="32"
                  className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-2.5 py-2 font-mono text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cust-c" className="mb-1 block text-[11px] text-sky-400">
                  Carbs (g)
                </label>
                <input
                  id="cust-c"
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={customC}
                  onChange={(e) => setCustomC(e.target.value)}
                  placeholder="44"
                  className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-2.5 py-2 font-mono text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cust-f" className="mb-1 block text-[11px] text-amber-400">
                  Fat (g)
                </label>
                <input
                  id="cust-f"
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={customF}
                  onChange={(e) => setCustomF(e.target.value)}
                  placeholder="14"
                  className="w-full rounded-xl border border-white/[0.09] bg-black/40 px-2.5 py-2 font-mono text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Save &amp; Log to {slot}
            </button>
          </form>
        )}
      </div>
    </ModalDialog>
  );
}
