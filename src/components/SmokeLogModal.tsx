import { FormEvent, PointerEvent, useEffect, useRef, useState } from 'react';
import { Wind, X } from 'lucide-react';
import { LIMITS, PlanPhase } from '../types';
import { formatClock } from '../lib/plan';

interface SmokeLogModalProps {
  phase: PlanPhase;
  step: 'wait' | 'context';
  open: boolean;
  nextAllowedAtMs: number | null;
  smokedToday: number;
  quota: number;
  contextOptions: [string, string, string];
  onClose: () => void;
  onInstantClose?: () => void;
  onLogAnyway: () => void;
  onSaveSelection: (payload: { option: string | null; note: string | null }) => void;
  onSkipContext: () => void;
  onStartBreathing: () => void;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function useEntered(open: boolean) {
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    setEntered(open);
  }, [open]);
  return open && entered;
}

function useSheetDrag(enabled: boolean, onDismiss: () => void) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    lastT: number;
    velocity: number;
    d: number;
  } | null>(null);

  const clearDragStyle = (panel: HTMLElement) => {
    panel.style.transition = '';
    panel.style.transform = '';
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!enabled || prefersReducedMotion()) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (dragRef.current) return;
    if ((event.target as HTMLElement).closest('button, a, input, textarea, select, label')) return;
    const panel = panelRef.current;
    if (!panel || panel.scrollTop > 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastT: performance.now(),
      velocity: 0,
      d: 0,
    };
    panel.setPointerCapture(event.pointerId);
    panel.style.transition = 'none';
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel || event.pointerId !== drag.pointerId) return;
    let d = event.clientY - drag.startY;
    if (d < 0) d *= 0.2;
    const now = performance.now();
    drag.velocity = (event.clientY - drag.lastY) / Math.max(1, now - drag.lastT);
    drag.lastY = event.clientY;
    drag.lastT = now;
    drag.d = d;
    panel.style.transform = `translateY(${d}px)`;
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel || event.pointerId !== drag.pointerId) return;
    const flickUp = drag.velocity < 0;
    const dismiss = !flickUp && (drag.d > 96 || drag.velocity > 0.11);
    dragRef.current = null;
    clearDragStyle(panel);
    try {
      panel.releasePointerCapture(event.pointerId);
    } catch {
      // Capture may already be released.
    }
    if (dismiss) onDismiss();
  };

  return {
    panelRef,
    dragHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  };
}

export function SmokeLogModal({
  phase,
  step,
  open,
  nextAllowedAtMs,
  smokedToday,
  quota,
  contextOptions,
  onClose,
  onInstantClose,
  onLogAnyway,
  onSaveSelection,
  onSkipContext,
  onStartBreathing,
}: SmokeLogModalProps) {
  const [note, setNote] = useState('');
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const entered = useEntered(open);
  const overlayState = entered ? 'open' : 'closed';
  const waiting = step === 'wait';
  const overQuota = quota >= 0 && smokedToday >= quota && phase !== 'observe';
  const { panelRef, dragHandlers } = useSheetDrag(open, onClose);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') (onInstantClose ?? onClose)();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onInstantClose]);

  useEffect(() => {
    if (!open) return;
    setNote('');
    setSelectedOption(null);
  }, [open]);

  const cleanNote = note.trim().slice(0, LIMITS.NOTE_MAX);
  const canSaveSelection = Boolean(selectedOption || cleanNote);

  const handleSaveSelection = (event: FormEvent) => {
    event.preventDefault();
    if (!canSaveSelection) return;
    onSaveSelection({
      option: selectedOption,
      note: cleanNote || null,
    });
  };

  return (
    <div
      className="sheet-scrim fixed inset-0 z-50 bg-[#101418]/65 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-6"
      data-state={overlayState}
      role="dialog"
      aria-modal="true"
      aria-labelledby="smoke-log-title"
      aria-hidden={!open}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        className="sheet-panel respira-sheet relative w-full max-w-md rounded-t-[28px] sm:rounded-[28px] px-[24px] pt-[24px] pb-[32px] max-h-[92vh] overflow-y-auto"
        data-state={overlayState}
        onClick={(e) => e.stopPropagation()}
        {...dragHandlers}
      >
        <div aria-hidden="true" className="respira-ambient-glow pointer-events-none absolute inset-x-0 top-0 h-32 rounded-t-[28px]" />

        <header className="relative flex items-start justify-between gap-4">
          <div className="flex flex-col gap-[4px]">
            <p className="text-xs font-medium tracking-wide text-[#94A3B2] tabular-nums">
              Hoy {smokedToday}
              {phase === 'observe' ? ' registrados' : ` / ${quota} del cupo`}
            </p>
            <h2 id="smoke-log-title" className="text-[22px] font-bold leading-tight tracking-tight text-white">
              {waiting
                ? phase === 'quit'
                  ? 'Registrar un desliz'
                  : 'Todavía no toca'
                : '¿Qué estaba pasando?'}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#CBD5E1]">
              <X className="w-4 h-4" />
            </span>
          </button>
        </header>

        <div className="relative">
          <div
            className={`crossfade-soft ${waiting ? '' : 'pointer-events-none absolute inset-x-0 top-0'}`}
            data-state={waiting ? 'open' : 'closed'}
            aria-hidden={!waiting}
          >
            <div className="relative mt-[12px] rounded-2xl bg-[#2B4C5F]/22 border border-[#2B4C5F]/45 px-[16px] py-[16px] space-y-2">
              <p className="text-[14px] leading-relaxed">
                {overQuota
                  ? 'Ya cubriste el cupo de hoy. Los cigarrillos no usados no se acumulan para esta noche.'
                  : nextAllowedAtMs
                    ? `El siguiente hueco es a las ${formatClock(nextAllowedAtMs)}. Esperar rompe el piloto automático.`
                    : 'Hoy el cupo es 0. Si fumas, queda como desliz, no como recaída.'}
              </p>
              <p className="text-xs text-[#94A3B2]">
                Un cigarro no anula el plan. Culparte sí aumenta el rebote.
              </p>
            </div>
            <div className="relative mt-[24px] flex flex-col gap-[12px]">
              <button
                onClick={onStartBreathing}
                className="sage-bevel-btn w-full min-h-[48px] rounded-2xl px-[16px] py-[14px] text-[15px] font-semibold text-white inline-flex items-center justify-center gap-2"
              >
                <Wind className="w-4 h-4" aria-hidden="true" />
                Esperar con respiración 4-4-4-4
              </button>
              <button
                onClick={onLogAnyway}
                className="glass-option-card w-full min-h-[48px] rounded-2xl px-[16px] py-[16px] text-[15px] font-medium text-[#F1F3F5]"
              >
                Fumé igual, registrarlo
              </button>
            </div>
          </div>

          <div
            className={`crossfade-soft ${waiting ? 'pointer-events-none absolute inset-x-0 top-0' : ''}`}
            data-state={waiting ? 'closed' : 'open'}
            aria-hidden={waiting}
          >
            <p className="relative mt-[12px] text-[14px] leading-relaxed text-[#94A3B2]">
              Elige qué estaba pasando, escribe otra razón o salta. El registro se guarda con Guardar selección. Cerrar no registra el cigarrillo.
            </p>
            <section aria-label="Razones frecuentes" className="relative mt-[24px] flex flex-col gap-[12px]">
              {contextOptions.map((option) => {
                const selected = selectedOption === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedOption(selected ? null : option)}
                    className={`glass-option-card w-full min-h-[48px] rounded-2xl px-[16px] py-[16px] text-left text-[15px] font-medium text-[#F1F3F5] ${
                      selected ? 'is-selected' : ''
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </section>
            <form onSubmit={handleSaveSelection} className="relative mt-[24px] flex flex-col gap-[12px]">
              <label htmlFor="smoke-other-reason" className="text-[13px] font-medium text-[#94A3B2]">
                Otra razón
              </label>
              <input
                id="smoke-other-reason"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={LIMITS.NOTE_MAX}
                className="glass-input w-full min-h-[48px] rounded-2xl px-[16px] py-[14px] text-[15px] text-white placeholder:text-[#64748B]"
                placeholder="Si no encaja ninguna, escríbela"
              />
              <button
                type="submit"
                disabled={!canSaveSelection}
                className="sage-bevel-btn mt-[4px] w-full min-h-[48px] rounded-2xl px-[16px] py-[14px] text-center text-[15px] font-semibold text-white"
              >
                Guardar selección
              </button>
            </form>
            <footer className="relative mt-[24px] flex justify-center">
              <button
                type="button"
                onClick={onSkipContext}
                className="min-h-[44px] px-[16px] py-[8px] text-[15px] font-medium text-[#8f9d77]"
              >
                Saltar
              </button>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
