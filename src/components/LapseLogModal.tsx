import { useEffect, useState } from 'react';
import { Check, Wind, X } from 'lucide-react';
import { LapseTriggerOption, LIMITS } from '../types';

interface LapseLogModalProps {
  consistencyPct: number;
  onClose: () => void;
  onLogLapse: (trigger: LapseTriggerOption, note: string) => void;
  onStartBreathing: () => void;
}

const TRIGGER_OPTIONS: LapseTriggerOption[] = [
  'Estrés',
  'Alcohol',
  'Contexto social',
  'Piloto automático',
];

export function LapseLogModal({
  consistencyPct,
  onClose,
  onLogLapse,
  onStartBreathing,
}: LapseLogModalProps) {
  const [selectedTrigger, setSelectedTrigger] = useState<LapseTriggerOption | null>(null);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSave = () => {
    if (!selectedTrigger) return;
    onLogLapse(selectedTrigger, note.trim().slice(0, LIMITS.NOTE_MAX));
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lapse-log-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#181E24] rounded-t-3xl sm:rounded-2xl border border-[#262F38] p-6 space-y-5 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#94A3B2] mb-1 tabular-nums">
              Active consistency · {consistencyPct}% this month
            </p>
            <h2
              id="lapse-log-title"
              className="text-xl font-semibold text-[#F1F3F5] leading-snug [text-wrap:balance]"
            >
              {submitted
                ? 'Logged calmly. You are still moving forward.'
                : "Had a slip? Let's log it to strengthen your routine."}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close check-in"
            className="min-h-[40px] min-w-[40px] -mt-1 -mr-1 rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#222B33] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!submitted ? (
          <>
            {/* 2-Tap Selector Tags */}
            <div>
              <p className="text-xs text-[#94A3B2] mb-3">What triggered it?</p>
              <div className="grid grid-cols-2 gap-2.5">
                {TRIGGER_OPTIONS.map((option) => {
                  const active = selectedTrigger === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setSelectedTrigger(option)}
                      className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-colors text-left flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-[#2B4C5F]/65 border-[#4E8768] text-[#F1F3F5]'
                          : 'bg-[#12161A] border-[#262F38] text-[#94A3B2] hover:text-[#F1F3F5] hover:border-[#394654]'
                      }`}
                    >
                      <span className="truncate">{option}</span>
                      {active ? <Check className="w-4 h-4 text-[#4E8768] shrink-0" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Reflection Note */}
            <div>
              <label htmlFor="lapse-note" className="block text-xs text-[#94A3B2] mb-1.5">
                Quick context note (optional)
              </label>
              <textarea
                id="lapse-note"
                rows={2}
                maxLength={LIMITS.NOTE_MAX}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Right after a long afternoon call..."
                className="w-full rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2.5 text-sm text-[#F1F3F5] placeholder:text-[#5F6E7D] resize-none outline-none"
              />
            </div>

            {/* Behavioral Reassurance Note (Calm Petroleum Blue, Zero Red Warning!) */}
            <div className="rounded-xl bg-[#2B4C5F]/22 border border-[#2B4C5F]/45 p-4">
              <p className="text-xs sm:text-sm text-[#F1F3F5]/90 leading-relaxed">
                Your overall success rate remains active. A lapse is just data, not a failure.
              </p>
            </div>

            <button
              onClick={handleSave}
              disabled={!selectedTrigger}
              className="w-full min-h-[50px] rounded-2xl bg-[#4E8768] hover:bg-[#5A9976] disabled:bg-[#222B33] disabled:text-[#6B7A89] disabled:cursor-not-allowed transition-colors px-5 py-3 text-sm font-semibold text-[#F1F3F5]"
            >
              Log Check-in &amp; Keep Moving
            </button>
          </>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#2B4C5F]/22 border border-[#2B4C5F]/45 p-4">
              <p className="text-sm text-[#F1F3F5]/90 leading-relaxed">
                Your overall success rate remains active. We saved <span className="font-semibold text-[#F1F3F5]">{selectedTrigger}</span> so you can spot patterns without guilt.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                onClick={onStartBreathing}
                className="flex-1 min-h-[48px] rounded-xl bg-[#4E8768] hover:bg-[#5A9976] text-sm font-semibold text-[#F1F3F5] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Wind className="w-4 h-4" aria-hidden="true" />
                <span>Reset with breathing</span>
              </button>
              <button
                onClick={onClose}
                className="min-h-[48px] px-5 rounded-xl bg-[#1E262D] hover:bg-[#262F38] text-sm font-medium text-[#F1F3F5] transition-colors"
              >
                Back to Home
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
