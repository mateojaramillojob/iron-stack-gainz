import { useMemo } from "react";
import { WorkoutSession } from "@/lib/types";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { parseISO, startOfWeek, isWithinInterval, endOfWeek } from "date-fns";

interface SessionSummaryProps {
  open: boolean;
  session: WorkoutSession | null;
  /** All sessions INCLUDING the one just finished. */
  sessions: WorkoutSession[];
  profileName?: string;
  creditsEarned: number;
  onClose: () => void;
}

const WEEK_OPTS = { weekStartsOn: 1 as const };

const SessionSummary = ({ open, session, sessions, profileName, creditsEarned, onClose }: SessionSummaryProps) => {
  const summary = useMemo(() => {
    if (!session) return null;

    // Compare each lift against the best it had reached BEFORE today.
    const priorBest: Record<string, number> = {};
    sessions
      .filter((s) => s.id !== session.id && new Date(s.date) < new Date(session.date))
      .forEach((s) => s.exercises.forEach((e) => {
        priorBest[e.exerciseName] = Math.max(priorBest[e.exerciseName] || 0, e.weight);
      }));

    const improved: { name: string; gain: number; weight: number }[] = [];
    const firstTime: string[] = [];
    session.exercises.forEach((e) => {
      const before = priorBest[e.exerciseName];
      if (before === undefined) firstTime.push(e.exerciseName);
      else if (e.weight > before) improved.push({ name: e.exerciseName, gain: e.weight - before, weight: e.weight });
    });
    improved.sort((a, b) => b.gain - a.gain);

    const week = {
      start: startOfWeek(parseISO(session.date), WEEK_OPTS),
      end: endOfWeek(parseISO(session.date), WEEK_OPTS),
    };
    const thisWeek = sessions.filter((s) => isWithinInterval(parseISO(s.date), week)).length;

    // Consecutive Mon-start weeks with at least one session.
    const trained = new Set(sessions.map((s) => startOfWeek(parseISO(s.date), WEEK_OPTS).toISOString()));
    let streak = 0;
    for (let i = 0; i < 260; i++) {
      const wk = new Date(week.start);
      wk.setDate(wk.getDate() - i * 7);
      if (trained.has(startOfWeek(wk, WEEK_OPTS).toISOString())) streak++;
      else break;
    }

    return { improved, firstTime, thisWeek, streak, exerciseCount: session.exercises.length };
  }, [session, sessions]);

  if (!summary || !session) return null;

  const { improved, firstTime, thisWeek, streak, exerciseCount } = summary;

  const headline = improved.length > 0
    ? `${improved.length} lift${improved.length > 1 ? "s" : ""} went up`
    : firstTime.length > 0
      ? "First baseline set"
      : "Workout logged";

  const subline = improved.length > 0
    ? "Compared with your best before today."
    : firstTime.length > 0
      ? `First time logging ${firstTime.slice(0, 3).join(", ")}${firstTime.length > 3 ? ` and ${firstTime.length - 3} more` : ""}.`
      : `${exerciseCount} ${exerciseCount === 1 ? "exercise" : "exercises"} done${profileName ? `, ${profileName}` : ""}.`;

  const facts = [
    { label: "Workouts this week", value: String(thisWeek) },
    { label: "Weeks in a row", value: String(streak) },
    { label: "Credits earned", value: String(creditsEarned) },
  ];

  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()} shouldScaleBackground={false}>
      <DrawerContent className="mx-auto max-h-[92dvh] max-w-md">
        <div className="safe-area-bottom overflow-y-auto px-5 pt-5">
          <DrawerTitle className="font-display text-[2rem] leading-[1.05]">{headline}</DrawerTitle>
          <DrawerDescription className="mt-2 text-base">{subline}</DrawerDescription>

          {improved.length > 0 && (
            <ul className="mt-5 border-t border-border">
              {improved.slice(0, 4).map(({ name, gain, weight }) => (
                <li key={name} className="flex items-baseline gap-3 border-b border-border py-3">
                  <span className="min-w-0 flex-1 truncate text-base font-semibold">{name}</span>
                  <span className="text-muted-foreground">{weight} kg</span>
                  <span className="w-20 text-right text-lg font-semibold text-signal">+{gain} kg</span>
                </li>
              ))}
            </ul>
          )}

          <dl className="mt-6 space-y-2">
            {facts.map(({ label, value }) => (
              <div key={label} className="flex justify-between text-base">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          <button onClick={onClose} className="mb-6 mt-7 h-14 w-full rounded-lg bg-primary text-lg font-semibold text-primary-foreground active:opacity-80">
            Done
          </button>
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default SessionSummary;
