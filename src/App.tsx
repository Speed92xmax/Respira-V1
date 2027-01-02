import { PointerEvent, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { BarChart3, CalendarDays, Home, Menu, Plus, Wind, X } from 'lucide-react';
import {
  ActivityLog,
  AppTab,
  LIMITS,
  QuitPlan,
  SavedInsight,
  TriggerProtocol,
  UserProfile,
} from './types';
import {
  DEFAULT_LOCAL_STORAGE_KEY,
  INITIAL_LOGS,
  INITIAL_PROFILE,
  INITIAL_SAVED_INSIGHTS,
  INITIAL_TRIGGERS,
  makeSafeId,
} from './lib/defaults';
import { auth, googleProvider } from './lib/firebase';
import {
  applySmoke,
  attachContextToLastEvent,
  clearPersistedAppData,
  createEmptyPlan,
  eventContextLabel,
  removeSmokeEvent,
  habitPortrait,
  loadPlan,
  NO_CONTEXT_TAG,
  optionsForTimestamp,
  resolvePhase,
  savePlan,
  observedAverage,
  daysBetween,
  localDateKey,
  observeDaysElapsed,
  startObserve,
  startReduce,
  totalSaved,
  openNewPack,
  remainingInPack,
  setPackCounts,
  smokedFromOpenPack,
  spentOnPacks,
  spentOnSmoked,
  smokedRecently,
  recentSmokeElapsedLabel,
} from './lib/plan';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeDashboard } from './components/HomeDashboard';
import { BoxBreathingScreen } from './components/BoxBreathingScreen';
import { ProtocolModal } from './components/ProtocolModal';
import { CalendarView } from './components/CalendarView';
import { InsightsView } from './components/InsightsView';
import { RewardGoalModal } from './components/RewardGoalModal';
import { OnboardingScreen } from './components/OnboardingScreen';
import { SmokeLogModal } from './components/SmokeLogModal';
import { PackEditModal } from './components/PackEditModal';
import { RecentSmokeNudge } from './components/RecentSmokeNudge';
import { SmokeLogDetail } from './components/SmokeLogDetail';
import { HabitPortrait } from './components/HabitPortrait';
import { canSmokeNow, nextAllowedAtMs, smokedToday, todayQuota } from './lib/plan';
import { useAppBackStack } from './lib/useAppBackStack';

interface PersistedState {
  profile: UserProfile;
  triggers: TriggerProtocol[];
  logs: ActivityLog[];
  savedInsights: SavedInsight[];
}

function loadLocalState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(DEFAULT_LOCAL_STORAGE_KEY);
    if (!raw) {
      return {
        profile: INITIAL_PROFILE,
        triggers: INITIAL_TRIGGERS,
        logs: INITIAL_LOGS,
        savedInsights: INITIAL_SAVED_INSIGHTS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      profile: parsed.profile ? { ...INITIAL_PROFILE, ...parsed.profile } : INITIAL_PROFILE,
      triggers: Array.isArray(parsed.triggers) && parsed.triggers.length > 0 ? parsed.triggers : INITIAL_TRIGGERS,
      logs: Array.isArray(parsed.logs) ? parsed.logs : INITIAL_LOGS,
      savedInsights: Array.isArray(parsed.savedInsights) ? parsed.savedInsights : INITIAL_SAVED_INSIGHTS,
    };
  } catch {
    return {
      profile: INITIAL_PROFILE,
      triggers: INITIAL_TRIGGERS,
      logs: INITIAL_LOGS,
      savedInsights: INITIAL_SAVED_INSIGHTS,
    };
  }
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

function waitForExitAnimations(root: HTMLElement | null, onDone: () => void) {
  if (!root) {
    onDone();
    return () => undefined;
  }
  const animations = root.getAnimations({ subtree: true });
  if (animations.length === 0) {
    onDone();
    return () => undefined;
  }
  let cancelled = false;
  void Promise.all(animations.map((animation) => animation.finished.catch(() => undefined))).then(() => {
    if (!cancelled) onDone();
  });
  return () => {
    cancelled = true;
  };
}

function useExitPresence(open: boolean, instant: boolean) {
  const [mounted, setMounted] = useState(open);
  const rootRef = useRef<HTMLDivElement | null>(null);

  if (open && !mounted) {
    setMounted(true);
  }

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (!mounted) return;
    if (instant) {
      setMounted(false);
      return;
    }
    return waitForExitAnimations(rootRef.current, () => setMounted(false));
  }, [open, mounted, instant]);

  return { mounted, rootRef };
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

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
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

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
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

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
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

function RespiraApp() {
  const initialLocal = loadLocalState();

  const [tab, setTab] = useState<AppTab>('home');
  const [profile, setProfile] = useState<UserProfile>(initialLocal.profile);
  const [triggers, setTriggers] = useState<TriggerProtocol[]>(initialLocal.triggers);
  const [logs, setLogs] = useState<ActivityLog[]>(initialLocal.logs);
  const [savedInsights, setSavedInsights] = useState<SavedInsight[]>(initialLocal.savedInsights);
  const [plan, setPlan] = useState<QuitPlan>(() => loadPlan());

  const [activeProtocol, setActiveProtocol] = useState<TriggerProtocol | null>(null);
  const [protocolView, setProtocolView] = useState<TriggerProtocol | null>(null);
  const [protocolInstant, setProtocolInstant] = useState(false);
  const [smokeModalStep, setSmokeModalStep] = useState<'closed' | 'wait' | 'context'>('closed');
  const [smokeStepView, setSmokeStepView] = useState<'wait' | 'context'>('context');
  const [smokeInstant, setSmokeInstant] = useState(false);
  const [pendingLogAtMs, setPendingLogAtMs] = useState<number | null>(null);
  const [showPortrait, setShowPortrait] = useState(false);
  const [portraitInstant, setPortraitInstant] = useState(false);
  const [showRewardModal, setShowRewardModal] = useState(false);
  const [rewardInstant, setRewardInstant] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetInstant, setResetInstant] = useState(false);
  const [showPackModal, setShowPackModal] = useState(false);
  const [packInstant, setPackInstant] = useState(false);
  const [showRecentNudge, setShowRecentNudge] = useState(false);
  const [recentNudgeInstant, setRecentNudgeInstant] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showLogDetail, setShowLogDetail] = useState(false);
  const [logDetailMounted, setLogDetailMounted] = useState(false);
  const [breathMounted, setBreathMounted] = useState(false);
  const [breathClosing, setBreathClosing] = useState(false);
  const smokeUndoRef = useRef<{ plan: QuitPlan; logs: ActivityLog[] } | null>(null);
  const logDetailRef = useRef<HTMLDivElement | null>(null);
  const breathExitTimer = useRef<number | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const smokeOpen = smokeModalStep !== 'closed';
  const protocolOpen = Boolean(activeProtocol);
  const menuPresence = useExitPresence(menuOpen, false);
  const smokePresence = useExitPresence(smokeOpen, smokeInstant);
  const protocolPresence = useExitPresence(protocolOpen, protocolInstant);
  const rewardPresence = useExitPresence(showRewardModal, rewardInstant);
  const resetPresence = useExitPresence(showResetConfirm, resetInstant);
  const packPresence = useExitPresence(showPackModal, packInstant);
  const recentNudgePresence = useExitPresence(showRecentNudge, recentNudgeInstant);
  const portraitPresence = useExitPresence(showPortrait, portraitInstant);
  const menuEntered = useEntered(menuOpen);
  const portraitEntered = useEntered(showPortrait);
  const portraitDrag = useSheetDrag(showPortrait, () => setShowPortrait(false));

  const showToast = (_message: string, _onUndo?: () => void) => undefined;

  useEffect(() => {
    if (smokeModalStep !== 'closed') setSmokeStepView(smokeModalStep);
  }, [smokeModalStep]);

  useEffect(() => {
    if (activeProtocol) setProtocolView(activeProtocol);
  }, [activeProtocol]);

  useEffect(() => {
    if (tab === 'breathwork') {
      if (breathExitTimer.current) window.clearTimeout(breathExitTimer.current);
      setBreathMounted(true);
      setBreathClosing(false);
    }
  }, [tab]);

  if (showLogDetail && !logDetailMounted) {
    setLogDetailMounted(true);
  }

  useEffect(() => {
    if (showLogDetail) {
      setLogDetailMounted(true);
      return;
    }
    if (!logDetailMounted) return;
    return waitForExitAnimations(logDetailRef.current, () => setLogDetailMounted(false));
  }, [showLogDetail, logDetailMounted]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const syncHidden = () => {
      document.documentElement.classList.toggle('is-hidden', document.hidden);
    };
    syncHidden();
    document.addEventListener('visibilitychange', syncHidden);
    return () => {
      document.removeEventListener('visibilitychange', syncHidden);
      document.documentElement.classList.remove('is-hidden');
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DEFAULT_LOCAL_STORAGE_KEY,
        JSON.stringify({ profile, triggers, logs, savedInsights })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [profile, triggers, logs, savedInsights]);

  useEffect(() => {
    savePlan(plan);
  }, [plan]);

  useEffect(() => {
    const phase = resolvePhase(plan, nowMs);
    if (phase === 'quit' && plan.phase !== 'quit' && plan.phase !== 'recover') {
      setPlan((prev) => ({ ...prev, phase: 'quit' }));
      setProfile((prev) => ({
        ...prev,
        smokeFreeStartedAtMs: prev.smokeFreeStartedAtMs || Date.now(),
      }));
      showToast('Día 0. El cupo pasa a 0. El timer empieza ahora.');
    }
    if (phase === 'quit' && plan.phase === 'recover' && plan.recoveryUntilMs && nowMs >= plan.recoveryUntilMs) {
      setPlan((prev) => ({ ...prev, phase: 'quit', recoveryUntilMs: null }));
      showToast('Vuelves a abstinencia. El día 0 histórico se mantiene.');
    }
    if ((phase === 'quit' || phase === 'recover') && !profile.smokeFreeStartedAtMs) {
      setProfile((prev) => ({ ...prev, smokeFreeStartedAtMs: Date.now() }));
    }
  }, [nowMs, plan, profile.smokeFreeStartedAtMs]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return unsub;
  }, []);

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Copia de seguridad conectada');
    } catch {
      showToast('Inicio de sesión cancelado. El progreso sigue en este dispositivo.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      showToast('Sesión cerrada. Modo local activo.');
    } catch {
      showToast('No se pudo cerrar la sesión.');
    }
  };

  const appendLog = (entry: ActivityLog) => {
    setLogs((prev) => [entry, ...prev]);
  };

  const handleOnboarding = (payload: {
    displayName: string;
    plan: Partial<QuitPlan>;
  }) => {
    const now = Date.now();
    setProfile((prev) => ({
      ...prev,
      displayName: payload.displayName,
      dailySpendUsd: Number(payload.plan.packPrice || prev.dailySpendUsd),
    }));
    setPlan((prev) => {
      const merged: QuitPlan = {
        ...prev,
        ...payload.plan,
        smokeEvents: [],
        lastCigaretteAtMs: null,
      };
      return startObserve(merged, now);
    });
    showToast('Modo observar: registra cada cigarrillo.');
  };

  const closePortrait = (instant = false) => {
    setPortraitInstant(instant);
    setShowPortrait(false);
  };

  const closeReward = (instant = false) => {
    setRewardInstant(instant);
    setShowRewardModal(false);
  };

  const closeResetConfirm = (instant = false) => {
    setResetInstant(instant);
    setShowResetConfirm(false);
  };

  const closePackModal = (instant = false) => {
    setPackInstant(instant);
    setShowPackModal(false);
  };

  const closeRecentNudge = (instant = false) => {
    setRecentNudgeInstant(instant);
    setShowRecentNudge(false);
  };

  const openResetConfirm = () => {
    closeReward(true);
    closeMenu();
    setResetInstant(false);
    setShowResetConfirm(true);
  };

  const resetAllData = () => {
    clearPersistedAppData();
    setProfile(INITIAL_PROFILE);
    setTriggers(INITIAL_TRIGGERS);
    setLogs(INITIAL_LOGS);
    setSavedInsights(INITIAL_SAVED_INSIGHTS);
    setPlan(createEmptyPlan());
    setTab('home');
    setShowLogDetail(false);
    setLogDetailMounted(false);
    setSmokeModalStep('closed');
    setPendingLogAtMs(null);
    setActiveProtocol(null);
    setShowPortrait(false);
    setShowRewardModal(false);
    setShowPackModal(false);
    setShowRecentNudge(false);
    setMenuOpen(false);
    smokeUndoRef.current = null;
    closeResetConfirm(true);
  };

  const closeProtocol = (instant = false) => {
    setProtocolInstant(instant);
    setActiveProtocol(null);
  };

  const closeMenu = () => setMenuOpen(false);

  const closeLogDetail = () => setShowLogDetail(false);

  const handleDeleteSmokeEvent = (eventId: string) => {
    const target = plan.smokeEvents.find((event) => event.id === eventId);
    if (!target) return;
    const nextPlan = removeSmokeEvent(plan, eventId);
    setPlan(nextPlan);
    setLogs((prev) => {
      const index = prev.findIndex(
        (entry) =>
          (entry.type === 'cigarette' || entry.type === 'lapse') && entry.createdAtMs === target.atMs
      );
      if (index < 0) return prev;
      return prev.filter((_, entryIndex) => entryIndex !== index);
    });
    setProfile((prev) => ({ ...prev, rewardSaved: totalSaved(nextPlan, Date.now()) }));
    smokeUndoRef.current = null;
  };

  const commitStartReduce = () => {
    const now = Date.now();
    setPlan((prev) => {
      const baseline = prev.phase === 'observe' && prev.smokeEvents.length > 0
        ? observedAverage(prev, now)
        : prev.baselineCigsPerDay;
      return startReduce(prev, now, baseline);
    });
    closePortrait();
    showToast('Reducción empezada. El cupo baja cada 3 días.');
  };

  const handleStartReduce = () => {
    if (resolvePhase(plan, Date.now()) === 'observe') {
      setPortraitInstant(false);
      setShowPortrait(true);
      return;
    }
    commitStartReduce();
  };

  const undoLastSmoke = () => {
    const snapshot = smokeUndoRef.current;
    if (!snapshot) return;
    setPlan(snapshot.plan);
    setLogs(snapshot.logs);
    setProfile((prev) => ({ ...prev, rewardSaved: totalSaved(snapshot.plan, Date.now()) }));
    smokeUndoRef.current = null;
    setSmokeInstant(false);
    setSmokeModalStep('closed');
    showToast('Registro deshecho.');
  };

  const openContextLog = (atMs = Date.now()) => {
    setPendingLogAtMs(atMs);
    setSmokeInstant(false);
    setSmokeModalStep('context');
    setRecentNudgeInstant(false);
    setShowRecentNudge(smokedRecently(plan, atMs));
  };

  const handleOpenSmokeLog = () => {
    const now = Date.now();
    const phaseNow = resolvePhase(plan, now);
    setSmokeInstant(false);
    if (phaseNow !== 'observe' && !canSmokeNow(plan, now)) {
      setSmokeModalStep('wait');
      return;
    }
    openContextLog(now);
  };

  const commitPendingLog = (payload: {
    contextOption?: string | null;
    contextNote?: string | null;
    skipped?: boolean;
  }) => {
    const now = pendingLogAtMs || Date.now();
    const previousPlan = plan;
    const previousLogs = logs;
    const phaseNow = resolvePhase(plan, now);
    const loggedPlan = applySmoke(plan, now, () => makeSafeId('cig'));
    const nextPlan = attachContextToLastEvent(loggedPlan, payload);
    const last = nextPlan.smokeEvents[nextPlan.smokeEvents.length - 1];
    const label = last ? eventContextLabel(last).slice(0, LIMITS.TRIGGER_TAG_MAX) : NO_CONTEXT_TAG;
    const nextLogs: ActivityLog[] = [
      {
        id: makeSafeId('cig'),
        type: phaseNow === 'quit' || phaseNow === 'recover' ? 'lapse' : 'cigarette',
        triggerTag: label,
        note:
          phaseNow === 'quit' || phaseNow === 'recover'
            ? 'Desliz registrado. Un cigarro no es una recaída.'
            : 'Cigarrillo registrado.',
        amountUsd: 0,
        createdAtMs: now,
      },
      ...logs,
    ];
    smokeUndoRef.current = { plan: previousPlan, logs: previousLogs };
    setPlan(nextPlan);
    setLogs(nextLogs);
    setProfile((prev) => ({ ...prev, rewardSaved: totalSaved(nextPlan, now) }));
    setPendingLogAtMs(null);
    setSmokeInstant(false);
    setSmokeModalStep('closed');
    closeRecentNudge(true);
    showToast(
      phaseNow === 'quit' || phaseNow === 'recover'
        ? 'Desliz anotado. Sigue el plan; no empieces de cero.'
        : 'Cigarrillo registrado.',
      undoLastSmoke
    );
  };

  const handleCloseSmokeModal = (instant = false) => {
    setPendingLogAtMs(null);
    setSmokeInstant(instant);
    setSmokeModalStep('closed');
    closeRecentNudge(true);
  };

  const goToTab = (next: AppTab) => {
    setTab(next);
    setShowLogDetail(false);
  };

  const requestBreathExit = (complete: boolean) => {
    if (breathClosing) return;
    setBreathClosing(true);
    if (complete) {
      const nextWins = profile.habitWins + 1;
      setProfile((prev) => ({ ...prev, habitWins: nextWins }));
      showToast('La ola bajó. +1 victoria de hábito.');
      appendLog({
        id: makeSafeId('breath'),
        type: 'breathwork_win',
        triggerTag: 'Respiración en caja',
        note: 'Completaste 4-4-4-4 y dejaste pasar el craving.',
        amountUsd: 0,
        createdAtMs: Date.now(),
      });
    }
    goToTab('home');
    breathExitTimer.current = window.setTimeout(() => {
      setBreathMounted(false);
      setBreathClosing(false);
    }, 160);
  };

  const navDepth =
    (tab !== 'home' ? 1 : 0) +
    (tab === 'home' && showLogDetail ? 1 : 0) +
    (menuOpen ? 1 : 0) +
    (showPortrait ? 1 : 0) +
    (showRewardModal ? 1 : 0) +
    (showResetConfirm ? 1 : 0) +
    (showPackModal ? 1 : 0) +
    (activeProtocol ? 1 : 0) +
    (smokeModalStep !== 'closed' ? 1 : 0) +
    (showRecentNudge ? 1 : 0);

  const closeTopLayer = () => {
    if (showRecentNudge) {
      closeRecentNudge();
      return;
    }
    if (smokeModalStep !== 'closed') {
      handleCloseSmokeModal();
      return;
    }
    if (activeProtocol) {
      closeProtocol();
      return;
    }
    if (showResetConfirm) {
      closeResetConfirm();
      return;
    }
    if (showPackModal) {
      closePackModal();
      return;
    }
    if (showRewardModal) {
      closeReward();
      return;
    }
    if (showPortrait) {
      closePortrait();
      return;
    }
    if (menuOpen) {
      closeMenu();
      return;
    }
    if (showLogDetail) {
      closeLogDetail();
      return;
    }
    if (tab === 'breathwork' || breathMounted) {
      requestBreathExit(false);
      return;
    }
    if (tab !== 'home') {
      goToTab('home');
    }
  };

  useAppBackStack(navDepth, closeTopLayer, plan.phase !== 'onboarding');

  const handleProtocolComplete = (trigger: TriggerProtocol) => {
    const nextWins = profile.habitWins + 1;
    const nextCount = trigger.completedCount + 1;
    setProfile((prev) => ({ ...prev, habitWins: nextWins }));
    setTriggers((prev) =>
      prev.map((t) => (t.id === trigger.id ? { ...t, completedCount: nextCount } : t))
    );
    closeProtocol();
    showToast(`${trigger.label}: rutina completada.`);
    appendLog({
      id: makeSafeId('proto'),
      type: 'protocol_win',
      triggerTag: trigger.label,
      note: 'Seguiste el plan Si-Entonces.',
      amountUsd: 0,
      createdAtMs: Date.now(),
    });
  };

  const handleSaveSettings = (updates: {
    displayName: string;
    rewardTitle: string;
    rewardSaved: number;
    rewardGoal: number;
    dailySpendUsd: number;
    smokeFreeStartedAtMs: number;
  }) => {
    setProfile((prev) => ({ ...prev, ...updates }));
    showToast('Ajustes guardados.');
  };

  const handleAddTrigger = (
    label: string,
    immediateStep: string,
    contextCue: string,
    timerSeconds: number
  ) => {
    setTriggers((prev) => [
      ...prev,
      {
        id: makeSafeId('trig'),
        label,
        immediateStep,
        contextCue,
        timerSeconds,
        completedCount: 0,
      },
    ]);
    showToast(`Protocolo añadido: ${label}.`);
  };

  const handleDeleteTrigger = (id: string) => {
    setTriggers((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSaveInsight = (insightQuery: string, data: { answer: string; sources: SavedInsight['sources'] }) => {
    setSavedInsights((prev) => [
      {
        id: makeSafeId('note'),
        query: insightQuery,
        summary: data.answer,
        sources: data.sources,
        createdAtMs: Date.now(),
      },
      ...prev,
    ]);
    showToast('Nota guardada.');
  };

  const navItems: { id: AppTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Inicio', icon: Home },
    { id: 'breathwork', label: 'Respirar', icon: Wind },
    { id: 'calendar', label: 'Calendario', icon: CalendarDays },
    { id: 'insights', label: 'Ideas', icon: BarChart3 },
  ];

  if (plan.phase === 'onboarding') {
    return <OnboardingScreen initialName={profile.displayName} onComplete={handleOnboarding} />;
  }

  if (tab === 'breathwork' || breathMounted) {
    return (
      <div
        className="page-enter"
        data-state={breathClosing ? 'closed' : 'open'}
        style={{
          opacity: breathClosing ? 0 : 1,
          transition: 'opacity 160ms var(--ease-out, ease-out)',
        }}
      >
        <BoxBreathingScreen
          onComplete={() => requestBreathExit(true)}
          onExit={() => requestBreathExit(false)}
        />
      </div>
    );
  }

  const phase = resolvePhase(plan, nowMs);
  const phaseChip =
    phase === 'quit'
      ? 'Día 0'
      : phase === 'recover'
        ? 'Recuperar · 48 h'
        : phase === 'observe'
          ? `Observar · día ${Math.min(plan.observeDays, observeDaysElapsed(plan, nowMs) + 1)} de ${plan.observeDays}`
          : `Reducir · día ${daysBetween(localDateKey(plan.reduceStartedAtMs || nowMs), localDateKey(nowMs)) + 1}`;

  const logLabel = phase === 'quit' || phase === 'recover' ? 'Registrar un desliz' : 'Acabo de fumar';
  const menuState = menuEntered ? 'open' : 'closed';
  const portraitState = portraitEntered ? 'open' : 'closed';

  return (
    <div className="page-enter ambient-stage min-h-screen text-[#F1F3F5] flex flex-col">
      <div className="ambient-lights" aria-hidden="true">
        <span className="ambient-blob ambient-blob-sage" />
        <span className="ambient-blob ambient-blob-petroleum" />
        <span className="ambient-blob ambient-blob-floor" />
      </div>
      <header className="hidden md:block sticky top-0 z-30 bg-[#101418]/55 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button onClick={() => goToTab('home')} className="text-lg font-semibold tracking-tight inline-flex items-center gap-3">
            <img
              src="/icon-192.png"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 rounded-full object-cover opacity-80"
            />
            Respira
            <span className="text-xs font-medium text-[#A8D4B5]">{phaseChip}</span>
          </button>
          <nav className="flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => goToTab(item.id)}
                  className={`pb-0.5 border-b ${
                    active ? 'text-[#F1F3F5] border-[#4E8768]' : 'text-[#94A3B2] border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
          <button
            onClick={handleOpenSmokeLog}
            className="pressable min-h-[40px] px-4 py-2 rounded-xl bg-[#4E8768] text-xs font-semibold text-[#12161A]"
          >
            {logLabel}
          </button>
        </div>
      </header>

      <header className="md:hidden sticky top-0 z-30 px-5 pt-[max(8px,env(safe-area-inset-top))] pb-2 bg-[#101418]/45 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3 min-h-[48px]">
          <span className="inline-flex items-center gap-2">
            <img
              src="/icon-192.png"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 rounded-full object-cover opacity-80"
            />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#8f9d77]">Respira</span>
          </span>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center"
            aria-label="Abrir menú"
          >
            <span className="w-8 h-8 rounded-full bg-[#262a2f] border border-white/10 inline-flex items-center justify-center text-[#8f9d77]">
              <Menu className="w-[18px] h-[18px]" aria-hidden="true" />
            </span>
          </button>
        </div>
      </header>

      {menuPresence.mounted ? (
        <div ref={menuPresence.rootRef} className="md:hidden fixed inset-0 z-50" data-state={menuState}>
          <button
            type="button"
            className="menu-scrim absolute inset-0 bg-black/60"
            data-state={menuState}
            aria-label="Cerrar menú"
            onClick={closeMenu}
          />
          <aside
            className="menu-panel absolute inset-y-0 right-0 w-[min(20rem,86vw)] bg-[#14191E]/88 backdrop-blur-xl border-l border-white/10 p-4 pt-[max(16px,env(safe-area-inset-top))] flex flex-col gap-2"
            data-state={menuState}
          >
            <div className="flex items-center justify-between mb-2">
              <p className="text-[15px] font-semibold">Menú</p>
              <button
                type="button"
                onClick={closeMenu}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center"
                aria-label="Cerrar menú"
              >
                <X className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    goToTab(item.id);
                    closeMenu();
                  }}
                  className={`min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-[14px] ${
                    active ? 'bg-[#4E8768]/15 text-[#F4F1EA]' : 'text-[#D5DDE4]'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setRewardInstant(false);
                setShowRewardModal(true);
                closeMenu();
              }}
              className="min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-[14px] text-[#D5DDE4]"
            >
              Meta y ajustes
            </button>
            <button
              type="button"
              onClick={openResetConfirm}
              className="min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-[14px] text-[#E7C2B0]"
            >
              Reiniciar datos
            </button>
          </aside>
        </div>
      ) : null}

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-2 sm:pt-8 pb-32 md:pb-10">
        {tab === 'home' && logDetailMounted ? (
          <div
            ref={logDetailRef}
            className="page-detail"
            data-state={showLogDetail ? 'open' : 'closed'}
          >
            <SmokeLogDetail
              events={plan.smokeEvents}
              purchases={plan.packPurchases}
              packSpend={spentOnPacks(plan)}
              smokedSpend={spentOnSmoked(plan)}
              nowMs={nowMs}
              onBack={closeLogDetail}
              onDelete={handleDeleteSmokeEvent}
            />
          </div>
        ) : null}

        {tab === 'home' && !logDetailMounted ? (
          <HomeDashboard
            profile={{ ...profile, rewardSaved: totalSaved(plan, nowMs) }}
            plan={plan}
            triggers={triggers}
            logs={logs}
            onStartBreathing={() => goToTab('breathwork')}
            onSelectTrigger={(trigger) => {
              setProtocolInstant(false);
              setActiveProtocol(trigger);
            }}
            onStartReduce={handleStartReduce}
            onEditReward={() => {
              setRewardInstant(false);
              setShowRewardModal(true);
            }}
            onOpenLogDetail={() => setShowLogDetail(true)}
            onBuyPack={() => setPlan((prev) => openNewPack(prev, Date.now()))}
            onEditPack={() => {
              setPackInstant(false);
              setShowPackModal(true);
            }}
          />
        ) : null}

        {tab === 'calendar' ? <CalendarView plan={plan} nowMs={nowMs} /> : null}

        {tab === 'insights' ? (
          <InsightsView
            profile={{ ...profile, rewardSaved: totalSaved(plan, nowMs) }}
            logs={logs}
            savedInsights={savedInsights}
            user={user}
            authLoading={authLoading}
            phase={phase}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onSaveInsight={(q, d) => handleSaveInsight(q, d)}
            onDeleteInsight={(id) => setSavedInsights((prev) => prev.filter((i) => i.id !== id))}
            onEditSettings={() => {
              setRewardInstant(false);
              setShowRewardModal(true);
            }}
            onOpenLapseLog={handleOpenSmokeLog}
            smokeEvents={plan.smokeEvents}
          />
        ) : null}
      </main>

      <nav
        aria-label="Navegación principal"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 px-[16px] pointer-events-none"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <div className="health-tabbar pointer-events-auto mx-auto grid h-[64px] max-w-md grid-cols-5 items-center rounded-full px-[6px]">
          {navItems.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => goToTab(item.id)}
                className={`mx-[2px] flex min-h-[48px] flex-col items-center justify-center gap-[3px] rounded-full ${
                  active ? 'health-tab-active text-[#8f9d77]' : 'text-[#94A3B2]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={handleOpenSmokeLog}
              aria-label={logLabel}
              className="tactile-switch flex h-11 w-11 items-center justify-center rounded-full"
            >
              <Plus className="w-[18px] h-[18px] text-[#0d1811]" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
          {navItems.slice(2).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => goToTab(item.id)}
                className={`mx-[2px] flex min-h-[48px] flex-col items-center justify-center gap-[3px] rounded-full ${
                  active ? 'health-tab-active text-[#8f9d77]' : 'text-[#94A3B2]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {protocolPresence.mounted && protocolView ? (
        <div ref={protocolPresence.rootRef}>
          <ProtocolModal
            trigger={protocolView}
            open={protocolOpen}
            onClose={() => closeProtocol()}
            onInstantClose={() => closeProtocol(true)}
            onComplete={(t) => handleProtocolComplete(t)}
          />
        </div>
      ) : null}

      {recentNudgePresence.mounted ? (
        <div ref={recentNudgePresence.rootRef}>
          <RecentSmokeNudge
            open={showRecentNudge}
            elapsedLabel={
              plan.lastCigaretteAtMs
                ? recentSmokeElapsedLabel(plan.lastCigaretteAtMs, pendingLogAtMs || Date.now())
                : 'hace un momento'
            }
            onNo={() => closeRecentNudge()}
            onYes={() => {
              closeRecentNudge(true);
              handleCloseSmokeModal(true);
              goToTab('breathwork');
            }}
          />
        </div>
      ) : null}

      {smokePresence.mounted ? (
        <div ref={smokePresence.rootRef}>
          <SmokeLogModal
            phase={phase}
            step={smokeStepView}
            open={smokeOpen}
            nextAllowedAtMs={nextAllowedAtMs(plan, Date.now())}
            smokedToday={smokedToday(plan, Date.now())}
            quota={todayQuota(plan, Date.now())}
            contextOptions={optionsForTimestamp(pendingLogAtMs || Date.now())}
            onClose={() => {
              if (showRecentNudge) {
                closeRecentNudge();
                return;
              }
              handleCloseSmokeModal();
            }}
            onInstantClose={() => {
              if (showRecentNudge) {
                closeRecentNudge(true);
                return;
              }
              handleCloseSmokeModal(true);
            }}
            onLogAnyway={() => openContextLog()}
            onSaveSelection={({ option, note }) =>
              commitPendingLog({ contextOption: option, contextNote: note })
            }
            onSkipContext={() => commitPendingLog({ skipped: true })}
            onStartBreathing={() => {
              handleCloseSmokeModal();
              goToTab('breathwork');
            }}
          />
        </div>
      ) : null}

      {portraitPresence.mounted ? (
        <div
          ref={portraitPresence.rootRef}
          className="sheet-scrim fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
          data-state={portraitState}
          role="dialog"
          aria-modal="true"
          aria-labelledby="portrait-title"
          aria-hidden={!showPortrait}
          onClick={() => closePortrait()}
        >
          <div
            ref={portraitDrag.panelRef}
            className="sheet-panel w-full max-w-md bg-[#181E24] rounded-t-3xl sm:rounded-2xl border border-[#262F38] p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            data-state={portraitState}
            onClick={(e) => e.stopPropagation()}
            {...portraitDrag.dragHandlers}
          >
            <h2 id="portrait-title" className="text-xl font-semibold leading-snug">
              Lo que vimos estos días
            </h2>
            <p className="text-sm text-[#94A3B2] leading-relaxed">
              La reducción parte de tu media observada, no de la cifra del primer día.
            </p>
            <HabitPortrait {...habitPortrait(plan, Date.now())} />
            <button
              type="button"
              onClick={commitStartReduce}
              className="pressable w-full min-h-[50px] rounded-2xl bg-[#4E8768] hover:bg-[#5A9976] text-sm font-semibold text-[#12161A]"
            >
              Empezar reducción · media {observedAverage(plan, Date.now())}/día
            </button>
            <button
              type="button"
              onClick={() => closePortrait()}
              className="pressable w-full min-h-[44px] rounded-xl text-sm text-[#A8D4B5]"
            >
              Seguir observando
            </button>
          </div>
        </div>
      ) : null}

      {packPresence.mounted ? (
        <div ref={packPresence.rootRef}>
          <PackEditModal
            open={showPackModal}
            smoked={smokedFromOpenPack(plan)}
            remaining={remainingInPack(plan)}
            onClose={() => closePackModal()}
            onInstantClose={() => closePackModal(true)}
            onSave={(smoked, remaining) => setPlan((prev) => setPackCounts(prev, smoked, remaining))}
          />
        </div>
      ) : null}

      {rewardPresence.mounted ? (
        <div ref={rewardPresence.rootRef}>
          <RewardGoalModal
            profile={profile}
            computedSaved={totalSaved(plan, nowMs)}
            phase={phase}
            open={showRewardModal}
            onClose={() => closeReward()}
            onInstantClose={() => closeReward(true)}
            onSave={handleSaveSettings}
            onResetData={openResetConfirm}
          />
        </div>
      ) : null}

      {resetPresence.mounted ? (
        <div
          ref={resetPresence.rootRef}
          className="sheet-scrim fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
          data-state={showResetConfirm ? 'open' : 'closed'}
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-data-title"
          onClick={() => closeResetConfirm()}
        >
          <div
            className="sheet-panel w-full max-w-md bg-[#181E24] rounded-t-3xl sm:rounded-2xl border border-[#262F38] p-6 space-y-4"
            data-state={showResetConfirm ? 'open' : 'closed'}
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="reset-data-title" className="text-lg font-semibold text-[#F1F3F5]">
              ¿Reiniciar todos los datos?
            </h2>
            <p className="text-sm text-[#94A3B2] leading-relaxed">
              Se borra el plan, los cigarros, las notas y los planes. Vuelves al inicio. Esta acción no se puede deshacer.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={resetAllData}
                className="pressable w-full min-h-[48px] rounded-2xl bg-[#8A4B3A] text-sm font-semibold text-[#F4F1EA]"
              >
                Sí, reiniciar
              </button>
              <button
                type="button"
                onClick={() => closeResetConfirm()}
                className="pressable w-full min-h-[44px] rounded-xl text-sm text-[#A8D4B5]"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : null}

    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RespiraApp />
    </ErrorBoundary>
  );
}
