/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { BarChart3, Home, ShieldAlert, Wind } from 'lucide-react';
import {
  ActivityLog,
  AppTab,
  LapseTriggerOption,
  LIMITS,
  ResearchResponse,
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
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeDashboard } from './components/HomeDashboard';
import { BoxBreathingScreen } from './components/BoxBreathingScreen';
import { ProtocolModal } from './components/ProtocolModal';
import { LapseLogModal } from './components/LapseLogModal';
import { TriggersView } from './components/TriggersView';
import { InsightsView } from './components/InsightsView';
import { RewardGoalModal } from './components/RewardGoalModal';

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

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function RespiraApp() {
  const initialLocal = loadLocalState();

  const [tab, setTab] = useState<AppTab>('home');
  const [profile, setProfile] = useState<UserProfile>(initialLocal.profile);
  const [triggers, setTriggers] = useState<TriggerProtocol[]>(initialLocal.triggers);
  const [logs, setLogs] = useState<ActivityLog[]>(initialLocal.logs);
  const [savedInsights, setSavedInsights] = useState<SavedInsight[]>(initialLocal.savedInsights);

  const [activeProtocol, setActiveProtocol] = useState<TriggerProtocol | null>(null);
  const [showLapseModal, setShowLapseModal] = useState(false);
  const [showRewardModal, setShowRewardModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Persist local guest state cleanly whenever signed out
  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(
        DEFAULT_LOCAL_STORAGE_KEY,
        JSON.stringify({ profile, triggers, logs, savedInsights })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [user, profile, triggers, logs, savedInsights]);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load authenticated user's cloud data from Firestore
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    let cancelled = false;

    const loadCloudData = async () => {
      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);

        if (!snap.exists()) {
          const displayName = (user.displayName?.split(' ')[0] || 'Friend').slice(0, LIMITS.DISPLAY_NAME_MAX);
          const seedProfile: UserProfile = {
            ...profile,
            userId: uid,
            displayName,
          };

          const batch = writeBatch(db);
          batch.set(userRef, {
            userId: uid,
            displayName: seedProfile.displayName,
            consistencyPct: seedProfile.consistencyPct,
            smokeFreeStartedAtMs: seedProfile.smokeFreeStartedAtMs,
            habitWins: seedProfile.habitWins,
            dailySpendUsd: seedProfile.dailySpendUsd,
            rewardTitle: seedProfile.rewardTitle,
            rewardSaved: seedProfile.rewardSaved,
            rewardGoal: seedProfile.rewardGoal,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          for (const t of INITIAL_TRIGGERS) {
            batch.set(doc(db, 'users', uid, 'triggers', t.id), {
              userId: uid,
              label: t.label,
              immediateStep: t.immediateStep,
              contextCue: t.contextCue,
              timerSeconds: t.timerSeconds,
              completedCount: t.completedCount,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          await batch.commit();
          if (!cancelled) {
            setProfile(seedProfile);
            setTriggers(INITIAL_TRIGGERS);
          }
          return;
        }

        const data = snap.data();
        if (!cancelled) {
          setProfile({
            userId: uid,
            displayName: String(data.displayName || 'Friend'),
            consistencyPct: Number(data.consistencyPct ?? 94),
            smokeFreeStartedAtMs: Number(data.smokeFreeStartedAtMs ?? INITIAL_PROFILE.smokeFreeStartedAtMs),
            habitWins: Number(data.habitWins ?? 0),
            dailySpendUsd: Number(data.dailySpendUsd ?? 12),
            rewardTitle: String(data.rewardTitle || INITIAL_PROFILE.rewardTitle),
            rewardSaved: Number(data.rewardSaved ?? 0),
            rewardGoal: Number(data.rewardGoal ?? 200),
          });
        }

        const [triggersSnap, logsSnap, insightsSnap] = await Promise.all([
          getDocs(
            query(collection(db, 'users', uid, 'triggers'), where('userId', '==', uid), limit(30))
          ),
          getDocs(
            query(
              collection(db, 'users', uid, 'logs'),
              where('userId', '==', uid),
              orderBy('createdAt', 'desc'),
              limit(40)
            )
          ),
          getDocs(
            query(
              collection(db, 'users', uid, 'savedInsights'),
              where('userId', '==', uid),
              orderBy('createdAt', 'desc'),
              limit(20)
            )
          ),
        ]);

        if (!cancelled) {
          if (!triggersSnap.empty) {
            setTriggers(
              triggersSnap.docs.map((d) => {
                const td = d.data();
                return {
                  id: d.id,
                  label: String(td.label || 'Trigger'),
                  immediateStep: String(td.immediateStep || ''),
                  contextCue: String(td.contextCue || ''),
                  timerSeconds: Number(td.timerSeconds || 180),
                  completedCount: Number(td.completedCount || 0),
                };
              })
            );
          }
          setLogs(
            logsSnap.docs.map((d) => {
              const ld = d.data();
              return {
                id: d.id,
                type: ld.type as ActivityLog['type'],
                triggerTag: String(ld.triggerTag || ''),
                note: String(ld.note || ''),
                amountUsd: Number(ld.amountUsd || 0),
                createdAtMs: toMs(ld.createdAt),
              };
            })
          );
          setSavedInsights(
            insightsSnap.docs.map((d) => {
              const idata = d.data();
              return {
                id: d.id,
                query: String(idata.query || ''),
                summary: String(idata.summary || ''),
                sources: Array.isArray(idata.sources) ? idata.sources : [],
                createdAtMs: toMs(idata.createdAt),
              };
            })
          );
        }
      } catch (err) {
        console.warn('Cloud sync warning:', err);
        if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }
      }
    };

    void loadCloudData();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Connected to private cloud sync');
    } catch (err) {
      console.warn('Sign-in cancelled or failed:', err);
      showToast('Sign-in was cancelled. Progress stays saved locally.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      showToast('Signed out. Local mode active.');
    } catch (err) {
      console.warn('Sign-out error:', err);
    }
  };

  // Actions
  const appendLog = async (entry: ActivityLog) => {
    setLogs((prev) => [entry, ...prev]);
    if (!user) return;
    const path = `users/${user.uid}/logs/${entry.id}`;
    try {
      await setDoc(doc(db, path), {
        userId: user.uid,
        type: entry.type,
        triggerTag: entry.triggerTag.slice(0, LIMITS.TRIGGER_TAG_MAX),
        note: entry.note.slice(0, LIMITS.NOTE_MAX),
        amountUsd: entry.amountUsd,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleBreathworkComplete = async () => {
    const nextWins = profile.habitWins + 1;
    const nextConsistency = Math.min(100, profile.consistencyPct);
    setProfile((prev) => ({
      ...prev,
      habitWins: nextWins,
      consistencyPct: nextConsistency,
    }));
    setTab('home');
    showToast('Craving wave passed. +1 Habit Win logged.');

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          habitWins: nextWins,
          consistencyPct: nextConsistency,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }

    await appendLog({
      id: makeSafeId('breath'),
      type: 'breathwork_win',
      triggerTag: 'Box Breathing',
      note: 'Completed mindful 4-4-4-4 session and returned to calm.',
      amountUsd: 0,
      createdAtMs: Date.now(),
    });
  };

  const handleProtocolComplete = async (trigger: TriggerProtocol) => {
    const nextWins = profile.habitWins + 1;
    const nextCount = trigger.completedCount + 1;
    setProfile((prev) => ({ ...prev, habitWins: nextWins }));
    setTriggers((prev) =>
      prev.map((t) => (t.id === trigger.id ? { ...t, completedCount: nextCount } : t))
    );
    setActiveProtocol(null);
    showToast(`${trigger.label} counter-routine completed (+1 Habit Win).`);

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          habitWins: nextWins,
          consistencyPct: profile.consistencyPct,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', user.uid, 'triggers', trigger.id), {
          completedCount: nextCount,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/triggers/${trigger.id}`);
      }
    }

    await appendLog({
      id: makeSafeId('proto'),
      type: 'protocol_win',
      triggerTag: trigger.label,
      note: 'Followed pre-planned If-Then counter-routine.',
      amountUsd: 0,
      createdAtMs: Date.now(),
    });
  };

  const handleLogLapse = async (trigger: LapseTriggerOption, note: string) => {
    // Non-punitive: never resets smoke-free timer or crashes consistency to 0
    await appendLog({
      id: makeSafeId('lapse'),
      type: 'lapse',
      triggerTag: trigger,
      note: note || 'Logged calmly as pattern data.',
      amountUsd: 0,
      createdAtMs: Date.now(),
    });
  };

  const handleDepositReward = async (amountUsd: number) => {
    const nextSaved = Math.min(100000, profile.rewardSaved + amountUsd);
    setProfile((prev) => ({ ...prev, rewardSaved: nextSaved }));
    showToast(`+$${amountUsd} added to ${profile.rewardTitle}.`);

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          rewardTitle: profile.rewardTitle,
          rewardSaved: nextSaved,
          rewardGoal: profile.rewardGoal,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }

    await appendLog({
      id: makeSafeId('save'),
      type: 'reward_deposit',
      triggerTag: 'Dopamine Vault',
      note: `Moved $${amountUsd} toward ${profile.rewardTitle}.`,
      amountUsd,
      createdAtMs: Date.now(),
    });
  };

  const handleSaveSettings = async (updates: {
    displayName: string;
    rewardTitle: string;
    rewardSaved: number;
    rewardGoal: number;
    dailySpendUsd: number;
    smokeFreeStartedAtMs: number;
  }) => {
    setProfile((prev) => ({ ...prev, ...updates }));
    showToast('Settings updated.');

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: updates.displayName,
          smokeFreeStartedAtMs: updates.smokeFreeStartedAtMs,
          dailySpendUsd: updates.dailySpendUsd,
          rewardTitle: updates.rewardTitle,
          rewardSaved: updates.rewardSaved,
          rewardGoal: updates.rewardGoal,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  };

  const handleAddTrigger = async (
    label: string,
    immediateStep: string,
    contextCue: string,
    timerSeconds: number
  ) => {
    const newTrigger: TriggerProtocol = {
      id: makeSafeId('trig'),
      label,
      immediateStep,
      contextCue,
      timerSeconds,
      completedCount: 0,
    };
    setTriggers((prev) => [...prev, newTrigger]);
    showToast(`Added protocol for ${label}.`);

    if (user) {
      const path = `users/${user.uid}/triggers/${newTrigger.id}`;
      try {
        await setDoc(doc(db, path), {
          userId: user.uid,
          label: newTrigger.label,
          immediateStep: newTrigger.immediateStep,
          contextCue: newTrigger.contextCue,
          timerSeconds: newTrigger.timerSeconds,
          completedCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleDeleteTrigger = async (id: string) => {
    setTriggers((prev) => prev.filter((t) => t.id !== id));
    if (user) {
      const path = `users/${user.uid}/triggers/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  };

  const handleSaveInsight = async (insightQuery: string, data: ResearchResponse) => {
    const cleanSources = data.sources.slice(0, LIMITS.MAX_SOURCES).map((s) => ({
      title: s.title.slice(0, 140),
      url: s.url.slice(0, 500),
    }));
    const entry: SavedInsight = {
      id: makeSafeId('note'),
      query: insightQuery.slice(0, LIMITS.QUERY_MAX),
      summary: data.answer.slice(0, LIMITS.SUMMARY_MAX),
      sources: cleanSources,
      createdAtMs: Date.now(),
    };
    setSavedInsights((prev) => [entry, ...prev]);
    showToast('Saved research note.');

    if (user) {
      const path = `users/${user.uid}/savedInsights/${entry.id}`;
      try {
        await setDoc(doc(db, path), {
          userId: user.uid,
          query: entry.query,
          summary: entry.summary,
          sources: entry.sources,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleDeleteInsight = async (id: string) => {
    setSavedInsights((prev) => prev.filter((i) => i.id !== id));
    if (user) {
      const path = `users/${user.uid}/savedInsights/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  };

  const navItems: { id: AppTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'breathwork', label: 'Breathwork', icon: Wind },
    { id: 'triggers', label: 'Triggers', icon: ShieldAlert },
    { id: 'insights', label: 'Insights', icon: BarChart3 },
  ];

  // Full-screen immersion mode for Box Breathing (no chrome or nav bars)
  if (tab === 'breathwork') {
    return (
      <BoxBreathingScreen
        onComplete={() => void handleBreathworkComplete()}
        onExit={() => setTab('home')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#12161A] text-[#F1F3F5] flex flex-col">
      {/* Desktop Top Bar (3-zone contract) */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#12161A]/90 backdrop-blur-md border-b border-[#222B33]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => setTab('home')}
            className="text-lg font-semibold tracking-tight text-[#F1F3F5] whitespace-nowrap shrink-0"
          >
            Respira
          </button>

          <nav className="flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
                    active
                      ? 'text-[#F1F3F5] border-[#4E8768]'
                      : 'text-[#94A3B2] hover:text-[#F1F3F5] border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={() => setTab('breathwork')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#4E8768] hover:bg-[#5A9976] text-xs font-semibold text-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
          >
            Breathe now
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-24 md:pb-10">
        {/* Mobile minimal brand row */}
        <div className="md:hidden flex items-center justify-between mb-4">
          <span className="text-base font-semibold tracking-tight text-[#F1F3F5]">Respira</span>
          <button
            onClick={() => setShowLapseModal(true)}
            className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#94A3B2] hover:text-[#F1F3F5] transition-colors whitespace-nowrap"
          >
            Log slip
          </button>
        </div>

        {tab === 'home' ? (
          <HomeDashboard
            profile={profile}
            triggers={triggers}
            logs={logs}
            onStartBreathing={() => setTab('breathwork')}
            onSelectTrigger={(trigger) => setActiveProtocol(trigger)}
            onOpenLapseLog={() => setShowLapseModal(true)}
            onDepositReward={(amount) => void handleDepositReward(amount)}
            onEditReward={() => setShowRewardModal(true)}
          />
        ) : null}

        {tab === 'triggers' ? (
          <TriggersView
            triggers={triggers}
            onSelectTrigger={(trigger) => setActiveProtocol(trigger)}
            onAddTrigger={(l, s, c, t) => void handleAddTrigger(l, s, c, t)}
            onDeleteTrigger={(id) => void handleDeleteTrigger(id)}
            onOpenLapseLog={() => setShowLapseModal(true)}
          />
        ) : null}

        {tab === 'insights' ? (
          <InsightsView
            profile={profile}
            logs={logs}
            savedInsights={savedInsights}
            user={user}
            authLoading={authLoading}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onSaveInsight={(q, d) => void handleSaveInsight(q, d)}
            onDeleteInsight={(id) => void handleDeleteInsight(id)}
            onEditSettings={() => setShowRewardModal(true)}
            onOpenLapseLog={() => setShowLapseModal(true)}
          />
        ) : null}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (<= 64px height) */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#14191E]/95 backdrop-blur-md border-t border-[#222B33]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-4 items-center h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#4E8768]' : 'text-[#94A3B2] hover:text-[#F1F3F5]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                <span className="text-[11px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {activeProtocol ? (
        <ProtocolModal
          trigger={activeProtocol}
          onClose={() => setActiveProtocol(null)}
          onComplete={(t) => void handleProtocolComplete(t)}
        />
      ) : null}

      {showLapseModal ? (
        <LapseLogModal
          consistencyPct={profile.consistencyPct}
          onClose={() => setShowLapseModal(false)}
          onLogLapse={(trigger, note) => void handleLogLapse(trigger, note)}
          onStartBreathing={() => {
            setShowLapseModal(false);
            setTab('breathwork');
          }}
        />
      ) : null}

      {showRewardModal ? (
        <RewardGoalModal
          profile={profile}
          onClose={() => setShowRewardModal(false)}
          onSave={(updates) => void handleSaveSettings(updates)}
        />
      ) : null}

      {/* Calm Transient Toast Feedback */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#1E262D] border border-[#4E8768]/50 text-xs sm:text-sm font-medium text-[#F1F3F5] shadow-xl max-w-[90vw] text-center"
        >
          {toast}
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
