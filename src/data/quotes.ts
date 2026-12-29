export const DAILY_QUOTES: { text: string; author: string }[] = [
  {
    text: 'Small, steady actions repeated every day quietly reshape an entire year.',
    author: 'DREAVIQUE Daily Reflection',
  },
  {
    text: 'Clarity arrives when you give your dreams a home, a timeline, and one concrete first step.',
    author: 'DREAVIQUE Daily Reflection',
  },
  {
    text: 'You do not need to see the whole staircase to honor the step right in front of you.',
    author: 'Daily Practice',
  },
  {
    text: 'Protect your attention like your most precious studio space.',
    author: 'Creative Living',
  },
  {
    text: 'Rest is not the opposite of ambition; it is what sustains a long, joyful journey.',
    author: 'Calm Productivity',
  },
  {
    text: 'Measure progress by who you are becoming, not only by how fast you finish.',
    author: 'Mindful Planning',
  },
  {
    text: 'Every milestone you check off builds quiet evidence that you keep promises to yourself.',
    author: 'DREAVIQUE Daily Reflection',
  },
];

export const DAILY_AFFIRMATIONS: string[] = [
  'I give myself permission to pursue meaningful goals with patience and steadiness.',
  'My daily habits align calmly with the life I am designing.',
  'I am capable of learning what I need, one focused session at a time.',
  'I celebrate honest progress and treat setbacks as useful guidance.',
];

export function getTodayQuote(): { text: string; author: string } {
  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24)) % DAILY_QUOTES.length;
  return DAILY_QUOTES[dayIndex];
}
