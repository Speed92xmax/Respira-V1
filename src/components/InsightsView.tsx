import { FormEvent, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Bookmark, Check, Cloud, ExternalLink, LogOut, Search, Trash2 } from 'lucide-react';
import {
  ActivityLog,
  LIMITS,
  PlanPhase,
  ResearchResponse,
  SavedInsight,
  SmokeEvent,
  UserProfile,
} from '../types';
import { formatRelativeTime, QUICK_RESEARCH_TOPICS } from '../lib/defaults';
import { eventsOnDay, localDateKey, slotCounts } from '../lib/plan';
import { CountBars } from './CountBars';
import { HabitPortrait } from './HabitPortrait';

interface InsightsViewProps {
  profile: UserProfile;
  logs: ActivityLog[];
  savedInsights: SavedInsight[];
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveInsight: (query: string, data: ResearchResponse) => void;
  onDeleteInsight: (id: string) => void;
  onEditSettings: () => void;
  onOpenLapseLog: () => void;
  phase: PlanPhase;
  smokeEvents: SmokeEvent[];
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function InsightsView({
  profile,
  logs,
  savedInsights,
  user,
  authLoading,
  onSignIn,
  onSignOut,
  onSaveInsight,
  onDeleteInsight,
  onEditSettings,
  onOpenLapseLog,
  phase,
  smokeEvents,
}: InsightsViewProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ResearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);
  const [errorShown, setErrorShown] = useState(false);
  const [resultShown, setResultShown] = useState(false);
  const [savedCheckIn, setSavedCheckIn] = useState(false);
  const [exitingIds, setExitingIds] = useState<string[]>([]);
  const [enteringIds, setEnteringIds] = useState<string[]>([]);
  const [enteredReady, setEnteredReady] = useState<Record<string, boolean>>({});
  const seenIdsRef = useRef<Set<string>>(new Set(savedInsights.map((item) => item.id)));
  const exitTimersRef = useRef<Record<string, number>>({});

  const runSearch = async (searchText: string, focus = 'science') => {
    const clean = searchText.trim();
    if (clean.length < LIMITS.QUERY_MIN) {
      setError('Escribe al menos 3 caracteres.');
      return;
    }
    setActiveQuery(clean);
    setQuery(clean);
    setLoading(true);
    setError(null);
    setSavedFlag(false);

    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: clean, focus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'No se pudo cargar la evidencia. Reintenta.');
      }
      setResult(data as ResearchResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la evidencia. Reintenta.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query, 'science');
  };

  const handleSaveCurrent = () => {
    if (!result || !activeQuery) return;
    onSaveInsight(activeQuery, result);
    setSavedFlag(true);
  };

  useEffect(() => {
    if (!error) {
      setErrorShown(false);
      return;
    }
    setErrorShown(false);
    const rafId = window.requestAnimationFrame(() => setErrorShown(true));
    return () => window.cancelAnimationFrame(rafId);
  }, [error]);

  useEffect(() => {
    if (!result) {
      setResultShown(false);
      return;
    }
    setResultShown(false);
    const rafId = window.requestAnimationFrame(() => setResultShown(true));
    return () => window.cancelAnimationFrame(rafId);
  }, [result]);

  useEffect(() => {
    if (!savedFlag) {
      setSavedCheckIn(false);
      return;
    }
    setSavedCheckIn(false);
    const rafId = window.requestAnimationFrame(() => setSavedCheckIn(true));
    return () => window.cancelAnimationFrame(rafId);
  }, [savedFlag]);

  useEffect(() => {
    const fresh: string[] = [];
    for (const item of savedInsights) {
      if (!seenIdsRef.current.has(item.id)) {
        fresh.push(item.id);
        seenIdsRef.current.add(item.id);
      }
    }
    if (fresh.length === 0) return;
    setEnteringIds((prev) => [...prev, ...fresh]);
    setEnteredReady((prev) => {
      const next = { ...prev };
      for (const id of fresh) next[id] = false;
      return next;
    });
    const rafId = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setEnteredReady((prev) => {
          const next = { ...prev };
          for (const id of fresh) next[id] = true;
          return next;
        });
      });
    });
    const timeoutId = window.setTimeout(() => {
      setEnteringIds((prev) => prev.filter((id) => !fresh.includes(id)));
    }, 200);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
    };
  }, [savedInsights]);

  useEffect(() => {
    return () => {
      for (const timerId of Object.values(exitTimersRef.current)) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const handleDeleteInsight = (id: string) => {
    if (exitingIds.includes(id)) return;
    setExitingIds((prev) => [...prev, id]);
    exitTimersRef.current[id] = window.setTimeout(() => {
      onDeleteInsight(id);
      setExitingIds((prev) => prev.filter((item) => item !== id));
      delete exitTimersRef.current[id];
    }, 160);
  };

  const lapsesCount = logs.filter((l) => l.type === 'lapse').length;
  const cigsCount = smokeEvents.length || logs.filter((l) => l.type === 'cigarette' || l.type === 'lapse').length;
  const slots = slotCounts(smokeEvents);
  const slotTotal = smokeEvents.length;

  return (
    <div className="space-y-6 pb-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F3F5]">
            Ideas y evidencia
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B2]">
            Patrones de consumo y consulta de evidencia clínica.
          </p>
        </div>

        <button
          onClick={onEditSettings}
          className="pressable min-h-[42px] px-4 py-2 rounded-xl bg-[#181E24] hover:bg-[#1E262D] border border-[#262F38] text-xs font-medium text-[#F1F3F5] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Ajustes de meta
        </button>
      </section>

      {/* Top Non-Punitive KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[#94A3B2]">Cigarrillos registrados</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#F1F3F5] tabular-nums">
            {cigsCount}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[#94A3B2]">Victorias de hábito</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#4E8768] tabular-nums">
            {profile.habitWins}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[#94A3B2]">Ahorro acumulado</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#F1F3F5] tabular-nums">
            ${profile.rewardSaved.toFixed(2)}
          </p>
        </div>
        {phase === 'quit' || phase === 'recover' ? (
          <div className="glass-card rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#94A3B2]">Deslices</p>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#F1F3F5] tabular-nums">
              {lapsesCount}
            </p>
          </div>
        ) : null}
      </section>

      {slotTotal > 0 ? (
        <HabitPortrait
          title="Cigarrillos por franja"
          total={slotTotal}
          slots={slots}
        />
      ) : null}

      {/* Live Google Search-Grounded Research Panel */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <p className="text-xs text-[#4E8768] font-medium mb-1">
            Consulta de evidencia
          </p>
          <h2 className="text-lg sm:text-xl font-semibold text-[#F1F3F5]">
            Pregunta con evidencia
          </h2>
          <p className="mt-1 text-sm text-[#94A3B2]">
            Orientación de salud pública con enlaces verificables.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_RESEARCH_TOPICS.map((topic) => (
            <button
              key={topic.label}
              type="button"
              onClick={() => void runSearch(topic.query, topic.focus)}
              disabled={loading}
              className="pressable min-h-[38px] px-3.5 py-2 rounded-xl bg-[#12161A] hover:bg-[#2B4C5F]/45 border border-[#262F38] text-xs font-medium text-[#F1F3F5] transition-colors whitespace-nowrap"
            >
              {topic.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#6B7A89] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              maxLength={LIMITS.QUERY_MAX}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="p. ej. ¿Cuánto dura el pico de abstinencia?"
              className="w-full min-h-[46px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] pl-10 pr-4 py-2.5 text-sm text-[#F1F3F5] placeholder:text-[#5F6E7D] outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="pressable min-h-[46px] px-5 py-2.5 rounded-xl bg-[#4E8768] hover:bg-[#5A9976] disabled:bg-[#262F38] text-sm font-semibold text-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? 'Buscando...' : 'Buscar evidencia'}
          </button>
        </form>

        {error ? (
          <div
            className="rounded-xl bg-[#2B4C5F]/20 border border-[#2B4C5F]/45 p-4 text-xs sm:text-sm text-[#F1F3F5]/90"
            style={{
              opacity: errorShown ? 1 : 0,
              transition: 'opacity 200ms var(--ease-out)',
            }}
          >
            {error}
          </div>
        ) : null}

        {result ? (
          <div
            className="rounded-2xl bg-[#12161A] border border-[#262F38] p-5 space-y-4"
            style={{
              opacity: resultShown ? 1 : 0,
              transition: 'opacity 200ms var(--ease-out)',
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <p className="text-xs font-medium text-[#94A3B2]">{activeQuery}</p>
              <button
                onClick={handleSaveCurrent}
                disabled={savedFlag}
                className="pressable min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1E262D] hover:bg-[#262F38] text-xs font-medium text-[#F1F3F5] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                {savedFlag ? (
                  <span
                    className="inline-flex items-center gap-1.5"
                    style={{
                      opacity: savedCheckIn ? 1 : 0,
                      transform: reducedMotion ? undefined : savedCheckIn ? 'scale(1)' : 'scale(0.97)',
                      transition: reducedMotion
                        ? 'opacity 160ms var(--ease-out)'
                        : 'opacity 160ms var(--ease-out), transform 160ms var(--ease-out)',
                    }}
                  >
                    <Check className="w-3.5 h-3.5 text-[#4E8768]" aria-hidden="true" />
                    <span>Guardada</span>
                  </span>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Guardar nota</span>
                  </>
                )}
              </button>
            </div>

            <div className="text-sm text-[#F1F3F5]/92 leading-relaxed whitespace-pre-line">
              {result.answer}
            </div>

            {result.sources.length > 0 ? (
              <div
                className="pt-3 border-t border-[#222B33] space-y-2"
                style={{
                  opacity: resultShown ? 1 : 0,
                  transition: 'opacity 200ms var(--ease-out)',
                }}
              >
                <p className="text-xs text-[#94A3B2]">Fuentes</p>
                <div className="flex flex-wrap gap-2">
                  {result.sources.map((source) => (
                    <a
                      key={source.url}
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#181E24] hover:bg-[#222B33] border border-[#262F38] text-xs text-[#4E8768] inline-flex items-center gap-1.5 transition-colors max-w-full"
                    >
                      <span className="truncate max-w-[220px]">{source.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {savedInsights.length > 0 ? (
          <div className="pt-3 border-t border-[#222B33] space-y-3">
            <p className="text-xs text-[#94A3B2]">Notas guardadas ({savedInsights.length})</p>
            <div className="divide-y divide-[#222B33]">
              {savedInsights.map((item) => {
                const exiting = exitingIds.includes(item.id);
                const entering = enteringIds.includes(item.id);
                const enterReady = enteredReady[item.id] !== false;
                const visible = !exiting && (!entering || enterReady);
                return (
                <div
                  key={item.id}
                  className={`py-3 first:pt-0 last:pb-0 space-y-1.5 ${entering && enterReady ? 'enter-fade-up' : ''}`}
                  style={{
                    opacity: visible ? 1 : 0,
                    transform: reducedMotion ? undefined : visible ? 'translateY(0)' : 'translateY(6px)',
                    transition: reducedMotion
                      ? `${exiting ? 'opacity 160ms' : 'opacity 200ms'} var(--ease-out)`
                      : exiting
                        ? 'opacity 160ms var(--ease-out), transform 160ms var(--ease-out)'
                        : 'opacity 200ms var(--ease-out), transform 200ms var(--ease-out)',
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-[#F1F3F5]">{item.query}</p>
                    <button
                      onClick={() => handleDeleteInsight(item.id)}
                      aria-label="Borrar nota"
                      className="pressable min-h-[32px] min-w-[32px] rounded-lg text-[#6B7A89] hover:text-[#F1F3F5] hover:bg-[#222B33] flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-[#94A3B2] leading-relaxed whitespace-pre-line">
                    {item.summary}
                  </p>
                </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <article className="lg:col-span-7 glass-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#F1F3F5]">Últimos 7 días</h2>
            <p className="text-xs text-[#94A3B2] mt-0.5">
              Cigarrillos registrados. Un día alto no borra el plan.
            </p>
          </div>
          <CountBars
            labels={Array.from({ length: 7 }, (_, idx) => {
              const dayMs = Date.now() - (6 - idx) * 86_400_000;
              return String(new Date(dayMs).getDate()).padStart(2, '0');
            })}
            values={Array.from({ length: 7 }, (_, idx) => {
              const dayMs = Date.now() - (6 - idx) * 86_400_000;
              return eventsOnDay(smokeEvents, localDateKey(dayMs)).length;
            })}
            highlightIndex={6}
            ariaLabel="Cigarrillos de los últimos 7 días"
          />
        </article>

        {/* Cloud Sync Account Card */}
        <article className="lg:col-span-5 glass-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#94A3B2] mb-2">
              <Cloud className="w-4 h-4 text-[#4E8768]" aria-hidden="true" />
              <span>Copia en la nube</span>
            </div>
            <h2 className="text-lg font-semibold text-[#F1F3F5]">
              {user ? 'Sincronizado con tu cuenta' : 'El plan se guarda en este dispositivo'}
            </h2>
            <p className="mt-1.5 text-sm text-[#94A3B2] leading-relaxed">
              {user
                ? `Sesión: ${user.email || user.displayName}. El contador de cigarrillos vive en este teléfono.`
                : 'El plan, el cupo y el ahorro se guardan en local. El inicio de sesión es opcional.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {user ? (
              <button
                onClick={onSignOut}
                className="pressable min-h-[44px] px-4 py-2 rounded-xl bg-[#1E262D] hover:bg-[#262F38] border border-[#2C3742] text-sm font-medium text-[#F1F3F5] inline-flex items-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            ) : (
              <button
                onClick={onSignIn}
                disabled={authLoading}
                className="pressable min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2B4C5F] hover:bg-[#355C73] disabled:opacity-60 text-sm font-semibold text-[#F1F3F5] transition-colors"
              >
                {authLoading ? 'Conectando...' : 'Entrar con Google'}
              </button>
            )}

            <button
              onClick={onOpenLapseLog}
              className="pressable min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#1E262D] transition-colors"
            >
              Registrar cigarrillo
            </button>
          </div>
        </article>
      </section>

      {/* Complete Activity Log */}
      <section className="glass-card rounded-2xl p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#F1F3F5] mb-4">Historial</h2>
        <div className="divide-y divide-[#222B33]">
          {logs.length === 0 ? (
            <p className="text-sm text-[#94A3B2] py-2">
              Aquí aparecerán cigarrillos, respiraciones y deslices.
            </p>
          ) : (
            logs.slice(0, 20).map((entry) => (
              <div
                key={entry.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F1F3F5]">
                    {entry.type === 'lapse'
                      ? `Desliz · ${entry.triggerTag}`
                      : entry.type === 'cigarette'
                        ? `Cigarrillo · ${entry.triggerTag}`
                        : entry.type === 'reward_deposit'
                          ? `Ahorro · $${entry.amountUsd}`
                          : `${entry.triggerTag} · victoria`}
                  </p>
                  {entry.note ? (
                    <p className="text-xs text-[#94A3B2] mt-0.5">{entry.note}</p>
                  ) : null}
                </div>
                <span className="text-xs text-[#94A3B2] whitespace-nowrap shrink-0 tabular-nums">
                  {formatRelativeTime(entry.createdAtMs)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
