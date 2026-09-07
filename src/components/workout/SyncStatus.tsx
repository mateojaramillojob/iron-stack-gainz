import { useEffect, useState } from "react";
import { CloudOff, RefreshCw, Check } from "lucide-react";
import { subscribeToOutbox } from "@/lib/offline";
import { cn } from "@/lib/utils";

/**
 * Only visible when there's something to say: you're offline, changes are
 * waiting, or they just went through. Silence means everything is synced.
 */
const SyncStatus = ({ syncing }: { syncing: boolean }) => {
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [justSynced, setJustSynced] = useState(false);

  useEffect(() => subscribeToOutbox(setPending), []);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Briefly confirm when the queue drains, then go quiet again.
  const [prevPending, setPrevPending] = useState(pending);
  useEffect(() => {
    if (prevPending > 0 && pending === 0 && online) {
      setJustSynced(true);
      const t = setTimeout(() => setJustSynced(false), 2600);
      return () => clearTimeout(t);
    }
    setPrevPending(pending);
  }, [pending, prevPending, online]);

  if (online && pending === 0 && !justSynced) return null;

  const { icon: Icon, text, tone, spin } = !online
    ? { icon: CloudOff, text: pending > 0 ? `Offline · ${pending} to sync` : "Offline", tone: "warning" as const, spin: false }
    : pending > 0
      ? { icon: RefreshCw, text: syncing ? "Syncing…" : `${pending} to sync`, tone: "warning" as const, spin: syncing }
      : { icon: Check, text: "Synced", tone: "primary" as const, spin: false };

  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-bold whitespace-nowrap",
        tone === "warning"
          ? "bg-warning/15 border-warning/30 text-warning"
          : "bg-primary/15 border-primary/30 text-primary"
      )}
    >
      <Icon size={12} className={spin ? "animate-spin" : undefined} />
      {text}
    </div>
  );
};

export default SyncStatus;
