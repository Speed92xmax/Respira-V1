let sharedCtx: AudioContext | null = null;
let currentGuide: HTMLAudioElement | null = null;
let ambientBed: HTMLAudioElement | null = null;

const GUIDE_SRC = {
  inhale: '/breath/inhale.mp3',
  hold: '/breath/hold.mp3',
  exhale: '/breath/exhale.mp3',
  rest: '/breath/rest.mp3',
  done: '/breath/done.mp3',
} as const;

const GUIDE_FALLBACK = {
  inhale: 'Inhala por la nariz.',
  hold: 'Mantén suave.',
  exhale: 'Exhala despacio.',
  rest: 'Descansa.',
  done: 'Cuatro ciclos completos.',
} as const;

export type BreathGuideKey = keyof typeof GUIDE_SRC;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume();
  }
  return sharedCtx;
}

export function playBreathCue(frequency: number) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.02, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.75);
  } catch {
    // Audio cue is optional; ignore browser autoplay restrictions
  }
}

function speakFallback(key: BreathGuideKey) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  const utterance = new SpeechSynthesisUtterance(GUIDE_FALLBACK[key]);
  utterance.lang = 'es-ES';
  utterance.rate = 0.82;
  utterance.pitch = 0.86;
  utterance.volume = 0.9;
  const voices = window.speechSynthesis.getVoices();
  const spanish = voices.find((voice) => voice.lang.toLowerCase().startsWith('es'));
  if (spanish) utterance.voice = spanish;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

export function stopBreathGuide() {
  if (currentGuide) {
    currentGuide.pause();
    currentGuide.currentTime = 0;
    currentGuide = null;
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

export function stopBreathBed() {
  if (!ambientBed) return;
  ambientBed.pause();
}

export function startBreathBed() {
  try {
    if (!ambientBed) {
      ambientBed = new Audio('/breath/ambient.mp3');
      ambientBed.loop = true;
      ambientBed.preload = 'auto';
      ambientBed.volume = 0.045;
    }
    void ambientBed.play().catch(() => undefined);
  } catch {
    // Background bed is optional.
  }
}

export function stopBreathAudio() {
  stopBreathGuide();
  stopBreathBed();
}

export function playBreathGuide(key: BreathGuideKey) {
  stopBreathGuide();
  try {
    const audio = new Audio(GUIDE_SRC[key]);
    audio.preload = 'auto';
    audio.volume = 0.86;
    currentGuide = audio;
    void audio.play().catch(() => {
      if (currentGuide === audio) currentGuide = null;
      speakFallback(key);
    });
  } catch {
    speakFallback(key);
  }
}
