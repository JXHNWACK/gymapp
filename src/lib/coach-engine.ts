import { estimate1RM, formatWeight, goalLabel } from "./nutrition";
import { MacroValues, UserProfile, WorkoutPlanDay, WorkoutSessionLog } from "./types";

export interface CoachContext {
  profile: UserProfile;
  consumed: MacroValues;
  targets: MacroValues;
  isTrainingDay: boolean;
  plannedToday?: WorkoutPlanDay;
  recentSessions: WorkoutSessionLog[];
  todayMealsCount: number;
}

export function buildLocalCoachReply(prompt: string, ctx: CoachContext): string {
  const q = prompt.toLowerCase();
  const remKcal = ctx.targets.kcal - ctx.consumed.kcal;
  const remProtein = Math.max(0, ctx.targets.protein - ctx.consumed.protein);
  const remCarbs = Math.max(0, ctx.targets.carbs - ctx.consumed.carbs);
  const remFat = Math.max(0, ctx.targets.fat - ctx.consumed.fat);

  // Pull best lift summary for context
  const liftMap = new Map<string, { best1RM: number; weight: number; reps: number; date: string }>();
  for (const session of ctx.recentSessions) {
    for (const ex of session.exercises) {
      for (const s of ex.sets) {
        if (!s.completed || s.type === "warmup") continue;
        const est = estimate1RM(s.weightKg, s.reps);
        const prev = liftMap.get(ex.name);
        if (!prev || est > prev.best1RM) {
          liftMap.set(ex.name, { best1RM: est, weight: s.weightKg, reps: s.reps, date: session.date });
        }
      }
    }
  }

  // Fast food / restaurant picks
  if (
    q.includes("nando") ||
    q.includes("greggs") ||
    q.includes("pret") ||
    q.includes("mcdonald") ||
    q.includes("wagamama") ||
    q.includes("restaurant") ||
    q.includes("takeaway") ||
    q.includes("eat out")
  ) {
    return [
      `Based on **${Math.max(0, Math.round(remKcal))} kcal** and **${Math.round(remProtein)}g protein** remaining today (${goalLabel(ctx.profile.goal)}):`,
      "",
      `- **Nando's UK:** Chicken Butterfly (Medium) + Macho Peas → **~503 kcal · 72g P / 15g C / 16g F**. Swap chips for spicy rice if it's a training day.`,
      `- **Wagamama:** Chicken Ramen instead of Katsu Curry saves ~680 kcal (**~615 kcal · 43g P / 74g C / 15g F**).`,
      `- **Pret A Manger:** Smoked Salmon & Edamame Bowl + Egg & Spinach Protein Pot (**~556 kcal · 42g P**).`,
      `- **Greggs:** Chargrill Chicken Oval Bite (**~379 kcal · 25g P**) beats the Steak Bake by ~11g protein for fewer calories.`,
      "",
      `_Ref numbers are UK menu guides—confirm exact sauce/side add-ons in the Spotlight bar._`,
    ].join("\n");
  }

  // Pre-workout meal advice
  if (q.includes("pre-workout") || q.includes("pre workout") || q.includes("before gym")) {
    const workoutName = ctx.plannedToday && !ctx.plannedToday.isRest ? ctx.plannedToday.label : "your next session";
    return [
      `For **${workoutName}** (60–90 min beforehand), aim for **easy carbs + lean protein** and keep fat low so digestion stays light:`,
      "",
      `- **Quick supermarket combo (10 mins):** Warburtons Protein Bagel + 1 scoop Myprotein Impact Whey + 1 banana → **~456 kcal · 36g P / 69g C / 4g F**.`,
      `- **Grab & go:** Arla Protein Yogurt Pouch + banana → **~251 kcal · 21g P / 41g C / 1g F**.`,
      `- **Higher-calorie option:** 50g Quaker Oats + 1 scoop whey + blueberries → **~358 kcal · 29g P / 46g C / 6g F**.`,
      "",
      `Hydrate with 500 ml water + a pinch of salt beforehand.`,
    ].join("\n");
  }

  // Lift review / plateau / progressive overload
  if (
    q.includes("lift") ||
    q.includes("progress") ||
    q.includes("plateau") ||
    q.includes("bench") ||
    q.includes("squat") ||
    q.includes("weight") ||
    q.includes("gym") ||
    q.includes("review")
  ) {
    const topLifts = [...liftMap.entries()]
      .sort((a, b) => b[1].best1RM - a[1].best1RM)
      .slice(0, 3);

    const lines = [
      `Here's a quick read from your **${ctx.recentSessions.length} logged sessions**:`,
      "",
    ];

    if (topLifts.length > 0) {
      for (const [name, stat] of topLifts) {
        lines.push(
          `- **${name}:** top set **${formatWeight(stat.weight, ctx.profile.unit)} × ${stat.reps}** (est. 1RM **${formatWeight(stat.best1RM, ctx.profile.unit)}**)`
        );
      }
      lines.push("");
    }

    lines.push(
      `**Next progression rule (Double Progression):**`,
      `1. Keep the same kg until you hit the top of your rep range on **all working sets** at 1–2 RIR.`,
      `2. Next session, add **+2.5 kg** on upper body compounds (or **+5 kg** on squats/RDLs) and drop back to the bottom of the rep range.`,
      `3. If a lift stalls for 2 consecutive sessions on a **${goalLabel(ctx.profile.goal)}**, take a 1-week pivot (-20% sets, keep load sharp) and check sleep + pre-workout carbs.`
    );

    return lines.join("\n");
  }

  // Evening / what to eat next (default contextual answer)
  if (remKcal <= 50 && remProtein <= 15) {
    return [
      `You've basically hit today's target (**${Math.round(ctx.consumed.kcal)} / ${ctx.targets.kcal} kcal**, **${Math.round(ctx.consumed.protein)}g protein**).`,
      "",
      `- If you're genuinely hungry, keep it light and protein-dense: **170g Fage 0%** + blueberries (~149 kcal · 18g P) or **Clear Whey** (84 kcal · 20g P).`,
      `- Otherwise wrap up with water/herbal tea and prep tomorrow's **${ctx.isTrainingDay ? "training carbs" : "breakfast"}**.`,
    ].join("\n");
  }

  const ideas: string[] = [];
  if (remProtein >= 35 && remKcal >= 400) {
    ideas.push(
      `**M&S High Protein Chicken Arrabbiata** (~425 kcal · 40g P / 49g C / 6g F) — zero prep, fits right in.`
    );
    ideas.push(
      `**150g Tesco Chicken Mini Fillets + ½ Tilda Basmati pouch** (~385 kcal · 49g P / 35g C / 5g F).`
    );
  }
  if (remProtein >= 20 && remKcal < 400) {
    ideas.push(
      `**200g Tesco Skyr + ½ scoop whey** (~183 kcal · 34g P / 9g C / 1g F) — highest protein-per-calorie fix.`
    );
    ideas.push(
      `**1 drained tin Tesco Tuna + 2 Warburtons Thins** (~322 kcal · 36g P / 37g C / 3g F).`
    );
  }
  if (ideas.length === 0) {
    ideas.push(
      `**Aldi Brooklea Protein Pudding** (~152 kcal · 20g P) or a **Barebells Bar** (~200 kcal · 20g P).`
    );
    ideas.push(
      `**3 Large Free-Range Eggs + 1 Warburtons Thin** (~334 kcal · 25g P / 20g C / 17g F).`
    );
  }

  return [
    `Right now you have **${Math.round(remKcal)} kcal** left (**${Math.round(remProtein)}g P · ${Math.round(remCarbs)}g C · ${Math.round(remFat)}g F**). ${ctx.isTrainingDay ? "Because today is a **training day**, prioritise carbs around your session." : "Rest day—lean protein + veg will keep fullness high."}`,
    "",
    `**Best UK picks to close your gap:**`,
    ...ideas.map((i) => `- ${i}`),
    "",
    `_Tip: Add your \`GEMINI_API_KEY\` on the server for live conversational AI coaching beyond these grounded presets._`,
  ].join("\n");
}
