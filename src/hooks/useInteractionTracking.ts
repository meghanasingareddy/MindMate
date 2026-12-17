import { useCallback, useMemo } from 'react';
import type { SentimentResult } from '@/lib/chatEngine';

const SESSION_KEY = 'mindmate-session-id';
const INTERACTIONS_KEY = 'mindmate-interactions';
const MAX_STORED_INTERACTIONS = 200;

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `session_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;

export const useInteractionTracking = () => {
  const sessionId = useMemo(() => {
    try {
      const existing = localStorage.getItem(SESSION_KEY);
      if (existing) return existing;
      const created = newId();
      localStorage.setItem(SESSION_KEY, created);
      return created;
    } catch {
      return newId();
    }
  }, []);

  const trackInteraction = useCallback(
    async (
      type: 'message' | 'mood_selection',
      content: string,
      sentiment?: SentimentResult,
      mood?: string,
    ) => {
      try {
        const raw = localStorage.getItem(INTERACTIONS_KEY);
        const interactions = raw ? JSON.parse(raw) : [];
        interactions.push({
          id: Date.now(),
          session_id: sessionId,
          interaction_type: type,
          content,
          sentiment_label: sentiment?.label ?? null,
          sentiment_score: sentiment?.score ?? null,
          mood_selected: mood ?? null,
          created_at: new Date().toISOString(),
        });
        // Keep storage bounded instead of growing forever.
        localStorage.setItem(
          INTERACTIONS_KEY,
          JSON.stringify(interactions.slice(-MAX_STORED_INTERACTIONS)),
        );
      } catch (error) {
        console.error('Failed to track interaction:', error);
      }
    },
    [sessionId],
  );

  return { trackInteraction, sessionId };
};
