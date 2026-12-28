import { useState, useEffect, useMemo } from "react";
import { Profile, WorkoutSession } from "@/lib/types";
import { supabase } from "@/integrations/supabase/client";
import { parseISO, startOfWeek, differenceInCalendarWeeks, format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ProfileViewProps {
  profile: Profile;
  sessions: WorkoutSession[];
  onProfileUpdated: (profile: Profile) => void;
}

const GOALS = ["Hypertrophy", "Strength", "Endurance", "Weight Loss", "General Fitness", "Powerlifting"];
const WEEK_OPTS = { weekStartsOn: 1 as const };

// Compounds worth expressing as a multiple of bodyweight. Machine and isolation
// work is excluded because the ratio isn't a meaningful strength standard there.
const RELATIVE_STRENGTH_LIFTS = [
  "Squats (BB)", "Squats (Machine)", "Squats", "Bench Press", "RDLs",
  "Shoulder Press (BB)", "Shoulder Press (DB)", "Pull-Ups", "Incline DB Press",
];

const MEASUREMENTS = [
  { label: "Age", key: "age", unit: "years", short: "y" },
  { label: "Weight", key: "weightKg", unit: "kg", short: "kg" },
  { label: "Height", key: "heightCm", unit: "cm", short: "cm" },
  { label: "Body fat", key: "bodyFatPct", unit: "%", short: "% bf" },
] as const;

const ProfileView = ({ profile, sessions, onProfileUpdated }: ProfileViewProps) => {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: profile.name,
    emoji: profile.emoji,
    age: profile.age ?? null,
    weightKg: profile.weightKg ?? null,
    heightCm: profile.heightCm ?? null,
    bodyFatPct: profile.bodyFatPct ?? null,
    goal: profile.goal || "Hypertrophy",
  });

  useEffect(() => {
    setForm({
      name: profile.name,
      emoji: profile.emoji,
      age: profile.age ?? null,
      weightKg: profile.weightKg ?? null,
      heightCm: profile.heightCm ?? null,
      bodyFatPct: profile.bodyFatPct ?? null,
      goal: profile.goal || "Hypertrophy",
    });
  }, [profile]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase.from("profiles").update({
        name: form.name,
        emoji: form.emoji,
        age: form.age,
        weight_kg: form.weightKg,
        height_cm: form.heightCm,
        body_fat_pct: form.bodyFatPct,
        goal: form.goal,
      }).eq("id", profile.id);
      if (error) throw error;
      onProfileUpdated({
        ...profile,
        name: form.name,
        emoji: form.emoji,
        age: form.age,
        weightKg: form.weightKg,
        heightCm: form.heightCm,
        bodyFatPct: form.bodyFatPct,
        goal: form.goal,
      });
      setEditing(false);
      toast.success("Profile updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const allTime = useMemo(() => {
    const totalVolume = sessions.reduce((sum, s) => sum + s.totalVolume, 0);

    // Weekly streak: consecutive Mon-start weeks with at least one session.
    // More honest than a daily streak for lifting, where rest days are planned.
    const trainedWeeks = new Set(
      sessions.map((s) => startOfWeek(parseISO(s.date), WEEK_OPTS).toISOString())
    );
    let streak = 0;
    const thisWeek = startOfWeek(new Date(), WEEK_OPTS);
    for (let i = 0; i < 260; i++) {
      const wk = new Date(thisWeek);
      wk.setDate(wk.getDate() - i * 7);
      if (trainedWeeks.has(startOfWeek(wk, WEEK_OPTS).toISOString())) streak++;
      else if (i > 0) break;
    }

    const first = [...sessions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0];
    const since = first ? parseISO(first.date) : parseISO(profile.createdAt);
    const weeks = Math.max(1, differenceInCalendarWeeks(new Date(), since, WEEK_OPTS) + 1);

    return { totalVolume, streak, since, weeks, count: sessions.length };
  }, [sessions, profile.createdAt]);

  const bodyweight = profile.weightKg ?? null;
  const hasMeasurements = MEASUREMENTS.some(({ key }) => profile[key] != null);

  const leanMass = useMemo(() => {
    if (!bodyweight || profile.bodyFatPct == null) return null;
    return Math.round(bodyweight * (1 - profile.bodyFatPct / 100) * 10) / 10;
  }, [bodyweight, profile.bodyFatPct]);

  const relativeStrength = useMemo(() => {
    if (!bodyweight) return [];
    const best: Record<string, number> = {};
    sessions.flatMap((s) => s.exercises).forEach((e) => {
      if (!RELATIVE_STRENGTH_LIFTS.includes(e.exerciseName)) return;
      best[e.exerciseName] = Math.max(best[e.exerciseName] || 0, e.weight);
    });
    return Object.entries(best)
      .filter(([, w]) => w > 0)
      .map(([name, weight]) => ({ name, weight, ratio: weight / bodyweight }))
      .sort((a, b) => b.ratio - a.ratio)
      .slice(0, 4);
  }, [sessions, bodyweight]);

  const stats = [
    { label: allTime.count === 1 ? "session" : "sessions", value: allTime.count.toLocaleString() },
    { label: "tonnes lifted", value: Math.round(allTime.totalVolume / 1000).toLocaleString() },
    { label: "weeks in a row", value: String(allTime.streak) },
    { label: "weeks training", value: String(allTime.weeks) },
  ];

  if (editing) {
    return (
      <section>
        <h2 className="font-display text-[2rem] leading-tight">Edit profile</h2>
        <label className="mt-6 block text-sm font-semibold" htmlFor="edit-name">Name</label>
        <input
          id="edit-name"
          type="text"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="mt-1.5 h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus:ring-2 focus:ring-ring"
        />

        <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5">
          {MEASUREMENTS.map(({ label, key, unit }) => (
            <div key={key}>
              <label className="block text-sm font-semibold" htmlFor={`edit-${key}`}>
                {label} <span className="font-normal text-muted-foreground">{unit}</span>
              </label>
              <input
                id={`edit-${key}`}
                type="number"
                inputMode="decimal"
                value={form[key] ?? ""}
                onChange={(e) => setForm({ ...form, [key]: e.target.value ? Number(e.target.value) : null })}
                className="mt-1.5 h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Weight is used for your strength ratios, and body fat for lean mass.
        </p>

        <fieldset className="mt-6">
          <legend className="text-sm font-semibold">Goal</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {GOALS.map((g) => (
              <button key={g} onClick={() => setForm({ ...form, goal: g })} aria-pressed={form.goal === g}
                className={cn("h-12 rounded-lg text-sm font-semibold", form.goal === g ? "bg-primary text-primary-foreground" : "bg-secondary")}>
                {g}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-8 flex gap-2">
          <button onClick={() => setEditing(false)} className="h-14 flex-1 rounded-lg bg-secondary font-semibold active:bg-border">Cancel</button>
          <button onClick={handleSave} disabled={saving}
            className="h-14 flex-1 rounded-lg bg-primary font-semibold text-primary-foreground active:opacity-80 disabled:opacity-50">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-10">
      <section>
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display min-w-0 break-words text-[2.5rem] leading-[1.02]">{profile.name}</h2>
          <button onClick={() => setEditing(true)} className="h-11 shrink-0 rounded-lg bg-secondary px-4 text-sm font-semibold active:bg-border">
            Edit
          </button>
        </div>
        <p className="mt-2 text-base text-muted-foreground">
          {profile.goal || "Hypertrophy"}, training since {format(allTime.since, "MMMM yyyy")}
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5">
          {stats.map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-display text-[2rem] leading-tight">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h3 className="font-display text-xl">Strength for your size</h3>
        {!hasMeasurements || !bodyweight ? (
          <>
            <p className="mt-2 text-base text-muted-foreground">
              Add your weight to see each lift as a multiple of your bodyweight.
            </p>
            <button onClick={() => setEditing(true)} className="mt-4 h-12 rounded-lg bg-secondary px-5 font-semibold active:bg-border">
              Add measurements
            </button>
          </>
        ) : (
          <>
            <p className="mt-1 text-base text-muted-foreground">
              {MEASUREMENTS.filter(({ key }) => profile[key] != null)
                .map(({ key, unit }) => `${profile[key]}${unit === "%" ? "% body fat" : ` ${unit}`}`).join(", ")}
              {leanMass != null && `, ${leanMass} kg lean`}
            </p>
            {relativeStrength.length === 0 ? (
              <p className="mt-3 text-base text-muted-foreground">Log a squat, press, RDL or pull-up to see your ratios.</p>
            ) : (
              <dl className="mt-3 border-t border-border">
                {relativeStrength.map(({ name, weight, ratio }) => (
                  <div key={name} className="flex items-baseline gap-3 border-b border-border py-3">
                    <dt className="min-w-0 flex-1 truncate text-base font-semibold">{name}</dt>
                    <dd className="text-muted-foreground">{weight} kg</dd>
                    <dd className="w-20 text-right text-lg font-semibold">{ratio.toFixed(2)}×</dd>
                  </div>
                ))}
              </dl>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export default ProfileView;
