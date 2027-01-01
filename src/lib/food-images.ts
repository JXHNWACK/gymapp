/**
 * Maps foods & UK chain meals to cohesive local editorial dish photography
 * when a live Open Food Facts pack photo or user-snapped photo is unavailable.
 */
export function resolveDishPhoto(name?: string, brand?: string): string | undefined {
  const text = `${brand ?? ""} ${name ?? ""}`.toLowerCase();

  if (/ramen|noodle|katsu|donburi|teriyaki|itsu|wagamama/.test(text)) {
    return "/images/food-ramen.jpg";
  }
  if (/tender|wing|nugget|popeyes|kfc|wingstop|mini fillet/.test(text)) {
    return "/images/food-tenders.jpg";
  }
  if (/big mac|burger|whopper|five guys|cheeseburger|mcchicken|pepperoni|domino|pizza|bake|sausage roll|greggs/.test(text)) {
    return "/images/food-burger.jpg";
  }
  if (/yogurt|skyr|fage|ayla|arla|pudding|cottage cheese|blueberr|banana|avocado|granola|oats|porridge/.test(text)) {
    return "/images/food-yogurt.jpg";
  }
  if (/whey|protein bar|grenade|barebells|shake|flat white|latte|costa|starbucks|myprotein/.test(text)) {
    return "/images/food-protein.jpg";
  }
  if (/egg|bagel|mcmuffin|breakfast/.test(text)) {
    return "/images/food-breakfast.jpg";
  }
  if (/sandwich|sub|subway|pret|wrap|oval bite|meal deal|boots|thin|burrito|tortilla|leon|tuna|salmon/.test(text)) {
    return "/images/food-sandwich.jpg";
  }
  if (/nando|chicken|rice|peas|chips|sweet potato|beef|mince|arrabbiata/.test(text)) {
    return "/images/food-chicken.jpg";
  }

  return "/images/hero-food.jpg";
}
