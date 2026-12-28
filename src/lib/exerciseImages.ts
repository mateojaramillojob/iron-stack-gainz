// Ink drawings of each exercise, as start and end positions sharing one frame.
// Sources and licence: public/exercises/ATTRIBUTION.md
const ILLUSTRATIONS: Record<string, string> = {
  // Back
  "Lat Pulldown": "lat-pulldown",
  "Seated Cable Row": "seated-cable-row",
  "Chest-Supported Row": "chest-supported-row",
  "Pull-Ups": "pull-ups",
  "Assisted Pull-Ups": "pull-ups",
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
  // Glutes / Hams
  "RDLs": "rdls",
  "Hamstring Curls": "hamstring-curls",
  "Seated Leg Curl": "seated-leg-curl",
  "Nordic Curls": "nordic-curls",
  "Hip Thrusts": "hip-thrusts",
  "Machine Hip Thrust": "hip-thrusts",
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
  // Shoulders
  "Shoulder Press (BB)": "shoulder-press-bb",
  "Shoulder Press (DB)": "shoulder-press-db",
  "Machine Shoulder Press": "machine-shoulder-press",
  "Arnold Press": "arnold-press",
  "Lateral Raises": "lateral-raises",
  "Machine Lateral Raises": "lateral-raises",
  "Cable Lateral Raises": "cable-lateral-raises",
  "Rear Delt Fly": "rear-delt-fly",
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
  // Core
  "Hanging Leg Raises": "hanging-leg-raises",
  "Russian Twists": "russian-twists",
  "Cable Crunches": "cable-crunches",
  "Weighted Plank": "weighted-plank",
};

// Held positions, or drawings where a single pose says it all.
const SINGLE_POSE = new Set([
  "cable-lateral-raises", "chest-supported-row", "face-pulls", "hanging-leg-raises",
  "hip-thrusts", "russian-twists", "weighted-plank",
]);

/** Image URLs in order, start first. Empty when there's no drawing. */
export function getExerciseImages(exerciseName: string): string[] {
  const slug = ILLUSTRATIONS[exerciseName];
  if (!slug) return [];
  const poses = SINGLE_POSE.has(slug) ? [1] : [1, 2];
  return poses.map((n) => `${import.meta.env.BASE_URL}exercises/${slug}-${n}.webp`);
}
