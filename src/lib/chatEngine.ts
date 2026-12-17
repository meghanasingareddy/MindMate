// MindMate response engine.
//
// Pure, dependency-free logic that powers the chatbot: sentiment + emotion
// detection (with negation and word-boundary matching), topic extraction,
// conversation memory (name, mood, last topic/emotion, pending offers such
// as a breathing exercise) and context-aware reply generation.
//
// It runs entirely in the browser: no API key or network call is required,
// so the chatbot keeps working offline and never blocks on a backend.

export type SentimentLabel = 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' | 'CRISIS';

export interface SentimentResult {
  label: SentimentLabel;
  score: number;
}

export type EmotionKey =
  | 'anxiety'
  | 'sadness'
  | 'anger'
  | 'stress'
  | 'loneliness'
  | 'tired'
  | 'joy'
  | 'selfdoubt';

export type TopicKey =
  | 'exam'
  | 'work'
  | 'sleep'
  | 'relationship'
  | 'money'
  | 'health'
  | 'selfworth';

export interface ChatHistoryMessage {
  sender: 'user' | 'mindmate';
  text: string;
  mood?: string;
  sentiment?: SentimentResult;
  /** Set by the engine on its own replies, e.g. when it offers breathing. */
  intent?: string;
}

export interface ChatReply {
  text: string;
  sentiment: SentimentResult;
  intent?: string;
}

export const CRISIS_RESOURCES = [
  {
    label: 'Call or text 988',
    detail: 'Suicide & Crisis Lifeline — US & Canada, free, confidential, 24/7',
    href: 'tel:988',
  },
  {
    label: 'Text HOME to 741741',
    detail: 'Crisis Text Line — US, text with a live counselor, 24/7',
    href: 'sms:741741?&body=HOME',
  },
  {
    label: 'Call 14416',
    detail: 'Tele-MANAS mental health helpline — India, toll-free, 24/7',
    href: 'tel:14416',
  },
  {
    label: 'Call 116 123',
    detail: 'Samaritans helpline — UK & Ireland, 24/7',
    href: 'tel:116123',
  },
  {
    label: 'Call 112 / 911',
    detail: 'Emergency services — 112 in India, EU and many countries; 911 in US/Canada',
    href: 'tel:112',
  },
] as const;

// ---------------------------------------------------------------------------
// Text normalization / sentiment
// ---------------------------------------------------------------------------

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/['’]/g, '') // "can't" -> "cant", "don't" -> "dont"
    .replace(/[-_]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const tokenize = (text: string) => normalize(text).split(' ').filter(Boolean);

const NEGATORS = new Set([
  'not', 'no', 'never', 'cant', 'cannot', 'dont', 'doesnt', 'didnt', 'wont',
  'isnt', 'arent', 'wasnt', 'werent', 'couldnt', 'shouldnt', 'wouldnt',
  'hardly', 'barely', 'aint',
]);

const INTENSIFIERS = new Set([
  'very', 'really', 'so', 'extremely', 'absolutely', 'totally', 'completely',
  'seriously', 'deeply', 'hugely',
]);

interface LexiconEntry {
  emotion: EmotionKey;
  weight: number;
}

/** Word -> emotion/polarity. Matched on whole tokens, never substrings,
 *  so "goodbye" is not "good" and "update" is not "upset". */
const LEXICON: Record<string, LexiconEntry> = {};
const addWords = (words: string, emotion: EmotionKey, weight = 1) => {
  for (const w of words.split(' ')) LEXICON[w] = { emotion, weight };
};

addWords('anxious anxiety worried worry nervous panicking panic scared afraid terrified uneasy jittery', 'anxiety');
addWords('sad unhappy depressed depression crying cried cry miserable gloomy tearful heartbroken grief downcast', 'sadness');
addWords('angry anger furious annoyed irritated frustrated frustration upset rage livid hate hated', 'anger', 1);
addWords('stressed stress overwhelmed pressure overwhelmed burnout overloaded tensed tension', 'stress');
addWords('lonely alone isolated ignored invisible', 'loneliness');
addWords('tired exhausted sleepy fatigue drained weary', 'tired');
addWords('happy glad joyful excited proud grateful thankful wonderful amazing awesome fantastic excellent brilliant perfect joyful delighted thrilled hopeful relieved peaceful calm love loved loving joy cheerful', 'joy', 1.1);
LEXICON['great'] = { emotion: 'joy', weight: 1.1 };
LEXICON['good'] = { emotion: 'joy', weight: 0.6 };
LEXICON['better'] = { emotion: 'joy', weight: 0.7 };
LEXICON['okay'] = { emotion: 'joy', weight: 0.3 };
LEXICON['ok'] = { emotion: 'joy', weight: 0.3 };
LEXICON['fine'] = { emotion: 'joy', weight: 0.3 };
LEXICON['awful'] = { emotion: 'sadness', weight: 1.3 };
LEXICON['terrible'] = { emotion: 'sadness', weight: 1.3 };
LEXICON['horrible'] = { emotion: 'sadness', weight: 1.3 };
LEXICON['worst'] = { emotion: 'sadness', weight: 1.3 };
LEXICON['bad'] = { emotion: 'sadness', weight: 0.9 };
LEXICON['failure'] = { emotion: 'selfdoubt', weight: 1.2 };
LEXICON['useless'] = { emotion: 'selfdoubt', weight: 1.2 };
LEXICON['worthless'] = { emotion: 'selfdoubt', weight: 1.3 };
addWords('inadequate incompetent incapable insecure impostor fraud doubting doubts', 'selfdoubt');

const CRISIS_PATTERNS: RegExp[] = [
  /\bsuicidal?\b/,
  /\bkill myself\b/,
  /\bkilling myself\b/,
  /\bwant to die\b/,
  /\bdont want to (live|be alive)\b/,
  /\bend (it all|my life)\b/,
  /\bwant to end it\b/,
  /\bno (point|reason) (in )?living\b/,
  /\bnot worth living\b/,
  /\bno reason to live\b/,
  /\bcan't go on\b/,
  /\bcant go on\b/,
  /\bcan not go on\b/,
  /\bhurt myself\b/,
  /\bhurting myself\b/,
  /\bharm myself\b/,
  /\bharming myself\b/,
  /\bself harm\b/,
  /\bcut myself\b/,
  /\bhopeless\b/,
];

export const isCrisisText = (text: string) => {
  const n = ` ${normalize(text)} `;
  return CRISIS_PATTERNS.some((re) => re.test(n));
};

export type EmotionIntensity = 'low' | 'moderate' | 'high';

export interface EmotionAnalysis {
  /** Strongest detected emotion, e.g. "selfdoubt". */
  primary: EmotionKey | null;
  /** Second detected emotion, if clearly present. */
  secondary: EmotionKey | null;
  sentiment: SentimentResult;
  intensity: EmotionIntensity;
  scores: Partial<Record<EmotionKey, number>>;
}

interface TextAnalysis {
  sentiment: SentimentResult;
  emotions: Partial<Record<EmotionKey, number>>;
  dominantEmotion: EmotionKey | null;
  secondaryEmotion: EmotionKey | null;
  intensity: EmotionIntensity;
  mixed: boolean;
  positive: number;
  negative: number;
}

export const EMOTION_DISPLAY_LABELS: Record<EmotionKey, string> = {
  anxiety: 'Anxiety',
  sadness: 'Sadness',
  anger: 'Anger',
  stress: 'Stress',
  loneliness: 'Loneliness',
  tired: 'Exhaustion',
  joy: 'Happiness',
  selfdoubt: 'Self-doubt',
};

const analyzeText = (text: string): TextAnalysis => {
  const emotions: Partial<Record<EmotionKey, number>> = {};
  if (isCrisisText(text)) {
    return {
      sentiment: { label: 'CRISIS', score: 0.95 },
      emotions,
      dominantEmotion: null,
      secondaryEmotion: null,
      intensity: 'high',
      mixed: false,
      positive: 0,
      negative: 1,
    };
  }

  const tokens = tokenize(text);
  let positive = 0;
  let negative = 0;

  tokens.forEach((token, i) => {
    const entry = LEXICON[token];
    if (!entry) return;

    // Negation: "not happy", "never feel good", "dont feel sad".
    // Look back up to 3 tokens; "but" resets the window.
    let negated = false;
    for (let j = i - 1; j >= Math.max(0, i - 3); j--) {
      if (tokens[j] === 'but') break;
      if (NEGATORS.has(tokens[j])) {
        negated = true;
        break;
      }
    }

    let weight = entry.weight;
    if (i > 0 && INTENSIFIERS.has(tokens[i - 1])) weight *= 1.4;

    const isPositiveWord = entry.emotion === 'joy';
    const countsAsPositive = negated ? !isPositiveWord : isPositiveWord;
    if (countsAsPositive) positive += weight;
    else negative += weight;

    const effectiveEmotion: EmotionKey = negated
      ? entry.emotion === 'joy'
        ? 'sadness'
        : 'joy'
      : entry.emotion;
    // A negated good feeling ("not happy") is evidence of sadness, and a
    // negated bad feeling counts mildly toward relief.
    emotions[effectiveEmotion] = (emotions[effectiveEmotion] ?? 0) + weight;
  });

  // Phrases the single-word lexicon cannot see.
  const joined = ` ${tokens.join(' ')} `;
  if (/\bcant sleep\b|\bcannot sleep\b|\btrouble sleeping\b|\bno sleep\b/.test(joined)) {
    negative += 1;
    emotions.tired = (emotions.tired ?? 0) + 1;
  }
  if (/\bnot good enough\b/.test(joined)) {
    negative += 1.4;
    emotions.selfdoubt = (emotions.selfdoubt ?? 0) + 1.4;
    emotions.sadness = (emotions.sadness ?? 0) + 0.4;
  }
  if (/\bhate myself\b/.test(joined)) {
    negative += 1.2;
    emotions.selfdoubt = (emotions.selfdoubt ?? 0) + 1.2;
  }
  // Studying hard/unprepared while doubting yourself usually carries stress too.
  if (emotions.selfdoubt && /\b(studying|study|exam|exams|test|tests)\b/.test(joined)) {
    emotions.stress = (emotions.stress ?? 0) + 1.2;
    negative += 0.4;
  }

  let label: SentimentLabel = 'NEUTRAL';
  let score = 0.5;
  if (positive > 0 || negative > 0) {
    const total = positive + negative;
    const diff = Math.abs(positive - negative);
    if (diff < 0.5) {
      label = 'NEUTRAL';
      score = 0.5;
    } else if (positive > negative) {
      label = 'POSITIVE';
      score = Math.min(0.55 + 0.4 * (diff / total), 0.95);
    } else {
      label = 'NEGATIVE';
      score = Math.min(0.55 + 0.4 * (diff / total), 0.95);
    }
  }

  const ranked = (Object.entries(emotions) as [EmotionKey, number][])
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  const topEmotion = ranked[0];
  // Very weak signals ("ok", "fine") should not masquerade as a named emotion.
  const dominantEmotion = topEmotion && topEmotion[1] >= 0.6 ? topEmotion[0] : null;
  const secondaryEmotion =
    dominantEmotion && ranked[1] && ranked[1][0] !== dominantEmotion && ranked[1][1] >= 0.5
      ? ranked[1][0]
      : null;
  const topScore = topEmotion?.[1] ?? 0;
  const intensity: EmotionIntensity =
    topScore >= 2.2 ? 'high' : topScore >= 1.0 ? 'moderate' : 'low';

  const mixed =
    positive >= 0.9 && negative >= 0.9 && Math.abs(positive - negative) < 1;

  return {
    sentiment: { label, score },
    emotions,
    dominantEmotion,
    secondaryEmotion,
    intensity,
    mixed,
    positive,
    negative,
  };
};

export const analyzeSentiment = (text: string): SentimentResult =>
  analyzeText(text).sentiment;

/**
 * Full per-message emotion read-out shown privately next to the user's
 * message: primary + secondary emotion, sentiment and intensity.
 * For the example "studying so hard, but I still feel like I'm not good
 * enough" this yields primary=selfdoubt, secondary=stress,
 * sentiment=NEGATIVE, intensity=moderate.
 */
export const analyzeEmotions = (text: string, mood?: string): EmotionAnalysis => {
  if (mood) {
    const m = mood.toLowerCase();
    const primary: EmotionKey | null =
      m === 'anxious' ? 'anxiety' : m === 'sad' || m === 'down' ? 'sadness' : m === 'great' ? 'joy' : null;
    return {
      primary,
      secondary: null,
      sentiment: sentimentForMoodRef(mood),
      intensity: primary ? 'moderate' : 'low',
      scores: primary ? { [primary]: 1.2 } : {},
    };
  }
  const a = analyzeText(text);
  return {
    primary: a.dominantEmotion,
    secondary: a.secondaryEmotion,
    sentiment: a.sentiment,
    intensity: a.intensity,
    scores: a.emotions,
  };
};

// sentimentForMood is declared below; this indirection keeps analyzeEmotions
// usable above it (function hoisting through a const arrow assigned by then).
function sentimentForMoodRef(mood: string): SentimentResult {
  return sentimentForMood(mood);
}

const MOOD_SENTIMENTS: Record<string, SentimentResult> = {
  great: { label: 'POSITIVE', score: 0.85 },
  okay: { label: 'NEUTRAL', score: 0.5 },
  down: { label: 'NEGATIVE', score: 0.75 },
  anxious: { label: 'NEGATIVE', score: 0.8 },
  sad: { label: 'NEGATIVE', score: 0.8 },
};

export const sentimentForMood = (mood: string): SentimentResult =>
  MOOD_SENTIMENTS[mood.toLowerCase()] ?? { label: 'NEUTRAL', score: 0.5 };

// ---------------------------------------------------------------------------
// Topics
// ---------------------------------------------------------------------------

const TOPIC_PATTERNS: Record<TopicKey, RegExp> = {
  exam: /\b(exam|exams|test|tests|study|studying|school|college|class|courses?|homework|assignment|grades?|teacher|professor|lecture|revision)\b/,
  work: /\b(work|job|boss|office|career|interview|colleagues?|coworkers?|deadline|meeting)\b/,
  sleep: /\b(sleep|sleeping|asleep|insomnia|awake|sleepless)\b/,
  relationship: /\b(friend|friends|family|mom|mother|dad|father|parents?|sister|brother|partner|boyfriend|girlfriend|husband|wife|roommate|relationship|everyone)\b/,
  money: /\b(money|broke|rent|bills?|debt|poor|afford|paycheck|salary)\b/,
  health: /\b(sick|ill|illness|pain|headache|doctor|hospital|fever|nausea|dizzy|migraine)\b/,
  selfworth: /\b(not good enough|failure|useless|worthless|hate myself|letting everyone down|burden)\b/,
};

const TOPIC_PHRASES: Record<TopicKey, string> = {
  exam: 'your exam',
  work: 'work',
  sleep: 'sleep',
  relationship: 'the people in your life',
  money: 'money worries',
  health: 'your health',
  selfworth: 'how you feel about yourself',
};

const detectTopic = (text: string): TopicKey | null => {
  const n = ` ${normalize(text)} `;
  for (const key of Object.keys(TOPIC_PATTERNS) as TopicKey[]) {
    if (TOPIC_PATTERNS[key].test(n)) return key;
  }
  return null;
};

// ---------------------------------------------------------------------------
// Conversation memory derived from history
// ---------------------------------------------------------------------------

const NOT_A_NAME = new Set([
  ...Object.keys(LEXICON),
  ...NEGATORS,
  'sad', 'happy', 'tired', 'anxious', 'okay', 'fine', 'good', 'great', 'so',
  'very', 'really', 'just', 'feeling', 'ready', 'here', 'there',
  'a', 'an', 'the', 'sure', 'offline', 'still', 'also', 'going', 'feeling',
  'having', 'trying', 'thinking', 'worried', 'scared',
]);

const extractName = (history: ChatHistoryMessage[]): string | null => {
  let name: string | null = null;
  for (const msg of history) {
    if (msg.sender !== 'user') continue;
    const n = normalize(msg.text);
    const candidates = [
      /\bmy name is ([a-z]+)\b/,
      /\bcall me ([a-z]+)\b/,
      /\bim ([a-z]+)\b/,
      /\bi am ([a-z]+)\b/,
    ];
    for (const re of candidates) {
      const m = n.match(re);
      if (m && !NOT_A_NAME.has(m[1]) && m[1].length > 1) {
        name = m[1];
        break;
      }
    }
  }
  return name;
};

const lastAssistant = (history: ChatHistoryMessage[]) => {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].sender === 'mindmate') return history[i];
  }
  return null;
};

const lastUserContext = (history: ChatHistoryMessage[]) => {
  // Most recent user message before the current one, for continuity.
  let topic: TopicKey | null = null;
  let emotion: EmotionKey | null = null;
  for (let i = history.length - 2; i >= 0; i--) {
    const msg = history[i];
    if (msg.sender !== 'user') continue;
    topic = topic ?? detectTopic(msg.text);
    emotion =
      emotion ??
      (msg.mood
        ? msg.mood.toLowerCase() === 'anxious'
          ? 'anxiety'
          : msg.mood.toLowerCase() === 'sad' || msg.mood.toLowerCase() === 'down'
            ? 'sadness'
            : msg.mood.toLowerCase() === 'great'
              ? 'joy'
              : null
        : analyzeText(msg.text).dominantEmotion);
    if (topic && emotion) break;
  }
  return { topic, emotion };
};

// ---------------------------------------------------------------------------
// Reply generation
// ---------------------------------------------------------------------------

const pick = (options: string[], history: ChatHistoryMessage[]): string => {
  const lastBotText = lastAssistant(history)?.text;
  const fresh = options.filter((o) => o !== lastBotText);
  const pool = fresh.length > 0 ? fresh : options;
  return pool[Math.floor(Math.random() * pool.length)];
};

const EMOTION_LABELS: Record<EmotionKey, string> = {
  anxiety: 'anxious',
  sadness: 'sad',
  anger: 'frustrated',
  stress: 'stressed and overwhelmed',
  loneliness: 'lonely',
  tired: 'exhausted',
  joy: 'happy',
  selfdoubt: 'full of self-doubt',
};

/** Mood-to-action engine: recommend a concrete wellness activity per emotion. */
export interface WellnessRecommendation {
  activityId: 'breathing' | 'grounding' | 'affirmations' | 'gratitude' | 'journal' | 'sleep' | 'mindful-break';
  title: string;
  description: string;
}

const RECOMMENDATIONS: Partial<Record<EmotionKey, WellnessRecommendation>> = {
  anxiety: {
    activityId: 'breathing',
    title: 'Try box breathing',
    description: 'Slow breathing can quickly settle a racing mind. It takes about a minute.',
  },
  stress: {
    activityId: 'mindful-break',
    title: 'Take a mindful break',
    description: 'A short reset — stretch, daylight, water — before returning to tasks.',
  },
  sadness: {
    activityId: 'affirmations',
    title: 'Read gentle affirmations',
    description: 'Kind words to yourself can soften a low moment, even slightly.',
  },
  loneliness: {
    activityId: 'journal',
    title: 'Write it out in your journal',
    description: 'Putting feelings on paper can help, and reaching out to one trusted person can too.',
  },
  anger: {
    activityId: 'grounding',
    title: 'Try the 5-4-3-2-1 grounding exercise',
    description: 'Anchor yourself in your senses to let frustration cool down.',
  },
  tired: {
    activityId: 'sleep',
    title: 'See sleep hygiene tips',
    description: 'Small routine changes can make falling asleep easier tonight.',
  },
  selfdoubt: {
    activityId: 'affirmations',
    title: 'Try self-compassion affirmations',
    description: 'Your efforts matter, even when results are not what you hoped for.',
  },
  joy: {
    activityId: 'gratitude',
    title: 'Capture this in a gratitude note',
    description: 'Writing down three good things helps good days stick.',
  },
};

export const recommendForEmotion = (
  emotion: EmotionKey | null,
): WellnessRecommendation | null => (emotion ? RECOMMENDATIONS[emotion] ?? null : null);

const BREATHING_TEXT = [
  "Let's try a slow breathing exercise together — box breathing:",
  "1. Breathe in slowly through your nose for 4 counts.",
  "2. Hold for 4 counts.",
  "3. Breathe out slowly for 4 counts.",
  "4. Hold for 4 counts.",
  "Repeat that 3–4 times, keeping your shoulders loose. Notice how each breath out lets a little tension go.",
  "How does that feel — even a little bit calmer?",
].join('\n');

const CRISIS_TEXT = `I'm really concerned about what you're sharing, and I'm glad you told me. Your safety matters most right now — please contact one of these helplines immediately, they are free, confidential and available 24/7:

• Call or text 988 — Suicide & Crisis Lifeline (US & Canada)
• Text HOME to 741741 — Crisis Text Line (US)
• Call 14416 — Tele-MANAS mental health helpline (India, toll-free)
• Call 116 123 — Samaritans (UK & Ireland)
• Call 112 (or 911 in the US/Canada) — emergency services if you feel unsafe right now

In another country, findahelpline.org lists helplines worldwide. Trained people are ready to listen right now — and please tell someone you trust how you're feeling. I'm here with you, and you matter.`;

const adviceFor = (topic: TopicKey | null, emotion: EmotionKey | null): string => {
  const byTopic: Partial<Record<TopicKey, string>> = {
    exam: 'For the exam pressure, breaking it into tiny 25-minute chunks with short breaks between can make it feel much more manageable than one huge block. It also helps to write down the topics you still feel unsure about instead of trying to hold them all in your head.',
    work: 'With work feeling heavy, it can help to pick just one small, concrete next step and give yourself permission to do only that for now. Short breaks away from screens genuinely help focus come back.',
    sleep: 'When sleep is hard, a regular wind-down routine helps: dim the lights and put your phone away about 30 minutes before bed, and if your mind keeps racing, jotting tomorrow’s worries on paper can get them out of your head for the night.',
    relationship: 'When things feel tense with people close to you, telling them honestly how you feel — using “I feel…” rather than blame — often opens the door to being understood instead of defended against.',
    money: 'Money stress is heavy to carry alone. Writing down exactly what is weighing on you, step by step, can make a vague dread feel more like a list of solvable pieces — and talking to someone you trust about it can lighten it.',
    health: 'Please take your health seriously and rest properly. If symptoms persist or worry you, a doctor or campus health service is the right place to check in.',
    selfworth: 'Please hear this: struggling or making mistakes does not make you a failure or a burden. It makes you a person going through a hard time — and hard times pass.',
  };
  if (topic && byTopic[topic]) return byTopic[topic]!;

  const byEmotion: Partial<Record<EmotionKey, string>> = {
    anxiety: 'One thing that helps many people with anxiety is a grounding exercise: name 5 things you can see, 4 you can touch, 3 you can hear, 2 you can smell and 1 you can taste. It gently brings your mind back to the present moment.',
    stress: 'When stress piles up, shrinking the day down to one small next step — and giving yourself real breaks — usually helps more than pushing harder.',
    sadness: 'On low days, small kind actions count: a short walk, daylight, a glass of water, or messaging one person. You do not need to fix everything today.',
    loneliness: 'Loneliness can make reaching out feel impossible, but even a tiny low-pressure step — a short message to one person, or spending time somewhere around other people — can loosen its grip.',
    tired: 'Rest is not laziness. A short nap, daylight, water and a break from screens can genuinely refill your battery a little.',
    anger: 'When frustration spikes, stepping away for a few minutes, splashing cold water on your face, or writing the angry version out uncensored in a private note can drain some of the pressure safely.',
    selfdoubt:
      'It sounds like you have been putting a lot of pressure on yourself. Remember, your efforts matter even when the results are not what you expected. One exercise that helps: write down one thing you did today that took effort — effort counts, even when outcomes disappoint.',
  };
  if (emotion && byEmotion[emotion]) return byEmotion[emotion]!;
  return 'A good first step is usually the smallest one: slow your breathing, drink some water, and give yourself a couple of minutes before deciding what to do next.';
};

export interface ChatPreferences {
  preferredName?: string;
  style?: 'gentle' | 'direct' | 'brief';
}

const generateReplyInner = (
  history: ChatHistoryMessage[],
  options?: ChatPreferences,
): ChatReply => {
  const current = [...history].reverse().find((m) => m.sender === 'user');
  const text = current?.text ?? '';
  const tokens = tokenize(text);
  const joined = ` ${tokens.join(' ')} `;
  const name = options?.preferredName?.trim() || extractName(history);
  const nameBit = name ? `, ${name.charAt(0).toUpperCase() + name.slice(1)}` : '';

  const moodSentiment = current?.mood ? sentimentForMood(current.mood) : null;
  const analysis = analyzeText(text);
  const sentiment =
    moodSentiment ??
    (current?.sentiment && !isCrisisText(text) ? current.sentiment : analysis.sentiment);
  const finalSentiment: SentimentResult = isCrisisText(text)
    ? { label: 'CRISIS', score: 0.95 }
    : sentiment.label === 'CRISIS'
      ? analysis.sentiment
      : sentiment;

  const topic = detectTopic(text);
  let emotion = analysis.dominantEmotion;
  if (current?.mood) {
    const m = current.mood.toLowerCase();
    emotion =
      m === 'anxious' ? 'anxiety' : m === 'sad' || m === 'down' ? 'sadness' : m === 'great' ? 'joy' : null;
  }

  const lastBot = lastAssistant(history.slice(0, -1));
  const offeredBreathing =
    lastBot?.intent === 'breathing_offer' ||
    (lastBot?.text.includes('breathing exercise together') ?? false);

  // 1. Crisis — always first, always with real resources.
  if (finalSentiment.label === 'CRISIS') {
    return { text: CRISIS_TEXT, sentiment: finalSentiment, intent: 'crisis' };
  }

  const isShort = tokens.length <= 4;
  const saysYes = /\b(yes|yeah|yep|sure|okay|ok|please|go ahead|lets try|let us try)\b/.test(joined);
  const saysNo = /\b(no|not now|no thanks|nah)\b/.test(joined);

  // 2. Breathing: accepted offer, or an explicit request.
  const wantsBreathing =
    /\bbreathing\b|\bbreathwork\b|\bteach me to breathe\b/.test(joined) ||
    /\b(help me|i want to|i need to) (calm down|relax)\b/.test(joined) ||
    (offeredBreathing && saysYes && !saysNo);
  if (wantsBreathing) {
    return { text: BREATHING_TEXT, sentiment: finalSentiment, intent: 'breathing_done' };
  }
  if (offeredBreathing && saysNo) {
    return {
      text: pick(
        [
          "That's completely okay — no pressure at all. I'm here to just listen if talking it through feels better right now. What's been on your mind most?",
          'No worries at all. We can skip that. Would it help to talk about what\'s been weighing on you?',
        ],
        history,
      ),
      sentiment: finalSentiment,
    };
  }

  const isGreeting =
    /^(hi|hii+|hello|hey|hiya)\b/.test(joined.trim()) ||
    /\b(good morning|good afternoon|good evening)\b/.test(joined);
  const isThanks = /\b(thank|thanks|thankyou)\b/.test(joined);
  const isBye = /\b(bye|goodbye|good night|see you|got to go|have to go)\b/.test(joined);
  const asksIdentity =
    /\bare you (a )?(real|human|ai|bot|therapist|doctor|counselor|counsellor|person)\b|\bwho are you\b|\bwhat are you\b/.test(
      joined,
    );
  const asksCapability =
    /\bwhat can you do\b|\bhow can you help\b|\bwhat do you do\b|\bhelp me\b/.test(joined) && isShort;
  const asksAdvice =
    /\bwhat should i do\b|\bhow (can|do) i (cope|deal|stop|feel|sleep|calm|relax|study)\b|\bany (tips|advice|suggestions|ideas)\b|\bshould i\b/.test(
      joined,
    );

  const prior = lastUserContext(history);
  const memoryEmotion = emotion ?? (isShort ? prior.emotion : null);
  const memoryTopic = topic ?? (isShort ? prior.topic : null);

  // 3. Pure small talk (only when there is no emotional/topic content).
  if (asksIdentity) {
    return {
      text: `I'm MindMate — an AI companion, not a real person or a therapist. I'm here to listen, help you make sense of how you're feeling, and suggest small coping steps. For anything medical or urgent, a professional or a crisis line (call/text 988 in the US/Canada, 14416 in India, 116 123 in the UK/Ireland) is the right support. So — how are you doing today${nameBit}?`,
      sentiment: finalSentiment,
    };
  }
  if (isGreeting && !emotion && !topic && tokens.length <= 4) {
    return {
      text: pick(
        [
          `Hi there${nameBit}! It's good to hear from you. How are you feeling today?`,
          `Hello${nameBit}! I'm glad you're here. What's on your mind today?`,
          `Hey${nameBit}! How has today been treating you?`,
        ],
        history,
      ),
      sentiment: finalSentiment,
    };
  }
  if (isThanks && !emotion && !topic) {
    return {
      text: pick(
        [
          "You're very welcome. I'm always here whenever you need to talk — even just to say a small thing.",
          `Anytime${nameBit}. That's what I'm here for. Is there anything else on your mind?`,
        ],
        history,
      ),
      sentiment: finalSentiment,
    };
  }
  if (isBye && !topic) {
    return {
      text: pick(
        [
          `Take care${nameBit}. I'm glad you stopped by, and I'll be here whenever you want to talk again.`,
          'Goodbye for now — look after yourself, and come back anytime you need to.',
        ],
        history,
      ),
      sentiment: finalSentiment,
    };
  }
  if (asksCapability) {
    return {
      text: "I can listen without judgment, help you name what you're feeling, remember what you've shared in this conversation, and suggest small steps — like a breathing exercise, grounding, or ideas for sleep, exams or stress. Try telling me what's been on your mind.",
      sentiment: finalSentiment,
    };
  }

  const topiBit = memoryTopic ? TOPIC_PHRASES[memoryTopic] : null;
  const emotionBit = memoryEmotion ? EMOTION_LABELS[memoryEmotion] : null;

  // 4. Advice requests get concrete, tailored steps.
  if (asksAdvice) {
    const opener = emotionBit
      ? pick(
          [
            `I'm sorry you're feeling ${emotionBit}. Here is one small, doable place to start:`,
            `It makes complete sense that this feels hard. A small step that often helps:`,
          ],
          history,
        )
      : "Here's a small, doable place to start:";
    return {
      text: `${opener}\n${adviceFor(memoryTopic, memoryEmotion)}`,
      sentiment: finalSentiment,
    };
  }

  // 5. Mixed feelings: name both sides instead of forcing one label.
  if (analysis.mixed && lastBot) {
    return {
      text: pick(
        [
          `It sounds like there are two things going on at once — something good${topiBit ? ` around ${topiBit}` : ''}, and something hard underneath it. Both can be true at the same time. Would you like to talk about the harder part first?`,
          `Two feelings at once — that's really human${nameBit}. What's the part that feels heavier right now?`,
        ],
        history,
      ),
      sentiment: finalSentiment,
    };
  }

  // 6. Negative feelings: validate, reflect the specific emotion/topic,
  //    and offer a concrete next step or a breathing exercise.
  if (emotion && emotion !== 'joy' && finalSentiment.label === 'NEGATIVE') {
    const openers = [
      topiBit
        ? `I hear you — feeling ${emotionBit} about ${topiBit} sounds genuinely tough${nameBit}. Thank you for trusting me with that.`
        : `I hear you${nameBit}, and I'm glad you told me. Feeling ${emotionBit} is a heavy way to feel, and your feelings make sense.`,
      topiBit && emotionBit
        ? `That sounds really hard — ${emotionBit} about ${topiBit} would wear anyone down. You're not weak for feeling this way.`
        : `Thank you for saying that out loud. It takes courage to admit you're feeling ${emotionBit}.`,
    ];
    const followUps = [
      'What has been weighing on you the most?',
      'Would you like to tell me a bit more about what happened?',
      'What would feel even a little bit helpful right now?',
      'How long has this been on your mind?',
    ];
    const offerBreathing = emotion === 'anxiety' || emotion === 'stress';
    // Self-doubt gets the self-compassion wording (effort matters even when
    // results disappoint) rather than topic-first practical advice.
    const adviceText =
      emotion === 'selfdoubt' ? adviceFor(null, emotion) : adviceFor(memoryTopic, emotion);
    const adviceLead =
      emotion === 'selfdoubt'
        ? adviceText.split(/(?<=\.)\s+/).slice(0, 2).join(' ')
        : `${adviceText.split('.')[0]}.`;
    const body = offerBreathing
      ? `${pick(openers, history)} Would you like to try a quick breathing exercise together?`
      : `${pick(openers, history)} ${adviceLead} ${pick(followUps, history)}`;
    return {
      text: body,
      sentiment: finalSentiment,
      intent: offerBreathing ? 'breathing_offer' : undefined,
    };
  }

  // 7. Positive feelings: celebrate specifically, keep the thread going.
  if (finalSentiment.label === 'POSITIVE') {
    return {
      text: pick(
        [
          topiBit
            ? `That's lovely to hear${nameBit}! Feeling happy about ${topiBit} really matters. What's been going well there?`
            : `That makes me glad to hear${nameBit}! I love that things feel brighter right now. What's been going well for you?`,
          'That\'s wonderful — thank you for sharing the good side too. What made today feel good?',
          'I\'m so glad you\'re feeling this way. Good moments like this are worth noticing. What are you most enjoying right now?',
        ],
        history,
      ),
      sentiment: finalSentiment,
    };
  }

  // 8. Short answers intend to continue the previous thread of conversation.
  if (isShort && (memoryTopic || memoryEmotion)) {
    return {
      text: pick(
        [
          topiBit && emotionBit
            ? `Thanks for telling me — feeling ${emotionBit} about ${topiBit} is a lot to carry. When you think about it, what part feels hardest?`
            : topiBit
              ? `Thanks for sharing that about ${topiBit}. What part of it has been on your mind most?`
              : `Thanks for telling me. Feeling ${emotionBit} — do you want to talk about what's behind that?`,
        ],
        history,
      ),
      sentiment: finalSentiment,
    };
  }

  // 9. Neutral / "okay" / anything else: acknowledge and invite.
  if (finalSentiment.label === 'NEUTRAL') {
    return {
      text: pick(
        [
          "That's okay too — 'okay' is a perfectly honest place to be. Is there anything specific on your mind today, big or small?",
          `Thanks for checking in${nameBit}. I'm here to listen to whatever is on your mind. What's been happening today?`,
          'I hear you. Sometimes it helps just to say things out loud. What would you like to talk about?',
        ],
        history,
      ),
      sentiment: finalSentiment,
    };
  }

  // Fallback (negative without a named emotion).
  return {
    text: pick(
      [
        "I hear you, and it sounds like today has been tough. You don't have to carry it alone — I'm here. What has been weighing on you most?",
        "Thank you for sharing that with me. Your feelings are valid. Would you like to tell me more about what's been going on?",
      ],
      history,
    ),
    sentiment: finalSentiment,
  };
};

/**
 * Public reply generator. Adds two cross-turn behaviours on top of the
 * inner generator:
 * - repeated-negative-pattern awareness: after several hard messages in a
 *   row it gently names the pattern once (instead of pretending each
 *   message starts from zero);
 * - the user's preferred communication style ("brief" replies are trimmed
 *   to two sentences; crisis and exercise replies are never trimmed).
 */
export const generateReply = (
  history: ChatHistoryMessage[],
  options?: ChatPreferences,
): ChatReply => {
  const reply = generateReplyInner(history, options);
  if (reply.intent === 'crisis' || reply.intent === 'breathing_done') return reply;

  let text = reply.text;

  const userSentiments = history
    .filter((m) => m.sender === 'user')
    .map((m) => m.sentiment?.label ?? analyzeSentiment(m.text));
  const lastThreeNegative =
    userSentiments.length >= 3 &&
    userSentiments.slice(-3).every((l) => l === 'NEGATIVE');
  const botAlreadyNotedPattern = history
    .filter((m) => m.sender === 'mindmate')
    .some((m) => m.text.includes('hard stretch'));
  if (lastThreeNegative && !botAlreadyNotedPattern && reply.sentiment.label === 'NEGATIVE') {
    text +=
      " I've noticed this has been a hard stretch — you've carried a lot in this conversation. You don't have to go through it alone; telling one trusted person, or a support line like 988 (US/Canada) or 14416 (India), can really help.";
  }

  if (options?.style === 'brief') {
    const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z"])/).filter(Boolean);
    if (sentences.length > 2) text = sentences.slice(0, 2).join(' ');
  }

  return { ...reply, text };
};

export interface ConversationSummary {
  text: string;
  totalUserMessages: number;
  positiveCount: number;
  negativeCount: number;
  dominantEmotions: { emotion: string; count: number }[];
  topics: string[];
}

/**
 * Descriptive end-of-conversation summary: what came up most, which topics
 * recurred, and whether the tone eased or got heavier. Explicitly not a
 * diagnosis — it only describes patterns in the words shared here.
 */
export const summarizeConversation = (history: ChatHistoryMessage[]): ConversationSummary => {
  const userMessages = history.filter((m) => m.sender === 'user');
  const emotionCounts = new Map<EmotionKey, number>();
  const topicCounts = new Map<TopicKey, number>();
  let positiveCount = 0;
  let negativeCount = 0;

  for (const msg of userMessages) {
    const a = analyzeEmotions(msg.text, msg.mood);
    if (a.primary) emotionCounts.set(a.primary, (emotionCounts.get(a.primary) ?? 0) + 1);
    const label = msg.sentiment?.label ?? a.sentiment.label;
    if (label === 'POSITIVE') positiveCount++;
    if (label === 'NEGATIVE') negativeCount++;
    const topic = detectTopic(msg.text);
    if (topic) topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
  }

  const dominantEmotions = [...emotionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([emotion, count]) => ({ emotion: EMOTION_DISPLAY_LABELS[emotion], count }));
  const topics = [...topicCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([t]) => TOPIC_PHRASES[t]);

  const half = Math.max(1, Math.floor(userMessages.length / 2));
  const negShare = (msgs: ChatHistoryMessage[]) =>
    msgs.length === 0
      ? 0
      : msgs.filter(
          (m) => (m.sentiment?.label ?? analyzeSentiment(m.text)) === 'NEGATIVE',
        ).length / msgs.length;
  const firstNeg = negShare(userMessages.slice(0, half));
  const secondNeg = negShare(userMessages.slice(half));
  const trend =
    userMessages.length < 4
      ? 'too early in this conversation to see a clear shift'
      : secondNeg < firstNeg - 0.15
        ? 'the tone eased somewhat as the conversation went on'
        : secondNeg > firstNeg + 0.15
          ? 'the tone grew heavier as the conversation went on — that makes sense when hard things are talked through'
          : 'the emotional tone stayed fairly steady throughout';

  const lines = [
    `You shared ${userMessages.length} message${userMessages.length === 1 ? '' : 's'} in this conversation.`,
    dominantEmotions.length
      ? `The feelings that came up most were ${dominantEmotions.map((e) => `${e.emotion.toLowerCase()} (${e.count})`).join(', ')}.`
      : 'Your messages did not point to one strong emotion, which is completely fine.',
    topics.length
      ? `The topics you returned to most were ${topics.join(', ')}.`
      : 'No single topic dominated — you touched on a bit of everything.',
    `${negativeCount} of your messages sounded negative and ${positiveCount} positive, and ${trend}.`,
    positiveCount > 0
      ? 'There were positive moments in here too — noticing those matters.'
      : 'No pressure to feel positive — hard conversations are still valuable ones.',
    'This summary only describes patterns in what you shared here; it is not a diagnosis. MindMate is a supportive companion, not a replacement for professional care.',
  ];

  return {
    text: lines.join('\n'),
    totalUserMessages: userMessages.length,
    positiveCount,
    negativeCount,
    dominantEmotions,
    topics,
  };
};
