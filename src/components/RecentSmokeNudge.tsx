import { useEffect, useState } from 'react';

interface RecentSmokeNudgeProps {
  open: boolean;
  elapsedLabel: string;
  onYes: () => void;
  onNo: () => void;
}

function useEntered(open: boolean) {
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    setEntered(open);
  }, [open]);
  return open && entered;
}

export function RecentSmokeNudge({ open, elapsedLabel, onYes, onNo }: RecentSmokeNudgeProps) {
  const entered = useEntered(open);
  const overlayState = entered ? 'open' : 'closed';

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onNo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onNo]);

  return (
    <div
      className="sheet-scrim fixed inset-0 z-[60] bg-[#101418]/45 backdrop-blur-md flex items-center justify-center p-6"
      data-state={overlayState}
      role="dialog"
      aria-modal="true"
      aria-labelledby="recent-smoke-title"
      aria-hidden={!open}
      onClick={onNo}
    >
      <div
        className="sheet-panel respira-sheet relative w-full max-w-sm rounded-[28px] px-[24px] pt-[24px] pb-[24px]"
        data-state={overlayState}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="respira-ambient-glow pointer-events-none absolute inset-x-0 top-0 h-24 rounded-t-[28px]"
        />
        <h2 id="recent-smoke-title" className="relative m-0 text-[22px] font-bold leading-tight tracking-tight text-white">
          Oye, fumaste {elapsedLabel}
        </h2>
        <p className="relative mt-[12px] text-[15px] leading-relaxed text-[#D5DDE4]">
          ¿Prefieres respirar y esperar un poco?
        </p>
        <div className="relative mt-[24px] grid grid-cols-2 gap-[12px]">
          <button
            type="button"
            onClick={onNo}
            className="pressable min-h-[48px] rounded-2xl border border-[#3A4652] bg-[#1A2229] text-[15px] font-semibold text-[#F4F1EA]"
          >
            No
          </button>
          <button
            type="button"
            onClick={onYes}
            className="sage-bevel-btn min-h-[48px] rounded-2xl px-[16px] py-[14px] text-center text-[15px] font-semibold text-white"
          >
            Sí
          </button>
        </div>
      </div>
    </div>
  );
}
