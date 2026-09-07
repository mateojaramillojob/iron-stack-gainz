import { Profile, Routine, WorkoutSession } from "@/lib/types";
import {
  upsertSession, deleteSessionById,
  upsertRoutine, deleteRoutineById,
  insertCustomExercise,
} from "@/lib/supabaseQueries";
import { supabase } from "@/integrations/supabase/client";

/**
 * Offline support has two halves:
 *
 *  1. A read cache, so opening the app with no signal still shows your
 *     routines and history instead of an empty screen.
 *  2. An outbox, so anything you change offline is replayed to Supabase the
 *     moment you're back online. Gyms are full of dead spots, and a logged
 *     set must never be lost because of one.
 */

const CACHE_PREFIX = "ironstack:cache:";
const OUTBOX_KEY = "ironstack:outbox";

// ── Read cache ──────────────────────────────────────────────────────────────

function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota or private mode — the app still works, just without a cache.
  }
}

export const cache = {
  getProfiles: () => readJSON<Profile[]>(`${CACHE_PREFIX}profiles`),
  setProfiles: (v: Profile[]) => writeJSON(`${CACHE_PREFIX}profiles`, v),

  getRoutines: (profileId: string) => readJSON<Routine[]>(`${CACHE_PREFIX}routines:${profileId}`),
  setRoutines: (profileId: string, v: Routine[]) => writeJSON(`${CACHE_PREFIX}routines:${profileId}`, v),

  getSessions: (profileId: string) => readJSON<WorkoutSession[]>(`${CACHE_PREFIX}sessions:${profileId}`),
  setSessions: (profileId: string, v: WorkoutSession[]) => writeJSON(`${CACHE_PREFIX}sessions:${profileId}`, v),

  getCustomExercises: (profileId: string) => readJSON<Record<string, string[]>>(`${CACHE_PREFIX}custom:${profileId}`),
  setCustomExercises: (profileId: string, v: Record<string, string[]>) => writeJSON(`${CACHE_PREFIX}custom:${profileId}`, v),
};

// ── Outbox ──────────────────────────────────────────────────────────────────

export type PendingOp =
  | { kind: "session.upsert"; entityId: string; profileId: string; session: WorkoutSession }
  | { kind: "session.delete"; entityId: string }
  | { kind: "routine.upsert"; entityId: string; profileId: string; routine: Routine }
  | { kind: "routine.delete"; entityId: string }
  | { kind: "customExercise.insert"; entityId: string; profileId: string; muscleGroup: string; exerciseName: string }
  | { kind: "profile.update"; entityId: string; changes: Record<string, unknown> };

export function getOutbox(): PendingOp[] {
  return readJSON<PendingOp[]>(OUTBOX_KEY) ?? [];
}

function setOutbox(ops: PendingOp[]) {
  writeJSON(OUTBOX_KEY, ops);
  notify(ops.length);
}

/**
 * Queue a change. Re-queuing the same entity and operation replaces the
 * earlier entry rather than stacking — autosave fires every couple of seconds
 * during a workout, and only the final state needs to reach the server.
 * Different kinds are kept separately so an upsert followed by a delete still
 * replays in the right order.
 */
export function enqueue(op: PendingOp) {
  const ops = getOutbox().filter((o) => !(o.kind === op.kind && o.entityId === op.entityId));
  ops.push(op);
  setOutbox(ops);
}

async function apply(op: PendingOp): Promise<void> {
  switch (op.kind) {
    case "session.upsert":
      return upsertSession(op.profileId, op.session);
    case "session.delete":
      return deleteSessionById(op.entityId);
    case "routine.upsert":
      return upsertRoutine(op.profileId, op.routine);
    case "routine.delete":
      return deleteRoutineById(op.entityId);
    case "customExercise.insert":
      return insertCustomExercise(op.profileId, op.muscleGroup, op.exerciseName);
    case "profile.update": {
      const { error } = await supabase.from("profiles").update(op.changes).eq("id", op.entityId);
      if (error) throw error;
      return;
    }
  }
}

let flushing = false;

/**
 * Replay queued changes oldest-first. Stops at the first failure so ordering
 * is preserved; whatever is left stays queued for the next attempt.
 * Returns how many operations were successfully sent.
 */
export async function flushOutbox(): Promise<number> {
  if (flushing || !navigator.onLine) return 0;
  flushing = true;
  let sent = 0;
  try {
    let ops = getOutbox();
    while (ops.length > 0) {
      try {
        await apply(ops[0]);
      } catch {
        break; // still offline, or the server rejected it — try again later
      }
      ops = ops.slice(1);
      setOutbox(ops);
      sent++;
    }
  } finally {
    flushing = false;
  }
  return sent;
}

// ── Pending-count subscription, for the sync indicator ───────────────────────

type Listener = (count: number) => void;
const listeners = new Set<Listener>();

function notify(count: number) {
  listeners.forEach((l) => l(count));
}

export function subscribeToOutbox(listener: Listener): () => void {
  listeners.add(listener);
  listener(getOutbox().length);
  return () => listeners.delete(listener);
}

/** True when the operation was queued for later instead of sent now. */
export function isOffline() {
  return typeof navigator !== "undefined" && !navigator.onLine;
}
