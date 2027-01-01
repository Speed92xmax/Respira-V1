import { ActivityLog, ASSETS, SavedInsight, TriggerProtocol, UserProfile } from '../types';

export const DEFAULT_LOCAL_STORAGE_KEY = 'respira_state_v1';

// Start baseline ~4 days, 14 hours ago so the timer feels alive and grounded immediately
const NOW = Date.now();
const FOUR_DAYS_FOURTEEN_HOURS_MS = (4 * 24 + 14) * 60 * 60 * 1000 + 22 * 60 * 1000;

export const INITIAL_PROFILE: UserProfile = {
  userId: 'local-guest',
  displayName: 'Alex',
  consistencyPct: 94,
  smokeFreeStartedAtMs: NOW - FOUR_DAYS_FOURTEEN_HOURS_MS,
  habitWins: 18,
  dailySpendUsd: 12,
  rewardTitle: 'Noise-Cancelling Headphones',
  rewardSaved: 140,
  rewardGoal: 200,
};

export const INITIAL_TRIGGERS: TriggerProtocol[] = [
  {
    id: 'work-stress',
    label: 'Work Stress',
    immediateStep:
      'Immediate step: Stand up, drink a cold glass of water, and take a 3-minute walk outside.',
    contextCue: 'Between tense meetings or tight deadlines',
    timerSeconds: 180,
    completedCount: 7,
    imageUrl: ASSETS.walkCalm,
  },
  {
    id: 'coffee',
    label: 'Coffee',
    immediateStep:
      'Immediate step: Switch to your non-dominant hand, take 5 slow nasal breaths, and sip cold water after every third sip of coffee.',
    contextCue: 'Morning cup or mid-afternoon espresso break',
    timerSeconds: 180,
    completedCount: 6,
  },
  {
    id: 'post-meal',
    label: 'Post-meal',
    immediateStep:
      'Immediate step: Clear your plate right away, brush your teeth or chew a crisp mint, and stretch your shoulders for 3 minutes.',
    contextCue: 'Right after lunch or dinner when habit autopilot kicks in',
    timerSeconds: 180,
    completedCount: 5,
  },
];

export const INITIAL_LOGS: ActivityLog[] = [
  {
    id: 'seed-log-1',
    type: 'breathwork_win',
    triggerTag: 'Box Breathing',
    note: 'Completed 4 cycles of 4-4-4-4 breathing and let the urge pass.',
    amountUsd: 0,
    createdAtMs: NOW - 2 * 60 * 60 * 1000,
  },
  {
    id: 'seed-log-2',
    type: 'protocol_win',
    triggerTag: 'Work Stress',
    note: 'Stepped outside for 3 minutes with cold water.',
    amountUsd: 0,
    createdAtMs: NOW - 7 * 60 * 60 * 1000,
  },
  {
    id: 'seed-log-3',
    type: 'reward_deposit',
    triggerTag: 'Dopamine Vault',
    note: 'Moved daily cigarette budget toward headphones.',
    amountUsd: 12,
    createdAtMs: NOW - 24 * 60 * 60 * 1000,
  },
  {
    id: 'seed-log-4',
    type: 'protocol_win',
    triggerTag: 'Coffee',
    note: 'Stayed centered during morning espresso routine.',
    amountUsd: 0,
    createdAtMs: NOW - 30 * 60 * 60 * 1000,
  },
];

export const INITIAL_SAVED_INSIGHTS: SavedInsight[] = [];

export const CONSISTENCY_DAYS = [
  { day: '18', pct: 100, note: 'Smoke-free' },
  { day: '19', pct: 100, note: 'Smoke-free' },
  { day: '20', pct: 100, note: 'Smoke-free' },
  { day: '21', pct: 72, note: '1 lapse logged' },
  { day: '22', pct: 100, note: '2 craving wins' },
  { day: '23', pct: 100, note: 'Smoke-free' },
  { day: '24', pct: 100, note: 'Smoke-free' },
  { day: '25', pct: 100, note: 'Smoke-free' },
  { day: '26', pct: 85, note: 'Reset early' },
  { day: '27', pct: 100, note: '3 craving wins' },
  { day: '28', pct: 100, note: 'Smoke-free' },
  { day: '29', pct: 100, note: 'Smoke-free' },
  { day: '30', pct: 100, note: 'Smoke-free' },
  { day: 'Today', pct: 100, note: 'Active' },
];

export const QUICK_RESEARCH_TOPICS = [
  {
    label: 'Box breathing science',
    query: 'What does recent clinical research say about slow box breathing (4-4-4-4) for acute nicotine cravings and stress?',
    focus: 'craving',
  },
  {
    label: '7-day lung recovery',
    query: 'What verified physical health improvements happen in the first 48 hours to 2 weeks after stopping smoking?',
    focus: 'health',
  },
  {
    label: 'Coffee trigger link',
    query: 'Why does caffeine intensify nicotine cravings and what evidence-based strategies break the coffee-cigarette pairing?',
    focus: 'trigger',
  },
  {
    label: 'Bounce back from lapses',
    query: 'What does behavioral science show about self-compassion versus streak resets after a smoking slip or lapse?',
    focus: 'science',
  },
] as const;

export function formatDurationParts(elapsedMs: number) {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    days,
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export function formatTimer(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatRelativeTime(createdAtMs: number) {
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAtMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  return `${diffDay}d ago`;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
