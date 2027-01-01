import { FoodItem, MacroValues } from "./types";

export interface MealOption {
  id: string;
  name: string;
  macros: MacroValues;
  servingLabel?: string;
}

export interface MealSizeOption {
  id: string;
  label: string;
  sideMult: number;
  drinkMult: number;
}

export interface ChainMealConfig {
  chain: string;
  sizes: MealSizeOption[];
  sides: MealOption[];
  allowSecondSide?: boolean;
  drinks: MealOption[];
  dips: MealOption[];
}

const ZERO_MACROS: MacroValues = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

const UK_COMMON_DRINKS: MealOption[] = [
  { id: "coke-zero", name: "Coke Zero", servingLabel: "400ml cup", macros: { kcal: 2, protein: 0, carbs: 0, fat: 0, caffeineMg: 39 } },
  { id: "diet-coke", name: "Diet Coke", servingLabel: "400ml cup", macros: { kcal: 2, protein: 0, carbs: 0, fat: 0, caffeineMg: 51 } },
  { id: "water", name: "Still Water", servingLabel: "500ml bottle", macros: { kcal: 0, protein: 0, carbs: 0, fat: 0 } },
  { id: "sprite-zero", name: "Sprite Zero", servingLabel: "400ml cup", macros: { kcal: 5, protein: 0, carbs: 0, fat: 0 } },
  { id: "oasis-zero", name: "Oasis Zero", servingLabel: "400ml cup", macros: { kcal: 8, protein: 0, carbs: 1, fat: 0 } },
  { id: "coke-classic", name: "Coca-Cola Classic", servingLabel: "400ml cup", macros: { kcal: 168, protein: 0, carbs: 42, fat: 0, caffeineMg: 38 } },
  { id: "fanta", name: "Fanta Orange", servingLabel: "400ml cup", macros: { kcal: 76, protein: 0, carbs: 18, fat: 0 } },
];

const NO_DIP: MealOption = { id: "none", name: "No dip", macros: ZERO_MACROS };

const CHAIN_CONFIGS: Array<{
  matchBrand: RegExp;
  excludeItem?: RegExp;
  config: ChainMealConfig;
}> = [
  {
    matchBrand: /mcdonald/i,
    excludeItem: /fries|salad|coffee|latte|coke|shake|dip/i,
    config: {
      chain: "McDonald's UK",
      sizes: [
        { id: "med", label: "Medium", sideMult: 1, drinkMult: 1 },
        { id: "lrg", label: "Large", sideMult: 1.32, drinkMult: 1.25 },
      ],
      sides: [
        { id: "fries", name: "Fries", servingLabel: "Medium fries", macros: { kcal: 337, protein: 3.4, carbs: 42, fat: 17, fiber: 4 } },
        { id: "salad", name: "Side Salad", servingLabel: "1 salad", macros: { kcal: 18, protein: 0.9, carbs: 2.3, fat: 0.2 } },
        { id: "fruit", name: "Fruit Bag", servingLabel: "1 bag", macros: { kcal: 46, protein: 0.4, carbs: 10, fat: 0.2 } },
        { id: "mozz", name: "Mozzarella Dippers", servingLabel: "3 pc", macros: { kcal: 235, protein: 11, carbs: 20, fat: 12 } },
      ],
      drinks: [
        ...UK_COMMON_DRINKS,
        { id: "shake-choc", name: "Chocolate Milkshake", servingLabel: "Medium", macros: { kcal: 382, protein: 10, carbs: 61, fat: 10 } },
        { id: "shake-straw", name: "Strawberry Milkshake", servingLabel: "Medium", macros: { kcal: 373, protein: 9.6, carbs: 62, fat: 9.5 } },
        { id: "latte", name: "Latte", servingLabel: "Regular", macros: { kcal: 147, protein: 8.6, carbs: 12, fat: 7.2, caffeineMg: 120 } },
      ],
      dips: [
        NO_DIP,
        { id: "bbq", name: "BBQ Dip", macros: { kcal: 45, protein: 0.2, carbs: 10, fat: 0.2 } },
        { id: "sweet-curry", name: "Sweet Curry Dip", macros: { kcal: 42, protein: 0.2, carbs: 9.5, fat: 0.2 } },
        { id: "sour-cream", name: "Sour Cream & Chive", macros: { kcal: 78, protein: 0.4, carbs: 1.5, fat: 7.8 } },
        { id: "ketchup", name: "Tomato Ketchup", macros: { kcal: 24, protein: 0.3, carbs: 5.5, fat: 0 } },
        { id: "sweet-chilli", name: "Sweet Chilli Dip", macros: { kcal: 46, protein: 0.2, carbs: 11, fat: 0.1 } },
      ],
    },
  },
  {
    matchBrand: /kfc/i,
    excludeItem: /fries|beans|corn|coleslaw|gravy|drink/i,
    config: {
      chain: "KFC UK",
      sizes: [
        { id: "reg", label: "Regular", sideMult: 1, drinkMult: 1 },
        { id: "lrg", label: "Large", sideMult: 1.35, drinkMult: 1.25 },
      ],
      sides: [
        { id: "fries", name: "Signature Fries", servingLabel: "Regular fries", macros: { kcal: 310, protein: 4, carbs: 41, fat: 14, fiber: 3.5 } },
        { id: "corn", name: "Corn Cob", servingLabel: "1 cob", macros: { kcal: 115, protein: 4, carbs: 19, fat: 2 } },
        { id: "beans", name: "BBQ Beans", servingLabel: "Regular", macros: { kcal: 110, protein: 6, carbs: 19, fat: 0.6, fiber: 4 } },
        { id: "gravy", name: "Gravy Pot", servingLabel: "Regular", macros: { kcal: 60, protein: 2, carbs: 6, fat: 3 } },
        { id: "slaw", name: "Coleslaw", servingLabel: "Regular", macros: { kcal: 160, protein: 1, carbs: 7, fat: 14 } },
      ],
      drinks: [
        { id: "pepsi-max", name: "Pepsi Max", servingLabel: "Regular cup", macros: { kcal: 2, protein: 0, carbs: 0, fat: 0, caffeineMg: 43 } },
        ...UK_COMMON_DRINKS.filter((d) => d.id !== "coke-zero"),
      ],
      dips: [
        NO_DIP,
        { id: "supercharger", name: "Supercharger Mayo", macros: { kcal: 115, protein: 0.4, carbs: 1.5, fat: 12 } },
        { id: "garlic-mayo", name: "Garlic Mayo", macros: { kcal: 120, protein: 0.3, carbs: 1.2, fat: 12.5 } },
        { id: "bbq", name: "Smoky BBQ", macros: { kcal: 42, protein: 0.2, carbs: 9.8, fat: 0.1 } },
        { id: "ketchup", name: "Ketchup", macros: { kcal: 22, protein: 0.2, carbs: 5, fat: 0 } },
      ],
    },
  },
  {
    matchBrand: /nando/i,
    excludeItem: /rice|peas|chips|bread|corn|broccoli|salad/i,
    config: {
      chain: "Nando's UK",
      sizes: [
        { id: "reg", label: "Regular", sideMult: 1, drinkMult: 1 },
        { id: "lrg", label: "Large", sideMult: 1.85, drinkMult: 1.25 },
      ],
      allowSecondSide: true,
      sides: [
        { id: "spicy-rice", name: "Spicy Rice", servingLabel: "Regular side", macros: { kcal: 233, protein: 5, carbs: 46, fat: 3 } },
        { id: "peri-chips", name: "PERi-Salted Chips", servingLabel: "Regular side", macros: { kcal: 423, protein: 7, carbs: 57, fat: 18, fiber: 5 } },
        { id: "macho-peas", name: "Macho Peas", servingLabel: "Regular side", macros: { kcal: 171, protein: 9, carbs: 14, fat: 8, fiber: 6 } },
        { id: "corn", name: "Corn on the Cob", servingLabel: "1 cob", macros: { kcal: 148, protein: 5, carbs: 16, fat: 6 } },
        { id: "broccoli", name: "Chargrilled Broccolini", servingLabel: "Regular side", macros: { kcal: 72, protein: 4, carbs: 3, fat: 4 } },
        { id: "garlic-bread", name: "Garlic Bread", servingLabel: "Regular side", macros: { kcal: 298, protein: 7, carbs: 35, fat: 14 } },
      ],
      drinks: [
        ...UK_COMMON_DRINKS,
        { id: "bottomless-zero", name: "Bottomless Coke Zero (2 cups)", servingLabel: "2 refills", macros: { kcal: 4, protein: 0, carbs: 0, fat: 0, caffeineMg: 78 } },
      ],
      dips: [
        NO_DIP,
        { id: "perinaise", name: "PERinaise", macros: { kcal: 132, protein: 0.4, carbs: 2.5, fat: 13 } },
        { id: "peri-med", name: "PERi-PERi Sauce (Medium)", macros: { kcal: 18, protein: 0.4, carbs: 1, fat: 1 } },
        { id: "halloumi", name: "Grilled Halloumi (Extra)", macros: { kcal: 268, protein: 18, carbs: 1, fat: 21 } },
      ],
    },
  },
  {
    matchBrand: /burger king/i,
    excludeItem: /fries|rings|drink/i,
    config: {
      chain: "Burger King UK",
      sizes: [
        { id: "reg", label: "Medium", sideMult: 1, drinkMult: 1 },
        { id: "lrg", label: "Large", sideMult: 1.35, drinkMult: 1.25 },
      ],
      sides: [
        { id: "fries", name: "Fries", servingLabel: "Regular", macros: { kcal: 300, protein: 3.5, carbs: 39, fat: 14, fiber: 3.5 } },
        { id: "rings", name: "Onion Rings (6 pc)", servingLabel: "6 pc", macros: { kcal: 256, protein: 4, carbs: 29, fat: 14 } },
        { id: "chilli-bites", name: "Chilli Cheese Bites (4 pc)", servingLabel: "4 pc", macros: { kcal: 230, protein: 9, carbs: 18, fat: 13 } },
      ],
      drinks: UK_COMMON_DRINKS,
      dips: [
        NO_DIP,
        { id: "bbq", name: "BBQ Dip", macros: { kcal: 46, protein: 0.2, carbs: 10.5, fat: 0.1 } },
        { id: "mayo", name: "Garlic & Herb Dip", macros: { kcal: 112, protein: 0.3, carbs: 2, fat: 11.5 } },
        { id: "ketchup", name: "Ketchup", macros: { kcal: 24, protein: 0.2, carbs: 5.5, fat: 0 } },
      ],
    },
  },
  {
    matchBrand: /popeyes/i,
    excludeItem: /fries|biscuit|mac|gravy|drink/i,
    config: {
      chain: "Popeyes UK",
      sizes: [
        { id: "reg", label: "Regular", sideMult: 1, drinkMult: 1 },
        { id: "lrg", label: "Large", sideMult: 1.35, drinkMult: 1.25 },
      ],
      sides: [
        { id: "cajun-fries", name: "Cajun Fries", servingLabel: "Regular", macros: { kcal: 360, protein: 4.5, carbs: 43, fat: 18 } },
        { id: "biscuit", name: "Buttermilk Biscuit", servingLabel: "1 biscuit", macros: { kcal: 224, protein: 4, carbs: 28, fat: 11 } },
        { id: "mac", name: "Mac & Cheese", servingLabel: "Regular", macros: { kcal: 278, protein: 12, carbs: 25, fat: 14 } },
        { id: "gravy", name: "Cajun Gravy", servingLabel: "Regular", macros: { kcal: 78, protein: 2, carbs: 8, fat: 4 } },
      ],
      drinks: UK_COMMON_DRINKS,
      dips: [
        NO_DIP,
        { id: "ranch", name: "Ranch Dip", macros: { kcal: 126, protein: 0.5, carbs: 2, fat: 13 } },
        { id: "bold-bbq", name: "Bold BBQ", macros: { kcal: 54, protein: 0.3, carbs: 12.5, fat: 0.1 } },
        { id: "mardi-gras", name: "Mardi Gras Mustard", macros: { kcal: 96, protein: 0.4, carbs: 4, fat: 8.5 } },
      ],
    },
  },
  {
    matchBrand: /subway/i,
    config: {
      chain: "Subway UK",
      sizes: [{ id: "std", label: "Meal Deal", sideMult: 1, drinkMult: 1 }],
      sides: [
        { id: "crisps", name: "Walkers Ready Salted", servingLabel: "32.5g bag", macros: { kcal: 171, protein: 2, carbs: 17, fat: 10 } },
        { id: "cookie", name: "Choc Chunk Cookie", servingLabel: "1 cookie", macros: { kcal: 215, protein: 2.5, carbs: 29, fat: 9.8 } },
        { id: "no-side", name: "No side", macros: ZERO_MACROS },
      ],
      drinks: UK_COMMON_DRINKS,
      dips: [
        NO_DIP,
        { id: "sw-chipotle", name: "Chipotle Southwest Sauce", macros: { kcal: 68, protein: 0.2, carbs: 1.5, fat: 7 } },
        { id: "sweet-onion", name: "Sweet Onion Sauce", macros: { kcal: 38, protein: 0.1, carbs: 9, fat: 0 } },
        { id: "light-mayo", name: "Light Mayo", macros: { kcal: 42, protein: 0.1, carbs: 1.5, fat: 4 } },
      ],
    },
  },
  {
    matchBrand: /five guys/i,
    config: {
      chain: "Five Guys UK",
      sizes: [
        { id: "reg", label: "Little Fries", sideMult: 1, drinkMult: 1 },
        { id: "lrg", label: "Regular Fries", sideMult: 1.85, drinkMult: 1.25 },
      ],
      sides: [
        { id: "fries", name: "Five Guys Fries", servingLabel: "Little", macros: { kcal: 526, protein: 8, carbs: 72, fat: 23, fiber: 7 } },
        { id: "cajun-fries", name: "Cajun Fries", servingLabel: "Little", macros: { kcal: 526, protein: 8, carbs: 72, fat: 23, fiber: 7 } },
        { id: "no-side", name: "No fries", macros: ZERO_MACROS },
      ],
      drinks: [
        ...UK_COMMON_DRINKS,
        { id: "fg-shake", name: "Five Guys Shake (Vanilla)", servingLabel: "1 cup", macros: { kcal: 670, protein: 12, carbs: 75, fat: 36 } },
      ],
      dips: [NO_DIP],
    },
  },
  {
    matchBrand: /wingstop/i,
    config: {
      chain: "Wingstop UK",
      sizes: [
        { id: "reg", label: "Regular", sideMult: 1, drinkMult: 1 },
        { id: "lrg", label: "Large", sideMult: 1.4, drinkMult: 1.25 },
      ],
      sides: [
        { id: "fries", name: "Seasoned Fries", servingLabel: "Regular", macros: { kcal: 390, protein: 5, carbs: 49, fat: 19 } },
        { id: "veggie", name: "Veggie Sticks", servingLabel: "Regular", macros: { kcal: 42, protein: 1.2, carbs: 8, fat: 0.3 } },
        { id: "corn", name: "Cajun Corn", servingLabel: "Regular", macros: { kcal: 165, protein: 5, carbs: 24, fat: 6 } },
      ],
      drinks: UK_COMMON_DRINKS,
      dips: [
        NO_DIP,
        { id: "ranch", name: "Wingstop Ranch", macros: { kcal: 210, protein: 0.8, carbs: 2.5, fat: 22 } },
        { id: "blue-cheese", name: "Blue Cheese Dip", macros: { kcal: 195, protein: 1.5, carbs: 2, fat: 20 } },
        { id: "honey-mustard", name: "Honey Mustard", macros: { kcal: 118, protein: 0.4, carbs: 11, fat: 8 } },
      ],
    },
  },
  {
    matchBrand: /greggs/i,
    config: {
      chain: "Greggs",
      sizes: [{ id: "std", label: "Meal Deal", sideMult: 1, drinkMult: 1 }],
      sides: [
        { id: "no-side", name: "No side", macros: ZERO_MACROS },
        { id: "crisps", name: "Ready Salted Crisps", servingLabel: "32.5g bag", macros: { kcal: 168, protein: 2, carbs: 17, fat: 10 } },
        { id: "wedges", name: "Southern Fried Wedges", servingLabel: "1 box", macros: { kcal: 294, protein: 4, carbs: 41, fat: 12 } },
        { id: "sausage-roll", name: "+ Sausage Roll", servingLabel: "1 roll", macros: { kcal: 327, protein: 9, carbs: 24, fat: 22 } },
      ],
      drinks: [
        { id: "americano", name: "Black Americano", servingLabel: "Regular", macros: { kcal: 5, protein: 0, carbs: 0, fat: 0, caffeineMg: 150 } },
        { id: "flat-white", name: "Flat White", servingLabel: "Regular", macros: { kcal: 108, protein: 6.5, carbs: 9, fat: 5, caffeineMg: 160 } },
        ...UK_COMMON_DRINKS,
      ],
      dips: [NO_DIP],
    },
  },
  {
    matchBrand: /wagamama|tortilla|leon|itsu/i,
    config: {
      chain: "Restaurant Meal",
      sizes: [{ id: "std", label: "Meal", sideMult: 1, drinkMult: 1 }],
      sides: [
        { id: "no-side", name: "No side", macros: ZERO_MACROS },
        { id: "edamame", name: "Chilli Garlic Edamame", servingLabel: "1 bowl", macros: { kcal: 196, protein: 16, carbs: 12, fat: 9, fiber: 7 } },
        { id: "gyoza", name: "Chicken Gyoza (5 pc)", servingLabel: "5 pc", macros: { kcal: 248, protein: 13, carbs: 29, fat: 8.5 } },
        { id: "chips", name: "Tortilla Chips & Salsa", servingLabel: "1 side", macros: { kcal: 235, protein: 3.5, carbs: 30, fat: 11 } },
      ],
      drinks: [
        ...UK_COMMON_DRINKS,
        { id: "green-tea", name: "Green Tea", servingLabel: "1 cup", macros: { kcal: 0, protein: 0, carbs: 0, fat: 0, caffeineMg: 30 } },
      ],
      dips: [NO_DIP],
    },
  },
];

export function getChainMealConfig(food: FoodItem): ChainMealConfig | null {
  if (food.category !== "restaurant") return null;
  const brand = food.brand ?? "";
  for (const entry of CHAIN_CONFIGS) {
    if (!entry.matchBrand.test(brand)) continue;
    if (entry.excludeItem && entry.excludeItem.test(food.name)) return null;
    return entry.config;
  }
  return null;
}

export function scaleOptionMacros(m: MacroValues, mult: number): MacroValues {
  return {
    kcal: Math.round(m.kcal * mult),
    protein: Math.round(m.protein * mult * 10) / 10,
    carbs: Math.round(m.carbs * mult * 10) / 10,
    fat: Math.round(m.fat * mult * 10) / 10,
    fiber: m.fiber !== undefined ? Math.round(m.fiber * mult * 10) / 10 : undefined,
    caffeineMg: m.caffeineMg !== undefined ? Math.round(m.caffeineMg * mult) : undefined,
  };
}

export function combineMacros(list: MacroValues[]): MacroValues {
  return list.reduce<MacroValues>(
    (acc, m) => ({
      kcal: Math.round(acc.kcal + m.kcal),
      protein: Math.round((acc.protein + m.protein) * 10) / 10,
      carbs: Math.round((acc.carbs + m.carbs) * 10) / 10,
      fat: Math.round((acc.fat + m.fat) * 10) / 10,
      fiber:
        (acc.fiber ?? 0) + (m.fiber ?? 0) > 0
          ? Math.round(((acc.fiber ?? 0) + (m.fiber ?? 0)) * 10) / 10
          : undefined,
      caffeineMg:
        (acc.caffeineMg ?? 0) + (m.caffeineMg ?? 0) > 0
          ? Math.round((acc.caffeineMg ?? 0) + (m.caffeineMg ?? 0))
          : undefined,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );
}
