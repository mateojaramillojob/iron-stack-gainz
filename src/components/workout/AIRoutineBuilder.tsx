import { useState } from "react";
import { Exercise, Routine } from "@/lib/types";
import { withDefaultVersions } from "@/lib/exerciseVariants";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";

interface AIRoutineBuilderProps {
  onGenerated: (routine: Routine) => void;
  onClose: () => void;
}

const GOALS = ["Build Muscle", "Lose Weight", "Get Stronger", "Improve Endurance", "Tone Up"];
const EQUIPMENT_OPTIONS = ["Full Gym", "Home (Dumbbells Only)", "Home (Minimal)", "Calisthenics Only"];
const DAYS_OPTIONS = [2, 3, 4, 5, 6];
const FITNESS_LEVELS = ["Beginner", "Intermediate", "Advanced"];
const FOCUS_AREAS = ["Glutes / Hams", "Shoulders", "Back", "Quads", "Chest", "Arms", "Core", "Full Body"];

type Step = 0 | 1 | 2 | 3 | 4;

const AIRoutineBuilder = ({ onGenerated, onClose }: AIRoutineBuilderProps) => {
  const [step, setStep] = useState<Step>(0);
  const [goals, setGoals] = useState<string[]>([]);
  const [equipment, setEquipment] = useState("");
  const [daysPerWeek, setDaysPerWeek] = useState(4);
  const [fitnessLevel, setFitnessLevel] = useState("");
  const [focusAreas, setFocusAreas] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const toggleMulti = (arr: string[], val: string, setter: (v: string[]) => void) => {
    setter(arr.includes(val) ? arr.filter((v) => v !== val) : [...arr, val]);
  };

  const canNext = () => {
    switch (step) {
      case 0: return goals.length > 0;
      case 1: return !!equipment;
      case 2: return true;
      case 3: return !!fitnessLevel;
      case 4: return focusAreas.length > 0;
    }
  };

  const generate = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-routine", {
        body: { goals, equipment, daysPerWeek, fitnessLevel, focusAreas },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      // Machines are the default, but only where there are machines.
      const preferMachines = (exercises: Exercise[]) => equipment === "Full Gym" ? withDefaultVersions(exercises) : exercises;
      const routine: Routine = {
        id: crypto.randomUUID(),
        name: data.name || "New routine",
        days: (data.days || []).map((d: any, i: number) => ({
          id: crypto.randomUUID(),
          label: d.label || `Day ${i + 1}`,
          exercises: preferMachines((d.exercises || []).map((ex: any) => ({
            id: crypto.randomUUID(),
            name: ex.name,
            muscleGroup: ex.muscleGroup || "Other",
            defaultReps: ex.defaultReps || 10,
            defaultSets: ex.defaultSets || 3,
          }))),
        })),
        createdAt: new Date().toISOString(),
      };
      onGenerated(routine);
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || "Failed to generate routine");
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    {
      title: "What are your goals?",
      subtitle: "Select all that apply",
      content: (
        <div className="grid grid-cols-2 gap-2">
          {GOALS.map((g) => (
            <button key={g} onClick={() => toggleMulti(goals, g, setGoals)}
              className={`min-h-14 px-4 py-3 rounded-lg text-base font-semibold ${
                goals.includes(g) ? "bg-primary text-primary-foreground" : "bg-secondary"
              }`}>{g}</button>
          ))}
        </div>
      ),
    },
    {
      title: "Available equipment?",
      subtitle: "Pick one",
      content: (
        <div className="space-y-2">
          {EQUIPMENT_OPTIONS.map((e) => (
            <button key={e} onClick={() => setEquipment(e)}
              className={`w-full min-h-14 px-4 py-3 rounded-lg text-base font-semibold text-left ${
                equipment === e ? "bg-primary text-primary-foreground" : "bg-secondary"
              }`}>
              {e}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: "How many days per week?",
      subtitle: "Choose your schedule",
      content: (
        <div className="grid grid-cols-5 gap-2">
          {DAYS_OPTIONS.map((d) => (
            <button key={d} onClick={() => setDaysPerWeek(d)}
              className={`h-14 rounded-lg text-base font-semibold ${
                daysPerWeek === d ? "bg-primary text-primary-foreground" : "bg-secondary"
              }`}>{d}</button>
          ))}
        </div>
      ),
    },
    {
      title: "Fitness level?",
      subtitle: "This sets how much volume you get",
      content: (
        <div className="space-y-2">
          {FITNESS_LEVELS.map((l) => (
            <button key={l} onClick={() => setFitnessLevel(l)}
              className={`w-full min-h-14 px-4 py-3 rounded-lg text-base font-semibold text-left ${
                fitnessLevel === l ? "bg-primary text-primary-foreground" : "bg-secondary"
              }`}>
              {l}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: "Focus areas?",
      subtitle: "Select all that apply",
      content: (
        <div className="grid grid-cols-2 gap-2">
          {FOCUS_AREAS.map((a) => (
            <button key={a} onClick={() => toggleMulti(focusAreas, a, setFocusAreas)}
              className={`min-h-14 px-4 py-3 rounded-lg text-base font-semibold ${
                focusAreas.includes(a) ? "bg-primary text-primary-foreground" : "bg-secondary"
              }`}>{a}</button>
          ))}
        </div>
      ),
    },
  ];

  const current = steps[step];

  return (
    <div className="safe-area-top flex min-h-[100dvh] flex-col bg-background">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5">
        <header className="-ml-3 flex items-center gap-1 pt-2">
          <button onClick={onClose} aria-label="Cancel" className="flex h-11 w-11 items-center justify-center rounded-lg active:bg-muted">
            <X size={22} />
          </button>
          <p className="text-base text-muted-foreground">New routine, step {step + 1} of {steps.length}</p>
        </header>

        <div className="flex-1 pt-8">
          <h2 className="font-display text-[2rem] leading-[1.08]">{current.title}</h2>
          <p className="mb-6 mt-2 text-base text-muted-foreground">{current.subtitle}</p>
          {current.content}
        </div>

        <div className="flex gap-2 py-6">
          {step > 0 && (
            <button onClick={() => setStep((step - 1) as Step)} className="h-14 rounded-lg bg-secondary px-6 font-semibold active:bg-border">
              Back
            </button>
          )}
          {step < 4 ? (
            <button onClick={() => setStep((step + 1) as Step)} disabled={!canNext()}
              className="h-14 flex-1 rounded-lg bg-primary text-lg font-semibold text-primary-foreground active:opacity-80 disabled:opacity-30">
              Next
            </button>
          ) : (
            <button onClick={generate} disabled={!canNext() || loading}
              className="flex h-14 flex-1 items-center justify-center gap-2 rounded-lg bg-primary text-lg font-semibold text-primary-foreground active:opacity-80 disabled:opacity-30">
              {loading ? <><Loader2 size={18} className="animate-spin" /> Building it</> : "Build my routine"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AIRoutineBuilder;
