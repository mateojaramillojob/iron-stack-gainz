import MuscleBodyDiagram from "./MuscleBodyDiagram";
import { getMuscleTargetFor } from "@/lib/exerciseMuscleMap";
import { getExerciseImages } from "@/lib/exerciseImages";
import { cn } from "@/lib/utils";

interface ExerciseReferenceMediaProps {
  exerciseName: string;
  className?: string;
}

// The "how to perform this" visual: start and end positions side by side, with
// the muscle being trained marked in red on a small body next to them.
const ExerciseReferenceMedia = ({ exerciseName, className }: ExerciseReferenceMediaProps) => {
  const images = getExerciseImages(exerciseName);
  const { view, muscles } = getMuscleTargetFor(exerciseName);

  return (
    <div className={cn("flex h-[clamp(7rem,21dvh,11rem)] items-center justify-center gap-3 px-5", className)}>
      {images.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={images.length === 1 ? exerciseName : `${exerciseName}, ${i === 0 ? "start" : "end"} position`}
          draggable={false}
          className="h-full min-w-0 flex-1 object-contain"
        />
      ))}
      {(muscles.length > 0 || images.length === 0) && (
        <MuscleBodyDiagram view={view} highlight={muscles} className={cn("shrink-0", images.length > 0 ? "h-[55%]" : "h-full")} />
      )}
    </div>
  );
};

export default ExerciseReferenceMedia;
