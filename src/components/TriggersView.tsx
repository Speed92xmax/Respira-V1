import { FormEvent, useState } from 'react';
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

export function TriggersView({
  triggers,
  onSelectTrigger,
  onAddTrigger,
  onDeleteTrigger,
  onOpenLapseLog,
}: TriggersViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState('');
  const [immediateStep, setImmediateStep] = useState('');
  const [contextCue, setContextCue] = useState('');
  const [timerMinutes, setTimerMinutes] = useState(3);
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanLabel = label.trim();
    const cleanStep = immediateStep.trim();
    const cleanCue = contextCue.trim();

    if (cleanLabel.length < 1 || cleanLabel.length > LIMITS.TRIGGER_LABEL_MAX) {
      setError(`Trigger name must be 1 to ${LIMITS.TRIGGER_LABEL_MAX} characters.`);
      return;
    }
    if (cleanStep.length < LIMITS.IMMEDIATE_STEP_MIN || cleanStep.length > LIMITS.IMMEDIATE_STEP_MAX) {
      setError(`Counter-routine must be ${LIMITS.IMMEDIATE_STEP_MIN} to ${LIMITS.IMMEDIATE_STEP_MAX} characters.`);
      return;
    }

    const formattedStep = cleanStep.toLowerCase().startsWith('immediate step:')
      ? cleanStep
      : `Immediate step: ${cleanStep}`;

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

  return (
    <div className="space-y-6 pb-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F3F5]">
            If-Then Protocols
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B2]">
            Decide once while calm so your response feels automatic during a craving.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => setShowForm((s) => !s)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#4E8768] hover:bg-[#5A9976] text-xs sm:text-sm font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{showForm ? 'Close form' : 'New protocol'}</span>
          </button>
        </div>
      </section>

      {showForm ? (
        <form
          onSubmit={handleSubmit}
          className="bg-[#181E24] rounded-2xl border border-[#262F38] p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[#F1F3F5]">Create a counter-routine</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="trigger-label" className="block text-xs text-[#94A3B2] mb-1.5">
                Risky moment (If...)
              </label>
              <input
                id="trigger-label"
                type="text"
                maxLength={LIMITS.TRIGGER_LABEL_MAX}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., Driving home"
                className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm text-[#F1F3F5] placeholder:text-[#5F6E7D] outline-none"
              />
            </div>

            <div>
              <label htmlFor="trigger-timer" className="block text-xs text-[#94A3B2] mb-1.5">
                Timer duration (minutes)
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
              Immediate action (Then...)
            </label>
            <textarea
              id="trigger-step"
              rows={2}
              maxLength={LIMITS.IMMEDIATE_STEP_MAX}
              value={immediateStep}
              onChange={(e) => setImmediateStep(e.target.value)}
              placeholder="e.g., Chew a cinnamon toothpick and put on a calming playlist."
              className="w-full rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2.5 text-sm text-[#F1F3F5] placeholder:text-[#5F6E7D] resize-none outline-none"
            />
          </div>

          <div>
            <label htmlFor="trigger-cue" className="block text-xs text-[#94A3B2] mb-1.5">
              Context cue (optional)
            </label>
            <input
              id="trigger-cue"
              type="text"
              maxLength={LIMITS.CONTEXT_CUE_MAX}
              value={contextCue}
              onChange={(e) => setContextCue(e.target.value)}
              placeholder="e.g., First red light after leaving the office"
              className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm text-[#F1F3F5] placeholder:text-[#5F6E7D] outline-none"
            />
          </div>

          {error ? <p className="text-xs text-[#D6A68C]">{error}</p> : null}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[42px] px-4 rounded-xl bg-[#1E262D] hover:bg-[#262F38] text-xs font-medium text-[#94A3B2] hover:text-[#F1F3F5] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-xl bg-[#4E8768] hover:bg-[#5A9976] text-xs font-semibold text-[#F1F3F5] transition-colors"
            >
              Save protocol
            </button>
          </div>
        </form>
      ) : null}

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
        {triggers.map((trigger) => (
          <article
            key={trigger.id}
            className="bg-[#181E24] rounded-2xl border border-[#262F38] p-5 flex flex-col justify-between gap-5"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-semibold text-[#F1F3F5]">{trigger.label}</h2>
                {!DEFAULT_IDS.has(trigger.id) ? (
                  <button
                    onClick={() => onDeleteTrigger(trigger.id)}
                    aria-label={`Delete ${trigger.label} protocol`}
                    className="min-h-[36px] min-w-[36px] -mt-1 -mr-1 rounded-lg text-[#6B7A89] hover:text-[#F1F3F5] hover:bg-[#222B33] flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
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
                {Math.round(trigger.timerSeconds / 60)} min · {trigger.completedCount} wins
              </span>
              <button
                onClick={() => onSelectTrigger(trigger)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#2B4C5F]/70 hover:bg-[#2B4C5F] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </section>

      {/* Empathetic Guilt-Free Check-in Card */}
      <section className="bg-[#2B4C5F]/20 rounded-2xl border border-[#2B4C5F]/45 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-[#F1F3F5]">
            Had a slip? Let&apos;s log it without guilt.
          </h3>
          <p className="mt-1 text-sm text-[#94A3B2]">
            Your overall success rate stays active. Every check-in strengthens your next routine.
          </p>
        </div>
        <button
          onClick={onOpenLapseLog}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#181E24] hover:bg-[#1E262D] border border-[#2C3742] text-sm font-medium text-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
        >
          Open lapse check-in
        </button>
      </section>
    </div>
  );
}
