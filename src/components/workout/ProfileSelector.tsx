import { useState } from "react";
import { Profile } from "@/lib/types";
import { Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import StackMark from "./StackMark";

const EMOJIS = ["💪", "🏋️", "🔥", "⚡", "🦾", "🐺", "🦁", "🎯", "🏆", "💎"];

interface ProfileSelectorProps {
  profiles: Profile[];
  onSelect: (profile: Profile) => void;
  onSave: (profile: Profile) => void;
  onDelete: (id: string) => void;
}

const ProfileSelector = ({ profiles, onSelect, onSave, onDelete }: ProfileSelectorProps) => {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("💪");

  const handleCreate = () => {
    if (!name.trim()) return;
    const profile: Profile = {
      id: crypto.randomUUID(),
      name: name.trim(),
      emoji,
      createdAt: new Date().toISOString(),
    };
    onSave(profile);
    setName("");
    setEmoji("💪");
    setCreating(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background px-5 pb-10 pt-20">
      <div className="mx-auto w-full max-w-sm">
        <StackMark className="h-12 w-12" />
        <h1 className="font-display mt-5 text-[2.5rem] leading-none">Iron Stack</h1>
        <p className="mt-3 text-base text-muted-foreground">
          {profiles.length > 0 ? "Who's training?" : "Add a profile to start logging."}
        </p>

        {profiles.length > 0 && (
          <ul className="mt-8 border-t border-border">
            {profiles.map((profile) => (
              <li key={profile.id} className="flex items-center border-b border-border">
                <button onClick={() => onSelect(profile)} className="flex h-16 min-w-0 flex-1 items-center gap-4 text-left active:bg-muted">
                  <span className="text-2xl" aria-hidden="true">{profile.emoji}</span>
                  <span className="truncate text-xl font-semibold">{profile.name}</span>
                </button>
                <AlertDialog>
                  <AlertDialogTrigger aria-label={`Delete ${profile.name}`}
                    className="-mr-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground active:text-destructive">
                    <Trash2 size={18} />
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete {profile.name}?</AlertDialogTitle>
                      <AlertDialogDescription>This removes the profile and can't be undone.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => onDelete(profile.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                        Delete profile
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </li>
            ))}
          </ul>
        )}

        {creating ? (
          <div className="mt-8">
            <label className="block text-sm font-semibold" htmlFor="profile-name">Name</label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              autoFocus
              className="mt-1.5 h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="mt-4 grid grid-cols-5 gap-2">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  onClick={() => setEmoji(e)}
                  aria-pressed={emoji === e}
                  className={`h-12 rounded-lg text-2xl ${emoji === e ? "bg-card ring-2 ring-foreground" : "bg-secondary"}`}
                >
                  {e}
                </button>
              ))}
            </div>
            <div className="mt-6 flex gap-2">
              <button onClick={() => setCreating(false)} className="h-14 flex-1 rounded-lg bg-secondary font-semibold active:bg-border">
                Cancel
              </button>
              <button onClick={handleCreate} disabled={!name.trim()}
                className="h-14 flex-1 rounded-lg bg-primary font-semibold text-primary-foreground active:opacity-80 disabled:opacity-40">
                Add profile
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setCreating(true)}
            className={`mt-8 h-14 w-full rounded-lg text-base font-semibold ${
              profiles.length > 0 ? "bg-secondary active:bg-border" : "bg-primary text-primary-foreground active:opacity-80"
            }`}
          >
            Add a profile
          </button>
        )}
      </div>
    </div>
  );
};

export default ProfileSelector;
