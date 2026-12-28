import { getExerciseGuide } from "@/lib/exerciseGuides";
import { getGroupForAnyExercise } from "@/lib/exerciseVariants";
import ExerciseReferenceMedia from "./ExerciseReferenceMedia";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";

interface ExerciseGuideModalProps {
  exerciseName: string | null;
  onClose: () => void;
}

const ExerciseGuideModal = ({ exerciseName, onClose }: ExerciseGuideModalProps) => {
  if (!exerciseName) return null;

  const guide = getExerciseGuide(exerciseName);

  return (
    <Drawer open onOpenChange={(open) => !open && onClose()} shouldScaleBackground={false}>
      <DrawerContent className="max-h-[88dvh] max-w-md mx-auto">
        <div className="overflow-y-auto px-5 pt-4 pb-8">
          <DrawerTitle className="font-display text-2xl leading-tight">{exerciseName}</DrawerTitle>
          <DrawerDescription className="mt-1">{getGroupForAnyExercise(exerciseName)}</DrawerDescription>
          <ExerciseReferenceMedia exerciseName={exerciseName} className="mt-4 px-0" />
          <p className="mt-5 text-base leading-relaxed">{guide.description}</p>
          <ul className="mt-5 border-t border-border">
            {guide.tips.map((tip) => (
              <li key={tip} className="border-b border-border py-3 text-base font-medium">{tip}</li>
            ))}
          </ul>
          <button onClick={onClose} className="mt-6 h-12 w-full rounded-lg bg-secondary font-semibold active:bg-border">
            Close
          </button>
          <p className="mt-4 text-xs text-muted-foreground">
            Drawing based on{" "}
            <a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer" className="underline">Everkinetic</a>,{" "}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY-SA 4.0</a>, modified.
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default ExerciseGuideModal;
