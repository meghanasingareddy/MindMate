import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { CalendarDays, ChevronLeft, ChevronRight, StickyNote, Trash2 } from "lucide-react";
import {
  addMoodEntry,
  deleteMoodEntry,
  loadMoodEntries,
  todayKey,
  type MoodEntry,
} from "@/lib/storage";

const MOOD_OPTIONS = [
  { emoji: "😊", label: "Happy" },
  { emoji: "😌", label: "Calm" },
  { emoji: "😐", label: "Okay" },
  { emoji: "🙂", label: "Good" },
  { emoji: "😟", label: "Anxious" },
  { emoji: "😢", label: "Sad" },
  { emoji: "😣", label: "Stressed" },
  { emoji: "😴", label: "Tired" },
];

const EMOTION_TAGS = [
  "Anxious", "Sad", "Stressed", "Lonely", "Angry", "Tired",
  "Self-doubt", "Overwhelmed", "Happy", "Calm", "Grateful", "Low",
];

const scoreColor = (score: number | null): string => {
  if (score === null) return "bg-muted/40 text-transparent";
  if (score >= 8) return "bg-green-200 text-green-900 dark:bg-green-900/50 dark:text-green-100";
  if (score >= 6) return "bg-lime-100 text-lime-900 dark:bg-lime-900/40 dark:text-lime-100";
  if (score >= 4) return "bg-yellow-100 text-yellow-900 dark:bg-yellow-900/40 dark:text-yellow-100";
  if (score >= 3) return "bg-orange-100 text-orange-900 dark:bg-orange-900/40 dark:text-orange-100";
  return "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-100";
};

interface MoodTrackerProps {
  /** Notify parent (dashboard counters etc.) after entries change. */
  onChanged?: () => void;
}

export const MoodTracker = ({ onChanged }: MoodTrackerProps) => {
  const [entries, setEntries] = useState<MoodEntry[]>(() => loadMoodEntries());
  const [selectedEmoji, setSelectedEmoji] = useState(MOOD_OPTIONS[2]);
  const [intensity, setIntensity] = useState(5);
  const [note, setNote] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [period, setPeriod] = useState<"morning" | "evening">(
    new Date().getHours() < 12 ? "morning" : "evening",
  );
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayKey());

  const reload = () => {
    setEntries(loadMoodEntries());
    onChanged?.();
  };

  const toggleTag = (tag: string) =>
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));

  const save = () => {
    addMoodEntry({
      date: todayKey(),
      period,
      score: intensity,
      emoji: selectedEmoji.emoji,
      label: selectedEmoji.label,
      emotions: tags,
      note: note.trim(),
    });
    setNote("");
    setTags([]);
    reload();
    toast.success(`Check-in saved — ${selectedEmoji.label}, ${intensity}/10. Thank you for noticing.`);
  };

  const remove = (id: string) => {
    deleteMoodEntry(id);
    reload();
    toast.success("Entry deleted.");
  };

  const monthGrid = useMemo(() => {
    const first = new Date(calendarMonth.year, calendarMonth.month, 1);
    const daysInMonth = new Date(calendarMonth.year, calendarMonth.month + 1, 0).getDate();
    const leadingBlanks = first.getDay(); // Sunday-first
    const cells: ({ date: string; day: number; avg: number | null } | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(calendarMonth.year, calendarMonth.month, day);
      const key = todayKey(d);
      const dayEntries = entries.filter((e) => e.date === key);
      cells.push({
        date: key,
        day,
        avg: dayEntries.length
          ? Math.round((dayEntries.reduce((a, e) => a + e.score, 0) / dayEntries.length) * 10) / 10
          : null,
      });
    }
    return cells;
  }, [calendarMonth, entries]);

  const shiftMonth = (delta: number) => {
    setCalendarMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const monthLabel = new Date(calendarMonth.year, calendarMonth.month, 1).toLocaleDateString([], {
    month: "long",
    year: "numeric",
  });

  const selectedEntries = entries.filter((e) => e.date === selectedDate);
  const historyByDate = useMemo(() => {
    const map = new Map<string, MoodEntry[]>();
    for (const e of entries) {
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [entries]);

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <div className="container mx-auto max-w-4xl space-y-6 px-4 py-10">
        <header className="space-y-1 text-center">
          <h1 className="text-3xl font-bold text-foreground">Daily mood check-in</h1>
          <p className="text-muted-foreground">
            Morning or evening — a few honest taps help patterns emerge over time.
          </p>
        </header>

        <Card className="border-0 bg-card/80 p-6 shadow-soft">
          <div className="mb-5 flex items-center justify-center gap-2" role="group" aria-label="Check-in time">
            {(["morning", "evening"] as const).map((p) => (
              <Button
                key={p}
                type="button"
                size="sm"
                variant={period === p ? "default" : "outline"}
                onClick={() => setPeriod(p)}
              >
                {p === "morning" ? "🌅 Morning" : "🌙 Evening"}
              </Button>
            ))}
          </div>

          <p className="mb-2 text-center text-sm font-medium text-foreground">How do you feel right now?</p>
          <div className="mb-6 flex flex-wrap justify-center gap-2">
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => setSelectedEmoji(m)}
                aria-pressed={selectedEmoji.label === m.label}
                className={`flex flex-col items-center gap-1 rounded-2xl border px-4 py-3 transition ${
                  selectedEmoji.label === m.label
                    ? "border-primary bg-primary-soft/60 shadow-chat"
                    : "border-border/60 bg-card hover:scale-105"
                }`}
              >
                <span className="text-3xl" aria-hidden="true">{m.emoji}</span>
                <span className="text-xs font-medium text-muted-foreground">{m.label}</span>
              </button>
            ))}
          </div>

          <div className="mb-6">
            <label htmlFor="mood-intensity" className="mb-2 flex items-center justify-between text-sm font-medium text-foreground">
              Mood intensity
              <Badge variant="secondary">{intensity}/10</Badge>
            </label>
            <input
              id="mood-intensity"
              type="range"
              min={1}
              max={10}
              step={1}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full accent-primary"
              aria-describedby="intensity-hint"
            />
            <div className="mt-1 flex justify-between text-xs text-muted-foreground" id="intensity-hint">
              <span>1 — very low</span>
              <span>5 — in between</span>
              <span>10 — great</span>
            </div>
          </div>

          <p className="mb-2 text-sm font-medium text-foreground">Any other emotions present? (choose any)</p>
          <div className="mb-6 flex flex-wrap gap-2">
            {EMOTION_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                aria-pressed={tags.includes(tag)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition hover:scale-105 ${
                  tags.includes(tag) ? "bg-primary text-primary-foreground" : "bg-muted/70 text-muted-foreground"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          <label htmlFor="mood-note" className="mb-2 flex items-center gap-1.5 text-sm font-medium text-foreground">
            <StickyNote className="h-4 w-4" /> A note about your day (optional)
          </label>
          <Textarea
            id="mood-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What shaped today's mood? Exams, sleep, a conversation…"
            rows={3}
            className="mb-5"
          />

          <Button size="lg" className="w-full sm:w-auto" onClick={save}>
            Save {period} check-in
          </Button>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-0 bg-card/80 p-6 shadow-soft">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold text-foreground">
                <CalendarDays className="h-5 w-5 text-primary" /> Mood calendar
              </h2>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="min-w-[8.5rem] text-center text-sm font-medium text-foreground">{monthLabel}</span>
                <Button variant="ghost" size="sm" onClick={() => shiftMonth(1)} aria-label="Next month">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {monthGrid.map((cell, i) =>
                cell === null ? (
                  <span key={`blank-${i}`} />
                ) : (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => setSelectedDate(cell.date)}
                    aria-label={`${cell.date}${cell.avg !== null ? `, average mood ${cell.avg} out of 10` : ", no check-in"}`}
                    aria-pressed={selectedDate === cell.date}
                    className={`flex h-10 flex-col items-center justify-center rounded-lg text-xs font-medium transition hover:ring-2 hover:ring-primary/50 ${scoreColor(cell.avg)} ${
                      cell.date === todayKey() ? "ring-2 ring-primary" : ""
                    } ${selectedDate === cell.date ? "ring-2 ring-secondary" : ""}`}
                  >
                    <span>{cell.day}</span>
                    {cell.avg !== null && <span className="text-[9px] leading-none">{cell.avg}</span>}
                  </button>
                ),
              )}
            </div>
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium text-foreground">
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}
              </p>
              {selectedEntries.length === 0 ? (
                <p className="text-sm text-muted-foreground">No check-in recorded for this day yet.</p>
              ) : (
                selectedEntries.map((e) => (
                  <div key={e.id} className="rounded-lg bg-muted/40 p-3 text-sm">
                    <p className="font-medium text-foreground">
                      {e.emoji} {e.label} · {e.score}/10 · {e.period}
                    </p>
                    {e.emotions.length > 0 && (
                      <p className="mt-1 flex flex-wrap gap-1">
                        {e.emotions.map((t) => (
                          <Badge key={t} variant="secondary" className="text-[11px]">{t}</Badge>
                        ))}
                      </p>
                    )}
                    {e.note && <p className="mt-1 text-muted-foreground">{e.note}</p>}
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="border-0 bg-card/80 p-6 shadow-soft">
            <h2 className="mb-4 font-semibold text-foreground">Mood history</h2>
            {historyByDate.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No check-ins yet. Your first one above takes ten seconds — and future insights build from days like this.
              </p>
            ) : (
              <div className="max-h-[28rem] space-y-4 overflow-y-auto pr-1">
                {historyByDate.slice(0, 30).map(([date, dayEntries]) => (
                  <div key={date}>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {new Date(`${date}T00:00:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
                    </p>
                    <div className="space-y-1.5">
                      {dayEntries.map((e) => (
                        <div key={e.id} className="flex items-start justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm">
                          <div>
                            <span className="font-medium text-foreground">
                              {e.emoji} {e.label} · {e.score}/10 · {e.period}
                            </span>
                            {e.emotions.length > 0 && (
                              <span className="block text-xs text-muted-foreground">{e.emotions.join(", ")}</span>
                            )}
                            {e.note && <span className="block text-xs italic text-muted-foreground">“{e.note}”</span>}
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 shrink-0 p-0 text-muted-foreground hover:text-destructive"
                            onClick={() => remove(e.id)}
                            aria-label="Delete check-in"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
