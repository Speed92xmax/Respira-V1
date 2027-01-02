import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Settings, Wind } from 'lucide-react';
import { ActivityLog, QuitPlan, TriggerProtocol, UserProfile } from '../types';
import { formatDurationParts } from '../lib/defaults';
import {
  canSmokeNow,
  eventContextLabel,
  eventsOnDay,
  daysBetween,
  formatClock,
  formatElapsed,
  formatMoney,
  habitPortrait,
  pricePerCig,
  remainingInPack,
  smokedFromOpenPack,
  spentOnPacks,
  spentOnSmoked,
  localDateKey,
  nextAllowedAtMs,
  observeDaysElapsed,
  observedAverage,
  resolvePhase,
  smokedToday,
  todayQuota,
  totalSaved,
  waitPlanSuggestion,
} from '../lib/plan';
import { HabitPortrait } from './HabitPortrait';

interface HomeDashboardProps {
  profile: UserProfile;
  plan: QuitPlan;
  triggers: TriggerProtocol[];
  logs: ActivityLog[];
  onStartBreathing: () => void;
  onSelectTrigger: (trigger: TriggerProtocol) => void;
  onStartReduce: () => void;
  onEditReward: () => void;
  onOpenLogDetail: () => void;
  onBuyPack: () => void;
  onEditPack: () => void;
}

function useNewIds(ids: string[]) {
  const seen = useRef(new Set<string>());
  const primed = useRef(false);
  const entered = useRef(new Set<string>());
  if (primed.current) {
    for (const id of ids) {
      if (!seen.current.has(id)) entered.current.add(id);
    }
  }
  const idKey = ids.join('\u0001');
  useEffect(() => {
    for (const id of ids) seen.current.add(id);
    primed.current = true;
  }, [idKey]);
  return entered.current;
}

function FollowProgress({
  value,
  max,
  label,
}: {
  value: number;
  max: number;
  label: string;
}) {
  const safeMax = Math.max(1, max);
  const clamped = Math.min(safeMax, Math.max(0, value));
  const pct = clamped / safeMax;

  return (
    <div
      className="mt-[8px] h-[6px] overflow-hidden rounded-full bg-white/10"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={clamped}
    >
      <div
        className="progress-fill h-full rounded-full bg-[#8f9d77] origin-left"
        style={{ transform: `scaleX(${pct})` }}
      />
    </div>
  );
}

function LastCigaretteStatus({ atMs, nowMs }: { atMs: number | null; nowMs: number }) {
  if (!atMs) {
    return (
      <p className="mt-[8px] text-[13px] leading-5 text-[#9AABBA]">Todavía no hay un cigarro registrado.</p>
    );
  }

  return (
    <p className="mt-[8px] text-[15px] leading-5 text-[#D5DDE4]">
      Último cigarro{' '}
      <span className="font-medium tabular-nums text-white">{formatElapsed(atMs, nowMs).toLowerCase()}</span>
    </p>
  );
}

function QuotaTrack({
  smoked,
  quota,
  countPulse,
}: {
  smoked: number;
  quota: number;
  countPulse: boolean;
}) {
  const slots = Math.max(0, quota);
  const useTicks = slots > 0 && slots <= 20;

  return (
    <div className="space-y-2">
      {useTicks ? (
        <div className="flex flex-wrap gap-1" aria-hidden="true">
          {Array.from({ length: slots }, (_, i) => (
            <span
              key={i}
              className={`h-2.5 flex-1 min-w-[8px] max-w-[18px] rounded-sm ${
                i < smoked ? 'bg-[#C4A484]' : 'bg-[#4E8768]'
              }`}
            />
          ))}
        </div>
      ) : (
        <div className="h-2.5 rounded-full bg-[#243038] overflow-hidden" aria-hidden="true">
          <div
            className="progress-fill h-full rounded-full bg-[#C4A484] origin-left"
            style={{ transform: `scaleX(${slots ? Math.min(1, smoked / slots) : 0})` }}
          />
        </div>
      )}
      <p className="type-metric tabular-nums text-white">
        <span className={`count-pop ${countPulse ? 'is-on' : ''}`}>{smoked}</span>
        <span className="text-[15px] font-medium tracking-normal text-[#9AABBA]">/{quota}</span>
      </p>
    </div>
  );
}

export function HomeDashboard({
  profile,
  plan,
  triggers,
  logs,
  onStartBreathing,
  onSelectTrigger,
  onStartReduce,
  onEditReward,
  onOpenLogDetail,
  onBuyPack,
  onEditPack,
}: HomeDashboardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const prevSmoked = useRef<number | null>(null);
  const [countPulse, setCountPulse] = useState(false);
  const headerReady = useRef(false);
  const shownPhase = useRef<string | null>(null);
  const shownTitleRef = useRef<string | null>(null);
  const followLineRef = useRef('');
  const [headerOut, setHeaderOut] = useState(false);
  const [shownTitle, setShownTitle] = useState<string | null>(null);
  const [shownFollow, setShownFollow] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const phase = resolvePhase(plan, nowMs);
  const quota = todayQuota(plan, nowMs);
  const smoked = smokedToday(plan, nowMs);
  const saved = totalSaved(plan, nowMs);
  const nextAt = nextAllowedAtMs(plan, nowMs);
  const allowed = canSmokeNow(plan, nowMs);
  const observeElapsed = observeDaysElapsed(plan, nowMs);
  const duration = formatDurationParts(
    profile.smokeFreeStartedAtMs ? nowMs - profile.smokeFreeStartedAtMs : 0
  );
  const remaining = phase === 'observe' ? null : Math.max(0, quota - smoked);
  const waiting = phase !== 'observe' && phase !== 'quit' && !allowed;
  const todayEvents = eventsOnDay(plan.smokeEvents, localDateKey(nowMs));
  const previewEvents = [...todayEvents].reverse().slice(0, 5);
  const portrait = phase === 'observe' ? habitPortrait(plan, nowMs) : null;
  const waitHint = waiting ? waitPlanSuggestion(plan, nowMs) : null;
  const waitProtocol = waitHint?.protocolId
    ? triggers.find((trigger) => trigger.id === waitHint.protocolId) || null
    : null;
  const newTodayIds = useNewIds(previewEvents.map((event) => event.id));

  const observeDay = Math.min(plan.observeDays, observeElapsed + 1);
  const reduceDay =
    daysBetween(localDateKey(plan.reduceStartedAtMs || nowMs), localDateKey(nowMs)) + 1;

  const moduleTitle =
    phase === 'observe' ? 'Observar' : phase === 'quit' ? 'Día 0' : phase === 'recover' ? 'Recuperar' : 'Reducir';

  const followLine =
    phase === 'observe'
      ? `Día ${observeDay} de ${plan.observeDays}`
      : phase === 'quit' || phase === 'recover'
        ? `Sin fumar ${duration.days}d ${duration.hours}h ${duration.minutes}m`
        : waiting && nextAt
          ? `Día ${reduceDay} · siguiente a las ${formatClock(nextAt)}`
          : remaining != null
            ? `Día ${reduceDay} · quedan ${remaining} de ${quota}`
            : `Día ${reduceDay}`;

  followLineRef.current = followLine;

  const reduceSpan = Math.max(
    1,
    daysBetween(localDateKey(plan.reduceStartedAtMs || nowMs), plan.quitDate)
  );
  const progress =
    phase === 'observe'
      ? { value: observeDay, max: plan.observeDays, label: `Progreso de observar: día ${observeDay} de ${plan.observeDays}` }
      : phase === 'recover'
        ? {
            value: Math.min(
              48,
              Math.max(0, Math.floor((nowMs - ((plan.recoveryUntilMs || nowMs) - 48 * 36e5)) / 36e5))
            ),
            max: 48,
            label: 'Progreso de recuperación de 48 horas',
          }
        : phase === 'quit'
          ? null
          : { value: Math.min(reduceSpan, reduceDay), max: reduceSpan, label: `Progreso de reducir: día ${reduceDay} de ${reduceSpan}` };

  useEffect(() => {
    if (prevSmoked.current == null) {
      prevSmoked.current = smoked;
      return;
    }
    if (prevSmoked.current === smoked) return;
    prevSmoked.current = smoked;
    setCountPulse(true);
    const id = window.setTimeout(() => setCountPulse(false), 160);
    return () => window.clearTimeout(id);
  }, [smoked]);

  useEffect(() => {
    if (!headerReady.current) {
      headerReady.current = true;
      shownPhase.current = phase;
      shownTitleRef.current = moduleTitle;
      setShownTitle(moduleTitle);
      setShownFollow(followLine);
      return;
    }
    if (shownPhase.current === phase && shownTitleRef.current === moduleTitle) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      shownPhase.current = phase;
      shownTitleRef.current = moduleTitle;
      setShownTitle(moduleTitle);
      setShownFollow(followLineRef.current);
      setHeaderOut(false);
      return;
    }
    setHeaderOut(true);
    const nextPhase = phase;
    const nextTitle = moduleTitle;
    const id = window.setTimeout(() => {
      shownPhase.current = nextPhase;
      shownTitleRef.current = nextTitle;
      setShownTitle(nextTitle);
      setShownFollow(followLineRef.current);
      setHeaderOut(false);
    }, 200);
    return () => window.clearTimeout(id);
  }, [phase, moduleTitle]);

  useEffect(() => {
    if (headerOut) return;
    if (shownPhase.current !== phase || shownTitleRef.current !== moduleTitle) return;
    setShownFollow(followLine);
  }, [followLine, headerOut, phase, moduleTitle]);

  const headerTitle = shownTitle ?? moduleTitle;
  const headerFollow = shownFollow ?? followLine;

  return (
    <div className="pb-4">
      <style>{`
        details.calendar-details {
          interpolate-size: allow-keywords;
        }
        details.calendar-details::details-content {
          overflow: hidden;
          transition:
            height 200ms var(--ease-out),
            opacity 200ms var(--ease-out),
            content-visibility 200ms allow-discrete;
        }
        details.calendar-details:not([open])::details-content {
          height: 0;
          opacity: 0;
        }
        details.calendar-details[open]::details-content {
          height: auto;
          opacity: 1;
        }
        @media (prefers-reduced-motion: reduce) {
          details.calendar-details::details-content {
            transition: opacity 200ms var(--ease-out);
            height: auto;
          }
        }
      `}</style>
      <header className="mb-[24px]">
        <div className={`crossfade-soft ${headerOut ? 'is-out' : ''}`}>
        <h1 className="m-0 text-[38px] font-bold leading-[42px] tracking-[-0.03em] text-white">{headerTitle}</h1>
        <p className="mt-[4px] text-[14px] font-bold leading-[18px] tracking-[0.01em] text-[#8f9d77]">{headerFollow}</p>
        </div>
        {progress ? <FollowProgress value={progress.value} max={progress.max} label={progress.label} /> : null}
      </header>

      <div className="flex flex-col gap-[12px]">
      <section aria-label="Resumen de hoy" className="glass-card-elevated rounded-2xl">
        <button
          type="button"
          onClick={onOpenLogDetail}
          className="press-row w-full rounded-2xl px-[16px] py-[12px] text-left"
          aria-label="Ver todos los registros"
        >
        {phase === 'observe' ? (
          <>
            <p className="type-label text-[#8f9d77]">Hoy</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className={`type-metric tabular-nums text-white count-pop ${countPulse ? 'is-on' : ''}`}>{smoked}</span>
              <h2 className="text-[15px] text-[#9AABBA]">{' '}registrados</h2>
            </div>
            <LastCigaretteStatus atMs={plan.lastCigaretteAtMs} nowMs={nowMs} />
            {previewEvents.length > 0 ? (
              <ul className="mt-[8px] divide-y divide-white/5">
                {previewEvents.map((event) => (
                  <li
                    key={event.id}
                    className={`py-[6px] flex justify-between gap-3 ${newTodayIds.has(event.id) ? 'enter-fade-up' : ''}`}
                  >
                    <span className="truncate text-[14px] font-bold leading-[18px] tracking-[0.01em] text-[#8f9d77]">
                      {eventContextLabel(event)}
                    </span>
                    <span className="text-[12px] text-[#9AABBA] tabular-nums shrink-0">
                      {formatClock(event.atMs)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-[6px] text-[13px] text-[#9AABBA]">Aún no hay cigarrillos de hoy.</p>
            )}
          </>
        ) : (
          <>
            <p className="type-label text-[#8f9d77]">Hoy</p>
            <div className="mt-2">
              <QuotaTrack smoked={smoked} quota={quota} countPulse={countPulse} />
            </div>
            <LastCigaretteStatus atMs={plan.lastCigaretteAtMs} nowMs={nowMs} />
            <p className="mt-2 text-[13px] text-[#B7C3CE]">
              Ahorrado {formatMoney(saved)}
              <span className="text-[#9AABBA]"> · basal {plan.baselineCigsPerDay}</span>
            </p>
          </>
        )}
        <p className="mt-[10px] flex items-center justify-between gap-3 text-[13px] font-medium text-[#8f9d77]">
          Ver todos los registros
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </p>
        </button>
      </section>

      {waiting && waitHint ? (
        <section className="enter-fade-up glass-card rounded-2xl px-[16px] py-[12px] space-y-2">
          <p className="text-sm text-[#D5DDE4]">
            {waitHint.context
              ? `En esta franja suele pasar: ${waitHint.context}.`
              : `Ahora es ${waitHint.slotLabel.toLowerCase()}.`}
          </p>
          {waitProtocol ? (
            <button
              type="button"
              onClick={() => onSelectTrigger(waitProtocol)}
              className="pressable min-h-[44px] text-sm text-[#A8D4B5]"
            >
              Plan para este momento: {waitProtocol.label}
            </button>
          ) : (
            <p className="text-xs text-[#9AABBA]">Si llega la gana, usa uno de tus planes.</p>
          )}
        </section>
      ) : null}

      {phase === 'quit' || waiting ? (
        <div className={`space-y-2 ${waiting ? 'enter-fade-up' : ''}`}>
          <button
            onClick={onStartBreathing}
            className="pressable w-full min-h-[64px] rounded-2xl bg-[#4E8768] hover:bg-[#5A9976] px-5 py-4 text-left"
          >
            <span className="flex items-center gap-2 text-lg font-semibold text-[#12161A]">
              <Wind className="w-5 h-5" aria-hidden="true" />
              {phase === 'quit' ? 'Respirar ahora' : 'Esperar con respiración'}
            </span>
          </button>
        </div>
      ) : phase !== 'observe' ? (
        <button
          onClick={onStartBreathing}
          className="pressable w-full min-h-[48px] rounded-2xl border border-[#3A4652] bg-[#1A2229] text-sm font-medium text-[#F4F1EA] inline-flex items-center justify-center gap-2"
        >
          <Wind className="w-4 h-4" aria-hidden="true" />
          Tengo ganas: respirar
        </button>
      ) : null}

      {phase === 'observe' && portrait ? (
        <div className="space-y-2">
          <HabitPortrait {...portrait} />
          {observeElapsed + 1 >= plan.observeDays ? (
            <button
              onClick={onStartReduce}
              className="pressable w-full min-h-[44px] rounded-xl text-sm text-[#A8D4B5]"
            >
              Empezar reducción · media {observedAverage(plan, nowMs)}/día
            </button>
          ) : null}
        </div>
      ) : null}

      {phase === 'recover' ? (
        <p className="text-sm text-[#B7C3CE] leading-relaxed">
          Recuperación de 48 h. El día 0 no se borra.
        </p>
      ) : null}

      {phase !== 'quit' && phase !== 'observe' ? (
        <section>
          <p className="text-sm text-[#B7C3CE] mb-2">Si llega la gana</p>
          <div className="flex flex-wrap gap-2">
            {triggers.slice(0, 3).map((trigger) => (
              <button
                key={trigger.id}
                onClick={() => onSelectTrigger(trigger)}
                className="pressable min-h-[44px] px-4 rounded-xl bg-[#1A2229] border border-[#3A4652] text-sm text-[#F4F1EA]"
              >
                {trigger.label}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-label="Caja actual" className="glass-card rounded-2xl px-[16px] py-[12px]">
        <div className="flex items-center justify-between gap-[8px]">
          <p className="type-label text-[#8f9d77]">Caja actual</p>
          <button
            type="button"
            onClick={onEditPack}
            aria-label="Ajustar la caja"
            className="pressable -mr-[8px] -mt-[6px] flex min-h-[44px] min-w-[44px] items-center justify-center text-[#9AABBA]"
          >
            <Settings className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>
        </div>
        <div className="mt-[4px] flex items-baseline gap-[8px]">
          <p className="m-0 text-[32px] font-bold leading-[36px] tracking-[-0.03em] text-white tabular-nums">
            {remainingInPack(plan)}
          </p>
          <p className="m-0 text-[15px] leading-[20px] text-[#9AABBA]">quedan</p>
        </div>
        <p className="mt-[4px] text-[13px] leading-[18px] text-[#D5DDE4]">
          {smokedFromOpenPack(plan)} fumados de {plan.cigsPerPack}
        </p>
        <div
          className="mt-[10px] h-[6px] overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-label="Cigarros que quedan en la caja"
          aria-valuemin={0}
          aria-valuemax={plan.cigsPerPack}
          aria-valuenow={remainingInPack(plan)}
        >
          <div
            className="progress-fill h-full rounded-full bg-[#8f9d77] origin-left"
            style={{
              transform: `scaleX(${remainingInPack(plan) / Math.max(1, plan.cigsPerPack)})`,
            }}
          />
        </div>
        <div className="mt-[12px] grid grid-cols-2 gap-[12px]">
          <div>
            <p className="m-0 text-[12px] leading-[16px] text-[#9AABBA]">En cajas</p>
            <p className="mt-[2px] m-0 text-[16px] font-semibold leading-[20px] text-white tabular-nums">
              {formatMoney(spentOnPacks(plan))}
            </p>
          </div>
          <div>
            <p className="m-0 text-[12px] leading-[16px] text-[#9AABBA]">Fumado</p>
            <p className="mt-[2px] m-0 text-[16px] font-semibold leading-[20px] text-white tabular-nums">
              {formatMoney(spentOnSmoked(plan))}
            </p>
          </div>
        </div>
        <p className="mt-[8px] text-[12px] leading-[16px] text-[#9AABBA]">
          Por cigarro {formatMoney(pricePerCig(plan))}
        </p>
        <button
          type="button"
          onClick={onBuyPack}
          className="pressable mt-[12px] w-full min-h-[44px] rounded-xl border border-[#3A4652] bg-[#1A2229] text-sm font-medium text-[#F4F1EA]"
        >
          Compré una caja
        </button>
      </section>
      </div>
    </div>
  );
}
