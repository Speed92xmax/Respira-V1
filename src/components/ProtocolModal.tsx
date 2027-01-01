import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, ExternalLink, Pause, Play, RotateCcw, X } from 'lucide-react';
import { ASSETS, ResearchResponse, TriggerProtocol } from '../types';
import { formatTimer } from '../lib/defaults';

interface ProtocolModalProps {
  trigger: TriggerProtocol;
  onClose: () => void;
  onComplete: (trigger: TriggerProtocol) => void;
}

export function ProtocolModal({ trigger, onClose, onComplete }: ProtocolModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(trigger.timerSeconds || 180);
  const [running, setRunning] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidence, setEvidence] = useState<ResearchResponse | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

  useEffect(() => {
    setSecondsLeft(trigger.timerSeconds || 180);
    setRunning(false);
    setEvidence(null);
    setEvidenceError(null);
  }, [trigger]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const total = Math.max(1, trigger.timerSeconds || 180);
  const progress = (total - secondsLeft) / total;
  const heroImg = trigger.imageUrl || (trigger.label.toLowerCase().includes('work') ? ASSETS.walkCalm : undefined);

  const loadClinicalEvidence = async () => {
    setEvidenceLoading(true);
    setEvidenceError(null);
    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: `What evidence-based behavioral counter-routine helps someone resist smoking during "${trigger.label}"?`,
          focus: 'trigger',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not load grounded evidence.');
      }
      setEvidence(data as ResearchResponse);
    } catch (err) {
      setEvidenceError(err instanceof Error ? err.message : 'Unable to reach research service.');
    } finally {
      setEvidenceLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="protocol-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#181E24] rounded-t-3xl sm:rounded-2xl border border-[#262F38] overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Optional Serene Header Image for Work Stress */}
        {heroImg && !imgFailed ? (
          <div className="relative h-36 sm:h-40 shrink-0 bg-[#14191E]">
            <img
              src={heroImg}
              alt={trigger.label}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#181E24] via-[#181E24]/50 to-transparent"
              aria-hidden="true"
            />
            <button
              onClick={onClose}
              aria-label="Close protocol modal"
              className="absolute top-3 right-3 min-h-[40px] min-w-[40px] rounded-xl bg-[#12161A]/75 hover:bg-[#12161A] text-[#F1F3F5] flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between px-6 pt-5 pb-1 shrink-0">
            <span className="text-xs text-[#94A3B2]">Trigger rescue · {trigger.label}</span>
            <button
              onClick={onClose}
              aria-label="Close protocol modal"
              className="min-h-[40px] min-w-[40px] rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#222B33] flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        <div className="px-6 pb-6 pt-2 overflow-y-auto space-y-5">
          <div>
            {heroImg && !imgFailed ? (
              <p className="text-xs text-[#94A3B2] mb-1">Trigger rescue · {trigger.label}</p>
            ) : null}
            <h2
              id="protocol-modal-title"
              className="text-xl sm:text-2xl font-semibold text-[#F1F3F5] tracking-tight"
            >
              Your Pre-planned Counter-routine
            </h2>
            {trigger.contextCue ? (
              <p className="mt-1 text-xs text-[#94A3B2]">{trigger.contextCue}</p>
            ) : null}
          </div>

          {/* Prominent Action Card */}
          <div className="rounded-2xl bg-[#2B4C5F]/28 border border-[#2B4C5F]/55 p-5">
            <p className="text-base sm:text-[17px] font-medium text-[#F1F3F5] leading-relaxed">
              {trigger.immediateStep}
            </p>
          </div>

          {/* Integrated 3-Minute Execution Timer */}
          <div className="rounded-2xl bg-[#12161A] border border-[#262F38] p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#94A3B2]">Execution timer</p>
                <p className="font-mono text-3xl font-semibold text-[#F1F3F5] tabular-nums mt-0.5">
                  {formatTimer(secondsLeft)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (secondsLeft === 0) setSecondsLeft(total);
                    setRunning((r) => !r);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2B4C5F] hover:bg-[#355C73] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{running ? 'Pause' : secondsLeft === 0 ? 'Restart' : 'Start timer'}</span>
                </button>
                <button
                  onClick={() => {
                    setRunning(false);
                    setSecondsLeft(total);
                  }}
                  aria-label="Reset 3-minute timer"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1E262D] hover:bg-[#262F38] text-[#94A3B2] hover:text-[#F1F3F5] flex items-center justify-center transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="h-1.5 w-full rounded-full bg-[#222B33] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#4E8768] transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${progress})` }}
              />
            </div>
          </div>

          {/* Search-Grounded Clinical Evidence Section */}
          <div>
            {!evidence && !evidenceLoading ? (
              <button
                onClick={loadClinicalEvidence}
                className="text-xs text-[#94A3B2] hover:text-[#F1F3F5] inline-flex items-center gap-1.5 min-h-[36px] transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Why does this work? Check latest clinical evidence</span>
              </button>
            ) : null}

            {evidenceLoading ? (
              <p className="text-xs text-[#94A3B2] py-2">Searching current clinical evidence...</p>
            ) : null}

            {evidenceError ? (
              <p className="text-xs text-[#D6A68C] py-1">{evidenceError}</p>
            ) : null}

            {evidence ? (
              <div className="rounded-xl bg-[#12161A] border border-[#262F38] p-4 space-y-2.5">
                <p className="text-xs text-[#94A3B2]">Live grounded evidence</p>
                <p className="text-xs text-[#F1F3F5]/90 leading-relaxed whitespace-pre-line">
                  {evidence.answer}
                </p>
                {evidence.sources.length > 0 ? (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
                    {evidence.sources.slice(0, 3).map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-[#4E8768] hover:underline inline-flex items-center gap-1"
                      >
                        <span className="truncate max-w-[180px]">{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Primary Completion CTA */}
          <button
            onClick={() => onComplete(trigger)}
            className="w-full min-h-[52px] rounded-2xl bg-[#4E8768] hover:bg-[#5A9976] active:scale-[0.99] transition-all px-5 py-3.5 text-sm font-semibold text-[#F1F3F5] inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Completed (+1 Habit Win logged)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
