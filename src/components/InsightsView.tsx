import { FormEvent, useState } from 'react';
import { User } from 'firebase/auth';
import { Bookmark, Check, Cloud, ExternalLink, LogOut, Search, Trash2 } from 'lucide-react';
import {
  ActivityLog,
  LIMITS,
  ResearchResponse,
  SavedInsight,
  UserProfile,
} from '../types';
import {
  CONSISTENCY_DAYS,
  formatRelativeTime,
  QUICK_RESEARCH_TOPICS,
} from '../lib/defaults';

interface InsightsViewProps {
  profile: UserProfile;
  logs: ActivityLog[];
  savedInsights: SavedInsight[];
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveInsight: (query: string, data: ResearchResponse) => void;
  onDeleteInsight: (id: string) => void;
  onEditSettings: () => void;
  onOpenLapseLog: () => void;
}

export function InsightsView({
  profile,
  logs,
  savedInsights,
  user,
  authLoading,
  onSignIn,
  onSignOut,
  onSaveInsight,
  onDeleteInsight,
  onEditSettings,
  onOpenLapseLog,
}: InsightsViewProps) {
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ResearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  const runSearch = async (searchText: string, focus = 'science') => {
    const clean = searchText.trim();
    if (clean.length < LIMITS.QUERY_MIN) {
      setError('Please enter at least 3 characters to search.');
      return;
    }
    setActiveQuery(clean);
    setQuery(clean);
    setLoading(true);
    setError(null);
    setSavedFlag(false);

    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: clean, focus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not retrieve research right now.');
      }
      setResult(data as ResearchResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach the research service.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query, 'science');
  };

  const handleSaveCurrent = () => {
    if (!result || !activeQuery) return;
    onSaveInsight(activeQuery, result);
    setSavedFlag(true);
  };

  const lapsesCount = logs.filter((l) => l.type === 'lapse').length;
  const daysElapsed = Math.max(
    1,
    Math.floor((Date.now() - profile.smokeFreeStartedAtMs) / (1000 * 60 * 60 * 24))
  );
  const estimatedAvoidedUsd = Math.round(daysElapsed * profile.dailySpendUsd);

  return (
    <div className="space-y-6 pb-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F3F5]">
            Insights &amp; Evidence
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B2]">
            Calm pattern awareness backed by live clinical smoking cessation research.
          </p>
        </div>

        <button
          onClick={onEditSettings}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#181E24] hover:bg-[#1E262D] border border-[#262F38] text-xs font-medium text-[#F1F3F5] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Goal &amp; journey settings
        </button>
      </section>

      {/* Top Non-Punitive KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#181E24] rounded-2xl border border-[#262F38] p-4 sm:p-5">
          <p className="text-xs text-[#94A3B2]">Monthly consistency</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#F1F3F5] tabular-nums">
            {profile.consistencyPct}%
          </p>
        </div>
        <div className="bg-[#181E24] rounded-2xl border border-[#262F38] p-4 sm:p-5">
          <p className="text-xs text-[#94A3B2]">Habit wins logged</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#4E8768] tabular-nums">
            {profile.habitWins}
          </p>
        </div>
        <div className="bg-[#181E24] rounded-2xl border border-[#262F38] p-4 sm:p-5">
          <p className="text-xs text-[#94A3B2]">Estimated spend saved</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#F1F3F5] tabular-nums">
            ${Math.max(profile.rewardSaved, estimatedAvoidedUsd)}
          </p>
        </div>
        <div className="bg-[#181E24] rounded-2xl border border-[#262F38] p-4 sm:p-5">
          <p className="text-xs text-[#94A3B2]">Reflective check-ins</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#F1F3F5] tabular-nums">
            {lapsesCount}
          </p>
        </div>
      </section>

      {/* Live Google Search-Grounded Research Panel */}
      <section className="bg-[#181E24] rounded-2xl border border-[#262F38] p-5 sm:p-6 space-y-5">
        <div>
          <p className="text-xs text-[#4E8768] font-medium mb-1">
            Live clinical lookup · Google Search grounded
          </p>
          <h2 className="text-lg sm:text-xl font-semibold text-[#F1F3F5]">
            Ask an evidence-based question
          </h2>
          <p className="mt-1 text-sm text-[#94A3B2]">
            Get up-to-date public health guidance with verifiable source links.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_RESEARCH_TOPICS.map((topic) => (
            <button
              key={topic.label}
              type="button"
              onClick={() => void runSearch(topic.query, topic.focus)}
              disabled={loading}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#12161A] hover:bg-[#2B4C5F]/45 border border-[#262F38] text-xs font-medium text-[#F1F3F5] transition-colors whitespace-nowrap"
            >
              {topic.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#6B7A89] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              maxLength={LIMITS.QUERY_MAX}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., How long does nicotine withdrawal peak?"
              className="w-full min-h-[46px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] pl-10 pr-4 py-2.5 text-sm text-[#F1F3F5] placeholder:text-[#5F6E7D] outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#4E8768] hover:bg-[#5A9976] disabled:bg-[#262F38] text-sm font-semibold text-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? 'Searching...' : 'Search evidence'}
          </button>
        </form>

        {error ? (
          <div className="rounded-xl bg-[#2B4C5F]/20 border border-[#2B4C5F]/45 p-4 text-xs sm:text-sm text-[#F1F3F5]/90">
            {error}
          </div>
        ) : null}

        {result ? (
          <div className="rounded-2xl bg-[#12161A] border border-[#262F38] p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <p className="text-xs font-medium text-[#94A3B2]">{activeQuery}</p>
              <button
                onClick={handleSaveCurrent}
                disabled={savedFlag}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1E262D] hover:bg-[#262F38] text-xs font-medium text-[#F1F3F5] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                {savedFlag ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#4E8768]" aria-hidden="true" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save note</span>
                  </>
                )}
              </button>
            </div>

            <div className="text-sm text-[#F1F3F5]/92 leading-relaxed whitespace-pre-line">
              {result.answer}
            </div>

            {result.sources.length > 0 ? (
              <div className="pt-3 border-t border-[#222B33] space-y-2">
                <p className="text-xs text-[#94A3B2]">Verified sources</p>
                <div className="flex flex-wrap gap-2">
                  {result.sources.map((source) => (
                    <a
                      key={source.url}
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#181E24] hover:bg-[#222B33] border border-[#262F38] text-xs text-[#4E8768] inline-flex items-center gap-1.5 transition-colors max-w-full"
                    >
                      <span className="truncate max-w-[220px]">{source.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {savedInsights.length > 0 ? (
          <div className="pt-3 border-t border-[#222B33] space-y-3">
            <p className="text-xs text-[#94A3B2]">Saved notes ({savedInsights.length})</p>
            <div className="divide-y divide-[#222B33]">
              {savedInsights.map((item) => (
                <div key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-[#F1F3F5]">{item.query}</p>
                    <button
                      onClick={() => onDeleteInsight(item.id)}
                      aria-label="Remove saved note"
                      className="min-h-[32px] min-w-[32px] rounded-lg text-[#6B7A89] hover:text-[#F1F3F5] hover:bg-[#222B33] flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-[#94A3B2] leading-relaxed whitespace-pre-line">
                    {item.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* 14-Day Non-Punitive Consistency Bar Visual */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <article className="lg:col-span-7 bg-[#181E24] rounded-2xl border border-[#262F38] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F1F3F5]">14-day rhythm</h2>
              <p className="text-xs text-[#94A3B2] mt-0.5">
                Dips stay petroleum blue — never broken, never reset.
              </p>
            </div>
            <span className="text-xs text-[#94A3B2] tabular-nums">Target 90%+</span>
          </div>

          <div className="flex items-end justify-between gap-1.5 sm:gap-2.5 h-36 pt-4">
            {CONSISTENCY_DAYS.map((entry) => {
              const isFull = entry.pct === 100;
              return (
                <div
                  key={entry.day}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-2"
                  title={`${entry.day}: ${entry.pct}% — ${entry.note}`}
                >
                  <div className="w-full h-24 rounded-md bg-[#12161A] flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-md transition-all ${
                        isFull ? 'bg-[#4E8768]' : 'bg-[#2B4C5F]'
                      }`}
                      style={{ height: `${entry.pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-[#94A3B2] tabular-nums whitespace-nowrap">
                    {entry.day === 'Today' ? 'Now' : entry.day}
                  </span>
                </div>
              );
            })}
          </div>
        </article>

        {/* Cloud Sync Account Card */}
        <article className="lg:col-span-5 bg-[#181E24] rounded-2xl border border-[#262F38] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#94A3B2] mb-2">
              <Cloud className="w-4 h-4 text-[#4E8768]" aria-hidden="true" />
              <span>Private cloud sync</span>
            </div>
            <h2 className="text-lg font-semibold text-[#F1F3F5]">
              {user ? 'Synced to your account' : 'Keep your progress across devices'}
            </h2>
            <p className="mt-1.5 text-sm text-[#94A3B2] leading-relaxed">
              {user
                ? `Signed in as ${user.email || user.displayName}. Every breathwork win, protocol, and check-in is backed up privately.`
                : 'Your data is saved locally right now. Sign in with Google to back up your vault, protocols, and saved research privately.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {user ? (
              <button
                onClick={onSignOut}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1E262D] hover:bg-[#262F38] border border-[#2C3742] text-sm font-medium text-[#F1F3F5] inline-flex items-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            ) : (
              <button
                onClick={onSignIn}
                disabled={authLoading}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2B4C5F] hover:bg-[#355C73] disabled:opacity-60 text-sm font-semibold text-[#F1F3F5] transition-colors"
              >
                {authLoading ? 'Connecting...' : 'Sign in with Google'}
              </button>
            )}

            <button
              onClick={onOpenLapseLog}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#1E262D] transition-colors"
            >
              Log a slip calmly
            </button>
          </div>
        </article>
      </section>

      {/* Complete Activity Log */}
      <section className="bg-[#181E24] rounded-2xl border border-[#262F38] p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#F1F3F5] mb-4">Activity history</h2>
        <div className="divide-y divide-[#222B33]">
          {logs.length === 0 ? (
            <p className="text-sm text-[#94A3B2] py-2">
              Your wins, deposits, and reflections will appear here.
            </p>
          ) : (
            logs.slice(0, 20).map((entry) => (
              <div
                key={entry.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F1F3F5]">
                    {entry.type === 'lapse'
                      ? `Reflective check-in · ${entry.triggerTag}`
                      : entry.type === 'reward_deposit'
                      ? `Dopamine Vault · +$${entry.amountUsd}`
                      : `${entry.triggerTag} · Habit win`}
                  </p>
                  {entry.note ? (
                    <p className="text-xs text-[#94A3B2] mt-0.5">{entry.note}</p>
                  ) : null}
                </div>
                <span className="text-xs text-[#94A3B2] whitespace-nowrap shrink-0 tabular-nums">
                  {formatRelativeTime(entry.createdAtMs)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
