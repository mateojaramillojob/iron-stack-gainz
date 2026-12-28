import { useMemo, useState } from "react";
import { WorkoutSession } from "@/lib/types";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import {
  format, parseISO, addDays, isSameDay, isWithinInterval,
  startOfWeek, endOfWeek, subWeeks,
  startOfMonth, endOfMonth, subMonths, eachWeekOfInterval, getISOWeek,
} from "date-fns";
import { cn } from "@/lib/utils";

type Range = "week" | "month";

interface ProgressViewProps {
  sessions: WorkoutSession[];
}

// Weeks run Monday→Sunday, and "this week"/"this month" mean the real calendar
// period you're currently in — not a rolling window of the last 7/30 days.
const WEEK_OPTS = { weekStartsOn: 1 as const };

function periodFor(range: Range, offset = 0) {
  const now = new Date();
  if (range === "week") {
    const ref = subWeeks(now, offset);
    return { start: startOfWeek(ref, WEEK_OPTS), end: endOfWeek(ref, WEEK_OPTS) };
  }
  const ref = subMonths(now, offset);
  return { start: startOfMonth(ref), end: endOfMonth(ref) };
}

const ProgressView = ({ sessions }: ProgressViewProps) => {
  const [range, setRange] = useState<Range>("week");

  const inPeriod = (list: WorkoutSession[], p: { start: Date; end: Date }) =>
    list.filter((s) => isWithinInterval(parseISO(s.date), p));

  const metrics = useMemo(() => {
    const current = inPeriod(sessions, periodFor(range, 0));
    const previous = inPeriod(sessions, periodFor(range, 1));

    const volume = current.reduce((sum, s) => sum + s.totalVolume, 0);
    const prevVolume = previous.reduce((sum, s) => sum + s.totalVolume, 0);
    const change = prevVolume > 0 ? ((volume - prevVolume) / prevVolume) * 100 : 0;

    const maxPerExercise = (list: WorkoutSession[]) => {
      const map: Record<string, number> = {};
      list.flatMap((s) => s.exercises).forEach((e) => {
        map[e.exerciseName] = Math.max(map[e.exerciseName] || 0, e.weight);
      });
      return map;
    };
    const currentMax = maxPerExercise(current);
    const prevMax = maxPerExercise(previous);
    const prs = Object.entries(currentMax).filter(([n, w]) => prevMax[n] !== undefined && w > prevMax[n]).length;

    const targetSessions = range === "week" ? 4 : 16;
    const consistency = Math.min(100, Math.round((current.length / targetSessions) * 100));

    return { volume, change, prs, consistency, sessions: current.length };
  }, [sessions, range]);

  const period = periodFor(range, 0);

  // Label the exact window so "this week" is never ambiguous.
  const periodLabel = range === "week"
    ? `${format(period.start, "EEE d MMM")} – ${format(period.end, "EEE d MMM")}`
    : format(period.start, "MMMM yyyy");

  const chartData = useMemo(() => {
    if (range === "week") {
      // Mon → Sun of the current calendar week.
      return Array.from({ length: 7 }, (_, i) => {
        const date = addDays(period.start, i);
        const vol = sessions
          .filter((s) => isSameDay(parseISO(s.date), date))
          .reduce((sum, s) => sum + s.totalVolume, 0);
        return { label: format(date, "EEEEE"), sub: format(date, "d"), volume: vol };
      });
    }
    // Each Mon-start week that overlaps the current calendar month.
    return eachWeekOfInterval({ start: period.start, end: period.end }, WEEK_OPTS).map((weekStart) => {
      const weekEnd = endOfWeek(weekStart, WEEK_OPTS);
      const vol = sessions
        .filter((s) => { const d = parseISO(s.date); return d >= weekStart && d <= weekEnd; })
        .reduce((sum, s) => sum + s.totalVolume, 0);
      return { label: `W${getISOWeek(weekStart)}`, sub: format(weekStart, "d MMM"), volume: vol };
    });
  }, [sessions, range, period.start, period.end]);

  const hasData = chartData.some((d) => d.volume > 0);

  const WeekTick = ({ x, y, index }: { x?: number; y?: number; index?: number }) => {
    const point = chartData[index ?? 0];
    if (!point) return null;
    return (
      <g transform={`translate(${x},${y})`}>
        <text textAnchor="middle" dy={12} fill="hsl(var(--foreground))" fontSize={13} fontWeight={600}>
          {point.label}
        </text>
        <text textAnchor="middle" dy={28} fill="hsl(var(--muted-foreground))" fontSize={12}>
          {point.sub}
        </text>
      </g>
    );
  };

  const change = Math.round(metrics.change);

  return (
    <div>
      <div className="-mx-5 flex gap-6 border-b border-border px-5">
        {(["week", "month"] as Range[]).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            aria-pressed={range === r}
            className={cn(
              "h-11 border-b-2 text-base font-semibold",
              range === r ? "border-foreground" : "border-transparent text-muted-foreground"
            )}
          >
            This {r}
          </button>
        ))}
      </div>

      <h2 className="mt-7 text-base text-muted-foreground">Volume lifted, {periodLabel}</h2>
      <p className="font-display mt-1 text-[3.25rem] leading-none">
        {metrics.volume.toLocaleString()}
        <span className="ml-2 text-xl font-medium tracking-normal text-muted-foreground">kg</span>
      </p>
      {/* Neutral on purpose: early in the week this is always below last week */}
      {change !== 0 && (
        <p className="mt-2 text-base text-muted-foreground">
          {Math.abs(change)}% {change > 0 ? "more" : "less"} than all of last {range}
        </p>
      )}

      {hasData ? (
        <div className="mt-8">
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
              <XAxis
                dataKey="sub"
                axisLine={{ stroke: "hsl(var(--input))" }}
                tickLine={false}
                interval={0}
                height={38}
                tick={WeekTick as unknown as React.ReactElement}
              />
              <YAxis hide />
              <Tooltip
                cursor={{ fill: "hsl(var(--muted))" }}
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                  color: "hsl(var(--foreground))",
                  fontSize: 14,
                }}
                formatter={(v: number) => [`${v.toLocaleString()} kg`, "Volume"]}
                labelFormatter={(sub: string) => {
                  const p = chartData.find((d) => d.sub === sub);
                  return range === "month" ? `Week of ${sub}` : `${p?.label ?? ""} ${sub}`;
                }}
              />
              <Bar dataKey="volume" fill="hsl(var(--foreground))" maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="py-16 text-base text-muted-foreground">No workouts logged this {range} yet.</p>
      )}

      <dl className="mt-8 border-t border-border">
        {[
          { label: "Workouts", value: String(metrics.sessions) },
          { label: `Lifts up on last ${range}`, value: String(metrics.prs) },
          { label: `Of your ${range === "week" ? "4 a week" : "16 a month"} target`, value: `${metrics.consistency}%` },
        ].map(({ label, value }) => (
          <div key={label} className="flex items-baseline justify-between border-b border-border py-3">
            <dt className="text-base text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

export default ProgressView;
