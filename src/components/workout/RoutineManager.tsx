import { useState } from "react";
import { Routine, RoutineDay, Exercise } from "@/lib/types";
import { ArrowLeft, ChevronDown, MoreHorizontal, X } from "lucide-react";
import ExerciseSelector from "./ExerciseSelector";
import VersionPicker from "./VersionPicker";
import ExerciseThumb from "./ExerciseThumb";
import { cn } from "@/lib/utils";
import { getDayName } from "@/lib/routineNaming";
import { getGroupForAnyExercise, withDefaultVersions } from "@/lib/exerciseVariants";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface RoutineManagerProps {
  routines: Routine[];
  onSave: (routine: Routine) => void;
  onUpdate: (routine: Routine) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  customExercises?: Record<string, string[]>;
  onAddCustomExercise?: (muscleGroup: string, exerciseName: string) => void;
}

const NumberField = ({ label, value, fallback, onChange }: { label: string; value: number; fallback: number; onChange: (v: number) => void }) => {
  // Local text so the field can be cleared while typing a new number.
  const [text, setText] = useState(String(value));
  return (
    <input
      type="number"
      inputMode="numeric"
      min={1}
      aria-label={label}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setText(e.target.value);
        const n = parseInt(e.target.value);
        if (n > 0) onChange(n);
      }}
      onBlur={() => { if (!(parseInt(text) > 0)) { setText(String(fallback)); onChange(fallback); } }}
      className="h-11 w-12 rounded-md border border-input bg-card text-center text-base font-semibold text-foreground outline-none focus:ring-2 focus:ring-ring"
    />
  );
};

const RoutineManager = ({ routines, onSave, onUpdate, onDelete, onClose, customExercises = {}, onAddCustomExercise }: RoutineManagerProps) => {
  const [name, setName] = useState("");
  const [days, setDays] = useState<RoutineDay[]>([]);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Routine | null>(null);
  // Picker target: a day to add to, or one exercise in it to replace.
  const [picking, setPicking] = useState<{ dayId: string; replace?: Exercise } | null>(null);

  const startEdit = (routine: Routine) => {
    setEditingId(routine.id);
    setName(routine.name);
    setDays(routine.days.map((d) => ({ ...d, exercises: [...d.exercises] })));
    setExpandedDay(routine.days[0]?.id ?? null);
  };

  const cancelEdit = () => {
    setCreating(false);
    setEditingId(null);
    setName("");
    setDays([]);
    setExpandedDay(null);
  };

  const addDay = () => {
    const day: RoutineDay = { id: crypto.randomUUID(), label: `Day ${days.length + 1}`, exercises: [] };
    setDays((prev) => [...prev, day]);
    setExpandedDay(day.id);
  };

  const removeDay = (id: string) => setDays((prev) => prev.filter((d) => d.id !== id));

  const updateDayLabel = (dayId: string, label: string) =>
    setDays((prev) => prev.map((d) => (d.id === dayId ? { ...d, label } : d)));

  const addExerciseToDay = (dayId: string, exerciseName: string, muscleGroup: string) => {
    setDays((prev) =>
      prev.map((d) =>
        d.id === dayId
          ? { ...d, exercises: [...d.exercises, { id: crypto.randomUUID(), name: exerciseName, muscleGroup, defaultReps: 10, defaultSets: 3 }] }
          : d
      )
    );
  };

  const moveExercise = (dayId: string, exId: string, offset: number) =>
    setDays((prev) =>
      prev.map((d) => {
        if (d.id !== dayId) return d;
        const from = d.exercises.findIndex((e) => e.id === exId);
        const exercises = [...d.exercises];
        const [moved] = exercises.splice(from, 1);
        exercises.splice(from + offset, 0, moved);
        return { ...d, exercises };
      })
    );

  const removeExercise = (dayId: string, exId: string) =>
    setDays((prev) =>
      prev.map((d) =>
        d.id === dayId ? { ...d, exercises: d.exercises.filter((e) => e.id !== exId) } : d
      )
    );

  const updateExerciseDefaults = (dayId: string, exId: string, updates: Partial<Exercise>) =>
    setDays((prev) =>
      prev.map((d) =>
        d.id === dayId
          ? { ...d, exercises: d.exercises.map((e) => (e.id === exId ? { ...e, ...updates } : e)) }
          : d
      )
    );

  const saveRoutine = () => {
    if (!name.trim() || days.length === 0 || days.every((d) => d.exercises.length === 0)) return;
    if (editingId) {
      onUpdate({
        id: editingId,
        name: name.trim(),
        days,
        createdAt: routines.find((r) => r.id === editingId)?.createdAt || new Date().toISOString(),
      });
    } else {
      onSave({
        id: crypto.randomUUID(),
        name: name.trim(),
        days,
        createdAt: new Date().toISOString(),
      });
    }
    setName("");
    setDays([]);
    setExpandedDay(null);
    setEditingId(null);
    setCreating(false);
  };

  const canSave = name.trim() && days.length > 0 && days.some((d) => d.exercises.length > 0);
  const isEditing = editingId !== null;

  const machineDays = days.map((d) => ({ ...d, exercises: withDefaultVersions(d.exercises) }));
  const machineChanges = machineDays
    .flatMap((d, i) => d.exercises.filter((e, j) => e.name !== days[i].exercises[j].name)).length;

  const pickingDay = days.find((d) => d.id === picking?.dayId);

  if (isEditing || creating) {
    return (
      <div className="safe-area-top min-h-screen bg-background pb-32">
        <div className="mx-auto max-w-md px-5">
          <header className="-ml-3 flex items-center gap-1 pt-2">
            <button onClick={cancelEdit} aria-label="Back without saving" className="flex h-11 w-11 items-center justify-center rounded-lg active:bg-muted">
              <ArrowLeft size={22} />
            </button>
            <h2 className="text-base font-semibold">{isEditing ? "Edit routine" : "New routine"}</h2>
          </header>

          <label className="mt-5 block text-sm font-semibold" htmlFor="routine-name">Routine name</label>
          <input
            id="routine-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus:ring-2 focus:ring-ring"
          />

          {machineChanges > 0 && (
            <div className="mt-6 flex items-center gap-4">
              <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                {machineChanges} {machineChanges === 1 ? "exercise has" : "exercises have"} a machine version.
              </p>
              <button onClick={() => setDays(machineDays)} className="h-11 shrink-0 rounded-lg bg-secondary px-4 text-sm font-semibold active:bg-border">
                Use machines
              </button>
            </div>
          )}

          <div className="mt-8 border-t border-border">
            {days.map((day) => {
              const isExpanded = expandedDay === day.id;
              return (
                <section key={day.id} className="border-b border-border">
                  <button onClick={() => setExpandedDay(isExpanded ? null : day.id)} aria-expanded={isExpanded}
                    className="flex min-h-16 w-full items-center gap-3 py-3 text-left active:bg-muted">
                    <span className="font-display min-w-0 flex-1 truncate text-xl">{getDayName(day)}</span>
                    <span className="text-sm text-muted-foreground">{day.exercises.length}<span className="sr-only"> exercises</span></span>
                    <ChevronDown size={20} className={cn("text-muted-foreground", isExpanded && "rotate-180")} aria-hidden="true" />
                  </button>

                  {isExpanded && (
                    <div className="pb-5">
                      <input
                        type="text"
                        value={day.label}
                        onChange={(e) => updateDayLabel(day.id, e.target.value)}
                        aria-label="Day name"
                        className="h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus:ring-2 focus:ring-ring"
                      />

                      <ul className="mt-2">
                        {day.exercises.map((ex, i) => (
                          <li key={ex.id} className="border-b border-border py-3">
                            <div className="flex items-center gap-3">
                            <button onClick={() => setPicking({ dayId: day.id, replace: ex })} aria-label={`Replace ${ex.name}`} className="shrink-0 rounded-md">
                              <ExerciseThumb exerciseName={ex.name} className="h-16 w-16" />
                            </button>
                            <div className="min-w-0 flex-1">
                              <p className="text-base font-semibold leading-snug">{ex.name}</p>
                              <div className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                                <NumberField label={`Sets for ${ex.name}`} value={ex.defaultSets || 3} fallback={3}
                                  onChange={(v) => updateExerciseDefaults(day.id, ex.id, { defaultSets: v })} />
                                sets of
                                <NumberField label={`Reps for ${ex.name}`} value={ex.defaultReps || 10} fallback={10}
                                  onChange={(v) => updateExerciseDefaults(day.id, ex.id, { defaultReps: v })} />
                              </div>
                            </div>
                            <DropdownMenu>
                              <DropdownMenuTrigger aria-label={`Options for ${ex.name}`}
                                className="-mr-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground active:bg-muted">
                                <MoreHorizontal size={20} />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuItem className="py-3 text-base" onSelect={() => setPicking({ dayId: day.id, replace: ex })}>Replace</DropdownMenuItem>
                                <DropdownMenuItem className="py-3 text-base" disabled={i === 0} onSelect={() => moveExercise(day.id, ex.id, -1)}>Move up</DropdownMenuItem>
                                <DropdownMenuItem className="py-3 text-base" disabled={i === day.exercises.length - 1} onSelect={() => moveExercise(day.id, ex.id, 1)}>Move down</DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem className="py-3 text-base text-destructive focus:text-destructive" onSelect={() => removeExercise(day.id, ex.id)}>Remove</DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                            </div>
                            <VersionPicker exerciseName={ex.name} className="mt-3"
                              onChange={(name) => updateExerciseDefaults(day.id, ex.id, { name })} />
                          </li>
                        ))}
                      </ul>

                      <div className="mt-4 flex gap-2">
                        <button onClick={() => setPicking({ dayId: day.id })} className="h-12 flex-1 rounded-lg bg-secondary font-semibold active:bg-border">
                          Add exercise
                        </button>
                        <button onClick={() => removeDay(day.id)} className="h-12 rounded-lg px-4 font-semibold text-destructive active:bg-muted">
                          Remove day
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          <button onClick={addDay} className="mt-5 h-12 w-full rounded-lg bg-secondary font-semibold active:bg-border">Add a day</button>
        </div>

        <div className="safe-area-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background">
          <div className="mx-auto max-w-md px-5 py-3">
            <button onClick={saveRoutine} disabled={!canSave}
              className="h-14 w-full rounded-lg bg-primary text-lg font-semibold text-primary-foreground active:opacity-80 disabled:opacity-30">
              Save routine
            </button>
          </div>
        </div>

        <ExerciseSelector
          open={!!picking}
          onClose={() => setPicking(null)}
          title={picking?.replace ? `Replace ${picking.replace.name}` : `Add to ${pickingDay ? getDayName(pickingDay) : "day"}`}
          replacing={picking?.replace?.name}
          initialGroup={picking?.replace && (picking.replace.muscleGroup || getGroupForAnyExercise(picking.replace.name))}
          onSelect={(exerciseName, muscleGroup) => {
            if (!picking) return;
            if (picking.replace) updateExerciseDefaults(picking.dayId, picking.replace.id, { name: exerciseName, muscleGroup });
            else addExerciseToDay(picking.dayId, exerciseName, muscleGroup);
          }}
          customExercises={customExercises}
          onAddCustomExercise={onAddCustomExercise}
        />
      </div>
    );
  }

  return (
    <div className="safe-area-top min-h-screen bg-background pb-12">
      <div className="mx-auto max-w-md px-5">
        <button onClick={onClose} aria-label="Close" className="-ml-3 mt-2 flex h-11 w-11 items-center justify-center rounded-lg active:bg-muted">
          <X size={22} />
        </button>
        <h2 className="font-display mt-3 text-[2.5rem] leading-[1.02]">Routines</h2>

        {routines.length === 0 && (
          <p className="mt-3 text-base text-muted-foreground">Nothing here yet. Add days and exercises to make your first one.</p>
        )}

        <div className="mt-6 border-t border-border">
          {routines.map((routine) => (
            <section key={routine.id} className="border-b border-border py-5">
              <h3 className="font-display text-xl">{routine.name}</h3>
              {routine.days.length === 0 ? (
                <p className="mt-1 text-base text-muted-foreground">No days yet</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {routine.days.map((day) => (
                    <li key={day.id} className="text-base">
                      <span className="font-semibold">{getDayName(day)}</span>
                      <span className="block text-sm text-muted-foreground">{day.exercises.map((e) => e.name).join(", ")}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 flex gap-2">
                <button onClick={() => startEdit(routine)} aria-label={`Edit ${routine.name}`} className="h-11 rounded-lg bg-secondary px-5 text-sm font-semibold active:bg-border">
                  Edit
                </button>
                <button onClick={() => setDeleting(routine)} aria-label={`Delete ${routine.name}`} className="h-11 rounded-lg px-4 text-sm font-semibold text-destructive active:bg-muted">
                  Delete
                </button>
              </div>
            </section>
          ))}
        </div>

        <button onClick={() => { setCreating(true); addDay(); }}
          className="mt-6 h-14 w-full rounded-lg bg-primary text-lg font-semibold text-primary-foreground active:opacity-80">
          New routine
        </button>
      </div>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>Its days and exercises go too. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting && onDelete(deleting.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete routine
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default RoutineManager;
