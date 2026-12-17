import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { BookOpen, Pencil, Search, Sparkles, Trash2, X } from "lucide-react";
import {
  loadJournalEntries,
  newId,
  saveJournalEntries,
  todayKey,
  type JournalEntry,
  type ProfileSettings,
} from "@/lib/storage";
import { EMOTION_DISPLAY_LABELS, analyzeEmotions } from "@/lib/chatEngine";
import { dailyJournalPrompt } from "@/lib/wellness";

const STOPWORDS = new Set([
  "the", "and", "but", "with", "that", "this", "have", "was", "were", "are", "will",
  "just", "for", "not", "you", "your", "what", "when", "today", "feel", "felt", "feeling",
  "even", "like", "really", "very", "had", "has", "its", "it", "in", "on", "of", "to", "a", "an", "i", "my", "me", "so",
]);

interface JournalProps {
  profile: ProfileSettings;
  onUpdateProfile: (patch: Partial<ProfileSettings>) => void;
  initialPrompt?: string | null;
}

export const Journal = ({ profile, onUpdateProfile, initialPrompt }: JournalProps) => {
  const [entries, setEntries] = useState<JournalEntry[]>(() => loadJournalEntries());
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [prompt, setPrompt] = useState<string | null>(initialPrompt ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);

  const consent = profile.journalAnalysisConsent;
  const todaysPrompt = useMemo(() => dailyJournalPrompt(), []);

  const persist = (next: JournalEntry[]) => {
    saveJournalEntries(next);
    setEntries(next);
  };

  const resetEditor = () => {
    setEditingId(null);
    setTitle("");
    setBody("");
    setTagsInput("");
    setPrompt(null);
  };

  const detectTags = (text: string): string[] => {
    if (!consent) return [];
    const a = analyzeEmotions(text);
    const tags: string[] = [];
    if (a.primary) tags.push(EMOTION_DISPLAY_LABELS[a.primary]);
    if (a.secondary) tags.push(EMOTION_DISPLAY_LABELS[a.secondary]);
    return tags;
  };

  const saveEntry = () => {
    if (!body.trim()) {
      toast.error("Write a few words first — even one sentence counts.");
      return;
    }
    const manualTags = tagsInput.split(",").map((t) => t.trim()).filter(Boolean);
    const detected = detectTags(body);
    const emotionTags = [...new Set([...manualTags, ...detected])];
    const entryTitle = title.trim() || new Date().toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });

    if (editingId) {
      persist(
        entries.map((e) =>
          e.id === editingId
            ? { ...e, title: entryTitle, body: body.trim(), emotionTags, updatedAt: new Date().toISOString() }
            : e,
        ),
      );
      toast.success("Entry updated.");
    } else {
      const entry: JournalEntry = {
        id: newId(),
        date: todayKey(),
        title: entryTitle,
        body: body.trim(),
        prompt: prompt ?? undefined,
        emotionTags,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      persist([entry, ...entries]);
      toast.success("Entry saved privately on this device.");
    }
    resetEditor();
    setSummary(null);
  };

  const startEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setBody(entry.body);
    setTagsInput(entry.emotionTags.join(", "));
    setPrompt(entry.prompt ?? null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = (id: string) => {
    persist(entries.filter((e) => e.id !== id));
    setConfirmDeleteId(null);
    if (editingId === id) resetEditor();
    toast.success("Entry deleted.");
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.body.toLowerCase().includes(q) ||
        e.emotionTags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [entries, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, JournalEntry[]>();
    for (const e of filtered) {
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const recurringThemes = useMemo(() => {
    if (!consent) return [];
    const counts = new Map<string, number>();
    for (const e of entries) {
      for (const raw of e.body.toLowerCase().split(/[^a-z]+/)) {
        const w = raw.trim();
        if (w.length >= 4 && !STOPWORDS.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .filter(([, n]) => n >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([w]) => w);
  }, [entries, consent]);

  const generateSummary = () => {
    if (!consent) return;
    if (entries.length === 0) {
      setSummary("No entries yet — write your first one and summaries will appear here.");
      return;
    }
    const tagCounts = new Map<string, number>();
    for (const e of entries) for (const t of e.emotionTags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
    const topTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const first = entries[entries.length - 1];
    const last = entries[0];
    const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
    setSummary(
      [
        `Across ${entries.length} journal entr${entries.length === 1 ? "y" : "ies"} (${fmt(first.date)} – ${fmt(last.date)}),`,
        topTags.length ? `the feelings named most often were ${topTags.map(([t, n]) => `${t.toLowerCase()} (${n})`).join(", ")}.` : "no single feeling dominated your entries.",
        recurringThemes.length ? `Themes that keep coming up: ${recurringThemes.slice(0, 5).join(", ")}.` : "",
        "This summary only describes your entries; it is not a diagnosis.",
      ]
        .filter(Boolean)
        .join(" "),
    );
  };

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <div className="container mx-auto max-w-4xl space-y-6 px-4 py-10">
        <header className="text-center">
          <h1 className="text-3xl font-bold text-foreground">My journal</h1>
          <p className="mt-1 text-muted-foreground">
            A private space for your thoughts — stored only on this device.
          </p>
        </header>

        <Card className="border-0 bg-gradient-calm p-6 shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="mb-1 font-semibold text-foreground">Today&apos;s writing prompt</h2>
              <p className="max-w-xl text-foreground/90">“{todaysPrompt}”</p>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                resetEditor();
                setPrompt(todaysPrompt);
              }}
            >
              <Pencil className="mr-2 h-4 w-4" /> Use this prompt
            </Button>
          </div>
        </Card>

        <Card className="border-0 bg-card/80 p-6 shadow-soft">
          <h2 className="mb-4 font-semibold text-foreground">
            {editingId ? "Edit entry" : "Write a new entry"}
          </h2>
          {prompt && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-primary-soft/40 px-3 py-2 text-sm">
              <span className="italic text-foreground/90">Prompt: “{prompt}”</span>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setPrompt(null)} aria-label="Clear prompt">
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (optional — defaults to today's date)"
            className="mb-3"
            aria-label="Entry title"
          />
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="What's on your mind? No perfect sentences needed — just honest ones."
            rows={6}
            className="mb-3"
            aria-label="Journal entry"
          />
          <Input
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="Your own tags, comma separated (optional) — emotions are also detected privately if you consent below"
            className="mb-4"
            aria-label="Tags"
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={saveEntry}>{editingId ? "Save changes" : "Save entry"}</Button>
            {(editingId || body || title) && (
              <Button variant="outline" onClick={resetEditor}>
                Cancel
              </Button>
            )}
          </div>
          {!consent && (
            <p className="mt-4 rounded-lg bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
              Emotion tags and summaries are off. MindMate only analyses your journal (to tag emotions
              and spot recurring themes) with your consent.{" "}
              <button
                type="button"
                className="font-semibold text-primary underline underline-offset-2"
                onClick={() => onUpdateProfile({ journalAnalysisConsent: true })}
              >
                I consent to journal analysis
              </button>{" "}
              — you can turn this off anytime in Profile settings.
            </p>
          )}
        </Card>

        {consent && (
          <Card className="border-0 bg-card/80 p-6 shadow-soft">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold text-foreground">
                <Sparkles className="h-5 w-5 text-primary" /> Journal insights
              </h2>
              <Button variant="outline" size="sm" onClick={generateSummary}>
                Generate summary
              </Button>
            </div>
            {recurringThemes.length > 0 ? (
              <div className="mb-2 flex flex-wrap gap-2">
                {recurringThemes.map((t) => (
                  <Badge key={t} variant="secondary">Theme: {t}</Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Recurring themes will appear here once a word shows up in entries more than once.</p>
            )}
            {summary && <p aria-live="polite" className="mt-2 text-sm leading-relaxed text-foreground">{summary}</p>}
          </Card>
        )}

        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search entries, titles or tags…"
            aria-label="Search journal"
          />
        </div>

        {filtered.length === 0 ? (
          <Card className="border-0 bg-card/60 p-8 text-center shadow-soft">
            <BookOpen className="mx-auto mb-3 h-8 w-8 text-primary" />
            <p className="text-muted-foreground">
              {entries.length === 0
                ? "No entries yet. Write your first one above — even two honest sentences count."
                : "No entries match your search."}
            </p>
          </Card>
        ) : (
          grouped.map(([date, dayEntries]) => (
            <section key={date} aria-label={date}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {new Date(`${date}T00:00:00`).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
              </h2>
              <div className="space-y-3">
                {dayEntries.map((entry) => (
                  <Card key={entry.id} className="border-0 bg-card/80 p-5 shadow-soft">
                    <div className="mb-1 flex flex-wrap items-start justify-between gap-2">
                      <h3 className="font-semibold text-foreground">{entry.title}</h3>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => startEdit(entry)} aria-label="Edit entry">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {confirmDeleteId === entry.id ? (
                          <>
                            <Button variant="destructive" size="sm" onClick={() => remove(entry.id)}>Delete?</Button>
                            <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>Keep</Button>
                          </>
                        ) : (
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive" onClick={() => setConfirmDeleteId(entry.id)} aria-label="Delete entry">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    {entry.prompt && <p className="mb-1 text-xs italic text-muted-foreground">Prompt: “{entry.prompt}”</p>}
                    <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">{entry.body}</p>
                    {entry.emotionTags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {entry.emotionTags.map((t) => (
                          <Badge key={t} variant="secondary" className="text-[11px]">{t}</Badge>
                        ))}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
};
