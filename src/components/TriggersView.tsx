import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Plus, Trash2 } from 'lucide-react';
import { LIMITS, TriggerProtocol } from '../types';

interface TriggersViewProps {
  triggers: TriggerProtocol[];
  onSelectTrigger: (trigger: TriggerProtocol) => void;
  onAddTrigger: (label: string, immediateStep: string, contextCue: string, timerSeconds: number) => void;
  onDeleteTrigger: (id: string) => void;
  onOpenLapseLog: () => void;
}

const DEFAULT_IDS = new Set(['work-stress', 'coffee', 'post-meal']);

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

export function TriggersView({
  triggers,
  onSelectTrigger,
  onAddTrigger,
  onDeleteTrigger,
  onOpenLapseLog,
}: TriggersViewProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState('');
  const [immediateStep, setImmediateStep] = useState('');
  const [contextCue, setContextCue] = useState('');
  const [timerMinutes, setTimerMinutes] = useState(3);
  const [error, setError] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [exitingIds, setExitingIds] = useState<string[]>([]);
  const [enteringIds, setEnteringIds] = useState<string[]>([]);
  const [enteredReady, setEnteredReady] = useState<Record<string, boolean>>({});
  const seenIdsRef = useRef<Set<string>>(new Set(triggers.map((trigger) => trigger.id)));
  const exitTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const fresh: string[] = [];
    for (const trigger of triggers) {
      if (!seenIdsRef.current.has(trigger.id)) {
        fresh.push(trigger.id);
        seenIdsRef.current.add(trigger.id);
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
  }, [triggers]);

  useEffect(() => {
    return () => {
      for (const timerId of Object.values(exitTimersRef.current)) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanLabel = label.trim();
    const cleanStep = immediateStep.trim();
    const cleanCue = contextCue.trim();

    if (cleanLabel.length < 1 || cleanLabel.length > LIMITS.TRIGGER_LABEL_MAX) {
      setError(`El nombre debe tener entre 1 y ${LIMITS.TRIGGER_LABEL_MAX} caracteres.`);
      return;
    }
    if (cleanStep.length < LIMITS.IMMEDIATE_STEP_MIN || cleanStep.length > LIMITS.IMMEDIATE_STEP_MAX) {
      setError(`La rutina debe tener entre ${LIMITS.IMMEDIATE_STEP_MIN} y ${LIMITS.IMMEDIATE_STEP_MAX} caracteres.`);
      return;
    }

    const formattedStep = /^(paso inmediato|immediate step):/i.test(cleanStep)
      ? cleanStep
      : `Paso inmediato: ${cleanStep}`;

    onAddTrigger(
      cleanLabel,
      formattedStep.slice(0, LIMITS.IMMEDIATE_STEP_MAX),
      cleanCue.slice(0, LIMITS.CONTEXT_CUE_MAX),
      Math.max(LIMITS.TIMER_SECONDS_MIN, Math.min(LIMITS.TIMER_SECONDS_MAX, timerMinutes * 60))
    );

    setLabel('');
    setImmediateStep('');
    setContextCue('');
    setTimerMinutes(3);
    setError('');
    setShowForm(false);
  };

  const confirmDelete = (id: string) => {
    setPendingDeleteId(null);
    setExitingIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    exitTimersRef.current[id] = window.setTimeout(() => {
      onDeleteTrigger(id);
      setExitingIds((prev) => prev.filter((item) => item !== id));
      delete exitTimersRef.current[id];
    }, 160);
  };

  return (
    <div className="space-y-6 pb-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F3F5]">
            Planes Si-Entonces
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B2]">
            Decide en calma qué harás cuando todavía no toque fumar.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => setShowForm((s) => !s)}
            className="pressable min-h-[44px] px-4 py-2.5 rounded-xl bg-[#4E8768] hover:bg-[#5A9976] text-xs sm:text-sm font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{showForm ? 'Cerrar' : 'Nuevo plan'}</span>
          </button>
        </div>
      </section>

      <div
        className="grid"
        style={{
          gridTemplateRows: showForm ? '1fr' : '0fr',
          transition: reducedMotion ? 'none' : 'grid-template-rows 200ms var(--ease-out, ease-out)',
        }}
      >
        <div
          className="min-h-0 overflow-hidden"
          inert={!showForm ? true : undefined}
          style={{
            opacity: showForm ? 1 : 0,
            transition: 'opacity 200ms var(--ease-out, ease-out)',
          }}
        >
          <form
            onSubmit={handleSubmit}
            className="glass-card rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-[#F1F3F5]">Crear una rutina</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="trigger-label" className="block text-xs text-[#94A3B2] mb-1.5">
                  Momento de riesgo (Si...)
                </label>
                <input
                  id="trigger-label"
                  type="text"
                  maxLength={LIMITS.TRIGGER_LABEL_MAX}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="p. ej. Al salir del trabajo"
                  className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm text-[#F1F3F5] placeholder:text-[#5F6E7D] outline-none"
                />
              </div>

              <div>
                <label htmlFor="trigger-timer" className="block text-xs text-[#94A3B2] mb-1.5">
                  Duración (minutos)
                </label>
                <input
                  id="trigger-timer"
                  type="number"
                  min={1}
                  max={15}
                  value={timerMinutes}
                  onChange={(e) => setTimerMinutes(Math.max(1, Math.min(15, Number(e.target.value) || 3)))}
                  className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm font-mono text-[#F1F3F5] tabular-nums outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="trigger-step" className="block text-xs text-[#94A3B2] mb-1.5">
                Acción inmediata (Entonces...)
              </label>
              <textarea
                id="trigger-step"
                rows={2}
                maxLength={LIMITS.IMMEDIATE_STEP_MAX}
                value={immediateStep}
                onChange={(e) => setImmediateStep(e.target.value)}
                placeholder="p. ej. Palillo de canela y una playlist tranquila."
                className="w-full rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2.5 text-sm text-[#F1F3F5] placeholder:text-[#5F6E7D] resize-none outline-none"
              />
            </div>

            <div>
              <label htmlFor="trigger-cue" className="block text-xs text-[#94A3B2] mb-1.5">
                Señal de contexto (opcional)
              </label>
              <input
                id="trigger-cue"
                type="text"
                maxLength={LIMITS.CONTEXT_CUE_MAX}
                value={contextCue}
                onChange={(e) => setContextCue(e.target.value)}
                placeholder="p. ej. El primer semáforo al salir"
                className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm text-[#F1F3F5] placeholder:text-[#5F6E7D] outline-none"
              />
            </div>

            {error ? <p className="text-xs text-[#D6A68C]">{error}</p> : null}

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="pressable min-h-[42px] px-4 rounded-xl bg-[#1E262D] hover:bg-[#262F38] text-xs font-medium text-[#94A3B2] hover:text-[#F1F3F5] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="pressable min-h-[42px] px-5 rounded-xl bg-[#4E8768] hover:bg-[#5A9976] text-xs font-semibold text-[#F1F3F5] transition-colors"
              >
                Guardar plan
              </button>
            </div>
          </form>
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
        {triggers.map((trigger) => {
          const exiting = exitingIds.includes(trigger.id);
          const entering = enteringIds.includes(trigger.id);
          const enterReady = enteredReady[trigger.id] !== false;
          const visible = !exiting && (!entering || enterReady);
          return (
          <article
            key={trigger.id}
            className={`glass-card rounded-2xl p-5 flex flex-col justify-between gap-5 ${entering && enterReady ? 'enter-fade-up' : ''}`}
            style={{
              opacity: visible ? 1 : 0,
              transform: reducedMotion ? undefined : visible ? 'translateY(0)' : 'translateY(6px)',
              transition: reducedMotion
                ? `${exiting ? 'opacity 160ms' : 'opacity 200ms'} var(--ease-out, ease-out)`
                : exiting
                  ? 'opacity 160ms var(--ease-out, ease-out), transform 160ms var(--ease-out, ease-out)'
                  : 'opacity 200ms var(--ease-out, ease-out), transform 200ms var(--ease-out, ease-out)',
            }}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-semibold text-[#F1F3F5]">{trigger.label}</h2>
                {!DEFAULT_IDS.has(trigger.id) ? (
                  <div className="grid justify-items-end">
                    <div
                      className="col-start-1 row-start-1 crossfade-soft"
                      style={{
                        opacity: pendingDeleteId === trigger.id ? 0 : 1,
                        pointerEvents: pendingDeleteId === trigger.id ? 'none' : 'auto',
                        transition: 'opacity 160ms var(--ease-in-out, ease-in-out)',
                      }}
                    >
                      <button
                        onClick={() => setPendingDeleteId(trigger.id)}
                        aria-label={`Borrar el plan ${trigger.label}`}
                        className="pressable min-h-[44px] min-w-[44px] -mt-1 -mr-1 rounded-lg text-[#6B7A89] hover:text-[#F1F3F5] hover:bg-[#222B33] flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div
                      className="col-start-1 row-start-1 flex items-center gap-1 crossfade-soft"
                      style={{
                        opacity: pendingDeleteId === trigger.id ? 1 : 0,
                        pointerEvents: pendingDeleteId === trigger.id ? 'auto' : 'none',
                        transition: 'opacity 160ms var(--ease-in-out, ease-in-out)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => confirmDelete(trigger.id)}
                        className="pressable min-h-[36px] px-2 rounded-lg text-xs text-[#D6A68C] hover:bg-[#222B33]"
                      >
                        ¿Borrar este plan?
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="pressable min-h-[36px] px-2 rounded-lg text-xs text-[#94A3B2]"
                      >
                        No
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              {trigger.contextCue ? (
                <p className="mt-1 text-xs text-[#94A3B2]">{trigger.contextCue}</p>
              ) : null}

              <p className="mt-3.5 text-sm text-[#F1F3F5]/90 leading-relaxed">
                {trigger.immediateStep}
              </p>
            </div>

            <div className="pt-3.5 border-t border-[#222B33] flex items-center justify-between gap-3">
              <span className="text-xs text-[#94A3B2] tabular-nums">
                {Math.round(trigger.timerSeconds / 60)} min · {trigger.completedCount} victorias
              </span>
              <button
                onClick={() => onSelectTrigger(trigger)}
                className="pressable min-h-[40px] px-3.5 py-2 rounded-xl bg-[#2B4C5F]/70 hover:bg-[#2B4C5F] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Abrir</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
          );
        })}
      </section>

      {/* Empathetic Guilt-Free Check-in Card */}
      <section className="bg-[#2B4C5F]/20 rounded-2xl border border-[#2B4C5F]/45 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-[#F1F3F5]">
            ¿Fumaste? Regístralo sin culpa.
          </h3>
          <p className="mt-1 text-sm text-[#94A3B2]">
            Un cigarro no es una recaída. El registro sirve para ver el patrón.
          </p>
        </div>
        <button
          onClick={onOpenLapseLog}
          className="pressable min-h-[44px] px-5 py-2.5 rounded-xl bg-[#181E24] hover:bg-[#1E262D] border border-[#2C3742] text-sm font-medium text-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
        >
          Registrar cigarrillo
        </button>
      </section>
    </div>
  );
}
