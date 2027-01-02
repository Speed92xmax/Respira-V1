import { ActivityLog, ASSETS, SavedInsight, TriggerProtocol, UserProfile } from '../types';

export const DEFAULT_LOCAL_STORAGE_KEY = 'respira_state_v2';
export const BREATH_ELAPSED_KEY = 'respira_breath_elapsed_v1';
export const BREATH_SOUND_KEY = 'respira_breath_sound_v1';

export const INITIAL_PROFILE: UserProfile = {
  userId: 'local-guest',
  displayName: 'Tú',
  consistencyPct: 100,
  smokeFreeStartedAtMs: 0,
  habitWins: 0,
  dailySpendUsd: 5.5,
  rewardTitle: 'Auriculares con cancelación de ruido',
  rewardSaved: 0,
  rewardGoal: 200,
};

export const INITIAL_TRIGGERS: TriggerProtocol[] = [
  {
    id: 'work-stress',
    label: 'Estrés laboral',
    immediateStep:
      'Paso inmediato: Levántate, bebe un vaso de agua fría y camina 3 minutos.',
    contextCue: 'Entre reuniones tensas o plazos ajustados',
    timerSeconds: 180,
    completedCount: 0,
    imageUrl: ASSETS.walkCalm,
  },
  {
    id: 'coffee',
    label: 'Café',
    immediateStep:
      'Paso inmediato: Cambia de mano, haz 5 respiraciones nasales lentas y bebe agua después de cada tercer sorbo.',
    contextCue: 'Café de la mañana o espresso de la tarde',
    timerSeconds: 180,
    completedCount: 0,
  },
  {
    id: 'post-meal',
    label: 'Después de comer',
    immediateStep:
      'Paso inmediato: Recoge el plato, lávate los dientes o toma un mentolado y estira los hombros 3 minutos.',
    contextCue: 'Justo después de comer, cuando entra el piloto automático',
    timerSeconds: 180,
    completedCount: 0,
  },
];

export const INITIAL_LOGS: ActivityLog[] = [];

export const INITIAL_SAVED_INSIGHTS: SavedInsight[] = [];

export const QUICK_RESEARCH_TOPICS = [
  {
    label: 'Respiración en caja',
    query: 'What does recent clinical research say about slow box breathing (4-4-4-4) for acute nicotine cravings and stress?',
    focus: 'craving',
  },
  {
    label: 'Reducir antes de dejarlo',
    query: 'What does evidence say about scheduled smoking reduction before a quit date versus quitting abruptly?',
    focus: 'science',
  },
  {
    label: 'Café y nicotina',
    query: 'Why does caffeine intensify nicotine cravings and what evidence-based strategies break the coffee-cigarette pairing?',
    focus: 'trigger',
  },
  {
    label: 'Un cigarro no es recaída',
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
  if (diffSec < 60) return 'Ahora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Hace ${diffHr} h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Ayer';
  return `Hace ${diffDay} d`;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
