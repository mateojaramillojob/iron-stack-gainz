// Ink drawings of each exercise, as start and end positions sharing one frame.
// Sources and licence: public/exercises/ATTRIBUTION.md
const ILLUSTRATIONS: Record<string, string> = {
  // Back
  "Lat Pulldown": "lat-pulldown",
  "Seated Cable Row": "seated-cable-row",
  "Chest-Supported Row": "chest-supported-row",
  "Pull-Ups": "pull-ups",
  "Assisted Pull-Ups": "assisted-pull-ups",
  "Machine Row": "machine-row",
  "Dumbbell Row": "dumbbell-row",
  "Bent-Over Row (BB)": "bent-over-row",
  "T-Bar Row": "t-bar-row",
  // Quads
  "Squats (BB)": "squats-bb",
  "Squats": "squats-bb",
  "Squats (Machine)": "squats-machine",
  "Hack Squat": "hack-squat",
  "Leg Press": "leg-press",
  "Leg Extension": "leg-extension",
  "Walking Lunges": "walking-lunges",
  "Step Ups": "step-ups",
  "Calf raises": "calf-raises",
  "Calf Raises": "calf-raises",
  "Seated Calf Raises": "seated-calf-raise",
  "Leg Press Calf Raises": "leg-press-calf-raise",
  "Barbell Calf Raises": "barbell-calf-raise",
  "Dumbbell Squats": "dumbbell-squats",
  // Glutes / Hams
  "RDLs": "rdls",
  "Hamstring Curls": "hamstring-curls",
  "Seated Leg Curl": "seated-leg-curl",
  "Nordic Curls": "nordic-curls",
  "Hip Thrusts": "hip-thrusts",
  "Machine Hip Thrust": "machine-hip-thrust",
  "Smith Machine RDLs": "smith-rdls",
  "Dumbbell RDLs": "dumbbell-rdls",
  "Standing Leg Curl": "standing-leg-curl",
  "Smith Machine Split Squats": "smith-split-squats",
  "Machine Kickbacks": "machine-kickbacks",
  "Hip Abduction Machine": "hip-abduction-machine",
  "Glute Bridge": "glute-bridge",
  "Bulgarian Split Squats": "bulgarian-split-squats",
  "Cable Kickbacks": "cable-kickbacks",
  "Cable Abductions": "cable-abductions",
  // Chest
  "Bench Press": "bench-press",
  "Incline DB Press": "incline-db-press",
  "Incline BB Press": "incline-bb-press",
  "Machine Chest Press": "machine-chest-press",
  "Incline Machine Press": "incline-machine-press",
  "Smith Machine Bench Press": "smith-bench-press",
  "Dumbbell Bench Press": "dumbbell-bench-press",
  "Smith Machine Incline Press": "smith-incline-press",
  // Shoulders
  "Shoulder Press (BB)": "shoulder-press-bb",
  "Shoulder Press (DB)": "shoulder-press-db",
  "Machine Shoulder Press": "machine-shoulder-press",
  "Arnold Press": "arnold-press",
  "Lateral Raises": "lateral-raises",
  "Machine Lateral Raises": "machine-lateral-raises",
  "Cable Lateral Raises": "cable-lateral-raises",
  "Rear Delt Fly": "rear-delt-fly",
  "Reverse Pec Deck": "reverse-pec-deck",
  "Cable Rear Delt Fly": "cable-rear-delt-fly",
  "Face Pulls": "face-pulls",
  // Arms
  "Bicep Curls": "bicep-curls",
  "Hammer Curls": "hammer-curls",
  "Preacher Curls": "preacher-curls",
  "Cable Curls": "cable-curls",
  "Tricep Pushdowns": "tricep-pushdowns",
  "Overhead Extensions": "overhead-extensions",
  "Skullcrushers": "skullcrushers",
  "Dips": "dips",
  "Machine Bicep Curl": "machine-bicep-curl",
  "Cable Hammer Curls": "cable-hammer-curls",
  "Machine Tricep Extension": "machine-tricep-extension",
  "Machine Dips": "machine-dips",
  // Core
  "Hanging Leg Raises": "hanging-leg-raises",
  "Captain's Chair Leg Raises": "captains-chair-leg-raises",
  "Lying Leg Raises": "lying-leg-raises",
  "Machine Crunch": "machine-crunch",
  "Decline Crunches": "decline-crunches",
  "Russian Twists": "russian-twists",
  "Cable Crunches": "cable-crunches",
  "Weighted Plank": "weighted-plank",
};

// Held positions, or drawings where a single pose says it all.
const SINGLE_POSE = new Set([
  "cable-abductions", "cable-lateral-raises", "captains-chair-leg-raises", "chest-supported-row",
  "hanging-leg-raises", "hip-thrusts", "machine-hip-thrust", "reverse-pec-deck", "russian-twists",
  "weighted-plank",
]);

/** Image URLs in order, start first. Empty when there's no drawing. */
export function getExerciseImages(exerciseName: string): string[] {
  const slug = ILLUSTRATIONS[exerciseName];
  if (!slug) return [];
  const poses = SINGLE_POSE.has(slug) ? [1] : [1, 2];
  return poses.map((n) => `${import.meta.env.BASE_URL}exercises/${slug}-${n}.webp`);
}
