// Mood analytics & insights.
//
// Pure functions over the locally stored mood entries and chat messages:
// weekly/monthly series for charts, emotion distribution, streaks,
// week-over-week comparison, recurring stress patterns, repeated negative
// chat patterns, and a friendly generated "weekly emotional story".
// Everything here is descriptive only — never a diagnosis.

import { analyzeEmotions, EMOTION_DISPLAY_LABELS } from './chatEngine';
import { todayKey, type Conversation, type MoodEntry } from './storage';

export interface DayScore {
  date: string;
  label: string; // "Mon"
  avgScore: number | null; // null = no check-in that day
  entries: number;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAMES_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const avg = (nums: number[]): number =>
  nums.length === 0 ? 0 : nums.reduce((a, b) => a + b, 0) / nums.length;

const entriesOn = (entries: MoodEntry[], dateKey: string) =>
  entries.filter((e) => e.date === dateKey);

export const scoreForDate = (entries: MoodEntry[], dateKey: string): number | null => {
  const day = entriesOn(entries, dateKey);
  return day.length ? avg(day.map((e) => e.score)) : null;
};

/** 7-day series ending today (or shifted by weekOffset weeks). */
export const getWeeklySeries = (entries: MoodEntry[], weekOffset = 0): DayScore[] => {
  const end = new Date();
  end.setDate(end.getDate() + weekOffset * 7);
  const days: DayScore[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    const key = todayKey(d);
    const dayEntries = entriesOn(entries, key);
    days.push({
      date: key,
      label: DAY_NAMES[d.getDay()],
      avgScore: dayEntries.length ? Math.round(avg(dayEntries.map((e) => e.score)) * 10) / 10 : null,
      entries: dayEntries.length,
    });
  }
  return days;
};

/** Daily average-score series for the current month (for the monthly chart). */
export const getMonthlySeries = (entries: MoodEntry[]): DayScore[] => {
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const days: DayScore[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(now.getFullYear(), now.getMonth(), day);
    const key = todayKey(d);
    const dayEntries = entriesOn(entries, key);
    days.push({
      date: key,
      label: String(day),
      avgScore: dayEntries.length ? Math.round(avg(dayEntries.map((e) => e.score)) * 10) / 10 : null,
      entries: dayEntries.length,
    });
  }
  return days;
};

export interface EmotionSlice {
  name: string;
  value: number;
}

/** Distribution of emotions from mood check-in tags + primary mood labels. */
export const getEmotionDistribution = (entries: MoodEntry[]): EmotionSlice[] => {
  const counts = new Map<string, number>();
  for (const e of entries) {
    counts.set(e.label, (counts.get(e.label) ?? 0) + 1);
    for (const tag of e.emotions) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
};

export const getMostFrequentEmotions = (entries: MoodEntry[], limit = 3): EmotionSlice[] =>
  getEmotionDistribution(entries).slice(0, limit);

/** Consecutive days (ending today or yesterday) with at least one check-in. */
export const getCheckInStreak = (entries: MoodEntry[]): number => {
  const days = new Set(entries.map((e) => e.date));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(todayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(todayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

/** Consecutive days with an average mood score >= 7. */
export const getPositiveStreak = (entries: MoodEntry[]): number => {
  let streak = 0;
  const cursor = new Date();
  for (;;) {
    const s = scoreForDate(entries, todayKey(cursor));
    if (s === null || s < 7) {
      if (streak === 0 && s === null) {
        cursor.setDate(cursor.getDate() - 1);
        continue;
      }
      break;
    }
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

export interface WeekComparison {
  thisWeekAvg: number | null;
  lastWeekAvg: number | null;
  diff: number | null;
  text: string;
}

const weekAvg = (entries: MoodEntry[], offsetWeeks: number): number | null => {
  const start = new Date();
  start.setDate(start.getDate() + offsetWeeks * 7 - 6);
  const inWeek = entries.filter((e) => {
    const t = new Date(`${e.date}T00:00:00`).getTime();
    return t >= start.getTime() && t <= new Date().getTime() + (offsetWeeks === 0 ? 0 : 6 * 86400000);
  });
  // For last week, restrict to its own 7-day window explicitly.
  if (offsetWeeks !== 0) {
    const end = new Date();
    end.setDate(end.getDate() + offsetWeeks * 7);
    const s = new Date(end);
    s.setDate(end.getDate() - 6);
    const filtered = entries.filter((e) => {
      const t = new Date(`${e.date}T00:00:00`).getTime();
      return t >= s.getTime() && t <= end.getTime();
    });
    return filtered.length ? Math.round(avg(filtered.map((e) => e.score)) * 10) / 10 : null;
  }
  return inWeek.length ? Math.round(avg(inWeek.map((e) => e.score)) * 10) / 10 : null;
};

export const compareWeeks = (entries: MoodEntry[]): WeekComparison => {
  const thisWeekAvg = weekAvg(entries, 0);
  const lastWeekAvg = weekAvg(entries, -1);
  const diff =
    thisWeekAvg !== null && lastWeekAvg !== null
      ? Math.round((thisWeekAvg - lastWeekAvg) * 10) / 10
      : null;
  let text = 'Check in for a full week and MindMate will compare your weeks here.';
  if (diff !== null && diff > 0.3)
    text = `Your average mood this week (${thisWeekAvg}/10) is higher than last week (${lastWeekAvg}/10) — a gentle upward shift.`;
  else if (diff !== null && diff < -0.3)
    text = `Your average mood this week (${thisWeekAvg}/10) is lower than last week (${lastWeekAvg}/10). Tough weeks happen — small kind steps still count.`;
  else if (diff !== null)
    text = `Your average mood is steady compared with last week (this week ${thisWeekAvg}/10, last week ${lastWeekAvg}/10).`;
  else if (thisWeekAvg !== null)
    text = `This week your average mood is ${thisWeekAvg}/10 so far. A few more check-ins will let us compare weeks properly.`;
  return { thisWeekAvg, lastWeekAvg, diff, text };
};

/** Recurring stress pattern: which weekday stress/anxiety tags appear most. */
export const getRecurringStressPattern = (entries: MoodEntry[]): string | null => {
  const stressEntries = entries.filter((e) =>
    e.emotions.some((t) => /stress|anxious|overwhelm/i.test(t)) || /anxious/i.test(e.label),
  );
  if (stressEntries.length < 3) return null;
  const byWeekday = new Map<number, number>();
  for (const e of stressEntries) {
    const d = new Date(`${e.date}T00:00:00`).getDay();
    byWeekday.set(d, (byWeekday.get(d) ?? 0) + 1);
  }
  const [topDay, topCount] = [...byWeekday.entries()].sort((a, b) => b[1] - a[1])[0];
  const evening = stressEntries.filter((e) => e.period === 'evening').length;
  const periodNote =
    evening > stressEntries.length / 2
      ? ' Evenings seem hardest — a short wind-down routine might help.'
      : '';
  return `Stress or anxiety showed up ${stressEntries.length} times in your check-ins, most often on ${DAY_NAMES_LONG[topDay]}s (${topCount}×).${periodNote} Noticing a pattern like this is a useful first step, not a diagnosis.`;
};

/**
 * Repeated negative pattern across chats: if most of the user's recent
 * messages are negative, say so gently (used in insights, not in chat flow).
 */
export const getRepeatedNegativePattern = (conversations: Conversation[]): string | null => {
  const userMessages = conversations
    .flatMap((c) => c.messages)
    .filter((m) => m.sender === 'user')
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const recent = userMessages.slice(-10);
  const negative = recent.filter(
    (m) => (m.sentiment?.label ?? analyzeEmotions(m.text, m.mood).sentiment.label) === 'NEGATIVE',
  ).length;
  if (recent.length >= 7 && negative >= Math.ceil(recent.length * 0.7)) {
    return `In your recent chats, ${negative} of your last ${recent.length} messages sounded negative. That sounds like a hard stretch. If feelings stay heavy, please consider talking to a trusted person or a support line (988 US/Canada, 14416 India, 116 123 UK/Ireland) — you deserve support from people, not only an app.`;
  }
  return null;
};

/** Friendly generated weekly emotional story from mood entries. */
export const generateWeeklyStory = (entries: MoodEntry[]): string => {
  const week = getWeeklySeries(entries, 0).filter((d) => d.avgScore !== null);
  if (week.length === 0) {
    return 'No mood check-ins yet this week. When you check in, MindMate will write your weekly emotional story here — trends, bright spots and all.';
  }
  const scores = week.map((d) => d.avgScore as number);
  const best = week.reduce((a, b) => ((b.avgScore ?? -1) > (a.avgScore ?? -1) ? b : a));
  const worst = week.reduce((a, b) => ((b.avgScore ?? 11) < (a.avgScore ?? 11) ? b : a));
  const first = scores[0];
  const last = scores[scores.length - 1];
  const trend =
    last > first + 0.5
      ? 'your reported mood scores improved toward the end of the week'
      : last < first - 0.5
        ? 'your reported mood scores dipped toward the end of the week — that is worth being gentle with yourself about'
        : 'your reported mood scores stayed fairly steady this week';

  const weekEntries = entries.filter(
    (e) => new Date(`${e.date}T00:00:00`).getTime() >= Date.now() - 7 * 86400000,
  );
  const topEmotions = getMostFrequentEmotions(weekEntries, 2)
    .map((s) => s.name.toLowerCase())
    .join(' and ');

  return [
    `This week you checked in ${weekEntries.length} time${weekEntries.length === 1 ? '' : 's'}, and ${trend}.`,
    `Your brightest day was ${DAY_NAMES_LONG[new Date(`${best.date}T00:00:00`).getDay()]} (${best.avgScore}/10) and your hardest was ${DAY_NAMES_LONG[new Date(`${worst.date}T00:00:00`).getDay()]} (${worst.avgScore}/10).`,
    topEmotions ? `Feelings you named most: ${topEmotions}.` : '',
    'Small steps still count — rest, daylight, water and one kind message to someone all matter. This story describes your check-ins only; it is not a diagnosis.',
  ]
    .filter(Boolean)
    .join(' ');
};

/** Possible mood/activity connection from check-in notes (simple keyword scan). */
export const getMoodActivityConnection = (entries: MoodEntry[]): string | null => {
  const withNotes = entries.filter((e) => e.note.trim().length > 3);
  if (withNotes.length < 4) return null;
  const keywords = ['exam', 'study', 'sleep', 'work', 'friend', 'family', 'exercise', 'walk', 'tired', 'music'];
  for (const kw of keywords) {
    const matched = withNotes.filter((e) => e.note.toLowerCase().includes(kw));
    if (matched.length >= 3) {
      const mAvg = Math.round(avg(matched.map((e) => e.score)) * 10) / 10;
      const rest = withNotes.filter((e) => !e.note.toLowerCase().includes(kw));
      const rAvg = rest.length ? Math.round(avg(rest.map((e) => e.score)) * 10) / 10 : mAvg;
      const direction = mAvg >= rAvg ? 'slightly higher' : 'slightly lower';
      return `In your notes, days mentioning "${kw}" averaged ${mAvg}/10 — ${direction} than your other noted days (${rAvg}/10). Patterns from a few check-ins are only hints, not conclusions.`;
    }
  }
  return null;
};

export { EMOTION_DISPLAY_LABELS };
