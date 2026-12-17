import { useEffect, useRef, useState } from "react";
import { Shield, Sparkles, HeartPulse, MessagesSquare, Heart } from "lucide-react";
import { toast } from "sonner";
import { Hero } from "@/components/Hero";
import { ChatInterface } from "@/components/ChatInterface";
import { WellnessResources } from "@/components/WellnessResources";
import { Dashboard, type AppView } from "@/components/Dashboard";
import { MoodTracker } from "@/components/MoodTracker";
import { MoodInsights } from "@/components/MoodInsights";
import { Journal } from "@/components/Journal";
import { ChatHistory } from "@/components/ChatHistory";
import { ProfileSettings } from "@/components/ProfileSettings";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useProfile } from "@/hooks/useProfile";
import { loadProfile, newId, todayKey } from "@/lib/storage";
import { dailyJournalPrompt } from "@/lib/wellness";

const NAV_ITEMS: { view: AppView; label: string }[] = [
  { view: "home", label: "Home" },
  { view: "chat", label: "Chat" },
  { view: "mood", label: "Mood check-in" },
  { view: "insights", label: "Mood insights" },
  { view: "journal", label: "Journal" },
  { view: "wellness", label: "Relax & breathe" },
  { view: "history", label: "Chat history" },
  { view: "profile", label: "Profile" },
];

const MindMate = () => {
  const [currentView, setCurrentView] = useState<AppView>("home");
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [wellnessExercise, setWellnessExercise] = useState<string | null>(null);
  const [journalPrompt, setJournalPrompt] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const { profile, updateProfile, reloadProfile } = useProfile();
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const bump = () => setRefreshKey((k) => k + 1);

  // ---- Gentle reminder scheduler (checks every 30s while the app is open) ----
  useEffect(() => {
    const fireReminder = (type: "mood" | "journal" | "wellness") => {
      const firedKey = `mindmate:v2:notif-fired-${type}-${todayKey()}`;
      try {
        if (localStorage.getItem(firedKey)) return;
        localStorage.setItem(firedKey, new Date().toISOString());
      } catch {
        return;
      }
      const copy = {
        mood: {
          title: "MindMate mood check-in",
          body: "How are you feeling right now? A ten-second check-in helps your patterns emerge.",
        },
        journal: {
          title: "MindMate journal time",
          body: `Today's prompt: ${dailyJournalPrompt()}`,
        },
        wellness: {
          title: "MindMate wellness minute",
          body: "Try a minute of box breathing or a short mindful break — small steps count.",
        },
      }[type];

      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(copy.title, { body: copy.body });
      } else {
        toast(copy.title, { description: copy.body });
      }
    };

    const check = () => {
      const p = loadProfile();
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      if (p.notifications.mood && p.checkInTime === hhmm) fireReminder("mood");
      if (p.notifications.journal && p.journalTime === hhmm) fireReminder("journal");
      if (p.notifications.wellness && p.wellnessTime === hhmm) fireReminder("wellness");
    };

    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, []);

  const navigate = (view: AppView) => {
    if (view === "chat" && !activeConversationId) setActiveConversationId(newId());
    setCurrentView(view);
    window.scrollTo({ top: 0 });
  };

  const handleStartChat = () => navigate("chat");

  const openConversation = (id: string) => {
    setActiveConversationId(id);
    setCurrentView("chat");
    window.scrollTo({ top: 0 });
  };

  const startNewConversation = () => {
    setActiveConversationId(newId());
    setCurrentView("chat");
    window.scrollTo({ top: 0 });
  };

  const openExercise = (exerciseId: string) => {
    setWellnessExercise(exerciseId);
    setCurrentView("wellness");
    window.scrollTo({ top: 0 });
  };

  const openJournal = (prompt?: string) => {
    setJournalPrompt(prompt ?? null);
    setCurrentView("journal");
    window.scrollTo({ top: 0 });
  };

  const handleDataWiped = () => {
    reloadProfile();
    setActiveConversationId(null);
    bump();
  };

  if (currentView === "chat") {
    return (
      <ChatInterface
        key={activeConversationId ?? "new-chat"}
        onBack={() => {
          bump();
          setCurrentView("home");
        }}
        conversationId={activeConversationId}
        onConversationChange={setActiveConversationId}
        onOpenHistory={() => setCurrentView("history")}
        onOpenExercise={openExercise}
        onOpenJournal={() => openJournal()}
        profile={profile}
      />
    );
  }

  const navBar = (
    <div className="sticky top-0 z-20 border-b border-border/50 bg-card/95 shadow-soft backdrop-blur-sm">
      <div className="container mx-auto flex items-center gap-2 px-4 py-2.5">
        <button
          type="button"
          onClick={() => navigate("home")}
          className="flex shrink-0 items-center gap-2 font-semibold text-foreground"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-calm">
            <Heart className="h-4 w-4 text-primary" />
          </span>
          MindMate
        </button>
        <nav className="flex flex-1 gap-1 overflow-x-auto px-1" aria-label="MindMate sections">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.view}
              type="button"
              onClick={() => navigate(item.view)}
              aria-current={currentView === item.view ? "page" : undefined}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                currentView === item.view
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-primary-soft/50 hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <ThemeToggle />
      </div>
    </div>
  );

  if (currentView === "mood") {
    return (
      <div className="min-h-screen">
        {navBar}
        <MoodTracker onChanged={bump} />
      </div>
    );
  }

  if (currentView === "insights") {
    return (
      <div className="min-h-screen">
        {navBar}
        <MoodInsights onNavigate={navigate} refreshKey={refreshKey} />
      </div>
    );
  }

  if (currentView === "journal") {
    return (
      <div className="min-h-screen">
        {navBar}
        <Journal
          key={journalPrompt ?? "journal"}
          profile={profile}
          onUpdateProfile={updateProfile}
          initialPrompt={journalPrompt}
        />
      </div>
    );
  }

  if (currentView === "wellness") {
    return (
      <div className="min-h-screen">
        {navBar}
        <WellnessResources onOpenJournal={openJournal} initialExercise={wellnessExercise} />
      </div>
    );
  }

  if (currentView === "history") {
    return (
      <div className="min-h-screen">
        {navBar}
        <ChatHistory
          onOpenConversation={openConversation}
          onStartNewChat={startNewConversation}
          refreshKey={refreshKey}
        />
      </div>
    );
  }

  if (currentView === "profile") {
    return (
      <div className="min-h-screen">
        {navBar}
        <ProfileSettings profile={profile} onUpdateProfile={updateProfile} onDataWiped={handleDataWiped} />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {navBar}
      <Hero onStartChat={handleStartChat} />

      <Dashboard
        profile={profile}
        onNavigate={navigate}
        refreshKey={refreshKey}
        onUpdateProfile={updateProfile}
      />

      {/* Features Section */}
      <section className="relative overflow-hidden bg-background py-24">
        <div className="absolute left-1/4 top-0 h-96 w-96 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-secondary/5 blur-3xl" />

        <div className="container relative z-10 mx-auto max-w-6xl px-4">
          <div className="mb-20 text-center">
            <h2 className="mb-6 text-4xl font-bold tracking-tight text-foreground md:text-5xl">
              Why Students Choose MindMate
            </h2>
            <p className="mx-auto max-w-3xl text-xl leading-relaxed text-muted-foreground">
              Break the silence around mental health with a judgment-free companion that&apos;s always
              there for you — now with mood tracking, journaling, guided exercises and emotional
              insights built around your conversations.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {[
              {
                title: "Always-On Support",
                description: "Access a judgment-free listener 24/7. MindMate is available through the hardest nights and the busiest days, offering steady, reliable support during exam seasons.",
                icon: MessagesSquare,
                color: "from-blue-500/20 to-transparent",
                iconColor: "text-blue-500",
                bg: "bg-blue-50 dark:bg-blue-950/20",
              },
              {
                title: "Emotional Intelligence",
                description: "MindMate detects the emotion and intensity behind every message — self-doubt, anxiety, stress, loneliness and more — and adapts its responses to how you feel.",
                icon: Sparkles,
                color: "from-purple-500/20 to-transparent",
                iconColor: "text-purple-500",
                bg: "bg-purple-50 dark:bg-purple-950/20",
              },
              {
                title: "Holistic Wellness Toolkit",
                description: "Beyond chatting: breathing exercises, guided meditation, gratitude journaling and grounding techniques — recommended automatically based on your mood.",
                icon: HeartPulse,
                color: "from-emerald-500/20 to-transparent",
                iconColor: "text-emerald-500",
                bg: "bg-emerald-50 dark:bg-emerald-950/20",
              },
              {
                title: "Absolute Privacy & Security",
                description: "Your check-ins, journal and conversations stay on your device, with export and one-tap deletion controls always in your hands.",
                icon: Shield,
                color: "from-rose-500/20 to-transparent",
                iconColor: "text-rose-500",
                bg: "bg-rose-50 dark:bg-rose-950/20",
              },
            ].map((feature, index) => (
              <div
                key={index}
                className="group relative cursor-default overflow-hidden rounded-3xl border border-border/50 bg-card/50 p-8 backdrop-blur-sm transition-all duration-500 hover:shadow-soft"
              >
                <div className={`absolute right-0 top-0 h-64 w-64 rounded-full bg-gradient-to-bl ${feature.color} opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100`} />
                <div className="relative z-10 flex flex-col gap-5">
                  <div className={`flex h-14 w-14 items-center justify-center rounded-2xl border border-border/50 ${feature.bg} transition-transform duration-300 group-hover:scale-[1.05]`}>
                    <feature.icon className={`h-7 w-7 ${feature.iconColor}`} />
                  </div>
                  <h3 className="text-2xl font-semibold tracking-tight text-foreground group-hover:text-primary">{feature.title}</h3>
                  <p className="text-lg leading-relaxed text-muted-foreground">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Impact Section */}
      <section className="bg-gradient-calm py-20">
        <div className="container mx-auto max-w-4xl px-4 text-center">
          <h2 className="mb-6 text-3xl font-bold text-foreground md:text-4xl">You&apos;re Not Alone in This Journey</h2>
          <div className="mb-12 grid gap-8 md:grid-cols-3">
            <div className="p-6">
              <div className="mb-2 text-3xl font-bold text-primary">24/7</div>
              <p className="text-muted-foreground">Always available when you need support</p>
            </div>
            <div className="p-6">
              <div className="mb-2 text-3xl font-bold text-secondary">0%</div>
              <p className="text-muted-foreground">Judgment — just compassionate listening</p>
            </div>
            <div className="p-6">
              <div className="mb-2 text-3xl font-bold text-accent">100%</div>
              <p className="text-muted-foreground">Private: your data stays on your device</p>
            </div>
          </div>

          <div className="rounded-2xl border border-border/50 bg-card/60 p-8 shadow-soft backdrop-blur-sm">
            <blockquote className="mb-4 text-lg italic text-foreground">
              &ldquo;MindMate helped me realize I wasn&apos;t alone. Sometimes you just need someone to listen,
              and it was there for me at 2 AM when I couldn&apos;t sleep because of anxiety.&rdquo;
            </blockquote>
            <cite className="text-muted-foreground">- Sarah, College Student</cite>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-background py-20">
        <div className="container mx-auto max-w-4xl px-4 text-center">
          <h2 className="mb-6 text-3xl font-bold text-foreground md:text-4xl">Ready to Start Your Wellness Journey?</h2>
          <p className="mx-auto mb-8 max-w-2xl text-lg text-muted-foreground">
            Take the first step towards better mental health. MindMate is here to support you,
            one conversation at a time.
          </p>

          <div className="flex flex-col justify-center gap-4 sm:flex-row">
            <button
              onClick={handleStartChat}
              className="rounded-xl bg-gradient-to-r from-primary via-secondary to-accent px-8 py-4 text-lg font-semibold text-white transition-all duration-300 hover:scale-105 hover:shadow-glow"
            >
              Start Your First Chat
            </button>
            <button
              onClick={() => navigate("wellness")}
              className="rounded-xl border-2 border-primary/30 px-8 py-4 text-lg text-foreground transition-gentle hover:border-primary hover:bg-primary-soft/50"
            >
              Explore Wellness Tools
            </button>
            <button
              onClick={() => navigate("mood")}
              className="rounded-xl border-2 border-primary/30 px-8 py-4 text-lg text-foreground transition-gentle hover:border-primary hover:bg-primary-soft/50"
            >
              Today&apos;s Mood Check-In
            </button>
          </div>

          <p className="mt-10 text-xs text-muted-foreground">
            MindMate is a supportive AI companion, not a replacement for professional mental health care.
            In a crisis, call/text 988 (US/Canada), 14416 (India) or your local emergency number.
          </p>
        </div>
      </section>
    </div>
  );
};

export default MindMate;
