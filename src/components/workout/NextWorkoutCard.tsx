import { useState } from "react";
import { Routine, RoutineDay } from "@/lib/types";
import { getDayName, getDaySubtitle } from "@/lib/routineNaming";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ExerciseThumb from "./ExerciseThumb";

interface PreviousByNameData {
  [exerciseName: string]: { weight: number; reps: number; series: number; date: string };
}

interface NextWorkoutCardProps {
  routine: Routine;
  /** The day that's up next; the others can be previewed from the tabs. */
  day: RoutineDay;
  routines: Routine[];
  previousByName?: PreviousByNameData;
  onStart: (routine: Routine, day: RoutineDay) => void;
  onChangeRoutine: (routineId: string) => void;
}

const NextWorkoutCard = ({ routine, day: nextDay, routines, previousByName, onStart, onChangeRoutine }: NextWorkoutCardProps) => {
  const [selectedId, setSelectedId] = useState(nextDay.id);
  const day = routine.days.find((d) => d.id === selectedId) ?? nextDay;
  const subtitle = getDaySubtitle(day);

  return (
    <div className="pb-16" data-idle-screen>
      {routines.length > 1 ? (
        <DropdownMenu>
          <DropdownMenuTrigger className="-ml-1 flex h-11 items-center gap-1 rounded-md px-1 text-base font-semibold text-muted-foreground">
            {routine.name}
            <ChevronDown size={18} aria-hidden="true" />
            <span className="sr-only">, change routine</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuRadioGroup value={routine.id} onValueChange={onChangeRoutine}>
              {routines.map((r) => (
                // A routine with no days has nothing to train, and choosing it
                // would leave this screen empty with no way back.
                <DropdownMenuRadioItem key={r.id} value={r.id} disabled={r.days.length === 0} className="py-3 text-base">
                  {r.name}
                  <span className="ml-auto pl-3 text-sm text-muted-foreground">
                    {r.days.length === 0 ? "empty" : `${r.days.length} ${r.days.length === 1 ? "day" : "days"}`}
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <p className="flex h-11 items-center text-base font-semibold text-muted-foreground">{routine.name}</p>
      )}

      <h2 className="font-display text-[2.5rem] leading-[1.02]">{getDayName(day)}</h2>
      <p className="mt-2 text-base text-muted-foreground">
        {subtitle && `${subtitle}, `}{day.exercises.length} {day.exercises.length === 1 ? "exercise" : "exercises"}
      </p>

      {routine.days.length > 1 && (
        <div className="no-scrollbar -mx-5 mt-5 flex gap-6 overflow-x-auto border-b border-border px-5">
          {routine.days.map((d) => (
            <button
              key={d.id}
              onClick={() => setSelectedId(d.id)}
              aria-pressed={d.id === day.id}
              className={cn(
                "h-11 shrink-0 whitespace-nowrap border-b-2 text-sm font-semibold",
                d.id === day.id ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"
              )}
            >
              {getDayName(d)}{d.id === nextDay.id && <span className="font-normal"> (next)</span>}
            </button>
          ))}
        </div>
      )}

      <ol>
        {day.exercises.map((ex) => {
          const last = previousByName?.[ex.name];
          return (
            <li key={ex.id} className="flex items-center gap-4 border-b border-border py-3">
              <ExerciseThumb exerciseName={ex.name} className="h-16 w-16" />
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold leading-snug">{ex.name}</p>
                <p className="text-sm text-muted-foreground">{ex.defaultSets || 3} × {ex.defaultReps || 10}</p>
              </div>
              {last && last.weight > 0 && (
                <p className="shrink-0 text-lg font-semibold">
                  <span className="sr-only">Last time </span>
                  {last.weight}<span className="ml-0.5 text-sm font-normal text-muted-foreground">kg</span>
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-40 border-t border-border bg-background">
        <div className="mx-auto max-w-md px-5 py-3">
          <button
            onClick={() => onStart(routine, day)}
            disabled={day.exercises.length === 0}
            className="h-14 w-full rounded-lg bg-primary text-lg font-semibold text-primary-foreground active:opacity-80 disabled:opacity-40"
          >
            Start workout
          </button>
        </div>
      </div>
    </div>
  );
};

export default NextWorkoutCard;
