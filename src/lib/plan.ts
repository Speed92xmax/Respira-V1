import { ClockSlot, PackPurchase, PlanPhase, QuitPlan, SmokeEvent } from '../types';
import { makeSafeId } from './defaults';

export const OBSERVE_DAYS = 7;
export const NO_CONTEXT_TAG = 'Sin contexto';
export const DEFAULT_QUIT_OFFSET_DAYS = 21;
export const MAX_RECOMMENDED_QUIT_DAYS = 42;
export const RECOVERY_MS = 48 * 60 * 60 * 1000;
export const RECOVERY_QUOTA = 3;
export const PLAN_STORAGE_KEY = 'respira_plan_v2';

export function localDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return localDateKey(d.getTime());
}

export function daysBetween(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey).getTime();
  const b = parseDateKey(toKey).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function defaultQuitDate(fromMs = Date.now()): string {
  return addDays(localDateKey(fromMs), DEFAULT_QUIT_OFFSET_DAYS);
}

export function createEmptyPlan(): QuitPlan {
  return {
    phase: 'onboarding',
    baselineCigsPerDay: 15,
    packPrice: 5.5,
    cigsPerPack: 20,
    wakeHour: 8,
    wakeMinute: 0,
    sleepHour: 23,
    sleepMinute: 30,
    observeStartedAtMs: 0,
    observeDays: OBSERVE_DAYS,
    quitDate: defaultQuitDate(),
    reduceStartedAtMs: 0,
    lastCigaretteAtMs: null,
    smokeEvents: [],
    recoveryUntilMs: null,
    recoveryQuota: RECOVERY_QUOTA,
    skipObserve: false,
    packOpenedAtMs: 0,
    packSmokedAdjust: 0,
    packPurchases: [],
  };
}

export const CLOCK_SLOTS: ClockSlot[] = [
  'wake',
  'midmorning',
  'lunch',
  'afternoon',
  'leave',
  'dinner',
  'night',
];

export const SLOT_LABELS: Record<ClockSlot, string> = {
  wake: 'Al despertar (6–9)',
  midmorning: 'Media mañana (9–12)',
  lunch: 'Comida (12–14)',
  afternoon: 'Tarde (14–17)',
  leave: 'Salida (17–20)',
  dinner: 'Cena (20–23)',
  night: 'Noche (23–6)',
};

export const SLOT_OPTIONS: Record<ClockSlot, [string, string, string]> = {
  wake: [
    'Nada más despertar, sin agua y sin lavarme los dientes',
    'Con el primer café',
    'Al desayunar',
  ],
  midmorning: ['Pausa de media mañana', 'Otro café', 'Estrés o prisa'],
  lunch: ['Antes de comer', 'Justo al terminar de comer', 'Con el café de después de comer'],
  afternoon: ['Vuelta al trabajo o a la calle', 'Bajón de después de comer', 'Pausa de la tarde'],
  leave: ['Al salir del trabajo o de clase', 'Camino a casa', 'Con alguien'],
  dinner: ['Justo al terminar de cenar', 'Sobremesa o café de noche', 'Con alcohol o con gente'],
  night: ['El último, antes de acostarme', 'No podía dormir', 'Me levanté y fumé'],
};

export function resolveSlot(atMs: number): ClockSlot {
  const d = new Date(atMs);
  const minutes = d.getHours() * 60 + d.getMinutes();
  if (minutes >= 6 * 60 && minutes < 9 * 60) return 'wake';
  if (minutes >= 9 * 60 && minutes < 12 * 60) return 'midmorning';
  if (minutes >= 12 * 60 && minutes < 14 * 60) return 'lunch';
  if (minutes >= 14 * 60 && minutes < 17 * 60) return 'afternoon';
  if (minutes >= 17 * 60 && minutes < 20 * 60) return 'leave';
  if (minutes >= 20 * 60 && minutes < 23 * 60) return 'dinner';
  return 'night';
}

export function optionsForSlot(slot: ClockSlot): [string, string, string] {
  return SLOT_OPTIONS[slot];
}

export function optionsForTimestamp(atMs: number): [string, string, string] {
  return optionsForSlot(resolveSlot(atMs));
}

function isClockSlot(value: unknown): value is ClockSlot {
  return typeof value === 'string' && (CLOCK_SLOTS as string[]).includes(value);
}

export function migrateSmokeEvent(raw: Partial<SmokeEvent> & { atMs?: number; id?: string }): SmokeEvent {
  const atMs = typeof raw.atMs === 'number' ? raw.atMs : Date.now();
  const slot = isClockSlot(raw.slot) ? raw.slot : resolveSlot(atMs);
  const contextOption = typeof raw.contextOption === 'string' && raw.contextOption.trim()
    ? raw.contextOption
    : null;
  const contextNote = typeof raw.contextNote === 'string' && raw.contextNote.trim()
    ? raw.contextNote
    : null;
  const triggerTag =
    (typeof raw.triggerTag === 'string' && raw.triggerTag.trim()) ||
    contextOption ||
    contextNote ||
    NO_CONTEXT_TAG;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `cig-${atMs}`,
    atMs,
    triggerTag,
    offSchedule: Boolean(raw.offSchedule),
    overQuota: Boolean(raw.overQuota),
    duringQuit: Boolean(raw.duringQuit),
    slot,
    contextOption,
    contextNote,
    contextSkipped: Boolean(raw.contextSkipped),
    firstOfDay: Boolean(raw.firstOfDay),
  };
}

export function migrateSmokeEvents(raw: unknown): SmokeEvent[] {
  if (!Array.isArray(raw)) return [];
  const events = raw
    .filter((item): item is Partial<SmokeEvent> => Boolean(item) && typeof item === 'object')
    .map((item) => migrateSmokeEvent(item))
    .sort((a, b) => a.atMs - b.atMs);

  const seenDays = new Set<string>();
  return events.map((event) => {
    const key = localDateKey(event.atMs);
    const firstOfDay = event.firstOfDay || !seenDays.has(key);
    seenDays.add(key);
    return { ...event, firstOfDay };
  });
}

function migratePackPurchase(raw: Partial<PackPurchase>): PackPurchase | null {
  if (typeof raw.atMs !== 'number' || !Number.isFinite(raw.atMs) || raw.atMs <= 0) return null;
  const price = typeof raw.price === 'number' && Number.isFinite(raw.price) ? raw.price : 0;
  const cigsPerPack =
    typeof raw.cigsPerPack === 'number' && Number.isFinite(raw.cigsPerPack) && raw.cigsPerPack > 0
      ? raw.cigsPerPack
      : 20;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `pack-${raw.atMs}`,
    atMs: raw.atMs,
    price,
    cigsPerPack,
  };
}

export function migratePackPurchases(
  raw: unknown,
  seed?: {
    packOpenedAtMs: number;
    observeStartedAtMs: number;
    packPrice: number;
    cigsPerPack: number;
  }
): PackPurchase[] {
  const purchases = Array.isArray(raw)
    ? raw
        .filter((item): item is Partial<PackPurchase> => Boolean(item) && typeof item === 'object')
        .map((item) => migratePackPurchase(item))
        .filter((item): item is PackPurchase => item !== null)
        .sort((a, b) => a.atMs - b.atMs)
    : [];

  if (purchases.length > 0 || !seed) return purchases;

  const { packOpenedAtMs, observeStartedAtMs, packPrice, cigsPerPack } = seed;
  if (packOpenedAtMs > 0 && packOpenedAtMs > observeStartedAtMs) {
    return [
      {
        id: `pack-${packOpenedAtMs}`,
        atMs: packOpenedAtMs,
        price: packPrice,
        cigsPerPack,
      },
    ];
  }

  return purchases;
}

export function loadPlan(): QuitPlan {
  try {
    const raw = window.localStorage.getItem(PLAN_STORAGE_KEY);
    if (!raw) return createEmptyPlan();
    const parsed = JSON.parse(raw) as Partial<QuitPlan>;
    const base = createEmptyPlan();
    const storedObserveDays = typeof parsed.observeDays === 'number' ? parsed.observeDays : OBSERVE_DAYS;
    const observeStartedAtMs =
      typeof parsed.observeStartedAtMs === 'number' ? parsed.observeStartedAtMs : 0;
    const packOpenedAtMs =
      typeof parsed.packOpenedAtMs === 'number' && parsed.packOpenedAtMs > 0
        ? parsed.packOpenedAtMs
        : observeStartedAtMs;
    const packPrice = typeof parsed.packPrice === 'number' ? parsed.packPrice : base.packPrice;
    const cigsPerPack =
      typeof parsed.cigsPerPack === 'number' && parsed.cigsPerPack > 0
        ? parsed.cigsPerPack
        : base.cigsPerPack;
    return {
      ...base,
      ...parsed,
      observeDays: storedObserveDays === 3 ? OBSERVE_DAYS : storedObserveDays,
      smokeEvents: migrateSmokeEvents(parsed.smokeEvents),
      quitDate: parsed.quitDate || base.quitDate,
      packOpenedAtMs,
      packSmokedAdjust: typeof parsed.packSmokedAdjust === 'number' ? parsed.packSmokedAdjust : 0,
      packPurchases: migratePackPurchases(parsed.packPurchases, {
        packOpenedAtMs,
        observeStartedAtMs,
        packPrice,
        cigsPerPack,
      }),
    };
  } catch {
    return createEmptyPlan();
  }
}

export function savePlan(plan: QuitPlan) {
  try {
    window.localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
  } catch {
    // Ignore quota errors; in-memory state still works for the session.
  }
}

export function clearPersistedAppData() {
  try {
    window.localStorage.removeItem(PLAN_STORAGE_KEY);
    window.localStorage.removeItem('respira_state_v2');
    window.sessionStorage.removeItem('respira_breath_elapsed_v1');
    window.sessionStorage.removeItem('respira_breath_sound_v1');
  } catch {
    // Ignore storage access errors; in-memory reset still runs.
  }
}

export function awakeMinutes(plan: QuitPlan): number {
  const wake = plan.wakeHour * 60 + plan.wakeMinute;
  let sleep = plan.sleepHour * 60 + plan.sleepMinute;
  if (sleep <= wake) sleep += 24 * 60;
  return Math.max(60, sleep - wake);
}

export function wakeMsOn(dateKey: string, plan: QuitPlan): number {
  const d = parseDateKey(dateKey);
  d.setHours(plan.wakeHour, plan.wakeMinute, 0, 0);
  return d.getTime();
}

export function quotaForReduceDay(
  baseline: number,
  dayIndex: number,
  totalReduceDays: number
): number {
  const safeBaseline = Math.max(1, Math.round(baseline));
  if (totalReduceDays <= 0 || dayIndex >= totalReduceDays) return 0;

  let q = safeBaseline;
  const steps = Math.floor(Math.max(0, dayIndex) / 3);
  for (let i = 0; i < steps; i += 1) {
    q *= i < 4 ? 0.85 : 0.9;
  }

  let rounded = Math.max(1, Math.round(q));
  if (safeBaseline >= 4) rounded = Math.max(3, rounded);
  rounded = Math.min(safeBaseline, rounded);

  if (dayIndex === totalReduceDays - 1) {
    rounded = Math.min(4, Math.max(Math.min(2, safeBaseline), Math.min(safeBaseline, rounded)));
  }
  return rounded;
}

export function resolvePhase(plan: QuitPlan, nowMs: number): PlanPhase {
  if (plan.phase === 'onboarding') return 'onboarding';
  const today = localDateKey(nowMs);
  if (plan.quitDate && today >= plan.quitDate) {
    if (plan.recoveryUntilMs && nowMs < plan.recoveryUntilMs) return 'recover';
    return 'quit';
  }
  if (plan.phase === 'observe') return 'observe';
  return 'reduce';
}

export function eventsOnDay(events: SmokeEvent[], dateKey: string): SmokeEvent[] {
  return events
    .filter((event) => localDateKey(event.atMs) === dateKey)
    .sort((a, b) => a.atMs - b.atMs);
}

export function todayQuota(plan: QuitPlan, nowMs: number): number {
  const phase = resolvePhase(plan, nowMs);
  if (phase === 'onboarding') return plan.baselineCigsPerDay;
  if (phase === 'observe') return plan.baselineCigsPerDay;
  if (phase === 'quit') return 0;
  if (phase === 'recover') return plan.recoveryQuota || RECOVERY_QUOTA;

  const startKey = localDateKey(plan.reduceStartedAtMs || nowMs);
  const today = localDateKey(nowMs);
  const dayIndex = Math.max(0, daysBetween(startKey, today));
  const total = Math.max(1, daysBetween(startKey, plan.quitDate));
  return quotaForReduceDay(plan.baselineCigsPerDay, dayIndex, total);
}

export function pricePerCig(plan: QuitPlan): number {
  return plan.packPrice / Math.max(1, plan.cigsPerPack);
}

export function packOpenedAt(plan: QuitPlan): number {
  return plan.packOpenedAtMs || plan.observeStartedAtMs || 0;
}

export function loggedFromOpenPack(plan: QuitPlan): number {
  const start = packOpenedAt(plan);
  if (!start) return plan.smokeEvents.length;
  return plan.smokeEvents.filter((event) => event.atMs >= start).length;
}

export function smokedFromOpenPack(plan: QuitPlan): number {
  return Math.max(0, loggedFromOpenPack(plan) + (plan.packSmokedAdjust || 0));
}

export function remainingInPack(plan: QuitPlan): number {
  return Math.max(0, plan.cigsPerPack - smokedFromOpenPack(plan));
}

export function setPackCounts(plan: QuitPlan, smoked: number, remaining: number): QuitPlan {
  const safeSmoked = Math.max(0, Math.round(smoked));
  const safeRemaining = Math.max(0, Math.round(remaining));
  return {
    ...plan,
    cigsPerPack: Math.max(1, safeSmoked + safeRemaining),
    packSmokedAdjust: safeSmoked - loggedFromOpenPack(plan),
  };
}

export function spentOnSmoked(plan: QuitPlan): number {
  return plan.smokeEvents.length * pricePerCig(plan);
}

export function spentOnPacks(plan: QuitPlan): number {
  return (plan.packPurchases || []).reduce((sum, purchase) => sum + purchase.price, 0);
}

export function openNewPack(plan: QuitPlan, nowMs: number): QuitPlan {
  const purchase: PackPurchase = {
    id: makeSafeId('pack'),
    atMs: nowMs,
    price: plan.packPrice,
    cigsPerPack: plan.cigsPerPack,
  };
  return {
    ...plan,
    packOpenedAtMs: nowMs,
    packSmokedAdjust: 0,
    packPurchases: [...(plan.packPurchases || []), purchase],
  };
}

export function smokedToday(plan: QuitPlan, nowMs: number): number {
  return eventsOnDay(plan.smokeEvents, localDateKey(nowMs)).length;
}

export function savedOnDay(plan: QuitPlan, dateKey: string, nowMs: number): number {
  const smoked = eventsOnDay(plan.smokeEvents, dateKey).length;
  const today = localDateKey(nowMs);
  if (dateKey >= today) return 0;
  const avoided = Math.max(0, plan.baselineCigsPerDay - smoked);
  return avoided * pricePerCig(plan);
}

export function totalSaved(plan: QuitPlan, nowMs: number): number {
  if (resolvePhase(plan, nowMs) === 'observe') return 0;
  if (!plan.reduceStartedAtMs) return 0;
  const startKey = localDateKey(plan.reduceStartedAtMs);
  const today = localDateKey(nowMs);
  let total = 0;
  let cursor = startKey;
  while (cursor <= today) {
    total += savedOnDay(plan, cursor, nowMs);
    cursor = addDays(cursor, 1);
  }
  return Math.round(total * 100) / 100;
}

export function intervalMs(plan: QuitPlan, nowMs: number): number {
  const quota = todayQuota(plan, nowMs);
  if (quota <= 0) return 0;
  return (awakeMinutes(plan) / quota) * 60 * 1000;
}

export function nextAllowedAtMs(plan: QuitPlan, nowMs: number): number | null {
  const phase = resolvePhase(plan, nowMs);
  if (phase === 'onboarding' || phase === 'observe') return null;

  const quota = todayQuota(plan, nowMs);
  const today = localDateKey(nowMs);
  const todayEvents = eventsOnDay(plan.smokeEvents, today);

  if (quota <= 0) return null;

  if (todayEvents.length >= quota) {
    return wakeMsOn(addDays(today, 1), plan);
  }

  if (todayEvents.length === 0) {
    return wakeMsOn(today, plan);
  }

  return todayEvents[todayEvents.length - 1].atMs + intervalMs(plan, nowMs);
}

export function canSmokeNow(plan: QuitPlan, nowMs: number): boolean {
  const phase = resolvePhase(plan, nowMs);
  if (phase === 'observe' || phase === 'onboarding') return true;
  if (phase === 'quit') return false;
  const quota = todayQuota(plan, nowMs);
  if (smokedToday(plan, nowMs) >= quota) return false;
  const next = nextAllowedAtMs(plan, nowMs);
  if (next == null) return true;
  return nowMs >= next;
}

export function observeDaysElapsed(plan: QuitPlan, nowMs: number): number {
  if (!plan.observeStartedAtMs) return 0;
  return Math.max(0, daysBetween(localDateKey(plan.observeStartedAtMs), localDateKey(nowMs)));
}

export function observedAverage(plan: QuitPlan, nowMs: number): number {
  const startKey = localDateKey(plan.observeStartedAtMs || nowMs);
  const today = localDateKey(nowMs);
  const span = Math.max(1, daysBetween(startKey, today) + 1);
  const total = plan.smokeEvents.filter((event) => localDateKey(event.atMs) >= startKey).length;
  return Math.max(1, Math.round(total / span));
}

export function calendarDays(plan: QuitPlan, nowMs: number): { dateKey: string; quota: number; smoked: number; isToday: boolean; isQuit: boolean }[] {
  if (!plan.reduceStartedAtMs && resolvePhase(plan, nowMs) !== 'quit') return [];
  const startKey = plan.reduceStartedAtMs
    ? localDateKey(plan.reduceStartedAtMs)
    : plan.quitDate;
  const endKey = plan.quitDate;
  const today = localDateKey(nowMs);
  const days: { dateKey: string; quota: number; smoked: number; isToday: boolean; isQuit: boolean }[] = [];
  let cursor = startKey;
  const last = today > endKey ? today : endKey;
  while (cursor <= last) {
    const noon = parseDateKey(cursor).getTime() + 12 * 60 * 60 * 1000;
    const quotaNow = cursor === today ? nowMs : noon;
    days.push({
      dateKey: cursor,
      quota: todayQuota(plan, quotaNow),
      smoked: eventsOnDay(plan.smokeEvents, cursor).length,
      isToday: cursor === today,
      isQuit: cursor === plan.quitDate,
    });
    cursor = addDays(cursor, 1);
    if (days.length > 60) break;
  }
  return days;
}

export function formatClock(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function hourBucket(nowMs: number): 0 | 1 | 2 {
  const hour = new Date(nowMs).getHours();
  if (hour < 12) return 0;
  if (hour < 18) return 1;
  return 2;
}

export function homeMotivationLines(input: {
  phase: PlanPhase;
  observeDay: number;
  observeDays: number;
  smokedToday: number;
  lastCigaretteAtMs: number | null;
  nowMs: number;
  waiting: boolean;
}): string[] {
  const { phase, observeDay, observeDays, smokedToday, lastCigaretteAtMs, nowMs, waiting } = input;
  const elapsedMin = lastCigaretteAtMs ? Math.floor((nowMs - lastCigaretteAtMs) / 60000) : null;
  const bucket = hourBucket(nowMs);

  if (phase === 'quit') {
    return [
      'Si llega la ola, respira. Un desliz no borra el día 0: lo que cuenta es volver al plan en el siguiente momento, sin borrar lo que ya avanzaste.',
      'La noche puede traer la ola más fuerte. Si llega, respira y deja que pase: seguir aquí ya es una victoria.',
      'No hace falta un día perfecto. Hace falta volver, una vez más, al siguiente momento sin fumar.',
    ];
  }

  if (phase === 'recover') {
    return [
      'Estas 48 horas son para estabilizar, no para exigirte perfección. Respira, anota si hace falta, y deja que el cuerpo baje el ritmo a su tiempo.',
      'Un desliz en recuperar no borra el día 0. Anótalo, respira, y sigue con el plan.',
      'El cuerpo está reajustándose. Cada hora que sostienes el plan le da espacio para hacerlo.',
    ];
  }

  if (phase !== 'observe') {
    if (waiting) {
      return [
        'Todavía no toca. Este rato de espera es el músculo que estás entrenando: si la gana sube, respira; si fumas igual, anótalo sin drama.',
        'Esperar también es avanzar. El cupo no se gana por prisa: se sostiene cigarro a cigarro.',
        'Si aparece la gana antes de tiempo, no tienes que pelearla solo. Respira o usa uno de tus planes.',
      ];
    }
    return [
      bucket === 0
        ? 'El cupo de hoy es una guía, no un examen. Empieza el día anotando con calma: bajar se construye cigarro a cigarro.'
        : 'Cuando fumes, anótalo. El contexto de cada momento te dice más que la cifra sola, y bajar se construye así, sin castigo.',
      'Cada registro te deja ver el día con más claridad. Bajar no es hacerlo perfecto: es hacerlo consciente.',
      'Si te pasas del cupo, no se acaba el plan. Anótalo, respira, y sigue en el siguiente momento.',
    ];
  }

  const lines = [
    'Hoy no hay techo ni examen. Anota cada cigarro cuando ocurra: mirar el hábito con honestidad ya es el primer paso para cambiarlo.',
    'Cada registro, aunque sea sin contexto, te acerca a un plan que parte de ti. No hace falta hacerlo perfecto: hace falta verlo.',
    'El café, la salida, la noche: esas horas te van a decir cuándo bajar. Sigue observando sin prisa y sin juzgarte.',
    'Si aparece la gana, no tienes que ganarle ahora. Anótala, respira si quieres, y deja que el retrato de estos días se complete.',
    'Observar es un acto de cuidado, no de control. Cada cigarro anotado te devuelve información que después vas a usar para bajar.',
  ];

  if (observeDay >= observeDays) {
    lines.unshift(
      'Último tramo de observar. Lo que anotes hoy es el mapa con el que vas a reducir: con datos reales, no con una cifra inventada ni con culpa.'
    );
  } else if (smokedToday === 0 && bucket === 0) {
    lines.unshift(
      'Empieza el día mirando, no juzgando. Cada cigarro que anotes te enseña el ritmo real de tu hábito.'
    );
  } else if (elapsedMin != null && elapsedMin >= 90) {
    lines.unshift(
      'Llevas un rato sin fumar. Ese tiempo también cuenta: estás entrenando la pausa, no solo llevando la cuenta de los cigarros.'
    );
  }

  return lines;
}

export const RECENT_SMOKE_WINDOW_MS = 45 * 60 * 1000;

export function smokedRecently(
  plan: QuitPlan,
  nowMs: number,
  windowMs = RECENT_SMOKE_WINDOW_MS
): boolean {
  if (!plan.lastCigaretteAtMs) return false;
  return nowMs - plan.lastCigaretteAtMs < windowMs;
}

export function recentSmokeElapsedLabel(lastMs: number, nowMs: number): string {
  const totalMin = Math.floor(Math.max(0, nowMs - lastMs) / 60000);
  if (totalMin < 1) return 'hace un momento';
  if (totalMin === 1) return 'hace 1 min';
  return `hace ${totalMin} min`;
}

export function formatElapsed(fromMs: number | null, nowMs: number): string {
  if (!fromMs) return 'Aún no hay registro';
  const diff = Math.max(0, nowMs - fromMs);
  const totalMin = Math.floor(diff / 60000);
  if (totalMin < 1) return 'Hace un momento';
  if (totalMin < 60) return `Hace ${totalMin} min`;
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  if (hours < 24) return `Hace ${hours} h ${minutes} min`;
  const days = Math.floor(hours / 24);
  return `Hace ${days} d ${hours % 24} h`;
}

export function slipsInLastHours(plan: QuitPlan, nowMs: number, hours: number): number {
  const from = nowMs - hours * 60 * 60 * 1000;
  return plan.smokeEvents.filter((event) => event.duringQuit && event.atMs >= from).length;
}

export function applySmoke(plan: QuitPlan, nowMs: number, makeId: () => string): QuitPlan {
  const phase = resolvePhase(plan, nowMs);
  const quota = todayQuota(plan, nowMs);
  const smoked = smokedToday(plan, nowMs);
  const offSchedule = phase !== 'observe' && !canSmokeNow(plan, nowMs);
  const overQuota = phase !== 'observe' && smoked >= quota && quota >= 0;
  const duringQuit = phase === 'quit' || phase === 'recover';
  const todayEvents = eventsOnDay(plan.smokeEvents, localDateKey(nowMs));

  const event: SmokeEvent = {
    id: makeId(),
    atMs: nowMs,
    triggerTag: NO_CONTEXT_TAG,
    offSchedule,
    overQuota,
    duringQuit,
    slot: resolveSlot(nowMs),
    contextOption: null,
    contextNote: null,
    contextSkipped: false,
    firstOfDay: todayEvents.length === 0,
  };

  const next: QuitPlan = {
    ...plan,
    lastCigaretteAtMs: nowMs,
    smokeEvents: [...plan.smokeEvents, event],
  };

  if (duringQuit && slipsInLastHours(next, nowMs, 48) >= 2) {
    next.phase = 'recover';
    next.recoveryUntilMs = nowMs + RECOVERY_MS;
    next.recoveryQuota = RECOVERY_QUOTA;
  }

  return next;
}

export function attachContextToLastEvent(
  plan: QuitPlan,
  payload: {
    contextOption?: string | null;
    contextNote?: string | null;
    skipped?: boolean;
  }
): QuitPlan {
  if (plan.smokeEvents.length === 0) return plan;
  const last = plan.smokeEvents[plan.smokeEvents.length - 1];
  const skipped = Boolean(payload.skipped);
  const contextOption = skipped ? null : payload.contextOption?.trim() || null;
  const contextNote = skipped ? null : payload.contextNote?.trim() || null;
  const triggerTag = skipped
    ? NO_CONTEXT_TAG
    : contextOption || contextNote || NO_CONTEXT_TAG;

  const updated: SmokeEvent = {
    ...last,
    contextOption,
    contextNote,
    contextSkipped: skipped,
    triggerTag,
  };

  return {
    ...plan,
    smokeEvents: [...plan.smokeEvents.slice(0, -1), updated],
  };
}

export function removeSmokeEvent(plan: QuitPlan, eventId: string): QuitPlan {
  const remaining = plan.smokeEvents.filter((event) => event.id !== eventId);
  if (remaining.length === plan.smokeEvents.length) return plan;

  const seenDays = new Set<string>();
  const smokeEvents = remaining.map((event) => {
    const key = localDateKey(event.atMs);
    const firstOfDay = !seenDays.has(key);
    seenDays.add(key);
    return { ...event, firstOfDay };
  });
  const last = smokeEvents[smokeEvents.length - 1];

  return {
    ...plan,
    smokeEvents,
    lastCigaretteAtMs: last ? last.atMs : null,
  };
}

export function eventContextLabel(event: SmokeEvent): string {
  if (event.contextSkipped) return NO_CONTEXT_TAG;
  if (event.contextOption) return event.contextOption;
  if (event.contextNote) return event.contextNote;
  if (event.triggerTag && event.triggerTag !== NO_CONTEXT_TAG) return event.triggerTag;
  return NO_CONTEXT_TAG;
}

export function slotCounts(events: SmokeEvent[]): { slot: ClockSlot; label: string; count: number }[] {
  const counts = Object.fromEntries(CLOCK_SLOTS.map((slot) => [slot, 0])) as Record<ClockSlot, number>;
  for (const event of events) {
    const slot = isClockSlot(event.slot) ? event.slot : resolveSlot(event.atMs);
    counts[slot] += 1;
  }
  return CLOCK_SLOTS.map((slot) => ({
    slot,
    label: SLOT_LABELS[slot],
    count: counts[slot],
  }));
}

export function dominantContextForSlot(plan: QuitPlan, slot: ClockSlot): string | null {
  const tallies = new Map<string, number>();
  for (const event of plan.smokeEvents) {
    const eventSlot = isClockSlot(event.slot) ? event.slot : resolveSlot(event.atMs);
    if (eventSlot !== slot) continue;
    const label = eventContextLabel(event);
    if (!label || label === NO_CONTEXT_TAG) continue;
    tallies.set(label, (tallies.get(label) || 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [label, count] of tallies) {
    if (count > bestCount) {
      best = label;
      bestCount = count;
    }
  }
  return best;
}

export function protocolIdForWait(slot: ClockSlot, context: string | null): string | null {
  const text = (context || '').toLowerCase();
  if (/café|cafe/.test(text)) return 'coffee';
  if (/comer|desayun|cenar|sobremesa/.test(text)) return 'post-meal';
  if (/estrés|estres|prisa/.test(text)) return 'work-stress';
  if (slot === 'lunch' || slot === 'dinner') return 'post-meal';
  if (slot === 'wake' || slot === 'midmorning') return 'coffee';
  if (slot === 'afternoon' || slot === 'leave') return 'work-stress';
  return null;
}

export function waitPlanSuggestion(plan: QuitPlan, nowMs: number): {
  slot: ClockSlot;
  slotLabel: string;
  context: string | null;
  protocolId: string | null;
} {
  const slot = resolveSlot(nowMs);
  const context = dominantContextForSlot(plan, slot);
  return {
    slot,
    slotLabel: SLOT_LABELS[slot],
    context,
    protocolId: protocolIdForWait(slot, context),
  };
}

export function habitPortrait(plan: QuitPlan, nowMs: number): {
  average: number;
  days: number;
  total: number;
  slots: { slot: ClockSlot; label: string; count: number }[];
} {
  const startKey = localDateKey(plan.observeStartedAtMs || nowMs);
  const today = localDateKey(nowMs);
  const days = Math.max(1, daysBetween(startKey, today) + 1);
  const events = plan.smokeEvents.filter((event) => localDateKey(event.atMs) >= startKey);
  return {
    average: events.length === 0 ? 0 : observedAverage(plan, nowMs),
    days,
    total: events.length,
    slots: slotCounts(events),
  };
}

export function startObserve(plan: QuitPlan, nowMs: number): QuitPlan {
  return {
    ...plan,
    phase: 'observe',
    observeStartedAtMs: nowMs,
    packOpenedAtMs: plan.packOpenedAtMs || nowMs,
    skipObserve: false,
  };
}

export function startReduce(plan: QuitPlan, nowMs: number, baseline?: number): QuitPlan {
  return {
    ...plan,
    phase: 'reduce',
    baselineCigsPerDay: baseline ?? plan.baselineCigsPerDay,
    reduceStartedAtMs: nowMs,
    observeStartedAtMs: plan.observeStartedAtMs || nowMs,
  };
}

export function startQuit(plan: QuitPlan, nowMs: number): QuitPlan {
  return {
    ...plan,
    phase: 'quit',
    quitDate: localDateKey(nowMs),
    recoveryUntilMs: null,
  };
}
