import { FormEvent, PointerEvent, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface PackEditModalProps {
  open: boolean;
  smoked: number;
  remaining: number;
  onClose: () => void;
  onInstantClose?: () => void;
  onSave: (smoked: number, remaining: number) => void;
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
    if (!enabled) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea, select')) return;
    const panel = panelRef.current;
    if (!panel) return;
    panel.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastT: event.timeStamp,
      velocity: 0,
      d: 0,
    };
    panel.style.transition = 'none';
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel || drag.pointerId !== event.pointerId) return;
    const d = Math.max(0, event.clientY - drag.startY);
    const dt = event.timeStamp - drag.lastT;
    if (dt > 0) drag.velocity = (event.clientY - drag.lastY) / dt;
    drag.lastY = event.clientY;
    drag.lastT = event.timeStamp;
    drag.d = d;
    panel.style.transform = `translateY(${d}px)`;
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (!panel) return;
    const shouldDismiss = drag.d > 80 || drag.velocity > 0.11;
    if (shouldDismiss) {
      onDismiss();
      return;
    }
    panel.style.transition = '';
    panel.style.transform = '';
  };

  useEffect(() => {
    if (enabled) return;
    const panel = panelRef.current;
    if (panel) clearDragStyle(panel);
    dragRef.current = null;
  }, [enabled]);

  return {
    panelRef,
    dragHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
    },
  };
}

export function PackEditModal({
  open,
  smoked,
  remaining,
  onClose,
  onInstantClose,
  onSave,
}: PackEditModalProps) {
  const [smokedValue, setSmokedValue] = useState(String(smoked));
  const [remainingValue, setRemainingValue] = useState(String(remaining));
  const [error, setError] = useState('');
  const entered = useEntered(open);
  const overlayState = entered ? 'open' : 'closed';
  const { panelRef, dragHandlers } = useSheetDrag(open, onClose);

  useEffect(() => {
    if (!open) return;
    setSmokedValue(String(smoked));
    setRemainingValue(String(remaining));
    setError('');
  }, [open, smoked, remaining]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') (onInstantClose ?? onClose)();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onInstantClose]);

  const previewSmoked = Math.max(0, Math.round(Number(smokedValue) || 0));
  const previewRemaining = Math.max(0, Math.round(Number(remainingValue) || 0));
  const previewSize = previewSmoked + previewRemaining;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextSmoked = Math.round(Number(smokedValue));
    const nextRemaining = Math.round(Number(remainingValue));
    if (!Number.isFinite(nextSmoked) || nextSmoked < 0 || nextSmoked > 80) {
      setError('Indica cuántos cigarros llevas de esta caja.');
      return;
    }
    if (!Number.isFinite(nextRemaining) || nextRemaining < 0 || nextRemaining > 80) {
      setError('Indica cuántos cigarros quedan en la caja.');
      return;
    }
    if (nextSmoked + nextRemaining < 1) {
      setError('La caja tiene que tener al menos un cigarro.');
      return;
    }
    onSave(nextSmoked, nextRemaining);
    onClose();
  };

  return (
    <div
      className="sheet-scrim fixed inset-0 z-50 bg-[#101418]/65 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-6"
      data-state={overlayState}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pack-edit-title"
      aria-hidden={!open}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        className="sheet-panel respira-sheet relative w-full max-w-md rounded-t-[28px] sm:rounded-[28px] px-[24px] pt-[24px] pb-[32px]"
        data-state={overlayState}
        onClick={(event) => event.stopPropagation()}
        {...dragHandlers}
      >
        <div aria-hidden="true" className="respira-ambient-glow pointer-events-none absolute inset-x-0 top-0 h-32 rounded-t-[28px]" />

        <form onSubmit={handleSubmit}>
          <header className="relative flex items-start justify-between gap-4">
            <div className="flex flex-col gap-[4px]">
              <p className="text-xs font-medium tracking-wide text-[#94A3B2] tabular-nums">
                Esta caja: {previewSize || '—'} cigarros
              </p>
              <h2 id="pack-edit-title" className="text-[22px] font-bold leading-tight tracking-tight text-white">
                Ajustar la caja
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#CBD5E1]">
                <X className="w-4 h-4" />
              </span>
            </button>
          </header>

          <p className="relative mt-[12px] text-[14px] leading-relaxed text-[#94A3B2]">
            Si la caja ya iba empezada, anota cuántos llevas y cuántos quedan.
          </p>

          <div className="relative mt-[24px] grid grid-cols-2 gap-[12px]">
            <div className="flex flex-col gap-[8px]">
              <label htmlFor="pack-smoked" className="text-[13px] font-medium text-[#94A3B2]">
                Ya fumados
              </label>
              <input
                id="pack-smoked"
                type="number"
                inputMode="numeric"
                min={0}
                max={80}
                value={smokedValue}
                onChange={(event) => setSmokedValue(event.target.value)}
                className="glass-input w-full min-h-[48px] rounded-2xl px-[16px] py-[14px] text-[15px] text-white font-mono tabular-nums"
              />
            </div>
            <div className="flex flex-col gap-[8px]">
              <label htmlFor="pack-remaining" className="text-[13px] font-medium text-[#94A3B2]">
                Quedan
              </label>
              <input
                id="pack-remaining"
                type="number"
                inputMode="numeric"
                min={0}
                max={80}
                value={remainingValue}
                onChange={(event) => setRemainingValue(event.target.value)}
                className="glass-input w-full min-h-[48px] rounded-2xl px-[16px] py-[14px] text-[15px] text-white font-mono tabular-nums"
              />
            </div>
          </div>

          {error ? <p className="relative mt-[12px] text-xs text-[#D6A68C]">{error}</p> : null}

          <button
            type="submit"
            className="sage-bevel-btn relative mt-[24px] w-full min-h-[48px] rounded-2xl px-[16px] py-[14px] text-center text-[15px] font-semibold text-white"
          >
            Guardar
          </button>
        </form>
      </div>
    </div>
  );
}
