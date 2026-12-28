import MuscleBodyDiagram from "./MuscleBodyDiagram";
import { getMuscleTargetFor } from "@/lib/exerciseMuscleMap";
import { getExerciseImages } from "@/lib/exerciseImages";
import { cn } from "@/lib/utils";

/** Small drawing of the exercise, or the muscle diagram if there isn't one. */
const ExerciseThumb = ({ exerciseName, className }: { exerciseName: string; className?: string }) => {
  // The end position is the more recognisable of the two.
  const image = getExerciseImages(exerciseName).at(-1);
  const box = cn("flex shrink-0 items-center justify-center", className);

  if (image) return <img src={image} alt="" draggable={false} className={cn(box, "object-contain")} />;

  const { view, muscles } = getMuscleTargetFor(exerciseName);
  return (
    <span className={box} aria-hidden="true">
      <MuscleBodyDiagram view={view} highlight={muscles} />
    </span>
  );
};

export default ExerciseThumb;
