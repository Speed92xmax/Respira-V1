import { FormEvent, PointerEvent, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { LIMITS, PlanPhase, UserProfile } from '../types';
import { formatMoney } from '../lib/plan';

interface RewardGoalModalProps {
  profile: UserProfile;
  computedSaved: number;
  phase: PlanPhase;
  open: boolean;
  onClose: () => void;
  onInstantClose?: () => void;
  onSave: (updates: {
    displayName: string;
    rewardTitle: string;
    rewardSaved: number;
    rewardGoal: number;
    dailySpendUsd: number;
    smokeFreeStartedAtMs: number;
  }) => void;
  onResetData: () => void;
}

function toLocalDateInput(ms: number) {
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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
  const panelRef = useRef<HTMLFormElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    lastT: number;
    velocity: number;
    d: number;
  } | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLFormElement>) => {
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

  const onPointerMove = (event: PointerEvent<HTMLFormElement>) => {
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

  const endDrag = (event: PointerEvent<HTMLFormElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel || event.pointerId !== drag.pointerId) return;
    const flickUp = drag.velocity < 0;
    const dismiss = !flickUp && (drag.d > 96 || drag.velocity > 0.11);
    dragRef.current = null;
    panel.style.transition = '';
    panel.style.transform = '';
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

export function RewardGoalModal({
  profile,
  computedSaved,
  phase,
  open,
  onClose,
  onInstantClose,
  onSave,
  onResetData,
}: RewardGoalModalProps) {
  const showStartDate = Boolean(profile.smokeFreeStartedAtMs) && (phase === 'quit' || phase === 'recover');
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [rewardTitle, setRewardTitle] = useState(profile.rewardTitle);
  const [rewardGoal, setRewardGoal] = useState(String(profile.rewardGoal));
  const [dailySpendUsd, setDailySpendUsd] = useState(String(profile.dailySpendUsd));
  const [startDate, setStartDate] = useState(
    profile.smokeFreeStartedAtMs ? toLocalDateInput(profile.smokeFreeStartedAtMs) : ''
  );
  const entered = useEntered(open);
  const overlayState = entered ? 'open' : 'closed';
  const { panelRef, dragHandlers } = useSheetDrag(open, onClose);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') (onInstantClose ?? onClose)();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onInstantClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Tú';
    const cleanReward =
      rewardTitle.trim().slice(0, LIMITS.REWARD_TITLE_MAX) || profile.rewardTitle;
    const parsedGoal = Math.max(1, Math.min(100000, Math.round(Number(rewardGoal) || 200)));
    const parsedSpend = Math.max(0, Math.min(500, Number(dailySpendUsd) || 0));

    const parsedDate = startDate ? new Date(`${startDate}T08:00:00`).getTime() : profile.smokeFreeStartedAtMs;
    const safeStart =
      showStartDate && Number.isFinite(parsedDate) && parsedDate > 0 && parsedDate <= Date.now()
        ? parsedDate
        : profile.smokeFreeStartedAtMs;

    onSave({
      displayName: cleanName,
      rewardTitle: cleanReward,
      rewardSaved: computedSaved,
      rewardGoal: parsedGoal,
      dailySpendUsd: parsedSpend,
      smokeFreeStartedAtMs: safeStart,
    });
    onClose();
  };

  return (
    <div
      className="sheet-scrim fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
      data-state={overlayState}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reward-modal-title"
      aria-hidden={!open}
      onClick={onClose}
    >
      <form
        ref={panelRef}
        onSubmit={handleSubmit}
        className="sheet-panel w-full max-w-md bg-[#181E24] rounded-t-3xl sm:rounded-2xl border border-[#262F38] p-6 space-y-4 max-h-[92vh] overflow-y-auto"
        data-state={overlayState}
        onClick={(e) => e.stopPropagation()}
        {...dragHandlers}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="reward-modal-title" className="text-lg font-semibold text-[#F1F3F5]">
            Meta y datos
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ajustes"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#222B33] flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label htmlFor="pref-name" className="block text-xs text-[#94A3B2] mb-1.5">
            Nombre
          </label>
          <input
            id="pref-name"
            type="text"
            maxLength={LIMITS.DISPLAY_NAME_MAX}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm text-[#F1F3F5] outline-none"
          />
        </div>

        <div>
          <label htmlFor="pref-reward" className="block text-xs text-[#94A3B2] mb-1.5">
            Recompensa de la hucha
          </label>
          <input
            id="pref-reward"
            type="text"
            maxLength={LIMITS.REWARD_TITLE_MAX}
            value={rewardTitle}
            onChange={(e) => setRewardTitle(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm text-[#F1F3F5] outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="block text-xs text-[#94A3B2] mb-1.5">Ahorrado hasta ahora ($)</p>
            <p className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] px-3.5 py-2 text-sm font-mono text-[#F1F3F5] tabular-nums flex items-center">
              {formatMoney(computedSaved)}
            </p>
          </div>
          <div>
            <label htmlFor="pref-goal" className="block text-xs text-[#94A3B2] mb-1.5">
              Precio de la meta ($)
            </label>
            <input
              id="pref-goal"
              type="number"
              min={1}
              max={100000}
              value={rewardGoal}
              onChange={(e) => setRewardGoal(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm font-mono text-[#F1F3F5] tabular-nums outline-none"
            />
          </div>
        </div>

        <div className={`grid gap-3 ${showStartDate ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <div>
            <label htmlFor="pref-spend" className="block text-xs text-[#94A3B2] mb-1.5">
              Gasto diario estimado ($)
            </label>
            <input
              id="pref-spend"
              type="number"
              min={0}
              max={500}
              step="1"
              value={dailySpendUsd}
              onChange={(e) => setDailySpendUsd(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm font-mono text-[#F1F3F5] tabular-nums outline-none"
            />
          </div>
          {showStartDate ? (
            <div>
              <label htmlFor="pref-start" className="block text-xs text-[#94A3B2] mb-1.5">
                Día 0
              </label>
              <input
                id="pref-start"
                type="date"
                max={toLocalDateInput(Date.now())}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3 py-2 text-sm text-[#F1F3F5] outline-none"
              />
            </div>
          ) : null}
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-[#1E262D] hover:bg-[#262F38] text-xs font-medium text-[#94A3B2] hover:text-[#F1F3F5] transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-[#4E8768] hover:bg-[#5A9976] text-xs font-semibold text-[#F1F3F5] transition-colors"
          >
            Guardar
          </button>
        </div>

        <div className="border-t border-[#262F38] pt-4">
          <p className="text-xs text-[#94A3B2] leading-relaxed">
            Borra el plan, los cigarros registrados y las notas. Vuelves al inicio para un seguimiento real.
          </p>
          <button
            type="button"
            onClick={onResetData}
            className="pressable mt-3 w-full min-h-[44px] rounded-xl border border-[#6B4A3A] bg-[#2A1C18] text-sm font-medium text-[#E7C2B0]"
          >
            Reiniciar datos
          </button>
        </div>
      </form>
    </div>
  );
}
