import { getMuscleGroupForExercise } from "@/lib/exerciseLibrary";

export interface ExerciseVersion {
  name: string;
  /** What you do it on, short enough for a button. */
  label: string;
}

export interface Movement {
  name: string;
  /** The first one is the default: the machine, wherever there is one. */
  versions: ExerciseVersion[];
}

const movement = (name: string, ...versions: [label: string, exerciseName: string][]): Movement => ({
  name,
  versions: versions.map(([label, exerciseName]) => ({ label, name: exerciseName })),
});

// The same movement on different equipment. Each version keeps its own name, so
// history and bests stay separate: 40 kg on a machine isn't 40 kg on a bar.
export const MOVEMENTS: Movement[] = [
  // Glutes / Hams
  movement("Hip thrust", ["Machine", "Machine Hip Thrust"], ["Bench", "Hip Thrusts"], ["Floor", "Glute Bridge"]),
  movement("Romanian deadlift", ["Smith machine", "Smith Machine RDLs"], ["Barbell", "RDLs"], ["Dumbbells", "Dumbbell RDLs"]),
  movement("Leg curl", ["Lying machine", "Hamstring Curls"], ["Seated machine", "Seated Leg Curl"], ["Standing machine", "Standing Leg Curl"], ["Bodyweight", "Nordic Curls"]),
  movement("Split squat", ["Smith machine", "Smith Machine Split Squats"], ["Bench", "Bulgarian Split Squats"]),
  movement("Glute kickback", ["Machine", "Machine Kickbacks"], ["Cable", "Cable Kickbacks"]),
  movement("Hip abduction", ["Machine", "Hip Abduction Machine"], ["Cable", "Cable Abductions"]),
  // Shoulders
  movement("Shoulder press", ["Machine", "Machine Shoulder Press"], ["Dumbbells", "Shoulder Press (DB)"], ["Barbell", "Shoulder Press (BB)"], ["Arnold", "Arnold Press"]),
  movement("Lateral raise", ["Machine", "Machine Lateral Raises"], ["Cable", "Cable Lateral Raises"], ["Dumbbells", "Lateral Raises"]),
  movement("Rear delt fly", ["Machine", "Reverse Pec Deck"], ["Bench", "Rear Delt Fly"], ["Cable", "Cable Rear Delt Fly"]),
  // Back
  movement("Pulldown", ["Machine", "Lat Pulldown"], ["Assisted", "Assisted Pull-Ups"], ["Bodyweight", "Pull-Ups"]),
  movement("Row", ["Machine", "Machine Row"], ["Bench", "Chest-Supported Row"], ["Cable", "Seated Cable Row"], ["T-bar", "T-Bar Row"], ["Barbell", "Bent-Over Row (BB)"], ["Dumbbell", "Dumbbell Row"]),
  // Quads
  movement("Squat", ["Smith machine", "Squats (Machine)"], ["Hack squat", "Hack Squat"], ["Barbell", "Squats (BB)"], ["Dumbbells", "Dumbbell Squats"]),
  movement("Calf raise", ["Standing machine", "Calf Raises"], ["Seated machine", "Seated Calf Raises"], ["Leg press", "Leg Press Calf Raises"], ["Barbell", "Barbell Calf Raises"]),
  // Chest
  movement("Bench press", ["Machine", "Machine Chest Press"], ["Smith machine", "Smith Machine Bench Press"], ["Barbell", "Bench Press"], ["Dumbbells", "Dumbbell Bench Press"]),
  movement("Incline press", ["Machine", "Incline Machine Press"], ["Smith machine", "Smith Machine Incline Press"], ["Barbell", "Incline BB Press"], ["Dumbbells", "Incline DB Press"]),
  // Arms
  movement("Bicep curl", ["Machine", "Machine Bicep Curl"], ["Bench", "Preacher Curls"], ["Cable", "Cable Curls"], ["Dumbbells", "Bicep Curls"]),
  movement("Hammer curl", ["Dumbbells", "Hammer Curls"], ["Cable", "Cable Hammer Curls"]),
  movement("Tricep extension", ["Machine", "Machine Tricep Extension"], ["Cable", "Tricep Pushdowns"], ["Bench", "Skullcrushers"], ["Overhead", "Overhead Extensions"]),
  movement("Dip", ["Machine", "Machine Dips"], ["Bodyweight", "Dips"]),
  // Core
  movement("Crunch", ["Machine", "Machine Crunch"], ["Cable", "Cable Crunches"], ["Bench", "Decline Crunches"]),
  movement("Leg raise", ["Captain's chair", "Captain's Chair Leg Raises"], ["Hanging", "Hanging Leg Raises"], ["Floor", "Lying Leg Raises"]),
];

const MOVEMENT_BY_EXERCISE = new Map(
  MOVEMENTS.flatMap((m) => m.versions.map((v) => [v.name, m] as const))
);
// Same lift, older spelling.
const ALIASES: Record<string, string> = { "Calf raises": "Calf Raises", Squats: "Squats (BB)" };

export function getMovement(exerciseName: string): Movement | undefined {
  return MOVEMENT_BY_EXERCISE.get(ALIASES[exerciseName] ?? exerciseName);
}

/** True when `version` is what `exerciseName` refers to, allowing for older spellings. */
export function isSameExercise(exerciseName: string, version: string): boolean {
  return (ALIASES[exerciseName] ?? exerciseName) === version;
}

/**
 * Moves every exercise in a day to its default version. Two exercises that
 * share a default (cable pushdowns and overhead extensions, say) would collapse
 * into the same machine, so the second one stays as it is.
 */
export function withDefaultVersions<T extends { name: string }>(exercises: T[]): T[] {
  const taken = new Set(exercises.map((e) => ALIASES[e.name] ?? e.name));
  return exercises.map((ex) => {
    const preferred = getMovement(ex.name)?.versions[0].name;
    if (!preferred || taken.has(preferred)) return ex;
    taken.add(preferred);
    return { ...ex, name: preferred };
  });
}

export function getVariantsFor(exerciseName: string): string[] {
  return getMovement(exerciseName)?.versions.map((v) => v.name).filter((n) => !isSameExercise(exerciseName, n)) ?? [];
}

/** Swap-only exercises aren't in the library, so take the group of another version. */
export function getGroupForAnyExercise(exerciseName: string): string {
  const direct = getMuscleGroupForExercise(exerciseName);
  if (direct !== "Other") return direct;
  for (const version of getMovement(exerciseName)?.versions ?? []) {
    const group = getMuscleGroupForExercise(version.name);
    if (group !== "Other") return group;
  }
  return "Other";
}

export const MOTIVATION_QUOTES: { title: string; quote: string }[] = [
  { title: "Beast Mode Activated", quote: "The only bad workout is the one that didn't happen. You're already winning." },
  { title: "You're Built Different", quote: "Pain is weakness leaving the body. Embrace it." },
  { title: "Iron Sharpens Iron", quote: "Every rep is a vote for the person you're becoming." },
  { title: "Don't Stop Now", quote: "The body achieves what the mind believes. Push one more." },
  { title: "PR Loading…", quote: "Strength isn't given. It's taken — one set at a time." },
  { title: "Stay Hungry", quote: "Champions train, losers complain. Which one are you today?" },
  { title: "Trust the Process", quote: "Discipline is choosing what you want most over what you want now." },
  { title: "Fire It Up", quote: "Your only competition is the person you were yesterday." },
  { title: "Grind Mode", quote: "Sweat is just fat crying. Make it weep." },
  { title: "Keep Going", quote: "The last 3 reps are where champions are made." },
];

export function randomMotivation() {
  return MOTIVATION_QUOTES[Math.floor(Math.random() * MOTIVATION_QUOTES.length)];
}