import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXERCISE_GUIDES } from "./exerciseGuides";
import { getExerciseImages } from "./exerciseImages";
import { MUSCLE_GROUPS } from "./exerciseLibrary";
import { getMuscleTargetFor } from "./exerciseMuscleMap";
import { MOVEMENTS, getGroupForAnyExercise, getMovement, withDefaultVersions } from "./exerciseVariants";

const versions = MOVEMENTS.flatMap((m) => m.versions.map((v) => v.name));
const all = [...new Set([...MUSCLE_GROUPS.flatMap((g) => g.exercises), ...versions])];

describe("exercise catalogue", () => {
  it("lists each version under one movement only", () => {
    expect(new Set(versions).size).toBe(versions.length);
  });

  it.each(all)("%s has a drawing, a guide, a group and a muscle", (name) => {
    const images = getExerciseImages(name);
    expect(images.length).toBeGreaterThan(0);
    images.forEach((src) => expect(existsSync(`public${src}`)).toBe(true));
    expect(EXERCISE_GUIDES[name]).toBeDefined();
    expect(getGroupForAnyExercise(name)).not.toBe("Other");
    expect(getMuscleTargetFor(name).muscles.length).toBeGreaterThan(0);
  });

  it("recognises older spellings", () => {
    expect(getMovement("Calf raises")?.name).toBe("Calf raise");
    expect(getGroupForAnyExercise("Calf raises")).toBe("Quads");
  });
});

describe("withDefaultVersions", () => {
  const names = (list: string[]) => withDefaultVersions(list.map((name) => ({ name }))).map((e) => e.name);

  it("moves exercises to their machine and leaves the rest alone", () => {
    expect(names(["Shoulder Press (DB)", "Walking Lunges", "Z press"])).toEqual(["Machine Shoulder Press", "Walking Lunges", "Z press"]);
  });

  it("never puts the same machine in a day twice", () => {
    expect(names(["Tricep Pushdowns", "Overhead Extensions"])).toEqual(["Machine Tricep Extension", "Overhead Extensions"]);
    expect(names(["Chest-Supported Row", "Machine Row"])).toEqual(["Chest-Supported Row", "Machine Row"]);
  });
});
