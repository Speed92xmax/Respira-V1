import { CSSProperties, useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { ASSETS } from '../types';
import { playBreathGuide, startBreathBed, stopBreathAudio, stopBreathBed, stopBreathGuide } from '../lib/audio';

interface BoxBreathingScreenProps {
  onComplete: () => void;
  onExit: () => void;
}

const PHASES = [
  {
    key: 'inhale',
    label: 'INHALA POR LA NARIZ',
    coaching: 'Baja los hombros y suelta la mandíbula',
  },
  {
    key: 'hold',
    label: 'MANTÉN',
    coaching: 'Deja que la quietud se asiente',
  },
  {
    key: 'exhale',
    label: 'EXHALA POR LA BOCA',
    coaching: 'Suelta el aire despacio',
  },
  {
    key: 'rest',
    label: 'DESCANSA',
    coaching: 'Quédate suave en la pausa',
  },
] as const;

const PHASE_DURATION_MS = 4000;
const TOTAL_CYCLES = 4;
const TOTAL_PHASES = TOTAL_CYCLES * 4;
const CYCLE_MS = PHASE_DURATION_MS * 4;
const CIRCLE_SIZE = 240;
const CIRCLE_PADDING = 16;
const CIRCLE_RADIUS = CIRCLE_SIZE / 2;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;
const BREATH_MIN_SCALE = 0.86;
const BREATH_MAX_SCALE = 1.08;
const ELAPSED_KEY = 'respira_breath_elapsed_v1';
const SOUND_KEY = 'respira_breath_sound_v1';

function readElapsed() {
  if (typeof sessionStorage === 'undefined') return 0;
  const n = Number(sessionStorage.getItem(ELAPSED_KEY));
  return Number.isFinite(n) && n > 0 ? n : 0;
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

function SoftSwapText({
  text,
  className,
  live,
}: {
  text: string;
  className?: string;
  live?: boolean;
}) {
  const reduced = usePrefersReducedMotion();
  const [from, setFrom] = useState(text);
  const [to, setTo] = useState(text);
  const [swapping, setSwapping] = useState(false);
  const shownRef = useRef(text);

  useEffect(() => {
    if (text === shownRef.current) return;

    if (reduced) {
      shownRef.current = text;
      setFrom(text);
      setTo(text);
      setSwapping(false);
      return;
    }

    const outgoing = shownRef.current;
    shownRef.current = text;
    setFrom(outgoing);
    setTo(text);
    setSwapping(false);

    let timeoutId = 0;
    const rafId = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setSwapping(true));
    });
    timeoutId = window.setTimeout(() => {
      setFrom(text);
      setSwapping(false);
    }, 200);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
    };
  }, [text, reduced]);

  const ease = 'var(--ease-in-out, ease-in-out)';
  const layerStyle = (visible: boolean, blurred: boolean): CSSProperties => ({
    gridArea: '1 / 1',
    margin: 0,
    opacity: visible ? 1 : 0,
    filter: reduced ? 'none' : blurred ? 'blur(2px)' : 'blur(0px)',
    transition: reduced ? 'none' : `opacity 200ms ${ease}, filter 200ms ${ease}`,
  });

  if (!swapping) {
    return (
      <p className={className} aria-live={live ? 'polite' : undefined}>
        {to}
      </p>
    );
  }

  return (
    <div className={`grid ${className ?? ''}`} aria-live={live ? 'polite' : undefined}>
      <p className="invisible pointer-events-none col-start-1 row-start-1 m-0" aria-hidden="true">
        {to}
      </p>
      <p className="col-start-1 row-start-1" style={layerStyle(false, true)} aria-hidden="true">
        {from}
      </p>
      <p className="col-start-1 row-start-1" style={layerStyle(true, false)}>
        {to}
      </p>
    </div>
  );
}

export function BoxBreathingScreen({ onComplete, onExit }: BoxBreathingScreenProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [elapsedTotalMs, setElapsedTotalMs] = useState(readElapsed);
  const [isRunning, setIsRunning] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(() => sessionStorage.getItem(SOUND_KEY) === '1');
  const [bgFailed, setBgFailed] = useState(false);
  const [entered, setEntered] = useState(false);
  const [checkIn, setCheckIn] = useState(false);

  const lastTickRef = useRef<number | null>(null);
  const prevPhaseIdxRef = useRef<number>(-1);
  const soundWasOnRef = useRef(false);
  const wasRunningRef = useRef(true);

  useEffect(() => {
    sessionStorage.setItem(ELAPSED_KEY, String(elapsedTotalMs));
  }, [elapsedTotalMs]);

  useEffect(() => {
    sessionStorage.setItem(SOUND_KEY, soundEnabled ? '1' : '0');
  }, [soundEnabled]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => setEntered(true));
    return () => window.cancelAnimationFrame(rafId);
  }, []);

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

  useEffect(() => {
    if (!sessionDone) {
      setCheckIn(false);
      return;
    }
    const rafId = window.requestAnimationFrame(() => setCheckIn(true));
    return () => window.cancelAnimationFrame(rafId);
  }, [sessionDone]);

  const cycleProgress = reducedMotion
    ? sessionDone
      ? 1
      : phaseIndex / 4
    : (phaseIndex * PHASE_DURATION_MS + msInPhase) / (PHASE_DURATION_MS * 4);
  const strokeOffset = CIRCLE_CIRCUMFERENCE * (1 - (sessionDone ? 1 : cycleProgress));
  const segmentFraction = msInPhase / PHASE_DURATION_MS;
  const breathScale = (() => {
    if (reducedMotion || sessionDone) return 1;
    if (phaseIndex === 0) return BREATH_MIN_SCALE + (BREATH_MAX_SCALE - BREATH_MIN_SCALE) * segmentFraction;
    if (phaseIndex === 1) return BREATH_MAX_SCALE;
    if (phaseIndex === 2) return BREATH_MAX_SCALE - (BREATH_MAX_SCALE - BREATH_MIN_SCALE) * segmentFraction;
    return BREATH_MIN_SCALE;
  })();
  const viewSize = CIRCLE_SIZE + CIRCLE_PADDING * 2;
  const circleCenter = viewSize / 2;
  const beadAngle = -Math.PI / 2 + (sessionDone ? 0 : cycleProgress) * Math.PI * 2;
  const dotX = circleCenter + CIRCLE_RADIUS * Math.cos(beadAngle);
  const dotY = circleCenter + CIRCLE_RADIUS * Math.sin(beadAngle);

  const activePhase = PHASES[phaseIndex];

  useEffect(() => {
    if (!soundEnabled) {
      stopBreathAudio();
      soundWasOnRef.current = false;
      wasRunningRef.current = isRunning;
      prevPhaseIdxRef.current = globalPhaseIndex;
      return;
    }
    if (isRunning || sessionDone) startBreathBed();
    else stopBreathBed();
    const justEnabled = !soundWasOnRef.current;
    const justResumed = isRunning && !wasRunningRef.current;
    soundWasOnRef.current = true;
    wasRunningRef.current = isRunning;
    if (sessionDone) {
      if (prevPhaseIdxRef.current !== TOTAL_PHASES) {
        playBreathGuide('done');
        prevPhaseIdxRef.current = TOTAL_PHASES;
      }
      return;
    }
    if (!isRunning) {
      stopBreathGuide();
      return;
    }
    if (justEnabled || justResumed || globalPhaseIndex !== prevPhaseIdxRef.current) {
      playBreathGuide(PHASES[phaseIndex].key);
      prevPhaseIdxRef.current = globalPhaseIndex;
    }
  }, [globalPhaseIndex, phaseIndex, soundEnabled, isRunning, sessionDone]);

  useEffect(() => () => stopBreathAudio(), []);

  const handleRestart = () => {
    setElapsedTotalMs(0);
    sessionStorage.removeItem(ELAPSED_KEY);
    prevPhaseIdxRef.current = -1;
    setIsRunning(true);
  };

  const finishedCycle = elapsedTotalMs >= CYCLE_MS;

  const finishWithWin = () => {
    sessionStorage.removeItem(ELAPSED_KEY);
    onComplete();
  };

  const phaseLabel = sessionDone ? 'CUATRO CICLOS COMPLETOS' : activePhase.label;
  const coaching = sessionDone
    ? 'Fíjate si las ganas se han vuelto un poco más silenciosas.'
    : activePhase.coaching;

  return (
    <div
      className="page-enter fixed inset-0 z-50 bg-[#12161A] text-[#F1F3F5] flex flex-col justify-between overflow-hidden"
      style={{
        opacity: entered ? 1 : 0,
        transition: 'opacity 200ms var(--ease-out, ease-out)',
      }}
    >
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

      <div className="relative z-10 pt-[max(16px,env(safe-area-inset-top))]" />

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6">
        <SoftSwapText
          text={phaseLabel}
          live
          className="text-xs sm:text-sm font-semibold tracking-[0.22em] text-[#4E8768] mb-8 text-center uppercase min-h-[20px]"
        />

        <div
          className="relative flex items-center justify-center"
          style={{
            transform: `scale(${breathScale})`,
            transition: reducedMotion ? 'none' : 'transform 80ms linear',
          }}
        >
          <svg
            width={viewSize}
            height={viewSize}
            viewBox={`0 0 ${viewSize} ${viewSize}`}
            className="w-[240px] h-[240px] sm:w-[276px] sm:h-[276px]"
            aria-hidden="true"
          >
            <circle
              cx={circleCenter}
              cy={circleCenter}
              r={CIRCLE_RADIUS}
              fill="rgba(24, 30, 36, 0.45)"
              stroke="rgba(148, 163, 178, 0.22)"
              strokeWidth="1.5"
            />
            <circle
              cx={circleCenter}
              cy={circleCenter}
              r={CIRCLE_RADIUS}
              fill="none"
              stroke="#4E8768"
              strokeWidth="2.5"
              strokeDasharray={CIRCLE_CIRCUMFERENCE}
              strokeDashoffset={strokeOffset}
              strokeLinecap="round"
              transform={`rotate(-90 ${circleCenter} ${circleCenter})`}
            />
            <circle cx={dotX} cy={dotY} r="4.5" fill="#F1F3F5" />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            {sessionDone ? (
              <Check
                className="w-16 h-16 text-[#4E8768]"
                strokeWidth={1.75}
                style={{
                  opacity: checkIn ? 1 : 0,
                  transform: reducedMotion ? undefined : checkIn ? 'scale(1)' : 'scale(0.97)',
                  transition: reducedMotion
                    ? 'opacity 200ms var(--ease-out, ease-out)'
                    : 'opacity 200ms var(--ease-out, ease-out), transform 200ms var(--ease-out, ease-out)',
                }}
              />
            ) : (
              <span className="font-mono text-7xl sm:text-8xl font-semibold text-[#F1F3F5] tabular-nums leading-none">
                {countdown}
              </span>
            )}
          </div>
        </div>

        <div className="mt-8 text-center max-w-sm space-y-2">
          <p className="text-xs text-[#A8D4B5]">4 ciclos · unos 4 minutos</p>
          <p className="text-sm font-medium text-[#F1F3F5] tabular-nums">
            {sessionDone ? 'Ciclo 4 de 4 terminado' : `Ciclo ${currentCycle} de ${TOTAL_CYCLES}`}
          </p>
          <SoftSwapText
            text={coaching}
            className="text-sm text-[#94A3B2] leading-relaxed min-h-[24px]"
          />
        </div>

        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            onClick={() => setSoundEnabled((s) => !s)}
            aria-pressed={soundEnabled}
            className="min-h-[44px] px-3 rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#1E262D]/80 inline-flex items-center gap-2 text-sm"
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" aria-hidden="true" /> : <VolumeX className="w-5 h-5" aria-hidden="true" />}
            Sonido
          </button>
          <button
            onClick={() => setIsRunning((r) => !r)}
            aria-label={isRunning ? 'Pausar la guía' : 'Seguir la guía'}
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#1E262D]/80 flex items-center justify-center transition-colors"
          >
            {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          </button>
          <button
            onClick={handleRestart}
            aria-label="Reiniciar los ciclos"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#1E262D]/80 flex items-center justify-center transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={onExit}
            aria-label="Salir de respirar"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#1E262D]/80 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="relative z-10 px-6 pb-8 pt-4 flex justify-center">
        {finishedCycle ? (
          <button
            onClick={finishWithWin}
            className="pressable soft-sage-glow w-full max-w-sm min-h-[54px] rounded-2xl bg-[#4E8768] hover:bg-[#5A9976] px-6 py-3.5 text-sm sm:text-base font-semibold text-[#12161A]"
          >
            Las ganas bajaron
          </button>
        ) : (
          <button
            onClick={onExit}
            className="w-full max-w-sm min-h-[54px] rounded-2xl bg-[#1E262D] border border-[#262F38] px-6 py-3.5 text-sm font-semibold"
          >
            Salir sin contar
          </button>
        )}
      </div>
    </div>
  );
}
