import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertTriangle,
  Download,
  Heart,
  History,
  Phone,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useSentimentAnalysis } from "@/hooks/useSentimentAnalysis";
import { useInteractionTracking } from "@/hooks/useInteractionTracking";
import {
  CRISIS_RESOURCES,
  EMOTION_DISPLAY_LABELS,
  analyzeEmotions,
  generateReply,
  recommendForEmotion,
  sentimentForMood,
  summarizeConversation,
  type ChatHistoryMessage,
  type EmotionAnalysis,
  type EmotionKey,
  type SentimentResult,
} from "@/lib/chatEngine";
import {
  conversationToMarkdown,
  deriveConversationTitle,
  getConversation,
  migrateLegacyConversation,
  newId,
  upsertConversation,
  type Conversation,
  type ProfileSettings,
  type StoredMessage,
} from "@/lib/storage";

interface Message extends ChatHistoryMessage {
  id: string;
  timestamp: Date;
  analysis?: {
    primary: EmotionKey | null;
    secondary: EmotionKey | null;
    intensity: EmotionAnalysis["intensity"];
  };
}

const WELCOME_TEXT =
  "Hi there! I'm MindMate 🌟 I'm here to listen and support you. How are you feeling today?";

const QUICK_PROMPTS = [
  "I'm feeling low",
  "I feel anxious",
  "I need someone to talk to",
  "I can't sleep tonight",
  "Help me calm down",
  "I've been studying hard but still feel not good enough",
  "Thank you for listening",
];

const welcomeMessage = (): Message => ({
  id: newId(),
  text: WELCOME_TEXT,
  sender: "mindmate",
  timestamp: new Date(),
});

const revive = (stored: StoredMessage[]): Message[] =>
  stored.map((m) => ({
    id: m.id,
    text: m.text,
    sender: m.sender,
    mood: m.mood,
    sentiment: m.sentiment,
    intent: m.intent,
    timestamp: Number.isNaN(Date.parse(m.timestamp)) ? new Date() : new Date(m.timestamp),
    analysis:
      m.analysisPrimary !== undefined
        ? {
            primary: (m.analysisPrimary as EmotionKey | null) ?? null,
            secondary: (m.analysisSecondary as EmotionKey | null) ?? null,
            intensity: (m.analysisIntensity as EmotionAnalysis["intensity"]) ?? "low",
          }
        : undefined,
  }));

const serialize = (messages: Message[]): StoredMessage[] =>
  messages.map((m) => ({
    id: m.id,
    text: m.text,
    sender: m.sender,
    mood: m.mood,
    sentiment: m.sentiment,
    intent: m.intent,
    timestamp: m.timestamp.toISOString(),
    analysisPrimary: m.analysis?.primary ?? null,
    analysisSecondary: m.analysis?.secondary ?? null,
    analysisIntensity: m.analysis?.intensity,
  }));

interface InitialChat {
  messages: Message[];
  meta: { title: string; pinned: boolean; createdAt: string };
}

const loadInitialChat = (conversationId: string | null, historyEnabled: boolean): InitialChat => {
  const fresh = (): InitialChat => ({
    messages: [welcomeMessage()],
    meta: { title: "New conversation", pinned: false, createdAt: new Date().toISOString() },
  });
  if (!historyEnabled) return fresh();

  if (conversationId) {
    const conv = getConversation(conversationId);
    if (conv && conv.messages.length > 0) {
      return {
        messages: revive(conv.messages),
        meta: { title: conv.title, pinned: conv.pinned, createdAt: conv.createdAt },
      };
    }
  }
  // One-time migration of the previous single-chat history.
  const migrated = migrateLegacyConversation();
  if (migrated && migrated.messages.length > 0) {
    return {
      messages: revive(migrated.messages),
      meta: { title: migrated.title, pinned: migrated.pinned, createdAt: migrated.createdAt },
    };
  }
  return fresh();
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const sortedCrisisResources = (region: ProfileSettings["region"]) => {
  const priority =
    region === "india"
      ? "tel:14416"
      : region === "uk-ie"
        ? "tel:116123"
        : region === "us-ca"
          ? "tel:988"
          : null;
  if (!priority) return [...CRISIS_RESOURCES];
  return [...CRISIS_RESOURCES].sort((a, b) =>
    a.href === priority ? -1 : b.href === priority ? 1 : 0,
  );
};

const CrisisResourceList = ({ region }: { region: ProfileSettings["region"] }) => (
  <div className="space-y-2">
    {sortedCrisisResources(region).map((resource) => (
      <div
        key={resource.href + resource.label}
        className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3"
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{resource.label}</p>
          <p className="text-xs text-muted-foreground">{resource.detail}</p>
        </div>
        <Button
          asChild
          variant="destructive"
          size="sm"
          className="shrink-0 bg-destructive text-destructive-foreground hover:bg-destructive/90"
        >
          <a href={resource.href} aria-label={resource.label}>
            {resource.href.startsWith("sms:") ? (
              <MessageSquare className="mr-1.5 h-4 w-4" />
            ) : (
              <Phone className="mr-1.5 h-4 w-4" />
            )}
            {resource.href.startsWith("sms:") ? "Text" : "Call"}
          </a>
        </Button>
      </div>
    ))}
    <p className="text-xs text-muted-foreground">
      In another country,{" "}
      <a
        href="https://findahelpline.org"
        target="_blank"
        rel="noreferrer"
        className="font-medium text-primary underline underline-offset-2"
      >
        findahelpline.org
      </a>{" "}
      lists free, confidential helplines worldwide.
    </p>
  </div>
);

interface ChatInterfaceProps {
  onBack: () => void;
  conversationId: string | null;
  onConversationChange: (id: string) => void;
  onOpenHistory: () => void;
  onOpenExercise: (exerciseId: string) => void;
  onOpenJournal: () => void;
  profile: ProfileSettings;
}

export const ChatInterface = ({
  onBack,
  conversationId,
  onConversationChange,
  onOpenHistory,
  onOpenExercise,
  onOpenJournal,
  profile,
}: ChatInterfaceProps) => {
  const historyEnabled = profile.chatHistoryEnabled;
  const [initial] = useState<InitialChat>(() => loadInitialChat(conversationId, historyEnabled));
  const [messages, setMessages] = useState<Message[]>(initial.messages);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const { analyzeSentiment } = useSentimentAnalysis();
  const { trackInteraction } = useInteractionTracking();

  const activeIdRef = useRef<string>(conversationId ?? newId());
  const metaRef = useRef(initial.meta);
  const messagesRef = useRef<Message[]>(initial.messages);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const stickToBottomRef = useRef(true);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const queueGenRef = useRef(0);
  const pendingRef = useRef(0);
  const mountedRef = useRef(true);

  const moodOptions = [
    { emoji: "😊", label: "Great", color: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200" },
    { emoji: "😌", label: "Okay", color: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200" },
    { emoji: "😰", label: "Anxious", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-200" },
    { emoji: "😔", label: "Down", color: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-200" },
    { emoji: "😢", label: "Sad", color: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-200" },
  ];

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Persist into the conversations store (unless history is disabled).
  useEffect(() => {
    messagesRef.current = messages;
    if (!historyEnabled) return;
    // Don't clutter history with empty welcome-only conversations.
    if (!messages.some((m) => m.sender === "user")) return;
    const stored = serialize(messages);
    const meta = metaRef.current;
    const title =
      meta.title && meta.title !== "New conversation"
        ? meta.title
        : deriveConversationTitle(stored);
    const conv: Conversation = {
      id: activeIdRef.current,
      title,
      createdAt: meta.createdAt,
      updatedAt: new Date().toISOString(),
      pinned: meta.pinned,
      messages: stored,
    };
    upsertConversation(conv);
  }, [messages, historyEnabled]);

  useEffect(() => {
    const container = scrollRef.current;
    if (container && stickToBottomRef.current) {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    }
  }, [messages, isTyping]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleScroll = () => {
    const container = scrollRef.current;
    if (!container) return;
    stickToBottomRef.current =
      container.scrollHeight - container.scrollTop - container.clientHeight < 120;
  };

  const enqueueReply = (historySnapshot: ChatHistoryMessage[]) => {
    const generation = queueGenRef.current;
    pendingRef.current += 1;
    setIsTyping(true);

    queueRef.current = queueRef.current
      .then(async () => {
        if (generation !== queueGenRef.current || !mountedRef.current) return;
        const reply = generateReply(historySnapshot, {
          preferredName: profile.preferredName,
          style: profile.style,
        });
        const delay =
          reply.intent === "crisis" ? 500 : Math.min(700 + reply.text.length * 2, 1800);
        await wait(delay);
        if (generation !== queueGenRef.current || !mountedRef.current) return;
        setMessages((prev) => [
          ...prev,
          { id: newId(), text: reply.text, sender: "mindmate", timestamp: new Date(), intent: reply.intent },
        ]);
      })
      .catch((error) => {
        console.error("Failed to generate MindMate reply:", error);
      })
      .finally(() => {
        if (generation !== queueGenRef.current || !mountedRef.current) return;
        pendingRef.current = Math.max(0, pendingRef.current - 1);
        if (pendingRef.current === 0) setIsTyping(false);
      });
  };

  const sendUserText = async (rawText: string, mood?: string) => {
    const text = rawText.trim();
    if (!text) return;

    const sentiment: SentimentResult = mood ? sentimentForMood(mood) : await analyzeSentiment(text);
    if (!mountedRef.current) return;

    const analysis = analyzeEmotions(text, mood);
    const userMessage: Message = {
      id: newId(),
      text,
      sender: "user",
      timestamp: new Date(),
      mood: mood?.toLowerCase(),
      sentiment,
      analysis: {
        primary: analysis.primary,
        secondary: analysis.secondary,
        intensity: analysis.intensity,
      },
    };

    const snapshot: ChatHistoryMessage[] = [...messagesRef.current, userMessage];
    stickToBottomRef.current = true;
    setMessages(snapshot as Message[]);

    void trackInteraction(
      mood ? "mood_selection" : "message",
      text,
      sentiment,
      mood?.toLowerCase(),
    ).catch(() => {});

    enqueueReply(snapshot);
    inputRef.current?.focus();
  };

  const sendCurrentInput = () => {
    const text = inputValue;
    if (!text.trim()) return;
    setInputValue("");
    void sendUserText(text);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendCurrentInput();
  };

  const handleMoodSelect = (mood: string) => {
    void sendUserText(`I'm feeling ${mood.toLowerCase()} today`, mood);
  };

  const handleNewChat = () => {
    queueGenRef.current += 1;
    queueRef.current = Promise.resolve();
    pendingRef.current = 0;
    setIsTyping(false);
    stickToBottomRef.current = true;
    const id = newId();
    activeIdRef.current = id;
    metaRef.current = { title: "New conversation", pinned: false, createdAt: new Date().toISOString() };
    onConversationChange(id);
    const welcome = welcomeMessage();
    messagesRef.current = [welcome];
    setMessages([welcome]);
    inputRef.current?.focus();
  };

  const exportCurrentChat = () => {
    const conv: Conversation = {
      id: activeIdRef.current,
      title: metaRef.current.title !== "New conversation" ? metaRef.current.title : deriveConversationTitle(serialize(messages)),
      createdAt: metaRef.current.createdAt,
      updatedAt: new Date().toISOString(),
      pinned: metaRef.current.pinned,
      messages: serialize(messages),
    };
    const blob = new Blob([conversationToMarkdown(conv)], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${conv.title.replace(/[^a-z0-9-_ ]/gi, "").trim().slice(0, 60) || "mindmate-chat"}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const summary = summaryOpen ? summarizeConversation(messages) : null;

  const analysisFor = (message: Message) =>
    message.analysis ??
    (() => {
      const a = analyzeEmotions(message.text, message.mood);
      return { primary: a.primary, secondary: a.secondary, intensity: a.intensity };
    })();

  const recommendationFor = (botMessage: Message, index: number) => {
    if (botMessage.intent === "crisis") return null;
    const prevUser = [...messages.slice(0, index)]
      .reverse()
      .find((m) => m.sender === "user");
    if (!prevUser) return null;
    const analysis = analysisFor(prevUser);
    if (!analysis.primary || analysis.intensity === "low") return null;
    const showCard =
      botMessage.intent === "breathing_offer" ||
      ["loneliness", "sadness", "selfdoubt", "tired"].includes(analysis.primary);
    return showCard ? recommendForEmotion(analysis.primary) : null;
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-gradient-subtle">
      {/* Header */}
      <div className="shrink-0 border-b border-border/50 bg-card/95 p-4 shadow-soft backdrop-blur-sm">
        <div className="container mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3">
            <Button variant="ghost" onClick={onBack} className="hover:bg-primary-soft/50">
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
            </Button>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-calm">
                <Heart className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h1 className="text-lg font-semibold leading-tight text-foreground">MindMate</h1>
                <p className="hidden text-xs font-medium text-muted-foreground sm:block">
                  AI Companion · not medical care
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleNewChat}
              title="Start a fresh conversation"
              aria-label="Start a fresh conversation"
              className="hover:bg-primary-soft/50"
            >
              <Plus className="w-4 h-4 sm:mr-1" />
              <span className="hidden lg:inline">New chat</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onOpenHistory}
              title="Chat history"
              aria-label="Open chat history"
              className="hover:bg-primary-soft/50"
            >
              <History className="w-4 h-4 sm:mr-1" />
              <span className="hidden lg:inline">History</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSummaryOpen(true)}
              title="Conversation summary"
              aria-label="Show conversation summary"
              className="hover:bg-primary-soft/50"
            >
              <Sparkles className="w-4 h-4 sm:mr-1" />
              <span className="hidden lg:inline">Summary</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={exportCurrentChat}
              title="Export this conversation"
              aria-label="Export this conversation"
              className="hover:bg-primary-soft/50"
            >
              <Download className="w-4 h-4" />
            </Button>
            <ThemeToggle />
            <Button
              variant="destructive"
              size="sm"
              className="bg-destructive text-destructive-foreground shadow-glow transition-all hover:bg-destructive/90"
              onClick={() => setEmergencyOpen(true)}
            >
              <AlertTriangle className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">Emergency Help</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto"
        role="log"
        aria-label="Conversation with MindMate"
        aria-live="polite"
      >
        <div className="container mx-auto max-w-4xl space-y-6 px-4 py-6">
          {!historyEnabled && (
            <p className="rounded-xl border border-border/60 bg-card/70 px-4 py-2.5 text-center text-xs text-muted-foreground">
              Chat history is off in Profile settings — this conversation is only kept in memory
              (you can still export it before leaving).
            </p>
          )}

          <Card className="border-0 bg-gradient-calm p-6 shadow-soft">
            <h3 className="mb-4 text-center font-semibold">Quick Mood Check</h3>
            <div className="flex flex-wrap justify-center gap-3">
              {moodOptions.map((mood) => (
                <button
                  key={mood.label}
                  type="button"
                  onClick={() => handleMoodSelect(mood.label)}
                  className={`inline-flex cursor-pointer items-center rounded-full px-4 py-2 text-sm font-medium transition hover:scale-105 hover:shadow-chat ${mood.color}`}
                >
                  {mood.emoji} {mood.label}
                </button>
              ))}
            </div>
          </Card>

          <div className="space-y-4">
            {messages.map((message, index) => {
              const analysis = message.sender === "user" ? analysisFor(message) : null;
              const recommendation =
                message.sender === "mindmate" ? recommendationFor(message, index) : null;
              return (
                <div key={message.id}>
                  <div className={`flex ${message.sender === "user" ? "justify-end" : "justify-start"}`}>
                    <Card
                      className={`max-w-lg p-4 shadow-chat ${
                        message.sender === "user"
                          ? "bg-gradient-to-r from-primary to-secondary text-primary-foreground"
                          : message.intent === "crisis"
                            ? "border-destructive/40 bg-card"
                            : "bg-card"
                      }`}
                    >
                      <p className="whitespace-pre-line text-sm leading-relaxed">{message.text}</p>

                      {message.sender === "user" && analysis && (
                        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Emotion analysis (private)">
                          {analysis.primary && (
                            <Badge variant="secondary" className="text-xs">
                              {EMOTION_DISPLAY_LABELS[analysis.primary]}
                              {analysis.secondary ? ` + ${EMOTION_DISPLAY_LABELS[analysis.secondary]}` : ""}
                            </Badge>
                          )}
                          {message.sentiment && (
                            <Badge
                              variant="secondary"
                              className={`text-xs ${
                                message.sentiment.label === "CRISIS" ? "bg-destructive/20 text-destructive" :
                                message.sentiment.label === "NEGATIVE" ? "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300" :
                                message.sentiment.label === "POSITIVE" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300" :
                                "bg-muted text-muted-foreground"
                              }`}
                            >
                              {message.sentiment.label.toLowerCase()} · {analysis.intensity}
                            </Badge>
                          )}
                        </div>
                      )}

                      <p className={`mt-2 text-xs ${message.sender === "user" ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                        {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </Card>
                  </div>

                  {recommendation && (
                    <Card className="mt-3 max-w-lg border-primary/30 bg-primary-soft/30 p-4 shadow-chat">
                      <p className="text-sm font-semibold text-foreground">{recommendation.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{recommendation.description}</p>
                      <Button
                        size="sm"
                        className="mt-2.5"
                        onClick={() =>
                          recommendation.activityId === "journal"
                            ? onOpenJournal()
                            : onOpenExercise(recommendation.activityId)
                        }
                      >
                        <Sparkles className="mr-1.5 h-4 w-4" /> Try it now
                      </Button>
                    </Card>
                  )}

                  {message.intent === "crisis" && (
                    <Card className="mt-3 max-w-lg border-destructive/30 bg-destructive/5 p-4 shadow-chat">
                      <p className="mb-3 text-sm font-semibold text-foreground">
                        Helplines — free, confidential, 24/7:
                      </p>
                      <CrisisResourceList region={profile.region} />
                    </Card>
                  )}
                </div>
              );
            })}

            {isTyping && (
              <div className="flex justify-start">
                <Card className="bg-card p-4 shadow-chat">
                  <div className="flex items-center space-x-2">
                    <div className="flex space-x-1">
                      <div className="h-2 w-2 animate-pulse rounded-full bg-primary"></div>
                      <div className="h-2 w-2 animate-pulse rounded-full bg-primary" style={{ animationDelay: "0.2s" }}></div>
                      <div className="h-2 w-2 animate-pulse rounded-full bg-primary" style={{ animationDelay: "0.4s" }}></div>
                    </div>
                    <span className="text-sm text-muted-foreground">MindMate is typing...</span>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Input area with quick prompts */}
      <div className="shrink-0 border-t border-border/50 bg-card/95 p-4 shadow-soft backdrop-blur-sm">
        <div className="container mx-auto max-w-4xl">
          <div className="mb-2.5 flex gap-2 overflow-x-auto pb-1" aria-label="Quick prompts">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendUserText(prompt)}
                className="shrink-0 rounded-full border border-primary/30 bg-primary-soft/40 px-3.5 py-1.5 text-xs font-medium text-foreground transition hover:scale-105 hover:bg-primary-soft/70"
              >
                {prompt}
              </button>
            ))}
          </div>
          <form onSubmit={handleSubmit} className="flex gap-2">
            <label htmlFor="chat-input" className="sr-only">
              Share what's on your mind
            </label>
            <Input
              id="chat-input"
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  sendCurrentInput();
                }
              }}
              placeholder="Share what's on your mind…"
              className="flex-1 rounded-xl border-primary/30 px-4 py-3 focus:border-primary"
              autoComplete="off"
            />
            <Button
              type="submit"
              disabled={!inputValue.trim()}
              aria-label="Send message"
              className="rounded-xl bg-gradient-to-r from-primary to-secondary px-5 transition-gentle hover:shadow-glow sm:px-6"
            >
              <Send className="w-4 h-4" />
            </Button>
          </form>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            MindMate is a supportive AI companion, not a therapist or medical care. In a crisis, call your local emergency number or a helpline — Emergency Help is at the top.
          </p>
        </div>
      </div>

      {/* Emergency help dialog */}
      <Dialog open={emergencyOpen} onOpenChange={setEmergencyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Emergency help lines</DialogTitle>
            <DialogDescription>
              If you or someone near you is in immediate danger, call your local emergency number
              first. These helplines are free, confidential and available 24/7.
            </DialogDescription>
          </DialogHeader>
          <CrisisResourceList region={profile.region} />
        </DialogContent>
      </Dialog>

      {/* Conversation summary dialog */}
      <Dialog open={summaryOpen} onOpenChange={setSummaryOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conversation summary</DialogTitle>
            <DialogDescription>
              A private summary of this conversation&apos;s emotional patterns — descriptive only, not a diagnosis.
            </DialogDescription>
          </DialogHeader>
          {summary && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">{summary.totalUserMessages} messages from you</Badge>
                <Badge variant="secondary">{summary.negativeCount} negative-toned</Badge>
                <Badge variant="secondary">{summary.positiveCount} positive-toned</Badge>
                {summary.dominantEmotions.map((e) => (
                  <Badge key={e.emotion} variant="outline">{e.emotion} · {e.count}</Badge>
                ))}
              </div>
              {summary.text.split("\n").map((line, i) => (
                <p key={i} className="text-sm leading-relaxed text-foreground/90">{line}</p>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
