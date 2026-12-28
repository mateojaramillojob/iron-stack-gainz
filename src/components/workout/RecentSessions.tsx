import { useMemo } from "react";
import { Routine, WorkoutSession } from "@/lib/types";
import { format, parseISO } from "date-fns";
import { Trash2 } from "lucide-react";
import { getDayName } from "@/lib/routineNaming";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface RecentSessionsProps {
  sessions: WorkoutSession[];
  routines: Routine[];
  onEditSession?: (session: WorkoutSession) => void;
  onDeleteSession?: (sessionId: string) => void;
}

const RECENT_COUNT = 3;

const RecentSessions = ({ sessions, routines, onEditSession, onDeleteSession }: RecentSessionsProps) => {
  // Sessions store the label as it was at the time; resolve back to the live
  // day so a renamed or derived name shows here too.
  const nameFor = (s: WorkoutSession) => {
    const day = routines.find((r) => r.id === s.routineId)?.days.find((d) => d.id === s.dayId);
    return day ? getDayName(day) : s.dayLabel;
  };
  const recent = useMemo(
    () => [...sessions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, RECENT_COUNT),
    [sessions]
  );

  return (
    <section>
      <h3 className="font-display text-xl">Recent sessions</h3>

      {recent.length === 0 ? (
        <p className="mt-2 text-muted-foreground">Finish a workout and it shows up here.</p>
      ) : (
        <div className="mt-3 border-t border-border">
          {recent.map((session) => (
            <div key={session.id} className="flex items-center border-b border-border">
              <button onClick={() => onEditSession?.(session)} className="min-w-0 flex-1 py-3 text-left active:bg-muted">
                <p className="truncate text-base font-semibold">{nameFor(session)}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {format(parseISO(session.date), "EEE d MMM")}, {session.exercises.length} {session.exercises.length === 1 ? "exercise" : "exercises"}
                </p>
              </button>
              {onDeleteSession && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      aria-label="Delete session"
                      className="-mr-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground active:text-destructive"
                    >
                      <Trash2 size={18} />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete this session?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently remove the "{nameFor(session)}" session from{" "}
                        {format(parseISO(session.date), "MMM d, yyyy")}. This cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => onDeleteSession(session.id)}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default RecentSessions;
