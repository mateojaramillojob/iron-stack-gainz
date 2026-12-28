import { useState, useRef, useEffect, useMemo } from "react";
import { WorkoutSession } from "@/lib/types";
import { ArrowUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { checkFreeQuestion, useFreeQuestion, spendCredits, MuscleCredits } from "@/lib/creditsService";
import { buildCoachSuggestions } from "@/lib/coachSuggestions";

interface AICoachChatProps {
  sessions: WorkoutSession[];
  profileName?: string;
  profileId: string;
  credits: MuscleCredits | null;
  onCreditsChange: () => void;
  nextDayLabel?: string;
  nextExercises?: string[];
}

type Msg = { role: "user" | "assistant"; content: string };

const QUESTION_COST = 3;

// The coach answers in markdown. Rather than pull in a full parser, handle the
// few things it actually uses: headings, bullets and **bold**.
const inline = (text: string) =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-bold">{part.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );

const CoachMarkdown = ({ text }: { text: string }) => (
  <div className="space-y-1.5">
    {text.split("\n").map((raw, i) => {
      const line = raw.trim();
      if (!line) return <div key={i} className="h-1.5" />;
      if (/^#{1,6}\s/.test(line)) {
        return <p key={i} className="font-bold text-foreground pt-1">{inline(line.replace(/^#{1,6}\s/, ""))}</p>;
      }
      if (/^([-*]|\d+\.)\s/.test(line)) {
        return (
          <div key={i} className="flex gap-2">
            <span className="text-muted-foreground shrink-0">&bull;</span>
            <span>{inline(line.replace(/^([-*]|\d+\.)\s/, ""))}</span>
          </div>
        );
      }
      return <p key={i}>{inline(line)}</p>;
    })}
  </div>
);

const AICoachChat = ({ sessions, profileName, profileId, credits, onCreditsChange, nextDayLabel, nextExercises }: AICoachChatProps) => {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Suggestions are computed from the user's own logs, so they name real
  // exercises and real numbers instead of generic prompts.
  const suggestions = useMemo(
    () => buildCoachSuggestions(sessions, { nextDayLabel, nextExercises }),
    [sessions, nextDayLabel, nextExercises]
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;

    // Check credits
    const isFree = await checkFreeQuestion(profileId);
    if (!isFree) {
      if (!credits || credits.balance < QUESTION_COST) {
        toast.error(`Not enough Muscle Credits (need ${QUESTION_COST}). Complete workouts to earn more!`);
        return;
      }
      const spent = await spendCredits(profileId, QUESTION_COST, "Max question");
      if (!spent) {
        toast.error("Not enough credits");
        return;
      }
      onCreditsChange();
    } else {
      await useFreeQuestion(profileId);
      onCreditsChange();
    }

    const userMsg: Msg = { role: "user", content: text };
    const allMsgs = [...messages, userMsg];
    setMessages(allMsgs);
    setInput("");
    setIsLoading(true);

    let assistantSoFar = "";
    const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-coach-chat`;

    try {
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          messages: allMsgs,
          sessions,
          profileName,
        }),
      });

      if (!resp.ok || !resp.body) {
        if (resp.status === 429) { toast.error("Rate limited. Try again shortly."); }
        else if (resp.status === 402) { toast.error("Usage limit reached."); }
        else { toast.error("Failed to get AI response"); }
        setIsLoading(false);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") break;
          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) {
              assistantSoFar += content;
              setMessages((prev) => {
                const last = prev[prev.length - 1];
                if (last?.role === "assistant") {
                  return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: assistantSoFar } : m));
                }
                return [...prev, { role: "assistant", content: assistantSoFar }];
              });
            }
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }
    } catch (e) {
      console.error(e);
      toast.error("Could not reach Max. Try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="safe-area-top mx-auto flex h-full max-w-md flex-col">
      <header className="flex items-center justify-between gap-3 px-5 py-3">
        <div>
          <h2 className="font-display text-2xl leading-tight">Max</h2>
          <p className="text-sm text-muted-foreground">AI coach, not a certified trainer</p>
        </div>
        {messages.length > 0 ? (
          <button onClick={() => setMessages([])} disabled={isLoading}
            className="h-11 rounded-lg bg-secondary px-4 text-sm font-semibold active:bg-border disabled:opacity-40">
            New chat
          </button>
        ) : credits && (
          <p className="text-sm font-semibold">{credits.balance} credits</p>
        )}
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-5 overflow-y-auto border-t border-border px-5 py-5">
        {messages.length === 0 && (
          <div>
            <p className="text-base text-muted-foreground">
              Max can see your logged workouts. The first question each day is free, then {QUESTION_COST} credits.
            </p>
            <ul className="mt-5 border-t border-border">
              {suggestions.map((qa) => (
                <li key={qa.label} className="border-b border-border">
                  <button onClick={() => sendMessage(qa.prompt)} className="min-h-14 w-full py-3 text-left text-lg font-semibold leading-snug active:bg-muted">
                    {qa.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.map((msg, i) =>
          msg.role === "user" ? (
            <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-lg bg-secondary px-4 py-2.5 text-base">{msg.content}</p>
          ) : (
            <div key={i} className="text-base leading-relaxed"><CoachMarkdown text={msg.content} /></div>
          )
        )}

        {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
          <p role="status" className="flex items-center gap-2 text-muted-foreground">
            <Loader2 size={16} className="animate-spin" /> Looking at your training
          </p>
        )}
      </div>

      <div className="flex gap-2 border-t border-border px-5 py-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage(input)}
          placeholder="Ask about your training"
          aria-label="Ask Max"
          disabled={isLoading}
          className="h-12 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring disabled:opacity-50"
        />
        <button onClick={() => sendMessage(input)} disabled={isLoading || !input.trim()} aria-label="Send"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground active:opacity-80 disabled:opacity-30">
          <ArrowUp size={22} />
        </button>
      </div>
    </div>
  );
};

export default AICoachChat;
