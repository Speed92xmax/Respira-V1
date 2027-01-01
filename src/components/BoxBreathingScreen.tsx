import { useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { ASSETS } from '../types';
import { playBreathCue } from '../lib/audio';

interface BoxBreathingScreenProps {
  onComplete: () => void;
  onExit: () => void;
}

const PHASES = [
  {
    key: 'inhale',
    label: 'INHALE THROUGH NOSE',
    coaching: 'Drop your shoulders and unclench your jaw',
    tone: 261.63, // C4 soft grounding tone
  },
  {
    key: 'hold',
    label: 'HOLD',
    coaching: 'Let the stillness settle behind your eyes',
    tone: 329.63, // E4
  },
  {
    key: 'exhale',
    label: 'EXHALE THROUGH MOUTH',
    coaching: 'Release the air slowly, like cooling warm tea',
    tone: 220.0, // A3
  },
  {
    key: 'rest',
    label: 'REST',
    coaching: 'Stay soft in the pause before the next cycle',
    tone: 196.0, // G3
  },
] as const;

const PHASE_DURATION_MS = 4000;
const TOTAL_CYCLES = 4;
const TOTAL_PHASES = TOTAL_CYCLES * 4;
const SQUARE_SIZE = 220;
const SQUARE_PADDING = 18;
const SQUARE_PERIMETER = SQUARE_SIZE * 4;

export function BoxBreathingScreen({ onComplete, onExit }: BoxBreathingScreenProps) {
  const [elapsedTotalMs, setElapsedTotalMs] = useState(0);
  const [isRunning, setIsRunning] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);

  const lastTickRef = useRef<number | null>(null);
  const prevPhaseIdxRef = useRef<number>(-1);

  useEffect(() => {
    if (!isRunning) {
      lastTickRef.current = null;
      return;
    }

    let frameId = 0;
    const totalSessionMs = TOTAL_PHASES * PHASE_DURATION_MS;

    const tick = (now: number) => {
      if (lastTickRef.current === null) {
        lastTickRef.current = now;
      }
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;

      setElapsedTotalMs((prev) => {
        const next = prev + delta;
        if (next >= totalSessionMs) {
          return totalSessionMs;
        }
        return next;
      });

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [isRunning]);

  const totalSessionMs = TOTAL_PHASES * PHASE_DURATION_MS;
  const clampedElapsed = Math.min(elapsedTotalMs, totalSessionMs - 1);
  const sessionDone = elapsedTotalMs >= totalSessionMs;

  const globalPhaseIndex = Math.floor(clampedElapsed / PHASE_DURATION_MS);
  const phaseIndex = globalPhaseIndex % 4;
  const currentCycle = Math.min(TOTAL_CYCLES, Math.floor(globalPhaseIndex / 4) + 1);
  const msInPhase = clampedElapsed % PHASE_DURATION_MS;
  const countdown = Math.max(1, 4 - Math.floor(msInPhase / 1000));

  // Progress along the full 4-edge square during the current cycle (0 -> 1)
  const cycleProgress = ((phaseIndex * PHASE_DURATION_MS) + msInPhase) / (PHASE_DURATION_MS * 4);
  const strokeOffset = SQUARE_PERIMETER * (1 - (sessionDone ? 1 : cycleProgress));

  // Corner marker coordinates traveling clockwise along the square perimeter
  const segmentFraction = msInPhase / PHASE_DURATION_MS;
  let dotX = SQUARE_PADDING;
  let dotY = SQUARE_PADDING;
  if (sessionDone) {
    dotX = SQUARE_PADDING;
    dotY = SQUARE_PADDING;
  } else if (phaseIndex === 0) {
    dotX = SQUARE_PADDING + segmentFraction * SQUARE_SIZE;
    dotY = SQUARE_PADDING;
  } else if (phaseIndex === 1) {
    dotX = SQUARE_PADDING + SQUARE_SIZE;
    dotY = SQUARE_PADDING + segmentFraction * SQUARE_SIZE;
  } else if (phaseIndex === 2) {
    dotX = SQUARE_PADDING + SQUARE_SIZE * (1 - segmentFraction);
    dotY = SQUARE_PADDING + SQUARE_SIZE;
  } else {
    dotX = SQUARE_PADDING;
    dotY = SQUARE_PADDING + SQUARE_SIZE * (1 - segmentFraction);
  }

  const activePhase = PHASES[phaseIndex];

  useEffect(() => {
    if (soundEnabled && isRunning && globalPhaseIndex !== prevPhaseIdxRef.current) {
      playBreathCue(PHASES[phaseIndex].tone);
    }
    prevPhaseIdxRef.current = globalPhaseIndex;
  }, [globalPhaseIndex, phaseIndex, soundEnabled, isRunning]);

  const handleRestart = () => {
    setElapsedTotalMs(0);
    prevPhaseIdxRef.current = -1;
    setIsRunning(true);
  };

  const viewSize = SQUARE_SIZE + SQUARE_PADDING * 2;
  const pathD = `M ${SQUARE_PADDING} ${SQUARE_PADDING} H ${SQUARE_PADDING + SQUARE_SIZE} V ${SQUARE_PADDING + SQUARE_SIZE} H ${SQUARE_PADDING} Z`;

  return (
    <div className="fixed inset-0 z-50 bg-[#12161A] text-[#F1F3F5] flex flex-col justify-between overflow-hidden">
      {/* Subtle Atmospheric Mist Backdrop */}
      {!bgFailed ? (
        <img
          src={ASSETS.mistBackdrop}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-[0.18] pointer-events-none"
        />
      ) : null}
      <div
        className="absolute inset-0 bg-gradient-to-b from-[#12161A]/85 via-[#12161A]/65 to-[#12161A]/95 pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Minimal Controls (zero nav bars) */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-8 pt-5 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Mute breathing chime' : 'Enable breathing chime'}
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#1E262D]/80 flex items-center justify-center transition-colors"
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
          <button
            onClick={() => setIsRunning((r) => !r)}
            aria-label={isRunning ? 'Pause breathing guide' : 'Resume breathing guide'}
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#1E262D]/80 flex items-center justify-center transition-colors"
          >
            {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          </button>
          <button
            onClick={handleRestart}
            aria-label="Restart breathing cycles"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#1E262D]/80 flex items-center justify-center transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <button
          onClick={onExit}
          aria-label="Exit breathing mode"
          className="min-h-[44px] min-w-[44px] rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#1E262D]/80 flex items-center justify-center transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Centerpiece Immersion Square */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6">
        <p
          className="text-xs sm:text-sm font-semibold tracking-[0.22em] text-[#4E8768] mb-8 text-center uppercase min-h-[20px]"
          aria-live="polite"
        >
          {sessionDone ? 'FOUR CYCLES COMPLETE' : activePhase.label}
        </p>

        <div className="relative flex items-center justify-center">
          <svg
            width={viewSize}
            height={viewSize}
            viewBox={`0 0 ${viewSize} ${viewSize}`}
            className="w-[240px] h-[240px] sm:w-[276px] sm:h-[276px]"
            aria-hidden="true"
          >
            {/* Subtle base thin-line square */}
            <path
              d={pathD}
              fill="rgba(24, 30, 36, 0.45)"
              stroke="rgba(148, 163, 178, 0.22)"
              strokeWidth="1.5"
            />
            {/* Animated progressive edge line */}
            <path
              d={pathD}
              fill="none"
              stroke="#4E8768"
              strokeWidth="2.5"
              strokeDasharray={SQUARE_PERIMETER}
              strokeDashoffset={strokeOffset}
              strokeLinecap="round"
            />
            {/* Crisp leading bead along the edge */}
            <circle cx={dotX} cy={dotY} r="4.5" fill="#F1F3F5" />
          </svg>

          {/* Bold Countdown Number Inside Square */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            {sessionDone ? (
              <Check className="w-16 h-16 text-[#4E8768]" strokeWidth={1.75} />
            ) : (
              <span className="font-mono text-7xl sm:text-8xl font-semibold text-[#F1F3F5] tabular-nums leading-none">
                {countdown}
              </span>
            )}
          </div>
        </div>

        {/* Cycle Subtitle & Micro-Coaching */}
        <div className="mt-8 text-center max-w-sm space-y-2">
          <p className="text-sm font-medium text-[#F1F3F5] tabular-nums">
            {sessionDone ? 'Cycle 4 of 4 finished' : `Cycle ${currentCycle} of ${TOTAL_CYCLES}`}
          </p>
          <p className="text-sm text-[#94A3B2] leading-relaxed min-h-[24px]">
            {sessionDone
              ? 'Notice how much quieter the urge feels right now.'
              : activePhase.coaching}
          </p>
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="relative z-10 px-6 pb-8 pt-4 flex justify-center">
        <button
          onClick={onComplete}
          className="soft-sage-glow w-full max-w-sm min-h-[54px] rounded-2xl bg-[#4E8768] hover:bg-[#5A9976] active:scale-[0.99] transition-all px-6 py-3.5 text-sm sm:text-base font-semibold text-[#F1F3F5] whitespace-nowrap"
        >
          Craving Defeated / I Feel Calm
        </button>
      </div>
    </div>
  );
}
