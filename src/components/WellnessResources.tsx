import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  Wind,
  Brain,
  Hand,
  HeartPulse,
  BookOpen,
  Sparkles,
  Moon,
  Coffee,
  Phone,
  MessageSquare,
  Play,
  Square,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Copy,
} from "lucide-react";
import { CRISIS_RESOURCES } from "@/lib/chatEngine";
import {
  GROUNDING_STEPS,
  MEDITATION_SCRIPT,
  MINDFUL_BREAK_STEPS,
  PMR_STEPS,
  SLEEP_TIPS,
  dailyJournalPrompt,
  pickAffirmations,
} from "@/lib/wellness";
import {
  loadJournalEntries,
  newId,
  saveJournalEntries,
  todayKey,
  type JournalEntry,
} from "@/lib/storage";

type ExerciseId =
  | "breathing"
  | "meditation"
  | "grounding"
  | "pmr"
  | "gratitude"
  | "affirmations"
  | "mindful-break"
  | "sleep";

// ---------------------------------------------------------------------------
// Breathing exercise with animated circle + phase timer
// ---------------------------------------------------------------------------

interface BreathPhase {
  label: string;
  seconds: number;
  scale: number;
}

const BREATHING_TECHNIQUES: Record<string, { name: string; blurb: string; phases: BreathPhase[] }> = {
  box: {
    name: "Box breathing (4-4-4-4)",
    blurb: "Steady and calming — great for anxiety and focus.",
    phases: [
      { label: "Breathe in", seconds: 4, scale: 1.25 },
      { label: "Hold", seconds: 4, scale: 1.25 },
      { label: "Breathe out", seconds: 4, scale: 1 },
      { label: "Hold", seconds: 4, scale: 1 },
    ],
  },
  "478": {
    name: "4-7-8 breathing",
    blurb: "Longer exhales help the body unwind — useful before sleep.",
    phases: [
      { label: "Breathe in", seconds: 4, scale: 1.25 },
      { label: "Hold", seconds: 7, scale: 1.25 },
      { label: "Breathe out slowly", seconds: 8, scale: 1 },
    ],
  },
  guided: {
    name: "Guided slow breathing",
    blurb: "Gentle natural rhythm with cues — easiest place to start.",
    phases: [
      { label: "Breathe in…", seconds: 4, scale: 1.2 },
      { label: "…and let it go", seconds: 6, scale: 1 },
    ],
  },
};

const BreathingExercise = () => {
  const [techniqueId, setTechniqueId] = useState("box");
  const technique = BREATHING_TECHNIQUES[techniqueId];
  const [running, setRunning] = useState(false);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(technique.phases[0].seconds);
  const [rounds, setRounds] = useState(0);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setPhaseIndex((p) => {
            const next = (p + 1) % technique.phases.length;
            if (next === 0) setRounds((r) => r + 1);
            return next;
          });
          return technique.phases[(phaseIndex + 1) % technique.phases.length].seconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, techniqueId, phaseIndex]);

  const reset = (nextTechnique?: string) => {
    const id = nextTechnique ?? techniqueId;
    setRunning(false);
    setPhaseIndex(0);
    setSecondsLeft(BREATHING_TECHNIQUES[id].phases[0].seconds);
    setRounds(0);
  };

  const phase = technique.phases[phaseIndex];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {Object.entries(BREATHING_TECHNIQUES).map(([id, t]) => (
          <Button
            key={id}
            size="sm"
            variant={techniqueId === id ? "default" : "outline"}
            onClick={() => {
              setTechniqueId(id);
              reset(id);
            }}
          >
            {t.name}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{technique.blurb}</p>

      <div className="flex flex-col items-center gap-4 py-2">
        <div
          className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-calm shadow-soft transition-transform ease-in-out"
          style={{
            transform: `scale(${running ? phase.scale : 1})`,
            transitionDuration: `${(running ? phase.seconds : 0.6) * 1000}ms`,
          }}
          aria-hidden="true"
        >
          <Wind className="h-8 w-8 text-primary" />
        </div>
        <div aria-live="polite" className="text-center">
          <p className="text-lg font-semibold text-foreground">
            {running ? `${phase.label}` : "Ready when you are"}
          </p>
          <p className="text-sm text-muted-foreground">
            {running
              ? `${secondsLeft}s · round ${rounds + 1}`
              : "Press start and follow the circle and the words."}
          </p>
        </div>
        <div className="flex gap-2">
          {running ? (
            <Button variant="outline" onClick={() => reset()}>
              <Square className="mr-2 h-4 w-4" /> Stop
            </Button>
          ) : (
            <Button onClick={() => setRunning(true)}>
              <Play className="mr-2 h-4 w-4" /> Start breathing
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Guided meditation (rotating script with timer)
// ---------------------------------------------------------------------------

const MeditationExercise = () => {
  const [durationMin, setDurationMin] = useState(3);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const totalSeconds = durationMin * 60;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= totalSeconds) {
          setRunning(false);
          return totalSeconds;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running, totalSeconds]);

  const lineIndex = Math.min(
    MEDITATION_SCRIPT.length - 1,
    Math.floor((elapsed / totalSeconds) * MEDITATION_SCRIPT.length),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[1, 3, 5].map((m) => (
          <Button
            key={m}
            size="sm"
            variant={durationMin === m ? "default" : "outline"}
            onClick={() => {
              setDurationMin(m);
              setElapsed(0);
              setRunning(false);
            }}
          >
            {m} min
          </Button>
        ))}
      </div>
      <Progress value={(elapsed / totalSeconds) * 100} className="h-2" />
      <p aria-live="polite" className="min-h-[3.5rem] text-base leading-relaxed text-foreground">
        {running || elapsed > 0 ? MEDITATION_SCRIPT[lineIndex] : "Press start, sit comfortably, and follow along with each line as it appears."}
      </p>
      <div className="flex items-center gap-3">
        {running ? (
          <Button variant="outline" onClick={() => { setRunning(false); setElapsed(0); }}>
            <Square className="mr-2 h-4 w-4" /> Stop
          </Button>
        ) : (
          <Button onClick={() => { setElapsed(0); setRunning(true); }}>
            <Play className="mr-2 h-4 w-4" /> Start meditation
          </Button>
        )}
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {elapsed >= totalSeconds
            ? "Session complete — well done."
            : `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")} / ${durationMin}:00`}
        </span>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Grounding 5-4-3-2-1
// ---------------------------------------------------------------------------

const GroundingExercise = () => {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>(["", "", "", "", ""]);
  const current = GROUNDING_STEPS[step];
  const done = step >= GROUNDING_STEPS.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" aria-label="Grounding progress">
        {GROUNDING_STEPS.map((s, i) => (
          <Badge key={s.sense} variant={i === step ? "default" : i < step ? "secondary" : "outline"}>
            {s.count} — {s.sense}
          </Badge>
        ))}
      </div>
      {done ? (
        <div className="space-y-3">
          <p className="text-foreground">You are back in the present moment. Notice how your body feels now compared to a minute ago.</p>
          <Button variant="outline" onClick={() => { setStep(0); setAnswers(["", "", "", "", ""]); }}>
            <RefreshCw className="mr-2 h-4 w-4" /> Do it again
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div aria-live="polite">
            <p className="font-medium text-foreground">{current.prompt}</p>
            <p className="text-xs text-muted-foreground">Step {step + 1} of {GROUNDING_STEPS.length} — {current.sense.toLowerCase()}</p>
          </div>
          <Input
            value={answers[step]}
            onChange={(e) => {
              const next = [...answers];
              next[step] = e.target.value;
              setAnswers(next);
            }}
            placeholder={`Type your ${current.count} thing${current.count > 1 ? "s" : ""}…`}
            aria-label={current.prompt}
          />
          <div className="flex gap-2">
            <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
              <ChevronLeft className="mr-1 h-4 w-4" /> Back
            </Button>
            <Button onClick={() => setStep(step + 1)}>
              {step === GROUNDING_STEPS.length - 1 ? "Finish" : "Next"} <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Progressive muscle relaxation
// ---------------------------------------------------------------------------

const PmrExercise = () => {
  const [step, setStep] = useState(0);
  const current = PMR_STEPS[step];
  const done = step >= PMR_STEPS.length;
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Step {Math.min(step + 1, PMR_STEPS.length)} of {PMR_STEPS.length} — tense for a few seconds, then release.</p>
      {done ? (
        <div className="space-y-3">
          <p aria-live="polite" className="text-foreground">Notice how loose your body feels now. That calm is available whenever you need it.</p>
          <Button variant="outline" onClick={() => setStep(0)}>
            <RefreshCw className="mr-2 h-4 w-4" /> Restart
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p aria-live="polite" className="text-lg font-medium text-foreground">{current.instruction}</p>
          <p className="text-sm text-muted-foreground">Muscle group: {current.muscle}</p>
          <div className="flex gap-2">
            <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
              <ChevronLeft className="mr-1 h-4 w-4" /> Back
            </Button>
            <Button onClick={() => setStep(step + 1)}>
              {step === PMR_STEPS.length - 1 ? "Finish" : "Next"} <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Gratitude journal (saved into the Journal)
// ---------------------------------------------------------------------------

const GratitudeExercise = () => {
  const [items, setItems] = useState(["", "", ""]);

  const save = () => {
    const filled = items.map((i) => i.trim()).filter(Boolean);
    if (filled.length === 0) {
      toast.error("Add at least one thing you are grateful for first.");
      return;
    }
    const entry: JournalEntry = {
      id: newId(),
      date: todayKey(),
      title: "Gratitude — three good things",
      body: filled.map((f, i) => `${i + 1}. ${f}`).join("\n"),
      emotionTags: ["Gratitude"],
      gratitude: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    saveJournalEntries([entry, ...loadJournalEntries()]);
    setItems(["", "", ""]);
    toast.success("Saved to your journal. Small good things count.");
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Three things you are grateful for today — big or tiny, all count. Saved privately to your journal.</p>
      {items.map((item, i) => (
        <Input
          key={i}
          value={item}
          onChange={(e) => {
            const next = [...items];
            next[i] = e.target.value;
            setItems(next);
          }}
          placeholder={`${i + 1}. I am grateful for…`}
          aria-label={`Gratitude item ${i + 1}`}
        />
      ))}
      <Button onClick={save}>Save gratitude entry</Button>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Affirmations
// ---------------------------------------------------------------------------

const AFFIRMATION_EMOTIONS = [
  { key: "anxious", label: "Anxious" },
  { key: "sad", label: "Sad" },
  { key: "stressed", label: "Stressed" },
  { key: "selfdoubt", label: "Self-doubt" },
  { key: "lonely", label: "Lonely" },
  { key: "tired", label: "Tired" },
  { key: "angry", label: "Angry" },
  { key: "happy", label: "Happy" },
];

const AffirmationsExercise = () => {
  const [emotion, setEmotion] = useState("anxious");
  const [current, setCurrent] = useState<string[]>(() => pickAffirmations("anxious"));

  const refresh = (key: string) => {
    setEmotion(key);
    setCurrent(pickAffirmations(key));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {AFFIRMATION_EMOTIONS.map((e) => (
          <Button key={e.key} size="sm" variant={emotion === e.key ? "default" : "outline"} onClick={() => refresh(e.key)}>
            {e.label}
          </Button>
        ))}
      </div>
      <ul className="space-y-2" aria-live="polite">
        {current.map((a) => (
          <li key={a} className="flex items-start justify-between gap-2 rounded-xl bg-primary-soft/40 p-3">
            <span className="text-foreground">“{a}”</span>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Copy affirmation"
              onClick={() => {
                void navigator.clipboard?.writeText(a).then(() => toast.success("Copied."));
              }}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="outline" onClick={() => refresh(emotion)}>
        <RefreshCw className="mr-2 h-4 w-4" /> New affirmations
      </Button>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Mindful break timer + sleep tips
// ---------------------------------------------------------------------------

const MindfulBreakExercise = () => {
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running]);

  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1.5 pl-5 text-sm text-foreground">
        {MINDFUL_BREAK_STEPS.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <div className="flex items-center gap-3">
        <Button
          onClick={() => {
            if (secondsLeft === 0) setSecondsLeft(120);
            setRunning(!running);
          }}
        >
          {running ? <Square className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}
          {running ? "Pause" : secondsLeft === 120 ? "Start 2-min break" : "Resume"}
        </Button>
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {secondsLeft === 0 ? "Break complete — notice how you feel." : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")} left`}
        </span>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main wellness screen
// ---------------------------------------------------------------------------

interface WellnessResourcesProps {
  onOpenJournal: (prompt?: string) => void;
  initialExercise?: ExerciseId | string | null;
}

export const WellnessResources = ({ onOpenJournal, initialExercise }: WellnessResourcesProps) => {
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const prompt = useMemo(() => dailyJournalPrompt(), []);

  useEffect(() => {
    if (initialExercise) {
      const el = sectionRefs.current[initialExercise];
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [initialExercise]);

  const setRef = (id: string) => (el: HTMLElement | null) => {
    sectionRefs.current[id] = el;
  };

  const sections: {
    id: ExerciseId;
    icon: React.ReactNode;
    title: string;
    blurb: string;
    body: React.ReactNode;
  }[] = [
    {
      id: "breathing",
      icon: <Wind className="h-5 w-5 text-primary" />,
      title: "Breathing exercises",
      blurb: "Box breathing, 4-7-8 and guided slow breathing — follow the circle.",
      body: <BreathingExercise />,
    },
    {
      id: "meditation",
      icon: <Brain className="h-5 w-5 text-primary" />,
      title: "Guided meditation",
      blurb: "Short sessions with gentle guidance appearing line by line.",
      body: <MeditationExercise />,
    },
    {
      id: "grounding",
      icon: <Hand className="h-5 w-5 text-primary" />,
      title: "Grounding (5-4-3-2-1)",
      blurb: "Anchor an anxious or racing mind in your senses, one step at a time.",
      body: <GroundingExercise />,
    },
    {
      id: "pmr",
      icon: <HeartPulse className="h-5 w-5 text-primary" />,
      title: "Progressive muscle relaxation",
      blurb: "Tense and release each muscle group to let go of stored tension.",
      body: <PmrExercise />,
    },
    {
      id: "gratitude",
      icon: <BookOpen className="h-5 w-5 text-primary" />,
      title: "Gratitude journal",
      blurb: "Record three things you are grateful for. Saved to your journal.",
      body: <GratitudeExercise />,
    },
    {
      id: "affirmations",
      icon: <Sparkles className="h-5 w-5 text-primary" />,
      title: "Daily affirmations",
      blurb: "Kind, realistic affirmations matched to how you feel right now.",
      body: <AffirmationsExercise />,
    },
    {
      id: "mindful-break",
      icon: <Coffee className="h-5 w-5 text-primary" />,
      title: "Mindful break",
      blurb: "A two-minute reset for study or work pressure — stretch, daylight, water, breath.",
      body: <MindfulBreakExercise />,
    },
    {
      id: "sleep",
      icon: <Moon className="h-5 w-5 text-primary" />,
      title: "Sleep hygiene tips",
      blurb: "Small routine changes that make falling asleep easier.",
      body: (
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-foreground">
          {SLEEP_TIPS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <div className="container mx-auto max-w-4xl space-y-6 px-4 py-10">
        <header className="space-y-2 text-center">
          <h1 className="text-3xl font-bold text-foreground">Relax &amp; Breathe</h1>
          <p className="text-muted-foreground">
            Guided exercises you can do right here — pick whichever fits how you feel right now.
          </p>
        </header>

        <Card className="border-0 bg-gradient-calm p-6 shadow-soft">
          <h2 className="mb-1 font-semibold text-foreground">Today&apos;s journal prompt</h2>
          <p className="mb-4 text-foreground/90">“{prompt}”</p>
          <Button onClick={() => onOpenJournal(prompt)}>
            <BookOpen className="mr-2 h-4 w-4" /> Write in journal
          </Button>
        </Card>

        {sections.map((section) => (
          <Card
            key={section.id}
            ref={setRef(section.id) as React.Ref<HTMLDivElement>}
            id={section.id}
            className={`scroll-mt-24 border-0 bg-card/70 p-6 shadow-soft ${
              initialExercise === section.id ? "ring-2 ring-primary/50" : ""
            }`}
          >
            <div className="mb-1 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft/60">{section.icon}</span>
              <h2 className="text-lg font-semibold text-foreground">{section.title}</h2>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">{section.blurb}</p>
            {section.body}
          </Card>
        ))}

        <Card className="border-destructive/30 bg-destructive/5 p-6 shadow-soft">
          <h2 className="mb-1 text-lg font-semibold text-foreground">Need immediate support?</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            If you are in crisis or feel unsafe, please contact a helpline or emergency services right now.
            These are free, confidential and available 24/7.
          </p>
          <div className="space-y-2">
            {CRISIS_RESOURCES.map((r) => (
              <div key={r.label} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-card p-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">{r.label}</p>
                  <p className="text-xs text-muted-foreground">{r.detail}</p>
                </div>
                <Button asChild variant="destructive" size="sm">
                  <a href={r.href}>
                    {r.href.startsWith("sms:") ? <MessageSquare className="mr-1.5 h-4 w-4" /> : <Phone className="mr-1.5 h-4 w-4" />}
                    {r.href.startsWith("sms:") ? "Text" : "Call"}
                  </a>
                </Button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
