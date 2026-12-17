// Wellness content: daily journal prompts, affirmations by emotion,
// and guided-exercise scripts. Pure data helpers shared by the Wellness
// screen, the Journal, and the Dashboard insight card.

export const JOURNAL_PROMPTS = [
  'What is one small thing that went okay today, even if the day was hard?',
  'What feeling stayed with you the longest today? What might it be asking for?',
  'Write a kind note to yourself as if you were your own best friend.',
  'What is something you are carrying that you do not have to carry alone?',
  'Name three moments today that were neutral or okay — not every moment has to be a highlight to count.',
  'What would rest look like for you tonight, honestly?',
  'What is one thing you did this week that took effort? Acknowledge it.',
  'If your feelings were weather, what would today’s forecast be — and what would help you through it?',
];

/** Deterministic prompt of the day (same all day, changes daily). */
export const dailyJournalPrompt = (date: Date = new Date()): string => {
  const dayIndex = Math.floor(
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 86400000,
  );
  return JOURNAL_PROMPTS[Math.abs(dayIndex) % JOURNAL_PROMPTS.length];
};

export const AFFIRMATIONS: Record<string, string[]> = {
  anxious: [
    'I can take this one breath, then the next.',
    'This wave of anxiety is uncomfortable, and it will pass.',
    'I do not have to solve everything today. One small step is enough.',
    'Slow is still progress.',
  ],
  sad: [
    'Hard days do not define me; they are just days.',
    'I am allowed to rest and to feel this, without fixing it all today.',
    'Someone cares that I am here, even if it is hard to feel right now.',
    'This feeling is real, and so is my worth.',
  ],
  stressed: [
    'I can break this into one small next step.',
    'Rest is part of doing things well, not a reward for finishing.',
    'I have handled hard days before, one hour at a time.',
    'Done bit by bit still counts as done.',
  ],
  selfdoubt: [
    'My effort matters, even when results are not what I hoped for.',
    'Struggling with something does not make me a failure at it.',
    'I am allowed to be a work in progress.',
    'One hard day is data, not a verdict.',
  ],
  lonely: [
    'Feeling lonely does not mean I am unlovable.',
    'I have been there for people before; people can be there for me too.',
    'Reaching out, even a little, is a brave and kind act.',
    'I belong, even on days I feel unseen.',
  ],
  tired: [
    'Rest is not laziness. My body and mind need refuelling.',
    'I can cancel, pause or shrink plans to protect my energy.',
    'Even a short rest helps more than pushing through empty.',
  ],
  angry: [
    'My feelings are allowed; my actions can still be kind.',
    'I can pause before I respond. Space helps.',
    'This frustration is a signal, not a character flaw.',
  ],
  happy: [
    'Good days deserve to be noticed and kept.',
    'I can let myself enjoy this without waiting for the catch.',
    'Sharing good news multiplies it.',
  ],
};

export const affirmationsFor = (emotionKey: string): string[] =>
  AFFIRMATIONS[emotionKey] ?? AFFIRMATIONS.sad;

export const pickAffirmations = (emotionKey: string, count = 3): string[] => {
  const pool = [...affirmationsFor(emotionKey)];
  const picked: string[] = [];
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
};

export const MEDITATION_SCRIPT = [
  'Find a comfortable seat and let your shoulders drop.',
  'Close your eyes if that feels okay, or soften your gaze.',
  'Notice your natural breathing — no need to change it.',
  'When your mind wanders, gently bring attention back to the breath. Wandering is normal.',
  'Notice sounds around you without judging them. Let them come and go.',
  'Notice any sensations in your body with curiosity, like weather passing through.',
  'If a thought pulls you in, name it quietly — "thinking" — and return to the breath.',
  'Send yourself one kind wish: "May I be okay, right here, right now."',
  'Begin to notice the room again. Wiggle your fingers and toes.',
  'Open your eyes slowly. Carry this steadiness into your next moment.',
];

export const PMR_STEPS = [
  { muscle: 'Hands and fists', instruction: 'Clench both fists tightly for 5 seconds…' },
  { muscle: 'Hands and fists', instruction: '…then release. Notice the difference as tension drains away.' },
  { muscle: 'Shoulders', instruction: 'Shrug your shoulders up toward your ears for 5 seconds…' },
  { muscle: 'Shoulders', instruction: '…then let them drop. Feel the heaviness leave.' },
  { muscle: 'Face', instruction: 'Scrunch your whole face gently for 5 seconds…' },
  { muscle: 'Face', instruction: '…then release and let your face go smooth and loose.' },
  { muscle: 'Legs and feet', instruction: 'Press your feet down and tense your legs for 5 seconds…' },
  { muscle: 'Legs and feet', instruction: '…then release completely. Notice the warmth and calm.' },
  { muscle: 'Whole body', instruction: 'Take one slow, deep breath in…' },
  { muscle: 'Whole body', instruction: '…and let it out with a long sigh. You did it.' },
];

export const GROUNDING_STEPS = [
  { sense: 'See', count: 5, prompt: 'Name 5 things you can see around you.' },
  { sense: 'Touch', count: 4, prompt: 'Name 4 things you can feel — the chair, your clothes, the air.' },
  { sense: 'Hear', count: 3, prompt: 'Name 3 sounds you can hear right now.' },
  { sense: 'Smell', count: 2, prompt: 'Name 2 things you can smell (or 2 favourite smells).' },
  { sense: 'Taste', count: 1, prompt: 'Name 1 thing you can taste, or take a sip of water and notice it.' },
];

export const SLEEP_TIPS = [
  'Keep a regular wake time, even on weekends — it anchors your body clock.',
  'Dim lights and put screens away about 30 minutes before bed.',
  'If your mind races at night, park worries on paper before bed instead of replaying them in bed.',
  'Keep the bedroom cool, dark and quiet; use bed mainly for sleep.',
  'Avoid long naps late in the day; a short early-afternoon rest is gentler.',
  'If you cannot sleep after ~20 minutes, get up, do something calm in dim light, and return when sleepy.',
];

export const MINDFUL_BREAK_STEPS = [
  'Stand up and stretch — roll your shoulders, neck and wrists.',
  'Get daylight or look out of a window for a minute.',
  'Drink a full glass of water, slowly.',
  'Take five slow breaths, making your exhale longer than your inhale.',
  'Choose just your next tiny step before returning to work or study.',
];
