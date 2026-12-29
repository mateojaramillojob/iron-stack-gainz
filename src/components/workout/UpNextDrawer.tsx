import { Check } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import ExerciseThumb from "./ExerciseThumb";
import { cn } from "@/lib/utils";

export interface SessionItem {
  index: number;
  name: string;
  detail: string;
}

interface UpNextDrawerProps {
  open: boolean;
  onClose: () => void;
  current: SessionItem;
  currentDone: boolean;
  upcoming: SessionItem[];
  done: SessionItem[];
  onGoTo: (index: number) => void;
}

/** What's left in this workout, in order, for when a machine is taken. */
const UpNextDrawer = ({ open, onClose, current, currentDone, upcoming, done, onGoTo }: UpNextDrawerProps) => {
  const go = (index: number) => { onGoTo(index); onClose(); };

  const row = (item: SessionItem, isDone = false) => (
    <li key={item.index} className="border-b border-border">
      <button onClick={() => go(item.index)} className="flex w-full items-center gap-3 py-2.5 text-left active:bg-muted">
        <ExerciseThumb exerciseName={item.name} className={cn("h-14 w-14", isDone && "opacity-40")} />
        <span className="min-w-0 flex-1">
          <span className={cn("block text-base font-semibold leading-snug", isDone && "text-muted-foreground")}>{item.name}</span>
          <span className="block text-sm text-muted-foreground">{item.detail}</span>
        </span>
        {isDone && <Check size={20} className="shrink-0 text-muted-foreground" aria-label="Logged" />}
      </button>
    </li>
  );

  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()} shouldScaleBackground={false}>
      <DrawerContent className="mx-auto max-h-[88dvh] max-w-md">
        <div className="overflow-y-auto px-5 pb-8 pt-4">
          <DrawerTitle className="font-display text-xl leading-tight">Up next</DrawerTitle>
          <DrawerDescription className="mt-1 text-base">
            {upcoming.length > 0 ? "Tap one to do it now. Anything you skip comes back at the end." : "Nothing else left to log."}
          </DrawerDescription>

          {!currentDone && upcoming.length > 0 && (
            <div className="mt-4 flex items-center gap-3 rounded-lg border border-input p-3">
              <p className="min-w-0 flex-1 text-sm">
                <span className="block text-muted-foreground">Now</span>
                <span className="block text-base font-semibold leading-snug">{current.name}</span>
              </p>
              <button onClick={() => go(upcoming[0].index)} className="h-11 shrink-0 rounded-lg bg-secondary px-4 text-sm font-semibold active:bg-border">
                Do it later
              </button>
            </div>
          )}

          <ul className="mt-2">{upcoming.map((item) => row(item))}</ul>

          {done.length > 0 && (
            <>
              <h3 className="pb-1 pt-6 text-sm font-semibold text-muted-foreground">Logged</h3>
              <ul>{done.map((item) => row(item, true))}</ul>
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default UpNextDrawer;
