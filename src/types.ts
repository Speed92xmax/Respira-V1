export type AppTab = 'home' | 'breathwork' | 'triggers' | 'insights';

export type LogType = 'breathwork_win' | 'protocol_win' | 'lapse' | 'reward_deposit';

export type LapseTriggerOption = 'Stress' | 'Alcohol' | 'Social context' | 'Habit auto-pilot';

export interface SourceLink {
  title: string;
  url: string;
}

export interface UserProfile {
  userId: string;
  displayName: string;
  consistencyPct: number;
  smokeFreeStartedAtMs: number;
  habitWins: number;
  dailySpendUsd: number;
  rewardTitle: string;
  rewardSaved: number;
  rewardGoal: number;
}

export interface TriggerProtocol {
  id: string;
  label: string;
  immediateStep: string;
  contextCue: string;
  timerSeconds: number;
  completedCount: number;
  imageUrl?: string;
}

export interface ActivityLog {
  id: string;
  type: LogType;
  triggerTag: string;
  note: string;
  amountUsd: number;
  createdAtMs: number;
}

export interface SavedInsight {
  id: string;
  query: string;
  summary: string;
  sources: SourceLink[];
  createdAtMs: number;
}

export interface ResearchResponse {
  answer: string;
  sources: SourceLink[];
}

// Shared validation bounds matching firebase-blueprint.json & firestore.rules
export const LIMITS = {
  DISPLAY_NAME_MAX: 80,
  TRIGGER_LABEL_MAX: 40,
  IMMEDIATE_STEP_MIN: 4,
  IMMEDIATE_STEP_MAX: 320,
  CONTEXT_CUE_MAX: 140,
  TIMER_SECONDS_MIN: 30,
  TIMER_SECONDS_MAX: 1800,
  NOTE_MAX: 280,
  TRIGGER_TAG_MAX: 60,
  REWARD_TITLE_MAX: 80,
  QUERY_MIN: 3,
  QUERY_MAX: 180,
  SUMMARY_MAX: 3000,
  MAX_SOURCES: 6,
} as const;

export const ASSETS = {
  headphones: '/src/assets/images/dopamine_headphones_1798843839014.jpg',
  mistBackdrop: '/src/assets/images/zen_mist_backdrop_1798843838743.jpg',
  walkCalm: '/src/assets/images/trigger_walk_calm_1798843839052.jpg',
} as const;
