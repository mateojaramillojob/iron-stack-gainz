import { useState, useEffect, useCallback, useMemo } from "react";
import { Profile, Routine, RoutineDay, WorkoutSession } from "@/lib/types";
import {
  fetchProfiles, insertProfile, deleteProfileById,
  fetchRoutinesForProfile, fetchSessionsForProfile, fetchCustomExercises,
} from "@/lib/supabaseQueries";
import {
  fetchCredits, calculateSessionCredits, earnCredits, MuscleCredits,
} from "@/lib/creditsService";
import ProfileSelector from "@/components/workout/ProfileSelector";
import RoutineManager from "@/components/workout/RoutineManager";
import WorkoutSessionView from "@/components/workout/WorkoutSessionView";
import ProfileView from "@/components/workout/ProfileView";
import AIRoutineBuilder from "@/components/workout/AIRoutineBuilder";
import NextWorkoutCard from "@/components/workout/NextWorkoutCard";
import ProgressView from "@/components/workout/ProgressView";
import RecentSessions from "@/components/workout/RecentSessions";
import AICoachChat from "@/components/workout/AICoachChat";
import SessionSummary from "@/components/workout/SessionSummary";
import StackMark from "@/components/workout/StackMark";
import SyncStatus from "@/components/workout/SyncStatus";
import { getDayName } from "@/lib/routineNaming";
import { cache, enqueue, flushOutbox, getOutbox } from "@/lib/offline";
import { Dumbbell, TrendingUp, Loader2, User, MessageSquare, ChevronRight } from "lucide-react";
import { toast } from "sonner";

type Tab = "train" | "progress" | "coach" | "profile";

const Index = () => {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(() => {
    try { return localStorage.getItem("ironstack-active-profile-id"); } catch { return null; }
  });
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [customExercises, setCustomExercises] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("train");
  const [activeSession, setActiveSession] = useState<{ routine: Routine; day: RoutineDay; editSession?: WorkoutSession } | null>(null);
  const [showAIBuilder, setShowAIBuilder] = useState(false);
  const [managingRoutines, setManagingRoutines] = useState(false);
  const [credits, setCredits] = useState<MuscleCredits | null>(null);
  // The routine you're currently following. Everything on Train follows this
  // one until you deliberately change it.
  const [activeRoutineId, setActiveRoutineId] = useState<string | null>(() => {
    try { return localStorage.getItem("ironstack-active-routine-id"); } catch { return null; }
  });
  const [summary, setSummary] = useState<{ open: boolean; session: WorkoutSession | null; credits: number }>({
    open: false, session: null, credits: 0,
  });
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    // Show whatever we had last time straight away, then refresh if we can.
    const cached = cache.getProfiles();
    if (cached?.length) { setProfiles(cached); setLoading(false); }
    fetchProfiles()
      .then((p) => { setProfiles(p); cache.setProfiles(p); })
      .catch((e) => { if (!cached?.length) console.error(e); })
      .finally(() => setLoading(false));
  }, []);

  const loadCredits = useCallback(async () => {
    if (!activeProfileId) return;
    try {
      const c = await fetchCredits(activeProfileId);
      setCredits(c);
    } catch (e) { console.error("Failed to load credits:", e); }
  }, [activeProfileId]);

  const syncProfileData = useCallback(async (profileId: string) => {
    // Push local changes up before pulling down, so a fetch can't clobber
    // work that hasn't reached the server yet.
    if (getOutbox().length > 0) {
      setSyncing(true);
      await flushOutbox();
      setSyncing(false);
    }
    if (!navigator.onLine) return;
    try {
      const [r, s, ce] = await Promise.all([
        fetchRoutinesForProfile(profileId),
        fetchSessionsForProfile(profileId),
        fetchCustomExercises(profileId),
      ]);
      setRoutines(r); cache.setRoutines(profileId, r);
      setSessions(s); cache.setSessions(profileId, s);
      setCustomExercises(ce); cache.setCustomExercises(profileId, ce);
    } catch (e) {
      console.error("Sync failed, staying on cached data:", e);
    }
  }, []);

  useEffect(() => {
    if (!activeProfileId) { setRoutines([]); setSessions([]); setCredits(null); return; }
    localStorage.setItem("ironstack-active-profile-id", activeProfileId);
    setRoutines(cache.getRoutines(activeProfileId) ?? []);
    setSessions(cache.getSessions(activeProfileId) ?? []);
    setCustomExercises(cache.getCustomExercises(activeProfileId) ?? {});
    syncProfileData(activeProfileId);
    loadCredits();
  }, [activeProfileId, loadCredits, syncProfileData]);

  // Coming back online is the moment to drain the queue.
  useEffect(() => {
    if (!activeProfileId) return;
    const onOnline = () => { syncProfileData(activeProfileId); loadCredits(); };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [activeProfileId, syncProfileData, loadCredits]);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || null;

  // Fall back to the first routine if nothing is chosen yet or the chosen one
  // was deleted, so Train always has something to show.
  const activeRoutine = routines.find((r) => r.id === activeRoutineId) || routines[0] || null;

  useEffect(() => {
    if (activeRoutine && activeRoutine.id !== activeRoutineId) {
      setActiveRoutineId(activeRoutine.id);
    }
  }, [activeRoutine, activeRoutineId]);

  const changeRoutine = (id: string) => {
    setActiveRoutineId(id);
    try { localStorage.setItem("ironstack-active-routine-id", id); } catch { /* ignore */ }
  };

  // All-time PRs per exercise name
  const allTimePRs = useMemo(() => {
    const prs: Record<string, number> = {};
    sessions.forEach((s) =>
      s.exercises.forEach((e) => {
        prs[e.exerciseName] = Math.max(prs[e.exerciseName] || 0, e.weight);
      })
    );
    return prs;
  }, [sessions]);

  // Next day within the routine you're following: the one after whichever of
  // its days you trained most recently.
  const getUpNextDay = useCallback(() => {
    if (!activeRoutine?.days.length) return null;
    const lastForRoutine = [...sessions]
      .filter((s) => s.routineId === activeRoutine.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
    if (!lastForRoutine) return { routine: activeRoutine, day: activeRoutine.days[0] };
    const lastIdx = activeRoutine.days.findIndex((d) => d.id === lastForRoutine.dayId);
    const nextIdx = (lastIdx + 1) % activeRoutine.days.length;
    return { routine: activeRoutine, day: activeRoutine.days[nextIdx] };
  }, [activeRoutine, sessions]);

  const saveProfile = async (profile: Profile) => {
    await insertProfile(profile);
    setProfiles((prev) => [...prev, profile]);
  };

  const deleteProfile = async (id: string) => {
    await deleteProfileById(id);
    setProfiles((prev) => prev.filter((p) => p.id !== id));
    if (activeProfileId === id) { setActiveProfileId(null); localStorage.removeItem("ironstack-active-profile-id"); }
  };

  // Every mutation below updates local state and the cache first, then queues
  // the change. Queued work is replayed when the connection returns, so the
  // UI never blocks on the network and nothing is lost in a dead spot.
  const persistRoutines = (next: Routine[]) => {
    setRoutines(next);
    if (activeProfileId) cache.setRoutines(activeProfileId, next);
  };

  const saveRoutine = async (routine: Routine) => {
    if (!activeProfileId) return;
    persistRoutines([...routines, routine]);
    enqueue({ kind: "routine.upsert", entityId: routine.id, profileId: activeProfileId, routine });
    await flushOutbox();
  };

  const updateRoutine = async (routine: Routine) => {
    if (!activeProfileId) return;
    persistRoutines(routines.map((r) => (r.id === routine.id ? routine : r)));
    enqueue({ kind: "routine.upsert", entityId: routine.id, profileId: activeProfileId, routine });
    await flushOutbox();
  };

  const deleteRoutine = async (id: string) => {
    persistRoutines(routines.filter((r) => r.id !== id));
    enqueue({ kind: "routine.delete", entityId: id });
    await flushOutbox();
  };

  const mergeSession = (session: WorkoutSession) => {
    const next = sessions.some((s) => s.id === session.id)
      ? sessions.map((s) => (s.id === session.id ? session : s))
      : [session, ...sessions];
    setSessions(next);
    if (activeProfileId) cache.setSessions(activeProfileId, next);
    return next;
  };

  const finishSession = async (session: WorkoutSession, hasPR: boolean) => {
    if (!activeProfileId) return;
    const next = mergeSession(session);
    enqueue({ kind: "session.upsert", entityId: session.id, profileId: activeProfileId, session });
    setActiveSession(null);

    // The summary is computed locally, so it works with no signal.
    const { total } = calculateSessionCredits(session, next, hasPR);
    setSummary({ open: true, session, credits: total });

    // Credits live server-side; skip silently offline and pick them up later.
    if (navigator.onLine) {
      try {
        await flushOutbox();
        await earnCredits(activeProfileId, total, "session_complete", `Completed ${session.routineName} - ${session.dayLabel}`);
        setCredits(await fetchCredits(activeProfileId));
      } catch (e) {
        console.error("Credits will sync later:", e);
      }
    }
  };

  const autoSaveSession = async (session: WorkoutSession) => {
    if (!activeProfileId) return;
    mergeSession(session);
    enqueue({ kind: "session.upsert", entityId: session.id, profileId: activeProfileId, session });
    await flushOutbox();
  };

  const deleteSession = async (sessionId: string) => {
    const next = sessions.filter((s) => s.id !== sessionId);
    setSessions(next);
    if (activeProfileId) cache.setSessions(activeProfileId, next);
    enqueue({ kind: "session.delete", entityId: sessionId });
    await flushOutbox();
    toast.success(navigator.onLine ? "Session deleted" : "Deleted. It will sync when you're back online.");
  };

  const editSession = (session: WorkoutSession) => {
    const routine = routines.find((r) => r.id === session.routineId);
    const day = routine?.days.find((d) => d.id === session.dayId);
    if (routine && day) setActiveSession({ routine, day, editSession: session });
  };

  const handleAddCustomExercise = async (muscleGroup: string, exerciseName: string) => {
    if (!activeProfileId) return;
    const next = { ...customExercises, [muscleGroup]: [...(customExercises[muscleGroup] || []), exerciseName] };
    setCustomExercises(next);
    cache.setCustomExercises(activeProfileId, next);
    enqueue({
      kind: "customExercise.insert",
      entityId: `${muscleGroup}:${exerciseName}`,
      profileId: activeProfileId, muscleGroup, exerciseName,
    });
    await flushOutbox();
  };

  const handleAIRoutineGenerated = async (routine: Routine) => {
    await saveRoutine(routine);
    setShowAIBuilder(false);
    toast.success("Routine saved");
  };

  const handleProfileUpdated = (updated: Profile) => {
    const next = profiles.map((p) => (p.id === updated.id ? updated : p));
    setProfiles(next);
    cache.setProfiles(next);
  };

  const previousData2 = useMemo(() => {
    if (!activeSession) return {};
    const dayId = activeSession.day.id;
    const pastForDay = sessions
      .filter((s) => s.dayId === dayId && s.id !== activeSession.editSession?.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const last = pastForDay[0];
    if (!last) return {};
    const map: Record<string, { weight: number; reps: number; series: number }> = {};
    last.exercises.forEach((e) => {
      // A swapped or since-replaced exercise shares the slot's id but not its
      // weights, so only carry numbers over when it's the same exercise.
      if (activeSession.day.exercises.find((x) => x.id === e.exerciseId)?.name !== e.exerciseName) return;
      map[e.exerciseId] = { weight: e.weight, reps: e.reps, series: e.series };
    });
    return map;
  }, [activeSession, sessions]);

  // Last few logged sets per exercise NAME, newest first — shown in the session
  // view so you can see the trend you're trying to beat.
  const historyByName = useMemo(() => {
    const sorted = [...sessions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const map: Record<string, { weight: number; reps: number; series: number; date: string }[]> = {};
    sorted.forEach((s) => {
      s.exercises.forEach((e) => {
        const list = (map[e.exerciseName] ||= []);
        if (list.length < 3) {
          list.push({ weight: e.weight, reps: e.reps, series: e.series, date: s.date });
        }
      });
    });
    return map;
  }, [sessions]);

  // Last logged set per exercise NAME (across all sessions) — used for variant lookups
  const previousByName = useMemo(() => {
    const sorted = [...sessions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const map: Record<string, { weight: number; reps: number; series: number; date: string }> = {};
    sorted.forEach((s) => {
      s.exercises.forEach((e) => {
        if (!map[e.exerciseName]) {
          map[e.exerciseName] = { weight: e.weight, reps: e.reps, series: e.series, date: s.date };
        }
      });
    });
    return map;
  }, [sessions]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="animate-spin text-muted-foreground" size={32} />
      </div>
    );
  }

  if (!activeProfile) {
    return <ProfileSelector profiles={profiles} onSelect={(p) => setActiveProfileId(p.id)} onSave={saveProfile} onDelete={deleteProfile} />;
  }

  if (showAIBuilder) {
    return <AIRoutineBuilder onGenerated={handleAIRoutineGenerated} onClose={() => setShowAIBuilder(false)} />;
  }

  if (activeSession) {
    return (
      <WorkoutSessionView
        routine={activeSession.routine}
        day={activeSession.day}
        onFinish={finishSession}
        onCancel={() => setActiveSession(null)}
        onAutoSave={autoSaveSession}
        editSession={activeSession.editSession}
        previousData={previousData2}
        allTimePRs={allTimePRs}
        previousByName={previousByName}
        historyByName={historyByName}
        customExercises={customExercises}
        onAddCustomExercise={handleAddCustomExercise}
      />
    );
  }

  if (managingRoutines) {
    return <RoutineManager routines={routines} onSave={saveRoutine} onUpdate={updateRoutine} onDelete={deleteRoutine}
      onClose={() => setManagingRoutines(false)} customExercises={customExercises} onAddCustomExercise={handleAddCustomExercise} />;
  }

  const upNextDay = getUpNextDay()?.day;

  const switchProfile = () => {
    setActiveProfileId(null);
    localStorage.removeItem("ironstack-active-profile-id");
  };

  return (
    <div className="safe-area-top min-h-screen bg-background pb-28">
      <div className="mx-auto max-w-md px-5">
        <header className="flex h-14 items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-base font-semibold">
            <StackMark className="h-5 w-5" />
            Iron Stack
          </h1>
          <div className="flex items-center gap-4">
            <SyncStatus syncing={syncing} />
            {credits && <p className="text-sm font-semibold">{credits.balance} credits</p>}
          </div>
        </header>

        {/* ── Train Tab ── */}
        {tab === "train" && (() => {
          const upNext = getUpNextDay();
          if (!upNext) {
            return (
              <div className="pt-8">
                <h2 className="font-display text-[2.5rem] leading-[1.02]">No workout planned yet</h2>
                <p className="mt-3 text-base text-muted-foreground">
                  Answer five questions and get a routine, or put your own together.
                </p>
                <button onClick={() => setShowAIBuilder(true)}
                  className="mt-8 h-14 w-full rounded-lg bg-primary text-lg font-semibold text-primary-foreground active:opacity-80">
                  Build one for me
                </button>
                <button onClick={() => setManagingRoutines(true)}
                  className="mt-2 h-14 w-full rounded-lg bg-secondary text-lg font-semibold active:bg-border">
                  {routines.length > 0 ? "Edit my routines" : "Make my own"}
                </button>
              </div>
            );
          }
          return (
            <NextWorkoutCard
              key={`${upNext.routine.id}:${upNext.day.id}`}
              routine={upNext.routine}
              day={upNext.day}
              routines={routines}
              previousByName={previousByName}
              onStart={(routine, day) => setActiveSession({ routine, day })}
              onChangeRoutine={changeRoutine}
            />
          );
        })()}

        {/* ── Progress Tab ── */}
        {tab === "progress" && <ProgressView sessions={sessions} />}

        {/* ── AI Coach Tab ── */}
        {tab === "coach" && activeProfileId && (
          <div className="fixed inset-x-0 top-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-40 bg-background">
            <AICoachChat
              sessions={sessions}
              profileName={activeProfile?.name}
              profileId={activeProfileId}
              credits={credits}
              onCreditsChange={loadCredits}
              nextDayLabel={upNextDay && getDayName(upNextDay)}
              nextExercises={upNextDay?.exercises.map((e) => e.name)}
            />
          </div>
        )}

        {/* ── Profile Tab ── */}
        {tab === "profile" && (
          <div className="space-y-10 pt-4">
            <ProfileView profile={activeProfile} sessions={sessions} onProfileUpdated={handleProfileUpdated} />

            <RecentSessions
              sessions={sessions}
              routines={routines}
              onEditSession={editSession}
              onDeleteSession={deleteSession}
            />

            {/* Routine management lives here, out of the daily training path */}
            <section>
              <h3 className="font-display text-xl">Routines and profile</h3>
              <ul className="mt-3 border-t border-border">
                {[
                  { label: "Edit routines", action: () => setManagingRoutines(true) },
                  { label: "Build a routine for me", action: () => setShowAIBuilder(true) },
                  { label: "Switch profile", action: switchProfile },
                ].map(({ label, action }) => (
                  <li key={label} className="border-b border-border">
                    <button onClick={action} className="flex h-14 w-full items-center justify-between text-left text-base font-semibold active:bg-muted">
                      {label}
                      <ChevronRight size={20} className="text-muted-foreground" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>

      <nav className="safe-area-bottom fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background">
        <div className="mx-auto flex max-w-md px-2">
          {([
            { key: "train" as Tab, icon: Dumbbell, label: "Train" },
            { key: "progress" as Tab, icon: TrendingUp, label: "Progress" },
            { key: "coach" as Tab, icon: MessageSquare, label: "Max" },
            { key: "profile" as Tab, icon: User, label: "Profile" },
          ]).map(({ key, icon: Icon, label }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                onClick={() => { setTab(key); window.scrollTo(0, 0); }}
                aria-current={active ? "page" : undefined}
                className={`flex h-[3.75rem] flex-1 flex-col items-center justify-center gap-1 text-xs ${
                  active ? "font-bold text-foreground" : "font-medium text-muted-foreground"
                }`}
              >
                <Icon size={22} strokeWidth={active ? 2.5 : 1.75} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      </nav>

      <SessionSummary
        open={summary.open}
        session={summary.session}
        sessions={sessions}
        profileName={activeProfile?.name}
        creditsEarned={summary.credits}
        onClose={() => setSummary((p) => ({ ...p, open: false }))}
      />
    </div>
  );
};

export default Index;
