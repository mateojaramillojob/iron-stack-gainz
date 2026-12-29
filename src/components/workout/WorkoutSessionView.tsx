import { useState, useEffect, useCallback, useRef } from "react";
import { RoutineDay, ExerciseLog, WorkoutSession, Routine } from "@/lib/types";
import { calculateSessionVolume } from "@/lib/calculations";
import { Check, ChevronUp, Minus, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import ExerciseGuideModal from "./ExerciseGuideModal";
import ExerciseReferenceMedia from "./ExerciseReferenceMedia";
import ExerciseSelector from "./ExerciseSelector";
import ExerciseThumb from "./ExerciseThumb";
import UpNextDrawer, { SessionItem } from "./UpNextDrawer";
import VersionPicker from "./VersionPicker";
import SyncStatus from "./SyncStatus";
import { getGroupForAnyExercise } from "@/lib/exerciseVariants";
import { getDayName } from "@/lib/routineNaming";

interface PreviousExerciseData {
  [exerciseId: string]: { weight: number; reps: number; series: number };
}

interface AllTimePRData {
  [exerciseName: string]: number; // max weight ever lifted
}

interface PreviousByNameData {
  [exerciseName: string]: { weight: number; reps: number; series: number; date: string };
}

interface HistoryByNameData {
  [exerciseName: string]: { weight: number; reps: number; series: number; date: string }[];
}

interface WorkoutSessionViewProps {
  routine: Routine;
  day: RoutineDay;
  onFinish: (session: WorkoutSession, hasPR: boolean) => void;
  onCancel: () => void;
  onAutoSave?: (session: WorkoutSession) => void;
  editSession?: WorkoutSession;
  previousData?: PreviousExerciseData;
  allTimePRs?: AllTimePRData;
  previousByName?: PreviousByNameData;
  historyByName?: HistoryByNameData;
  customExercises?: Record<string, string[]>;
  onAddCustomExercise?: (muscleGroup: string, exerciseName: string) => void;
}

const WEIGHT_OPTIONS = Array.from({ length: 80 }, (_, i) => (i + 1) * 2.5);
const REPS_OPTIONS = Array.from({ length: 30 }, (_, i) => i + 1);
const SETS_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);

// Relative for the recent past, then a plain date — quicker to read mid-set.
const formatHistoryDate = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  // Pinned to en-GB: the device locale abbreviates months in a way that can be
  // misread here (Spanish "24 ago" looks like English "24 ago[o]").
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

interface StepperInputProps {
  label: string;
  unit?: string;
  value: number;
  onChange: (value: number) => void;
  options: number[];
  step: number;
  large?: boolean;
}

const StepperInput = ({ label, unit, value, onChange, options, step, large }: StepperInputProps) => {
  const [open, setOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector('[data-selected="true"]');
    el?.scrollIntoView({ block: "center" });
  }, [open]);

  const round = (n: number) => Math.round(n * 100) / 100;
  const height = large ? "h-16" : "h-14";
  const nudge = cn("flex shrink-0 items-center justify-center active:bg-muted", height, large ? "w-16" : "w-11");

  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-1 items-center rounded-lg border border-input bg-card">
      <button type="button" onClick={() => onChange(round(Math.max(0, value - step)))}
        aria-label={`Decrease ${label}`} className={cn(nudge, "rounded-l-lg")}>
        <Minus size={large ? 24 : 20} />
      </button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" aria-label={`${label}: ${value}${unit ? ` ${unit}` : ""}. Choose a value`}
            className={cn("min-w-0 flex-1 whitespace-nowrap text-center active:bg-muted", height)}>
            <span className={large ? "font-display text-[2rem] leading-none" : "text-xl font-semibold"}>{value || 0}</span>
            <span className="ml-1 text-sm text-muted-foreground">{unit ?? label.toLowerCase()}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="max-h-64 w-24 overflow-y-auto p-1" align="center">
          <div ref={listRef}>
            {options.map((opt) => (
              <button
                key={opt}
                type="button"
                data-selected={opt === value}
                onClick={() => { onChange(opt); setOpen(false); }}
                className={cn(
                  "h-11 w-full rounded-md text-center text-base font-semibold",
                  opt === value ? "bg-primary text-primary-foreground" : "active:bg-muted"
                )}
              >
                {opt}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      <button type="button" onClick={() => onChange(round(value + step))}
        aria-label={`Increase ${label}`} className={cn(nudge, "rounded-r-lg")}>
        <Plus size={large ? 24 : 20} />
      </button>
    </div>
  );
};

const WorkoutSessionView = ({ routine, day, onFinish, onCancel, onAutoSave, editSession, previousData, allTimePRs, previousByName, historyByName, customExercises, onAddCustomExercise }: WorkoutSessionViewProps) => {
  const sessionDate = useRef(editSession ? new Date(editSession.date) : new Date()).current;
  const [logs, setLogs] = useState<Record<string, { weight: string; reps: string; series: string }>>(
    editSession
      ? Object.fromEntries(
          day.exercises.map((ex) => {
            const existing = editSession.exercises.find((e) => e.exerciseId === ex.id);
            return [ex.id, existing
              ? { weight: String(existing.weight), reps: String(existing.reps), series: String(existing.series) }
              : { weight: "", reps: String(ex.defaultReps || ""), series: String(ex.defaultSets || "") }];
          })
        )
      : Object.fromEntries(day.exercises.map((ex) => {
          // Preload last time's numbers so progressive overload starts from where you left off.
          const prev = previousData?.[ex.id] || previousByName?.[ex.name];
          return [ex.id, {
            weight: prev ? String(prev.weight) : "",
            reps: prev ? String(prev.reps) : String(ex.defaultReps || 10),
            series: prev ? String(prev.series) : String(ex.defaultSets || 3),
          }];
        }))
  );
  const [savedExercises, setSavedExercises] = useState<Set<string>>(
    editSession ? new Set(editSession.exercises.map((e) => e.exerciseId)) : new Set()
  );
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [showGuide, setShowGuide] = useState<string | null>(null);
  // Per-exercise variant overrides (exerciseId -> chosen variant name).
  // Only affects the current session; does not mutate the routine template.
  // Reopening a past session restores its swaps, otherwise autosave would
  // rename the logged exercise back to the planned one.
  const [variantOverrides, setVariantOverrides] = useState<Record<string, string>>(() =>
    Object.fromEntries((editSession?.exercises ?? []).map((e) => [e.exerciseId, e.exerciseName]))
  );
  // What was entered for each version, so trying another one and coming back
  // doesn't lose the numbers.
  const versionDrafts = useRef<Record<string, { log: { weight: string; reps: string; series: string }; saved: boolean }>>({});
  const [swapping, setSwapping] = useState(false);
  const [showUpNext, setShowUpNext] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionId = useRef(editSession?.id || crypto.randomUUID());

  const getActiveName = (ex: { id: string; name: string }) => variantOverrides[ex.id] || ex.name;

  const buildSession = useCallback((): WorkoutSession => {
    const exerciseLogs: ExerciseLog[] = day.exercises
      .filter((ex) => savedExercises.has(ex.id))
      .map((ex) => ({
        exerciseId: ex.id,
        exerciseName: variantOverrides[ex.id] || ex.name,
        weight: parseFloat(logs[ex.id].weight) || 0,
        reps: parseInt(logs[ex.id].reps) || 0,
        series: parseInt(logs[ex.id].series) || 0,
      }));
    return {
      id: sessionId.current,
      routineId: routine.id,
      routineName: routine.name,
      dayId: day.id,
      dayLabel: day.label,
      date: sessionDate.toISOString(),
      exercises: exerciseLogs,
      totalVolume: calculateSessionVolume(exerciseLogs),
    };
  }, [day, logs, savedExercises, routine, sessionDate, variantOverrides]);

  useEffect(() => {
    if (savedExercises.size === 0 || !onAutoSave) return;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => { onAutoSave(buildSession()); }, 1500);
    return () => { if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current); };
  }, [logs, savedExercises, sessionDate, buildSession, onAutoSave]);

  const saveExercise = (exId: string, weight: string, reps: string, series: string) => {
    setLogs((prev) => ({ ...prev, [exId]: { weight, reps, series } }));
    setSavedExercises((prev) => new Set(prev).add(exId));
  };

  const checkForPRs = (): boolean => {
    if (!allTimePRs) return false;
    return day.exercises.some((ex) => {
      if (!savedExercises.has(ex.id)) return false;
      const w = parseFloat(logs[ex.id].weight) || 0;
      const pr = allTimePRs[getActiveName(ex)] || 0;
      return w > pr;
    });
  };

  const finishSession = () => {
    const hasPR = checkForPRs();
    onFinish(buildSession(), hasPR);
  };

  const goNext = () => setActiveCardIndex((i) => Math.min(i + 1, day.exercises.length - 1));
  const goPrev = () => setActiveCardIndex((i) => Math.max(i - 1, 0));

  // Keep the current exercise in view in the strip.
  useEffect(() => {
    stripRef.current?.children[activeCardIndex]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [activeCardIndex]);

  const total = day.exercises.length;
  const activeEx = day.exercises[activeCardIndex];
  const activeName = getActiveName(activeEx);
  const activeLog = logs[activeEx.id];
  const activeWeight = parseFloat(activeLog.weight) || 0;
  const activePR = allTimePRs?.[activeName] || 0;
  const isNewPR = activePR > 0 && activeWeight > activePR;
  const isVariant = activeName !== activeEx.name;
  const isSaved = savedExercises.has(activeEx.id);
  const allSaved = day.exercises.every((ex) => savedExercises.has(ex.id));
  const libraryGroup = getGroupForAnyExercise(activeName);
  const muscleGroup = libraryGroup !== "Other" ? libraryGroup : activeEx.muscleGroup || "Other";

  // History is keyed by name so switching variant shows that variant's numbers.
  // When editing a past session, drop entries for the session being edited.
  const activeHistory = (historyByName?.[activeName] || [])
    .filter((h) => !editSession || h.date !== editSession.date)
    .slice(0, 3);

  const switchVariant = (newName: string) => {
    if (newName === activeName) return;
    versionDrafts.current[`${activeEx.id}:${activeName}`] = { log: activeLog, saved: isSaved };
    const draft = versionDrafts.current[`${activeEx.id}:${newName}`];
    setVariantOverrides((prev) => ({ ...prev, [activeEx.id]: newName }));
    // Pre-fill weight/reps from the variant's last session if available
    const last = previousByName?.[newName];
    setLogs((prev) => ({
      ...prev,
      [activeEx.id]: draft?.log ?? {
        weight: last ? String(last.weight) : "",
        reps: last ? String(last.reps) : prev[activeEx.id].reps,
        series: last ? String(last.series) : prev[activeEx.id].series,
      },
    }));
    // The other version hasn't been logged, unless it was before switching away
    setSavedExercises((prev) => {
      const next = new Set(prev);
      if (draft?.saved) next.add(activeEx.id);
      else next.delete(activeEx.id);
      return next;
    });
  };

  // Everything still to do after this one, looking forward first and then
  // wrapping round, so a skipped exercise comes back at the end.
  const upcomingIdx = Array.from({ length: total - 1 }, (_, i) => (activeCardIndex + 1 + i) % total)
    .filter((i) => !savedExercises.has(day.exercises[i].id));

  const toItem = (index: number): SessionItem => {
    const ex = day.exercises[index];
    const log = logs[ex.id];
    const name = getActiveName(ex);
    const last = previousByName?.[name];
    const done = savedExercises.has(ex.id);
    const weight = done ? parseFloat(log.weight) || 0 : last?.weight ?? 0;
    const plan = done ? `${log.series} × ${log.reps}` : `${ex.defaultSets || 3} × ${ex.defaultReps || 10}`;
    return { index, name, detail: weight > 0 ? `${plan}, ${done ? "" : "last time "}${weight} kg` : plan };
  };

  const saveActive = () => {
    saveExercise(activeEx.id, activeLog.weight, activeLog.reps, activeLog.series);
    // Logging an exercise almost always means moving on, so advance for them.
    // The short delay lets the check register before the page changes.
    if (upcomingIdx.length > 0) setTimeout(() => setActiveCardIndex(upcomingIdx[0]), 350);
  };

  const setField = (field: "weight" | "reps" | "series") => (v: number) =>
    setLogs((prev) => ({ ...prev, [activeEx.id]: { ...prev[activeEx.id], [field]: String(v) } }));

  const finishLabel = editSession ? "Save changes" : "Finish workout";
  // Once logged, edits to the numbers are kept automatically, so the button
  // moves on to whatever comes next instead of asking to save again.
  const primary = !isSaved
    ? { label: "Log exercise", action: saveActive }
    : allSaved
      ? { label: finishLabel, action: finishSession }
      : { label: "Next exercise", action: () => setActiveCardIndex(upcomingIdx[0]) };

  return (
    <MotionConfig reducedMotion="user">
    <div className="safe-area-top flex h-[100dvh] flex-col bg-background">
      <header className="mx-auto flex w-full max-w-md shrink-0 items-center gap-2 pl-2 pr-5 pt-2">
        <button onClick={onCancel} aria-label="Close session"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg active:bg-muted">
          <X size={22} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold leading-tight">{getDayName(day)}</h1>
          <p className="text-sm text-muted-foreground">{savedExercises.size} of {total} logged</p>
        </div>
        {/* Reassurance that a set logged in a dead spot is still safe */}
        <SyncStatus syncing={false} />
        {savedExercises.size > 0 && !(allSaved && isSaved) && (
          <button onClick={finishSession} className="h-11 shrink-0 rounded-lg px-2 font-semibold underline underline-offset-4 active:bg-muted">
            {editSession ? "Save" : "Finish"}
          </button>
        )}
      </header>

      {/* The whole workout at a glance: tap to jump, in any order */}
      <nav aria-label="Exercises in this workout" className="mx-auto w-full max-w-md shrink-0">
        <div ref={stripRef} className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3">
          {day.exercises.map((ex, idx) => {
            const done = savedExercises.has(ex.id);
            const current = idx === activeCardIndex;
            return (
              <button key={ex.id} onClick={() => setActiveCardIndex(idx)}
                aria-label={`${getActiveName(ex)}${done ? ", logged" : ""}`}
                aria-current={current ? "step" : undefined}
                className={cn("relative shrink-0 rounded-md", current && "ring-2 ring-foreground ring-offset-2 ring-offset-background")}>
                <ExerciseThumb exerciseName={getActiveName(ex)} className={cn("h-[3.25rem] w-[3.25rem]", done && "opacity-40")} />
                {done && <Check size={24} strokeWidth={3} className="absolute inset-0 m-auto" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </nav>

      <main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeEx.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            // Swipe between exercises, same as tapping the strip
            drag="x"
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onDragEnd={(_, info) => {
              if (info.offset.x < -70) goNext();
              else if (info.offset.x > 70) goPrev();
            }}
            className="mx-auto w-full max-w-md pb-5"
          >
            <ExerciseReferenceMedia exerciseName={activeName} />

            <div className="px-5 pt-4">
              <h2 className="font-display text-[1.75rem] leading-[1.1]">{activeName}</h2>
              <p className="mt-1 text-base text-muted-foreground">
                {muscleGroup}, target {activeEx.defaultSets || 3} × {activeEx.defaultReps || 10}
              </p>
              <VersionPicker exerciseName={activeName} onChange={switchVariant} className="mt-3" />

              <div className="mt-3 flex gap-2">
                <button onClick={() => setSwapping(true)} className="h-11 rounded-lg bg-secondary px-4 text-sm font-semibold active:bg-border">
                  Swap exercise
                </button>
                <button onClick={() => setShowGuide(activeName)} className="h-11 rounded-lg bg-secondary px-4 text-sm font-semibold active:bg-border">
                  How to do it
                </button>
              </div>
              {isVariant && (
                <p className="mt-3 text-sm text-muted-foreground">Instead of {activeEx.name}, today only</p>
              )}

              {/* The numbers you're trying to beat */}
              {(activeHistory.length > 0 || activePR > 0) && (
                <dl className="mt-5 border-t border-border">
                  {activePR > 0 && (
                    <div className="flex items-baseline justify-between border-b border-border py-2.5">
                      <dt className={cn("font-semibold", isNewPR && "text-signal")}>{isNewPR ? "New best" : "Best"}</dt>
                      <dd className={cn("font-semibold", isNewPR && "text-signal")}>
                        {isNewPR ? `${activeWeight} kg, up from ${activePR}` : `${activePR} kg`}
                      </dd>
                    </div>
                  )}
                  {activeHistory.map((h, i) => (
                    <div key={`${h.date}-${i}`} className="flex items-baseline justify-between border-b border-border py-2.5">
                      <dt className="text-muted-foreground">{formatHistoryDate(h.date)}</dt>
                      <dd>
                        {h.weight} kg
                        <span className="ml-3 inline-block w-14 text-right text-muted-foreground">{h.series} × {h.reps}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Tap +/- to nudge, tap the number to jump to a value */}
      <div className="safe-area-bottom shrink-0 border-t border-border">
        <div className="mx-auto max-w-md space-y-2 px-5 pb-4">
          {total > 1 && (
            <button onClick={() => setShowUpNext(true)} aria-haspopup="dialog"
              className="-mb-1 flex h-11 w-full items-center gap-2 text-left text-sm active:bg-muted">
              <span className="min-w-0 flex-1 truncate">
                {upcomingIdx.length > 0 ? (
                  <><span className="text-muted-foreground">Next: </span><span className="font-semibold">{getActiveName(day.exercises[upcomingIdx[0]])}</span></>
                ) : (
                  <span className="text-muted-foreground">{isSaved ? "All logged" : "Last exercise"}</span>
                )}
              </span>
              <span className="flex shrink-0 items-center gap-1 font-semibold">
                {upcomingIdx.length > 0 ? `${upcomingIdx.length} left` : "See all"}
                <ChevronUp size={18} aria-hidden="true" />
              </span>
            </button>
          )}
          <StepperInput label="Weight" unit="kg" large value={activeWeight} step={2.5} options={WEIGHT_OPTIONS} onChange={setField("weight")} />
          <div className="flex gap-2">
            <StepperInput label="Sets" value={parseInt(activeLog.series) || 0} step={1} options={SETS_OPTIONS} onChange={setField("series")} />
            <StepperInput label="Reps" value={parseInt(activeLog.reps) || 0} step={1} options={REPS_OPTIONS} onChange={setField("reps")} />
          </div>
          <button onClick={primary.action}
            className="h-14 w-full rounded-lg bg-primary text-lg font-semibold text-primary-foreground active:opacity-80">
            {primary.label}
          </button>
        </div>
      </div>

      <ExerciseSelector
        open={swapping}
        onClose={() => setSwapping(false)}
        title={`Swap ${activeName}`}
        replacing={activeName}
        original={isVariant ? activeEx.name : undefined}
        initialGroup={muscleGroup === "Other" ? undefined : muscleGroup}
        detailFor={(name) => {
          const last = previousByName?.[name];
          return last ? `Last time ${last.weight} kg, ${last.series} × ${last.reps}` : undefined;
        }}
        onSelect={switchVariant}
        customExercises={customExercises}
        onAddCustomExercise={onAddCustomExercise}
      />
      <UpNextDrawer
        open={showUpNext}
        onClose={() => setShowUpNext(false)}
        current={toItem(activeCardIndex)}
        currentDone={isSaved}
        upcoming={upcomingIdx.map(toItem)}
        done={day.exercises.map((_, i) => i).filter((i) => savedExercises.has(day.exercises[i].id)).map(toItem)}
        onGoTo={setActiveCardIndex}
      />
      <ExerciseGuideModal exerciseName={showGuide} onClose={() => setShowGuide(null)} />
    </div>
    </MotionConfig>
  );
};

export default WorkoutSessionView;
