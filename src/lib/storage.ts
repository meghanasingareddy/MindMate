// Local-first data layer for MindMate.
//
// Everything (mood entries, journal, profile, conversations) is stored in
// the browser under namespaced keys. This keeps the app fully functional
// without a backend and keeps sensitive data on the user's own device.
// A Supabase migration (supabase/migrations/) mirrors these shapes for
// optional account sync; today, sync is not automatic and data can be
// exported/deleted from Profile settings at any time.

import type { ChatHistoryMessage } from './chatEngine';

const PREFIX = 'mindmate:v2:';

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage quota/blocked: fail silently, app keeps working in-memory.
  }
};

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

// ---------------------------------------------------------------------------
// Profile & settings
// ---------------------------------------------------------------------------

export type CommunicationStyle = 'gentle' | 'direct' | 'brief';
export type Region = 'international' | 'us-ca' | 'india' | 'uk-ie';

export interface WellnessGoal {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
}

export interface ProfileSettings {
  preferredName: string;
  region: Region;
  style: CommunicationStyle;
  checkInTime: string; // "HH:MM"
  journalTime: string;
  wellnessTime: string;
  notifications: {
    mood: boolean;
    journal: boolean;
    wellness: boolean;
  };
  chatHistoryEnabled: boolean;
  journalAnalysisConsent: boolean;
  goals: WellnessGoal[];
}

export const DEFAULT_PROFILE: ProfileSettings = {
  preferredName: '',
  region: 'international',
  style: 'gentle',
  checkInTime: '09:00',
  journalTime: '21:00',
  wellnessTime: '18:00',
  notifications: { mood: true, journal: false, wellness: false },
  chatHistoryEnabled: true,
  journalAnalysisConsent: false,
  goals: [
    { id: 'seed-1', text: 'Take one mindful break today', done: false, createdAt: new Date().toISOString() },
  ],
};

export const loadProfile = (): ProfileSettings => ({
  ...DEFAULT_PROFILE,
  ...read<Partial<ProfileSettings>>('profile', {}),
  notifications: {
    ...DEFAULT_PROFILE.notifications,
    ...(read<Partial<ProfileSettings>>('profile', {}).notifications ?? {}),
  },
});

export const saveProfile = (profile: ProfileSettings) => write('profile', profile);

// ---------------------------------------------------------------------------
// Mood entries
// ---------------------------------------------------------------------------

export interface MoodEntry {
  id: string;
  date: string; // YYYY-MM-DD (local)
  period: 'morning' | 'evening' | 'anytime';
  score: number; // 1–10
  emoji: string;
  label: string; // Happy, Calm, Okay, Anxious, Sad ...
  emotions: string[]; // user-selected tags
  note: string;
  createdAt: string;
}

export const loadMoodEntries = (): MoodEntry[] =>
  read<MoodEntry[]>('mood-entries', []).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

export const saveMoodEntries = (entries: MoodEntry[]) => write('mood-entries', entries);

export const addMoodEntry = (entry: Omit<MoodEntry, 'id' | 'createdAt'>): MoodEntry => {
  const full: MoodEntry = {
    ...entry,
    id: newId(),
    createdAt: new Date().toISOString(),
  };
  saveMoodEntries([full, ...loadMoodEntries()]);
  return full;
};

export const deleteMoodEntry = (id: string) =>
  saveMoodEntries(loadMoodEntries().filter((e) => e.id !== id));

// ---------------------------------------------------------------------------
// Journal
// ---------------------------------------------------------------------------

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  body: string;
  prompt?: string;
  /** Detected emotion labels, e.g. ["Anxiety", "Stress"]. */
  emotionTags: string[];
  gratitude?: boolean;
  createdAt: string;
  updatedAt: string;
}

export const loadJournalEntries = (): JournalEntry[] =>
  read<JournalEntry[]>('journal-entries', []).sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );

export const saveJournalEntries = (entries: JournalEntry[]) => write('journal-entries', entries);

// ---------------------------------------------------------------------------
// Conversations (chat management)
// ---------------------------------------------------------------------------

export interface StoredMessage extends ChatHistoryMessage {
  id: string;
  timestamp: string; // ISO
  analysisPrimary?: string | null;
  analysisSecondary?: string | null;
  analysisIntensity?: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  messages: StoredMessage[];
}

export const loadConversations = (): Conversation[] =>
  read<Conversation[]>('conversations', []).sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt),
  );

export const saveConversations = (conversations: Conversation[]) =>
  write('conversations', conversations);

export const getConversation = (id: string): Conversation | undefined =>
  loadConversations().find((c) => c.id === id);

export const upsertConversation = (conversation: Conversation) => {
  const all = loadConversations().filter((c) => c.id !== conversation.id);
  saveConversations([conversation, ...all]);
};

export const deleteConversation = (id: string) =>
  saveConversations(loadConversations().filter((c) => c.id !== id));

export const renameConversation = (id: string, title: string) => {
  const conv = getConversation(id);
  if (conv) upsertConversation({ ...conv, title, updatedAt: new Date().toISOString() });
};

export const setConversationPinned = (id: string, pinned: boolean) => {
  const conv = getConversation(id);
  if (conv) upsertConversation({ ...conv, pinned });
};

export const deriveConversationTitle = (messages: StoredMessage[]): string => {
  const firstUser = messages.find((m) => m.sender === 'user');
  const text = firstUser?.text.trim() ?? '';
  if (!text) return 'New conversation';
  return text.length > 48 ? `${text.slice(0, 48)}…` : text;
};

export const conversationToMarkdown = (conversation: Conversation): string => {
  const lines = [
    `# ${conversation.title}`,
    `Started: ${new Date(conversation.createdAt).toLocaleString()}`,
    '',
    ...conversation.messages.map(
      (m) => `**${m.sender === 'user' ? 'You' : 'MindMate'}** (${new Date(m.timestamp).toLocaleString()}): ${m.text}`,
    ),
  ];
  return lines.join('\n\n');
};

// ---------------------------------------------------------------------------
// Whole-data export / wipe (privacy controls)
// ---------------------------------------------------------------------------

export const exportAllData = (): string =>
  JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      profile: loadProfile(),
      moodEntries: loadMoodEntries(),
      journalEntries: loadJournalEntries(),
      conversations: loadConversations(),
    },
    null,
    2,
  );

export const wipeAllData = () => {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX) || k.startsWith('mindmate-'))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
  // Restore a fresh default profile (no goals seeded content beyond default).
  saveProfile(DEFAULT_PROFILE);
};

/** One-time migration of the old single-history key into a conversation. */
export const migrateLegacyConversation = (): Conversation | null => {
  try {
    const raw = localStorage.getItem('mindmate-chat-history-v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const messages: StoredMessage[] = parsed
      .filter((m) => m && typeof m.text === 'string' && (m.sender === 'user' || m.sender === 'mindmate'))
      .slice(-100)
      .map((m) => ({
        id: typeof m.id === 'string' && m.id ? m.id : newId(),
        text: m.text,
        sender: m.sender,
        timestamp: typeof m.timestamp === 'string' ? m.timestamp : new Date().toISOString(),
        mood: m.mood,
        sentiment: m.sentiment,
        intent: m.intent,
      }));
    if (messages.length === 0) return null;
    const now = new Date().toISOString();
    const conv: Conversation = {
      id: newId(),
      title: deriveConversationTitle(messages),
      createdAt: messages[0]?.timestamp ?? now,
      updatedAt: now,
      pinned: false,
      messages,
    };
    upsertConversation(conv);
    localStorage.removeItem('mindmate-chat-history-v1');
    return conv;
  } catch {
    return null;
  }
};

/** Date key in local time, YYYY-MM-DD. */
export const todayKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
