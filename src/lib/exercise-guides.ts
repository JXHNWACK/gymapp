import { ExerciseDefinition } from "./types";

export interface ExerciseVisualGuide {
  image: string;
  frames: [string, string];
  tempo: string;
  steps: [string, string, string];
  avoid: string;
  videoUrl: string;
  embedId?: string;
}

const VERIFIED_EMBEDS: Partial<Record<string, string>> = {
  // Original 5 HTTP 200 oEmbed verified
  "ex-bench-barbell": "vcBig73ojpE",
  "ex-tricep-pushdown": "_w-HpW70nSQ",
  "ex-back-squat": "vmNPOjaGrVE",
  "ex-rdl": "0a_fVS2s4Ho",
  "ex-cable-row": "7o2oolbmzeI",
  // Additional HTTP 200 oEmbed verified tutorials
  "ex-lat-pulldown": "CAwf7n6Luuc",
  "ex-incline-db-press": "8iPEnn-ltC8",
  "ex-ohp-barbell": "2yjwXTZQDDI",
  "ex-seated-db-shoulder": "0JfYxMRsUCQ",
  "ex-bb-row": "vT2GjY_Umpw",
  "ex-cable-fly": "eozdVDA78K0",
  "ex-bulgarian-split": "2C-uNgKwPLE",
  "ex-hack-squat": "0tn5K9NlCfo",
  "ex-leg-press": "IZxyjW7MPJQ",
  "ex-leg-extension": "YyvSfVjQeL0",
  "ex-lying-leg-curl": "1Tq3QdYUuHs",
  "ex-lateral-raise-db": "3VcKaXpzqRo",
  "ex-hammer-curl": "zC3nLlEvin4",
  "ex-overhead-tricep": "YbX7Wd8jQ-Q",
  "ex-pullup": "eGo4IYlbE5g",
  "ex-face-pull": "rep-qVOkqgk",
};

const IMAGE_FOLDER_ALIAS: Partial<Record<string, string>> = {
  "ex-pec-deck": "ex-cable-fly",
  "ex-smith-squat": "ex-hack-squat",
  "ex-face-pull": "ex-rear-delt-fly",
  "ex-preacher-curl": "ex-bayesian-curl",
  "ex-lying-leg-curl": "ex-ham-curl",
  "ex-hip-thrust": "ex-rdl",
  "ex-dips": "ex-bench-barbell",
};

export function getExerciseImage(exercise: ExerciseDefinition): string {
  if (exercise.id.startsWith("cex-")) {
    return "/images/hero-gym.jpg";
  }
  const folder = IMAGE_FOLDER_ALIAS[exercise.id] ?? exercise.id;
  return `/exercises/${folder}/0.jpg`;
}

export function getExerciseFrames(exercise: ExerciseDefinition): [string, string] {
  if (exercise.id.startsWith("cex-")) {
    return ["/images/hero-gym.jpg", "/images/split-push.jpg"];
  }
  const folder = IMAGE_FOLDER_ALIAS[exercise.id] ?? exercise.id;
  return [`/exercises/${folder}/0.jpg`, `/exercises/${folder}/1.jpg`];
}

export function getExerciseGuide(exercise: ExerciseDefinition): ExerciseVisualGuide {
  const image = getExerciseImage(exercise);
  const frames = getExerciseFrames(exercise);
  const embedId = VERIFIED_EMBEDS[exercise.id];
  const videoUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${exercise.name} proper form tutorial`
  )}`;

  const byGroup: Record<
    string,
    Omit<ExerciseVisualGuide, "image" | "frames" | "videoUrl" | "embedId">
  > = {
    horizontal_press: {
      tempo: "3s down · 1s pause · drive up",
      steps: [
        "Set eyes under the bar, plant feet flat, and pull shoulder blades gently back and down.",
        "Unrack and lower under control to mid-chest with elbows roughly 45° from your torso.",
        "Press up smoothly to lockout without bouncing off your chest or lifting hips.",
      ],
      avoid: "Flaring elbows to 90° straight out or losing upper-back tension at the bottom.",
    },
    incline_press: {
      tempo: "3s down · soft pause · drive",
      steps: [
        "Set bench to a moderate 30° angle and pin shoulder blades into the pad.",
        "Lower dumbbells/bar slowly until you feel a strong stretch across the upper chest.",
        "Press up and slightly inward to keep tension directly on upper pecs.",
      ],
      avoid: "Setting the bench too steep (45°+) where front delts take over.",
    },
    chest_fly: {
      tempo: "2s stretch · 1s squeeze",
      steps: [
        "Step slightly forward so cables pull gently across your chest before rep one.",
        "Keep a fixed soft bend in both elbows and open wide until a clean chest stretch.",
        "Sweep forearms together in an arc and pause 1 second at peak contraction.",
      ],
      avoid: "Turning the fly into a press or shrugging shoulders up toward your ears.",
    },
    vertical_pull: {
      tempo: "1s pull · 1s squeeze · 2–3s up",
      steps: [
        "Lock thighs securely under the pad and grip just outside shoulder width.",
        "Initiate by depressing your shoulders, then drive elbows straight down into your pockets.",
        "Control the weight back up until lats reach a full, long stretch.",
      ],
      avoid: "Swinging backward aggressively with momentum to yank the stack down.",
    },
    horizontal_pull: {
      tempo: "1s row · 1s squeeze · 2s stretch",
      steps: [
        "Keep chest braced or spine flat neutral—avoid rounding your lower back.",
        "Pull elbows back past your ribs rather than curling with your wrists.",
        "Allow shoulders to glide smoothly forward at full extension on every rep.",
      ],
      avoid: "Shrugging traps up or using jerky hip rock to move heavier weight.",
    },
    vertical_press: {
      tempo: "2s down · steady drive up",
      steps: [
        "Brace abs and glutes firmly so ribs stay stacked over hips.",
        "Keep wrists neutral directly over elbows throughout the entire press.",
        "Press straight overhead and finish with arms stacked cleanly beside your ears.",
      ],
      avoid: "Over-arching your lower back or stopping halfway down on each rep.",
    },
    lateral_raise: {
      tempo: "1s raise · 0.5s hold · 2s lower",
      steps: [
        "Stand tall with slight torso lean forward and arms ~20° in front of your body.",
        "Lead with the elbows to shoulder height while keeping hands relaxed.",
        "Lower under full control so tension never completely disappears.",
      ],
      avoid: "Using heavy momentum/hip swing or raising arms behind your body.",
    },
    rear_delt: {
      tempo: "1s sweep · 1s hold · 2s return",
      steps: [
        "Adjust seat so handles line up directly with shoulder height.",
        "Keep traps relaxed down and sweep arms wide out to the sides.",
        "Control back to centre without slamming the plates.",
      ],
      avoid: "Pinching shoulder blades too aggressively before rear delts fire.",
    },
    squat_pattern: {
      tempo: "3s down · smooth drive up",
      steps: [
        "Take a big 360° brace into your belly before unlocking hips and knees together.",
        "Sit down smoothly while keeping knees tracking over toes and heels planted.",
        "Drive up through mid-foot keeping chest angle steady out of the hole.",
      ],
      avoid: "Letting knees cave inward or cutting depth short as weight rises.",
    },
    quad_iso: {
      tempo: "1s extend · 1s squeeze · 2s down",
      steps: [
        "Align knee joint right beside the machine pivot and clamp handles tight.",
        "Drive shins upward smoothly until knees reach full lockout.",
        "Lower slowly all the way back to a deep quad stretch.",
      ],
      avoid: "Kicking the pad up with momentum or lifting hips off the seat.",
    },
    unilateral_leg: {
      tempo: "3s down · controlled drive",
      steps: [
        "Rest back laces lightly on bench with most of your weight over front mid-foot.",
        "Drop back knee gently toward the floor with a slight forward torso lean.",
        "Push hard through front foot to stand without locking out aggressively.",
      ],
      avoid: "Placing feet too close together or balancing too much weight on the back leg.",
    },
    hinge_pattern: {
      tempo: "3s hinge · feel stretch · drive hips",
      steps: [
        "Keep soft unlocked knees and drag bar/dumbbells tight against thighs.",
        "Push hips straight back as if closing a car door with your glutes.",
        "Reverse once hips stop travelling backward—usually just past knee height.",
      ],
      avoid: "Rounding the lower back trying to force the weight to touch the floor.",
    },
    ham_iso: {
      tempo: "1s curl · 1s squeeze · 2–3s out",
      steps: [
        "Clamp thigh pad firmly down so your pelvis cannot shift upward.",
        "Curl heels cleanly beneath the seat and hold peak squeeze for half a second.",
        "Extend knees slowly back to straight for a full hamstring stretch.",
      ],
      avoid: "Shortening the stretch range or letting hips pop up off the pad.",
    },
    bicep_curl: {
      tempo: "1s curl · 1s squeeze · 2–3s lower",
      steps: [
        "Pin upper arms still beside (or slightly behind) your ribs.",
        "Curl smoothly with full grip tension without swinging shoulders forward.",
        "Lower all the way down until elbows reach a full controlled stretch.",
      ],
      avoid: "Heaving the weight up using your hips and lower back.",
    },
    tricep_iso: {
      tempo: "1s lock · 0.5s squeeze · 2s stretch",
      steps: [
        "Keep upper arms locked completely still—only the elbow joint moves.",
        "Extend smoothly to full straight-arm lockout and pause briefly.",
        "Let forearms travel back far enough to load a deep tricep stretch.",
      ],
      avoid: "Drifting elbows forward/back to turn the set into a shoulder pressdown.",
    },
    core: {
      tempo: "1s curl · 1s squeeze · 2s extend",
      steps: [
        "Anchor hands next to your temples and keep hips locked directly above knees.",
        "Round your upper spine downward, pulling ribcage toward pelvis.",
        "Return smoothly until abs stretch lightly before the next rep.",
      ],
      avoid: "Simply hinging at the hips with a flat back instead of flexing your abs.",
    },
  };

  const preset = byGroup[exercise.swapGroup] ?? {
    tempo: "2–3s eccentric · controlled drive",
    steps: [
      exercise.cue,
      "Move through the full comfortable range of motion with steady breathing.",
      "Stop each working set with 1–2 solid reps in reserve and strict control.",
    ],
    avoid: "Using jerky momentum or sacrificing range of motion just to add weight.",
  };

  return { image, frames, videoUrl, embedId, ...preset };
}

export const PLAN_TEMPLATES: Array<{
  id: "ppl" | "upper_lower" | "full_body";
  title: string;
  daysLabel: string;
  durationLabel: string;
  tagline: string;
  image: string;
}> = [
  {
    id: "ppl",
    title: "5-Day Hybrid Split",
    daysLabel: "5 days / wk",
    durationLabel: "~55 min",
    tagline: "Push · Pull · Legs · Upper · Lower for max muscle growth.",
    image: "/images/split-push.jpg",
  },
  {
    id: "upper_lower",
    title: "Upper / Lower",
    daysLabel: "4 days / wk",
    durationLabel: "~55 min",
    tagline: "Balanced strength & hypertrophy with 3 recovery days.",
    image: "/images/hero-gym.jpg",
  },
  {
    id: "full_body",
    title: "Full Body",
    daysLabel: "3 days / wk",
    durationLabel: "~50 min",
    tagline: "High efficiency for busy weeks and steady progression.",
    image: "/images/split-legs.jpg",
  },
];
