import { useState } from 'react';
import { analyzeSentiment as analyzeWithEngine, type SentimentResult } from '@/lib/chatEngine';

export type { SentimentResult };

/**
 * Thin hook wrapper around the shared chat engine so components keep a
 * stable async API while the actual logic (negation handling, word-boundary
 * matching, crisis detection) lives in one tested place: src/lib/chatEngine.ts
 */
export const useSentimentAnalysis = () => {
  const [isLoading, setIsLoading] = useState(false);

  const analyzeSentiment = async (text: string): Promise<SentimentResult> => {
    setIsLoading(true);
    try {
      return analyzeWithEngine(text);
    } catch (error) {
      console.error('Error analyzing sentiment:', error);
      return { label: 'NEUTRAL', score: 0.5 };
    } finally {
      setIsLoading(false);
    }
  };

  return { analyzeSentiment, isLoading };
};
