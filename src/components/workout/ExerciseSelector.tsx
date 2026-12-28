import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { MUSCLE_GROUPS } from "@/lib/exerciseLibrary";
import { VARIANT_GROUPS, getGroupForAnyExercise, getVariantsFor } from "@/lib/exerciseVariants";
import { cn } from "@/lib/utils";
import ExerciseThumb from "./ExerciseThumb";

interface ExerciseSelectorProps {
  open: boolean;
  onClose: () => void;
  title: string;
  onSelect: (exerciseName: string, muscleGroup: string) => void;
  /** Swapping: list close substitutes for this exercise first. */
  replacing?: string;
  /** Opens on this muscle group instead of the full list. */
  initialGroup?: string;
  /** Pinned first row, to undo an earlier swap. */
  original?: string;
  /** Second line for a row, e.g. the last weight used. */
  detailFor?: (exerciseName: string) => string | undefined;
  customExercises?: Record<string, string[]>;
  onAddCustomExercise?: (muscleGroup: string, exerciseName: string) => void;
}

type Entry = { name: string; group: string };

const PickerBody = ({
  onClose, title, onSelect, replacing, initialGroup, original, detailFor, customExercises = {}, onAddCustomExercise,
}: Omit<ExerciseSelectorProps, "open">) => {
  const groups = MUSCLE_GROUPS.map((g) => g.label);
  const [group, setGroup] = useState<string | null>(
    initialGroup && groups.includes(initialGroup) ? initialGroup : null
  );
  const [query, setQuery] = useState("");
  const [customGroup, setCustomGroup] = useState(group ?? groups[0]);

  const all = useMemo(() => {
    const byName = new Map<string, Entry>();
    const add = (name: string, g: string) => { if (!byName.has(name)) byName.set(name, { name, group: g }); };
    MUSCLE_GROUPS.forEach((g) => g.exercises.forEach((e) => add(e, g.label)));
    Object.entries(customExercises).forEach(([g, names]) => names.forEach((e) => add(e, g)));
    VARIANT_GROUPS.flat().forEach((e) => add(e, getGroupForAnyExercise(e)));
    return [...byName.values()];
  }, [customExercises]);

  const term = query.trim().toLowerCase();
  // Typing searches everything; the group filter only applies while browsing.
  const matches = all.filter((e) =>
    e.name !== replacing && (term ? e.name.toLowerCase().includes(term) : !group || e.group === group)
  );
  const similarNames = replacing ? getVariantsFor(replacing) : [];
  const showSimilar = !term && group === (initialGroup ?? null);
  const pinned = showSimilar
    ? all.filter((e) => e.name !== replacing && (e.name === original || similarNames.includes(e.name)))
        .sort((a, b) => Number(b.name === original) - Number(a.name === original))
    : [];
  const rest = matches.filter((e) => !pinned.includes(e));

  const exactMatch = all.some((e) => e.name.toLowerCase() === term);

  const pick = (e: Entry) => { onSelect(e.name, e.group); onClose(); };
  const addCustom = () => {
    const name = query.trim();
    onAddCustomExercise?.(customGroup, name);
    pick({ name, group: customGroup });
  };

  const Row = (e: Entry) => (
    <li key={e.name} className="border-b border-border">
      <button onClick={() => pick(e)} className="flex w-full items-center gap-3 py-2.5 text-left active:bg-muted">
        <ExerciseThumb exerciseName={e.name} className="h-14 w-14" />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-snug">{e.name}</span>
          <span className="block text-sm text-muted-foreground">
            {e.name === original ? "Planned exercise" : detailFor?.(e.name) ?? e.group}
          </span>
        </span>
      </button>
    </li>
  );

  return (
    <>
      <div className="px-5 pt-4">
        <DrawerTitle className="font-display text-xl leading-tight">{title}</DrawerTitle>
        <DrawerDescription className="sr-only">Search or filter by muscle, then tap an exercise.</DrawerDescription>
        <label className="mt-3 flex h-12 items-center gap-2.5 rounded-lg border border-input px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search or add your own"
            aria-label="Search exercises"
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      {!term && (
        <div className="no-scrollbar flex shrink-0 gap-5 overflow-x-auto border-b border-border px-5 pt-1">
          {[null, ...groups].map((g) => (
            <button
              key={g ?? "all"}
              onClick={() => { setGroup(g); if (g) setCustomGroup(g); }}
              aria-pressed={group === g}
              className={cn(
                "h-11 shrink-0 whitespace-nowrap border-b-2 text-sm font-semibold",
                group === g ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"
              )}
            >
              {g ?? "All"}
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8">
        {pinned.length > 0 && (
          <>
            <h3 className="pt-4 pb-1 text-sm font-semibold text-muted-foreground">Closest match</h3>
            <ul>{pinned.map(Row)}</ul>
            {rest.length > 0 && (
              <h3 className="pt-6 pb-1 text-sm font-semibold text-muted-foreground">
                {group ? `More for ${group.toLowerCase()}` : "All exercises"}
              </h3>
            )}
          </>
        )}
        <ul>{rest.map(Row)}</ul>

        {term && !exactMatch && onAddCustomExercise && (
          <div className="pt-5">
            <p className="text-base font-semibold">Add “{query.trim()}” as your own exercise</p>
            <div className="mt-3 flex gap-2">
              <select
                value={customGroup}
                onChange={(e) => setCustomGroup(e.target.value)}
                aria-label="Muscle group"
                className="h-12 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-base"
              >
                {groups.map((g) => <option key={g}>{g}</option>)}
              </select>
              <button onClick={addCustom} className="h-12 rounded-lg bg-primary px-6 font-semibold text-primary-foreground active:opacity-80">
                Add
              </button>
            </div>
          </div>
        )}
        {term && matches.length === 0 && !onAddCustomExercise && (
          <p className="pt-6 text-muted-foreground">Nothing matches “{query.trim()}”.</p>
        )}
      </div>
    </>
  );
};

/** One picker for adding, replacing and swapping exercises. */
const ExerciseSelector = ({ open, ...props }: ExerciseSelectorProps) => (
  <Drawer open={open} onOpenChange={(o) => !o && props.onClose()} shouldScaleBackground={false}>
    <DrawerContent className="mx-auto h-[88dvh] max-w-md">
      {open && <PickerBody {...props} />}
    </DrawerContent>
  </Drawer>
);

export default ExerciseSelector;
