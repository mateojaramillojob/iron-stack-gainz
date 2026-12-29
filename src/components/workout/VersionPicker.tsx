import { getMovement, isSameExercise } from "@/lib/exerciseVariants";
import { cn } from "@/lib/utils";

interface VersionPickerProps {
  exerciseName: string;
  onChange: (exerciseName: string) => void;
  className?: string;
}

/** One-tap switch between machine, bench, cable… for the same movement. */
const VersionPicker = ({ exerciseName, onChange, className }: VersionPickerProps) => {
  const movement = getMovement(exerciseName);
  if (!movement) return null;

  return (
    <div role="group" aria-label={`Equipment for ${movement.name.toLowerCase()}`} className={cn("flex flex-wrap gap-2", className)}>
      {movement.versions.map((v) => {
        const current = isSameExercise(exerciseName, v.name);
        return (
          <button
            key={v.name}
            type="button"
            aria-pressed={current}
            onClick={() => !current && onChange(v.name)}
            className={cn(
              "h-10 rounded-lg border px-3 text-sm font-semibold",
              current ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card active:bg-muted"
            )}
          >
            {v.label}
          </button>
        );
      })}
    </div>
  );
};

export default VersionPicker;
