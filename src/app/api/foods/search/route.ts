import { NextRequest, NextResponse } from "next/server";
import { FoodItem, FoodPer100g } from "@/lib/types";

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string | string[];
  quantity?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  image_url?: string;
  image_front_small_url?: string;
  image_small_url?: string;
  image_front_url?: string;
  nutriscore_grade?: string;
  nova_group?: number | string;
  ingredients_text_en?: string;
  ingredients_text?: string;
  allergens_tags?: string[];
  labels_tags?: string[];
  stores?: string | string[];
  nutriments?: Record<string, number | string | undefined>;
}

function cleanText(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (Array.isArray(v)) {
    return v
      .map((x) => String(x ?? "").replace(/^[a-z]{2}:/i, "").trim())
      .filter(Boolean)
      .join(", ");
  }
  return "";
}

const OFF_DETAIL_FIELDS = [
  "code",
  "product_name",
  "product_name_en",
  "brands",
  "quantity",
  "serving_size",
  "serving_quantity",
  "image_url",
  "image_front_url",
  "image_front_small_url",
  "image_small_url",
  "nutriscore_grade",
  "nova_group",
  "ingredients_text_en",
  "ingredients_text",
  "allergens_tags",
  "labels_tags",
  "stores",
  "nutriments",
].join(",");

function safeImageUrl(p: OffProduct): string | undefined {
  const candidate =
    p.image_front_url ||
    p.image_url ||
    p.image_front_small_url ||
    p.image_small_url;
  if (!candidate || typeof candidate !== "string") return undefined;
  if (candidate.startsWith("https://images.openfoodfacts.org/")) {
    return candidate;
  }
  return undefined;
}

function cleanBrand(brands?: string | string[]): string {
  const raw = Array.isArray(brands) ? brands[0] ?? "" : (brands || "").split(",")[0] ?? "";
  const cleaned = raw.replace(/^[a-z]{2}:/i, "").trim();
  if (!cleaned) return "UK Supermarket";
  return cleaned
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function cleanTags(tags?: string[], limit = 8): string[] | undefined {
  if (!Array.isArray(tags) || tags.length === 0) return undefined;
  const cleaned = Array.from(
    new Set(
      tags
        .map((t) =>
          String(t)
            .replace(/^[a-z]{2}:/i, "")
            .replace(/-/g, " ")
            .trim()
        )
        .filter((t) => t.length > 1 && t.length <= 36)
        .map((t) => t[0].toUpperCase() + t.slice(1))
    )
  ).slice(0, limit);
  return cleaned.length > 0 ? cleaned : undefined;
}

function toNumber(v: unknown): number {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function optNumber(v: unknown, decimals = 1): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  if (!Number.isFinite(n) || n < 0) return undefined;
  const factor = Math.pow(10, decimals);
  return Math.round(n * factor) / factor;
}

function parseServingGrams(servingSize?: string, servingQty?: number | string): number {
  const direct = toNumber(servingQty);
  if (direct > 0 && direct <= 1500) return Math.round(direct);
  if (servingSize) {
    const m = servingSize.match(/(\d+(?:\.\d+)?)\s*(?:g|ml)/i);
    if (m) {
      const parsed = parseFloat(m[1]);
      if (parsed > 0 && parsed <= 1500) return Math.round(parsed);
    }
  }
  return 100;
}

function normalizeOffProduct(p: OffProduct): FoodItem | null {
  const name = (p.product_name_en || p.product_name || "").trim();
  if (!name) return null;
  const nutr = p.nutriments ?? {};

  const kcal100 =
    toNumber(nutr["energy-kcal_100g"]) ||
    (toNumber(nutr["energy_100g"]) > 0 ? toNumber(nutr["energy_100g"]) / 4.184 : 0);

  const protein100 = toNumber(nutr["proteins_100g"]);
  const carbs100 = toNumber(nutr["carbohydrates_100g"]);
  const fat100 = toNumber(nutr["fat_100g"]);
  if (kcal100 === 0 && protein100 === 0 && carbs100 === 0 && fat100 === 0) {
    return null;
  }

  const sugars100 = optNumber(nutr["sugars_100g"], 1);
  const satFat100 = optNumber(nutr["saturated-fat_100g"], 1);
  const fiber100 = optNumber(nutr["fiber_100g"], 1);
  const salt100 = optNumber(nutr["salt_100g"], 2);
  const sodiumRaw = optNumber(nutr["sodium_100g"], 3);
  const sodiumMg100 = sodiumRaw !== undefined ? Math.round(sodiumRaw * 1000) : undefined;
  const caffeineRaw = optNumber(nutr["caffeine_100g"], 3);
  const caffeineMg100 = caffeineRaw !== undefined ? Math.round(caffeineRaw * 1000) : undefined;

  const per100g: FoodPer100g = {
    kcal: Math.round(kcal100),
    protein: Math.round(protein100 * 10) / 10,
    carbs: Math.round(carbs100 * 10) / 10,
    fat: Math.round(fat100 * 10) / 10,
    sugars: sugars100,
    saturatedFat: satFat100,
    fiber: fiber100,
    salt: salt100,
    sodiumMg: sodiumMg100,
    caffeineMg: caffeineMg100,
  };

  const servingGrams = parseServingGrams(p.serving_size, p.serving_quantity);
  const useServing =
    nutr["energy-kcal_serving"] !== undefined && toNumber(nutr["energy-kcal_serving"]) > 0;

  const kcal = useServing
    ? Math.round(toNumber(nutr["energy-kcal_serving"]))
    : Math.round((kcal100 * servingGrams) / 100);
  const protein = useServing
    ? Math.round(toNumber(nutr["proteins_serving"]) * 10) / 10
    : Math.round(((protein100 * servingGrams) / 100) * 10) / 10;
  const carbs = useServing
    ? Math.round(toNumber(nutr["carbohydrates_serving"]) * 10) / 10
    : Math.round(((carbs100 * servingGrams) / 100) * 10) / 10;
  const fat = useServing
    ? Math.round(toNumber(nutr["fat_serving"]) * 10) / 10
    : Math.round(((fat100 * servingGrams) / 100) * 10) / 10;

  const rawGrade = String(p.nutriscore_grade || "").toLowerCase();
  const nutriScore = ["a", "b", "c", "d", "e"].includes(rawGrade)
    ? (rawGrade as "a" | "b" | "c" | "d" | "e")
    : undefined;

  const rawNova = Number(p.nova_group);
  const novaGroup = [1, 2, 3, 4].includes(rawNova) ? (rawNova as 1 | 2 | 3 | 4) : undefined;

  const rawIng = cleanText(p.ingredients_text_en) || cleanText(p.ingredients_text);
  const ingredientsText = rawIng.length > 0 ? rawIng.slice(0, 1200) : undefined;
  const storesClean = cleanText(p.stores);
  const quantityClean = cleanText(p.quantity);
  const servingLabelClean = cleanText(p.serving_size);

  return {
    id: `off_${p.code || Math.random().toString(36).slice(2, 9)}`,
    name,
    brand: cleanBrand(p.brands),
    category: "supermarket",
    source: "open_food_facts",
    servingLabel: servingLabelClean || `${servingGrams}g serving`,
    servingGrams,
    macros: {
      kcal,
      protein,
      carbs,
      fat,
      fiber:
        fiber100 !== undefined && fiber100 > 0
          ? Math.round(((fiber100 * servingGrams) / 100) * 10) / 10
          : undefined,
      caffeineMg:
        caffeineMg100 !== undefined && caffeineMg100 > 0
          ? Math.round((caffeineMg100 * servingGrams) / 100)
          : undefined,
    },
    per100g,
    quantity: quantityClean || undefined,
    nutriScore,
    novaGroup,
    ingredientsText,
    allergens: cleanTags(p.allergens_tags, 10),
    labels: cleanTags(
      p.labels_tags?.filter(
        (t) =>
          !/green-dot|triman|fsc|eu-organic|no-label/i.test(t)
      ),
      6
    ),
    stores: storesClean || undefined,
    barcode: p.code,
    imageUrl: safeImageUrl(p),
    verifiedAt: new Date().toISOString(),
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const barcode = (searchParams.get("barcode") || "").trim().replace(/[^\d]/g, "");

  if (!q && !barcode) {
    return NextResponse.json({ items: [], source: "open_food_facts", live: false });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    if (barcode) {
      const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${OFF_DETAIL_FIELDS}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "CadenceFitnessUK/1.0 (https://localhost)",
        },
        next: { revalidate: 3600 },
      });
      if (!res.ok) {
        return NextResponse.json({ items: [], source: "open_food_facts", live: true, notFound: true });
      }
      const json = (await res.json()) as { status?: number; product?: OffProduct };
      const item = json.product ? normalizeOffProduct(json.product) : null;
      return NextResponse.json({
        items: item ? [item] : [],
        source: "open_food_facts",
        live: true,
        notFound: !item,
      });
    }

    const searchUrl = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=14`;
    const res = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "CadenceFitnessUK/1.0 (https://localhost)",
      },
      next: { revalidate: 900 },
    });

    if (!res.ok) {
      return NextResponse.json({ items: [], source: "open_food_facts", live: false });
    }

    const json = (await res.json()) as { hits?: OffProduct[]; products?: OffProduct[] };
    const rawList = json.hits ?? json.products ?? [];
    const seen = new Set<string>();
    const seenIds = new Set<string>();
    const items: FoodItem[] = [];
    for (const p of rawList) {
      const norm = normalizeOffProduct(p);
      if (!norm) continue;
      const key = `${norm.name.toLowerCase()}|${norm.brand?.toLowerCase() ?? ""}`;
      if (seen.has(key) || seenIds.has(norm.id)) continue;
      seen.add(key);
      seenIds.add(norm.id);
      items.push(norm);
    }

    return NextResponse.json({
      items: items.slice(0, 10),
      source: "open_food_facts",
      live: true,
    });
  } catch (err) {
    console.error("[foods/search] error:", err);
    return NextResponse.json({
      items: [],
      source: "open_food_facts",
      live: false,
      error: "Live UK database unreachable right now — showing curated UK items.",
    });
  } finally {
    clearTimeout(timer);
  }
}
