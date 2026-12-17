import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MessagesSquare, BarChart3, BookOpen, Wind, History, User, Check, Flame, Sparkles } from "lucide-react";
import { loadMoodEntries, loadConversations, todayKey, type ProfileSettings } from "@/lib/storage";
import { getCheckInStreak, getWeeklySeries, scoreForDate } from "@/lib/insights";
import { analyzeEmotions, EMOTION_DISPLAY_LABELS } from "@/lib/chatEngine";

export type AppView =
  | "home"
  | "chat"
  | "mood"
  | "insights"
  | "journal"
  | "wellness"
  | "history"
  | "profile";

interface DashboardProps {
  profile: ProfileSettings;
  onNavigate: (view: AppView) => void;
  /** Changes whenever underlying data changes (e.g. after mood save/chat). */
  refreshKey: number;
  onUpdateProfile: (patch: Partial<ProfileSettings>) => void;
}

const MOOD_FACES = [
  { emoji: "😊", label: "Happy" },
  { emoji: "😌", label: "Calm" },
  { emoji: "😐", label: "Okay" },
  { emoji: "😟", label: "Anxious" },
  { emoji: "😢", label: "Sad" },
];

const INSIGHTS = [
  "Take a moment for yourself. Small steps matter.",
  "Rest is not a reward for finishing everything — it is part of how you get there.",
  "Noticing how you feel is already taking care of yourself.",
  "One kind sentence to yourself can change the tone of a day.",
  "You do not have to fix everything today. One small next step is enough.",
];

export const Dashboard = ({ profile, onNavigate, refreshKey, onUpdateProfile }: DashboardProps) => {
  const data = useMemo(() => {
    void refreshKey;
    const entries = loadMoodEntries();
    const conversations = loadConversations();
    const today = todayKey();
    const todayScore = scoreForDate(entries, today);
    const streak = getCheckInStreak(entries);
    const week = getWeeklySeries(entries, 0);

    const lastUserMsg = [...conversations]
      .flatMap((c) => c.messages)
      .filter((m) => m.sender === "user")
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
    const lastAnalysis = lastUserMsg
      ? analyzeEmotions(lastUserMsg.text, lastUserMsg.mood)
      : null;

    const dayIndex = Math.floor(Date.now() / 86400000);
    const insight = INSIGHTS[dayIndex % INSIGHTS.length];

    return { entries, todayScore, streak, week, lastAnalysis, insight };
  }, [refreshKey]);

  const hour = new Date().getHours();
  const greetingWord = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const nameBit = profile.preferredName.trim() ? `, ${profile.preferredName.trim()}` : "";

  const tiles: { view: AppView; icon: React.ReactNode; title: string; blurb: string }[] = [
    { view: "chat", icon: <MessagesSquare className="h-5 w-5" />, title: "Talk to MindMate", blurb: "Start or continue a conversation" },
    { view: "mood", icon: <Sparkles className="h-5 w-5" />, title: "Daily mood check-in", blurb: "Log how today feels, morning or evening" },
    { view: "insights", icon: <BarChart3 className="h-5 w-5" />, title: "Mood insights", blurb: "Weekly charts, trends and your emotional story" },
    { view: "journal", icon: <BookOpen className="h-5 w-5" />, title: "My journal", blurb: "Private reflections, prompts and gratitude" },
    { view: "wellness", icon: <Wind className="h-5 w-5" />, title: "Relax & breathe", blurb: "Breathing, meditation, grounding and more" },
    { view: "history", icon: <History className="h-5 w-5" />, title: "Chat history", blurb: "Revisit, rename, pin or export conversations" },
    { view: "profile", icon: <User className="h-5 w-5" />, title: "Profile & settings", blurb: "Name, goals, reminders, privacy and account" },
  ];

  const toggleGoal = (id: string) => {
    onUpdateProfile({
      goals: profile.goals.map((g) => (g.id === id ? { ...g, done: !g.done } : g)),
    });
  };

  return (
    <section className="bg-gradient-subtle py-16">
      <div className="container mx-auto max-w-6xl px-4">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-bold text-foreground md:text-4xl">
            {greetingWord}
            {nameBit}!
          </h2>
          <p className="mt-2 text-lg text-muted-foreground">How are you feeling today?</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {MOOD_FACES.map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => onNavigate("mood")}
                className="flex flex-col items-center gap-1 rounded-2xl border border-border/60 bg-card/80 px-4 py-3 shadow-soft transition hover:scale-105 hover:shadow-chat"
                aria-label={`Check in as ${m.label}`}
              >
                <span className="text-3xl" aria-hidden="true">{m.emoji}</span>
                <span className="text-xs font-medium text-muted-foreground">{m.label}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {data.todayScore !== null
              ? `You've checked in today — average mood ${data.todayScore}/10.`
              : "Tap a face to log today's mood in about ten seconds."}
            {data.streak > 1 && (
              <span className="ml-2 inline-flex items-center gap-1 font-medium text-primary">
                <Flame className="h-4 w-4" /> {data.streak}-day check-in streak
              </span>
            )}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border-0 bg-gradient-calm p-6 shadow-soft">
            <h3 className="mb-2 font-semibold text-foreground">Today&apos;s insight</h3>
            <p className="text-foreground/90">{data.insight}</p>
            {data.lastAnalysis?.primary && (
              <p className="mt-3 text-sm text-muted-foreground">
                In your last chat, the strongest feeling I noticed was{" "}
                <Badge variant="secondary">{EMOTION_DISPLAY_LABELS[data.lastAnalysis.primary]}</Badge>{" "}
                ({data.lastAnalysis.intensity}).
              </p>
            )}
            <Button variant="ghost" className="mt-4 px-0 text-primary hover:bg-transparent" onClick={() => onNavigate("insights")}>
              See your mood insights →
            </Button>
          </Card>

          <Card className="border-0 bg-card/80 p-6 shadow-soft">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold text-foreground">This week</h3>
              <Button variant="ghost" size="sm" className="text-primary" onClick={() => onNavigate("insights")}>
                Details
              </Button>
            </div>
            <div className="flex h-24 items-end justify-between gap-2" aria-label="Mood scores for the last seven days">
              {data.week.map((d) => (
                <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {d.avgScore !== null ? d.avgScore : "·"}
                  </span>
                  <div
                    className="w-full rounded-t-md bg-gradient-to-t from-primary/70 to-secondary/70"
                    style={{ height: `${d.avgScore !== null ? Math.max(8, d.avgScore * 8) : 4}px` }}
                  />
                  <span className="text-[11px] text-muted-foreground">{d.label}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Average daily mood score out of 10, from your check-ins.</p>
          </Card>

          <Card className="border-0 bg-card/80 p-6 shadow-soft">
            <h3 className="mb-3 font-semibold text-foreground">Your wellness goals</h3>
            {profile.goals.length === 0 ? (
              <p className="text-sm text-muted-foreground">No goals yet — add small, kind ones in your profile.</p>
            ) : (
              <ul className="space-y-2">
                {profile.goals.slice(0, 4).map((goal) => (
                  <li key={goal.id}>
                    <button
                      type="button"
                      onClick={() => toggleGoal(goal.id)}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-foreground transition hover:bg-primary-soft/40"
                      aria-pressed={goal.done}
                    >
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${goal.done ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/50"}`}>
                        {goal.done && <Check className="h-3 w-3" />}
                      </span>
                      <span className={goal.done ? "text-muted-foreground line-through" : ""}>{goal.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Button variant="ghost" size="sm" className="mt-2 text-primary" onClick={() => onNavigate("profile")}>
              Manage goals →
            </Button>
          </Card>
        </div>

        <h3 className="mb-4 mt-12 text-xl font-semibold text-foreground">Your wellness space</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tiles.map((tile) => (
            <button
              key={tile.view}
              type="button"
              onClick={() => onNavigate(tile.view)}
              className="rounded-2xl border border-border/50 bg-card/70 p-5 text-left shadow-soft backdrop-blur-sm transition hover:-translate-y-0.5 hover:shadow-chat"
            >
              <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft/60 text-primary">
                {tile.icon}
              </span>
              <span className="block font-semibold text-foreground">{tile.title}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{tile.blurb}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
