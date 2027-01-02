import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { LIMITS, QuitPlan } from '../types';
import { useAppBackStack } from '../lib/useAppBackStack';
import {
  DEFAULT_QUIT_OFFSET_DAYS,
  MAX_RECOMMENDED_QUIT_DAYS,
  addDays,
  defaultQuitDate,
  daysBetween,
  localDateKey,
} from '../lib/plan';

interface OnboardingScreenProps {
  initialName: string;
  onComplete: (payload: {
    displayName: string;
    plan: Partial<QuitPlan>;
  }) => void;
}

function parseTime(value: string, fallbackHour: number, fallbackMinute: number) {
  const [h, m] = value.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) {
    return { hour: fallbackHour, minute: fallbackMinute };
  }
  return { hour: Math.max(0, Math.min(23, h)), minute: Math.max(0, Math.min(59, m)) };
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

const fieldClass =
  'glass-input w-full min-h-[48px] rounded-2xl px-[16px] py-[14px] text-[15px] text-white placeholder:text-[#64748B]';
const labelClass = 'text-[13px] font-medium text-[#94A3B2]';

export function OnboardingScreen({ initialName, onComplete }: OnboardingScreenProps) {
  const reducedMotion = usePrefersReducedMotion();
  const today = localDateKey(Date.now());
  const [step, setStep] = useState<1 | 2>(1);
  const [displayName, setDisplayName] = useState(initialName === 'Tú' ? '' : initialName);
  const [cigs, setCigs] = useState('15');
  const [packPrice, setPackPrice] = useState('5.50');
  const [cigsPerPack, setCigsPerPack] = useState('20');
  const [wake, setWake] = useState('08:00');
  const [sleep, setSleep] = useState('23:30');
  const [quitDate, setQuitDate] = useState(defaultQuitDate());
  const [error, setError] = useState('');
  const [errorShown, setErrorShown] = useState(false);
  const [stepEntered, setStepEntered] = useState(true);
  const [slideFromX, setSlideFromX] = useState(12);
  const skipStepEnterRef = useRef(true);

  const daysToQuit = useMemo(() => daysBetween(today, quitDate), [today, quitDate]);

  useAppBackStack(step === 2 ? 1 : 0, () => {
    setError('');
    setSlideFromX(-12);
    setStep(1);
  });

  useEffect(() => {
    if (!error) {
      setErrorShown(false);
      return;
    }
    setErrorShown(false);
    const rafId = window.requestAnimationFrame(() => setErrorShown(true));
    return () => window.cancelAnimationFrame(rafId);
  }, [error]);

  useEffect(() => {
    if (skipStepEnterRef.current) {
      skipStepEnterRef.current = false;
      return;
    }
    setStepEntered(false);
    const rafId = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setStepEntered(true));
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [step]);

  const goStep2 = (e: FormEvent) => {
    e.preventDefault();
    const baseline = Math.round(Number(cigs));
    const price = Number(packPrice);
    const perPack = Math.round(Number(cigsPerPack));
    if (baseline < 1 || baseline > LIMITS.CIGS_PER_DAY_MAX) {
      setError(`Indica entre 1 y ${LIMITS.CIGS_PER_DAY_MAX} cigarrillos al día.`);
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > LIMITS.PACK_PRICE_MAX) {
      setError('Indica un precio de cajetilla válido.');
      return;
    }
    if (perPack < 1 || perPack > 50) {
      setError('Indica cuántos cigarrillos trae la cajetilla.');
      return;
    }
    setError('');
    setSlideFromX(12);
    setStep(2);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (daysToQuit < 7) {
      setError('El día 0 debe estar al menos a 7 días, para poder bajar el cupo sin un salto brusco.');
      return;
    }
    const wakeParts = parseTime(wake, 8, 0);
    const sleepParts = parseTime(sleep, 23, 30);
    onComplete({
      displayName: displayName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Tú',
      plan: {
        baselineCigsPerDay: Math.round(Number(cigs)),
        packPrice: Number(packPrice),
        cigsPerPack: Math.round(Number(cigsPerPack)),
        wakeHour: wakeParts.hour,
        wakeMinute: wakeParts.minute,
        sleepHour: sleepParts.hour,
        sleepMinute: sleepParts.minute,
        quitDate,
      },
    });
  };

  const goBack = () => {
    setError('');
    setSlideFromX(-12);
    setStep(1);
  };

  const stepOffset = reducedMotion || stepEntered ? 0 : slideFromX;

  return (
    <div className="ambient-stage min-h-screen text-[#F1F3F5] flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div className="ambient-lights" aria-hidden="true">
        <span className="ambient-blob ambient-blob-sage" />
        <span className="ambient-blob ambient-blob-petroleum" />
        <span className="ambient-blob ambient-blob-floor" />
      </div>
      <form
        onSubmit={step === 1 ? goStep2 : handleSubmit}
        className="respira-sheet relative z-10 w-full max-w-md rounded-t-[28px] sm:rounded-[28px] px-[24px] pt-[24px] pb-[32px] max-h-[100dvh] sm:max-h-[92vh] overflow-y-auto"
      >
        <div aria-hidden="true" className="respira-ambient-glow pointer-events-none absolute inset-x-0 top-0 h-32 rounded-t-[28px]" />
        <div
          className="relative"
          style={{
            opacity: stepEntered ? 1 : 0,
            transform: reducedMotion ? undefined : `translateX(${stepOffset}px)`,
            transition: reducedMotion
              ? 'opacity 200ms var(--ease-out, ease-out)'
              : 'opacity 200ms var(--ease-out, ease-out), transform 200ms var(--ease-out, ease-out)',
          }}
        >
          <p className="text-xs font-medium tracking-wide text-[#94A3B2] tabular-nums">
            Plan hasta el día 0 · paso {step} de 2
          </p>
          <h1 className="mt-[4px] text-[22px] font-bold leading-tight tracking-tight text-white">
            {step === 1
              ? 'Respira te acompaña a bajar, no a fingir que ya lo dejaste'
              : 'Horario y día 0'}
          </h1>
          <p className="mt-[12px] text-[14px] leading-relaxed text-[#94A3B2]">
            {step === 1
              ? 'Primero tu consumo. Luego el horario y la fecha de corte. Un cigarro de más no borra el plan.'
              : 'Repartimos el cupo entre que te levantas y te acuestas. El día 0 es la fecha de corte.'}
          </p>
        </div>

        <div
          className="relative mt-[24px] flex flex-col gap-[12px]"
          style={{
            opacity: stepEntered ? 1 : 0,
            transform: reducedMotion ? undefined : `translateX(${stepOffset}px)`,
            transition: reducedMotion
              ? 'opacity 200ms var(--ease-out, ease-out)'
              : 'opacity 200ms var(--ease-out, ease-out), transform 200ms var(--ease-out, ease-out)',
          }}
        >
        {step === 1 ? (
          <>
            <div className="flex flex-col gap-[8px]">
              <label htmlFor="ob-name" className={labelClass}>
                Cómo te llamamos
              </label>
              <input
                id="ob-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={LIMITS.DISPLAY_NAME_MAX}
                className={fieldClass}
                placeholder="Tu nombre"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-[8px]">
                <label htmlFor="ob-cigs" className={labelClass}>
                  Cigarrillos al día
                </label>
                <input
                  id="ob-cigs"
                  type="number"
                  min={1}
                  max={LIMITS.CIGS_PER_DAY_MAX}
                  value={cigs}
                  onChange={(e) => setCigs(e.target.value)}
                  className={`${fieldClass} font-mono tabular-nums`}
                />
              </div>
              <div className="flex flex-col gap-[8px]">
                <label htmlFor="ob-pack" className={labelClass}>
                  Precio cajetilla ($)
                </label>
                <input
                  id="ob-pack"
                  type="number"
                  min={0.5}
                  step="0.05"
                  value={packPrice}
                  onChange={(e) => setPackPrice(e.target.value)}
                  className={`${fieldClass} font-mono tabular-nums`}
                />
              </div>
            </div>
            <div className="flex flex-col gap-[8px]">
              <label htmlFor="ob-per" className={labelClass}>
                Uds. / cajetilla
              </label>
              <input
                id="ob-per"
                type="number"
                min={1}
                max={50}
                value={cigsPerPack}
                onChange={(e) => setCigsPerPack(e.target.value)}
                className={`${fieldClass} font-mono tabular-nums`}
              />
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-[8px]">
                <label htmlFor="ob-wake" className={labelClass}>
                  Te levantas
                </label>
                <input id="ob-wake" type="time" value={wake} onChange={(e) => setWake(e.target.value)} className={fieldClass} />
              </div>
              <div className="flex flex-col gap-[8px]">
                <label htmlFor="ob-sleep" className={labelClass}>
                  Te acuestas
                </label>
                <input id="ob-sleep" type="time" value={sleep} onChange={(e) => setSleep(e.target.value)} className={fieldClass} />
              </div>
            </div>
            <div className="flex flex-col gap-[8px]">
              <label htmlFor="ob-quit" className={labelClass}>
                Día 0 (dejas de fumar)
              </label>
              <input
                id="ob-quit"
                type="date"
                min={addDays(today, 7)}
                value={quitDate}
                onChange={(e) => setQuitDate(e.target.value)}
                className={fieldClass}
              />
              <p className="mt-1.5 text-xs text-[#94A3B2]">
                Recomendado: unos {DEFAULT_QUIT_OFFSET_DAYS} días. Más de {MAX_RECOMMENDED_QUIT_DAYS}{' '}
                días aumenta el riesgo de aplazar el abandono.
                {daysToQuit > MAX_RECOMMENDED_QUIT_DAYS
                  ? ' Esta fecha es larga: puedes seguir, pero conviene no estirarla más.'
                  : ''}
              </p>
            </div>
            <p className="text-sm text-[#B7C3CE] leading-relaxed">
              Empiezas con 7 días de observación. Hay que anotar cada cigarrillo; el cupo saldrá de
              esa media.
            </p>
            <p className="text-sm text-[#94A3B2] leading-relaxed">
              Esta app no sustituye a tu médica o farmacia. Si fumas el primer cigarro antes de 30
              minutos al despertar, pregunta por terapia sustitutiva con nicotina: reduce el rebote
              cuando bajas el cupo.
            </p>
          </>
        )}
        </div>

        {error ? (
          <p
            className="text-xs text-[#D6A68C]"
            style={{
              opacity: errorShown ? 1 : 0,
              transition: 'opacity 160ms var(--ease-out, ease-out)',
            }}
          >
            {error}
          </p>
        ) : null}

        <div className="relative mt-[24px] flex flex-col gap-[12px]">
          <button
            type="submit"
            className="sage-bevel-btn w-full min-h-[48px] rounded-2xl px-[16px] py-[14px] text-center text-[15px] font-semibold text-white"
          >
            {step === 1 ? 'Continuar' : 'Empezar el plan'}
          </button>
          {step === 2 ? (
            <button
              type="button"
              onClick={goBack}
              className="min-h-[44px] px-[16px] py-[8px] text-[15px] font-medium text-[#8f9d77]"
            >
              Atrás
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
