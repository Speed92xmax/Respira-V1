import { useEffect, useState } from 'react';
import { ArrowRight, Plus, Wind } from 'lucide-react';
import { ActivityLog, ASSETS, TriggerProtocol, UserProfile } from '../types';
import { formatDurationParts, formatRelativeTime } from '../lib/defaults';

interface HomeDashboardProps {
  profile: UserProfile;
  triggers: TriggerProtocol[];
  logs: ActivityLog[];
  onStartBreathing: () => void;
  onSelectTrigger: (trigger: TriggerProtocol) => void;
  onOpenLapseLog: () => void;
  onDepositReward: (amountUsd: number) => void;
  onEditReward: () => void;
}

export function HomeDashboard({
  profile,
  triggers,
  logs,
  onStartBreathing,
  onSelectTrigger,
  onOpenLapseLog,
  onDepositReward,
  onEditReward,
}: HomeDashboardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const duration = formatDurationParts(nowMs - profile.smokeFreeStartedAtMs);
  const rewardPct = Math.min(100, Math.round((profile.rewardSaved / Math.max(1, profile.rewardGoal)) * 100));
  const quickTriggers = triggers.slice(0, 3);
  const recentLogs = logs.slice(0, 3);

  const hour = new Date(nowMs).getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-6 pb-8">
      {/* Minimal User Greeting & Non-Punitive Metric */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F3F5] [text-wrap:balance]">
            {greeting}, {profile.displayName}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#94A3B2]">
            <span className="text-[#F1F3F5]/90 font-medium tabular-nums">
              {profile.consistencyPct}% consistency this month
            </span>
            <span aria-hidden="true" className="text-[#4B5967]">
              ·
            </span>
            <span className="tabular-nums">{profile.habitWins} habit wins</span>
          </div>
        </div>

        {/* Discreet Smoke-Free Timer */}
        <div className="flex items-baseline gap-2.5 text-[#94A3B2] shrink-0">
          <span className="text-xs tracking-wide text-[#94A3B2]">Smoke-free</span>
          <span
            className="font-mono text-sm sm:text-base font-medium text-[#F1F3F5] tabular-nums"
            aria-label={`Smoke-free for ${duration.days} days, ${duration.hours} hours, ${duration.minutes} minutes, ${duration.seconds} seconds`}
          >
            {duration.days}d {duration.hours}h {duration.minutes}m {duration.seconds}s
          </span>
        </div>
      </section>

      {/* Hero Section: Prominent Soft-Glow Action Button */}
      <section className="bg-[#181E24] rounded-2xl border border-[#262F38] p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-xs text-[#94A3B2] mb-2">Acute craving intervention · 4-4-4-4 method</p>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#F1F3F5] tracking-tight [text-wrap:balance]">
            Ride out the wave before it peaks
          </h2>
          <p className="mt-2 text-sm text-[#94A3B2] leading-relaxed">
            Most nicotine cravings crest and soften within four minutes. Slow your exhale to calm your nervous system immediately.
          </p>
        </div>

        <button
          onClick={onStartBreathing}
          className="soft-sage-glow w-full lg:w-auto lg:min-w-[300px] min-h-[76px] rounded-2xl bg-[#4E8768] hover:bg-[#5A9976] active:scale-[0.99] transition-all duration-150 px-6 py-4 text-left flex items-center justify-between gap-4 shrink-0"
        >
          <div>
            <div className="flex items-center gap-2 text-base sm:text-lg font-semibold text-[#F1F3F5]">
              <Wind className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Surge Urge / Breathe</span>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-[#F1F3F5]/85">
              Neutralize the craving wave in 4 mins
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-[#F1F3F5] shrink-0" aria-hidden="true" />
        </button>
      </section>

      {/* Bento Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Card A: Dopamine Vault */}
        <article className="lg:col-span-7 bg-[#181E24] rounded-2xl border border-[#262F38] overflow-hidden flex flex-col sm:flex-row">
          <div className="sm:w-5/12 relative bg-[#14191E] min-h-[168px] sm:min-h-0 shrink-0">
            {!imgFailed ? (
              <img
                src={ASSETS.headphones}
                alt={profile.rewardTitle}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#2B4C5F]/40 via-[#181E24] to-[#4E8768]/25 p-6 text-center">
                <span className="text-xs text-[#94A3B2]">{profile.rewardTitle}</span>
              </div>
            )}
            <div
              className="hidden sm:block absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#181E24] to-transparent pointer-events-none"
              aria-hidden="true"
            />
          </div>

          <div className="flex-1 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs text-[#94A3B2]">Dopamine Vault</span>
                <button
                  onClick={onEditReward}
                  className="text-xs text-[#94A3B2] hover:text-[#F1F3F5] transition-colors whitespace-nowrap shrink-0 min-h-[32px] px-1"
                >
                  Edit target
                </button>
              </div>
              <h3 className="text-lg font-semibold text-[#F1F3F5] leading-snug">
                {profile.rewardTitle}
              </h3>
              <p className="mt-1 font-mono text-sm sm:text-base text-[#F1F3F5] tabular-nums">
                ${profile.rewardSaved} / ${profile.rewardGoal}{' '}
                <span className="text-[#94A3B2] font-sans text-sm">saved ({rewardPct}%)</span>
              </p>

              {/* Progress Bar */}
              <div
                className="mt-4 h-2.5 w-full rounded-full bg-[#222B33] overflow-hidden"
                role="progressbar"
                aria-valuenow={rewardPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${profile.rewardTitle} savings progress`}
              >
                <div
                  className="h-full rounded-full bg-[#4E8768] transition-transform duration-300 origin-left"
                  style={{ transform: `scaleX(${rewardPct / 100})` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[#94A3B2] tabular-nums">
                ${Math.max(0, profile.rewardGoal - profile.rewardSaved)} remaining
              </span>
              <button
                onClick={() => onDepositReward(10)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2B4C5F]/70 hover:bg-[#2B4C5F] text-[#F1F3F5] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add $10 saved</span>
              </button>
            </div>
          </div>
        </article>

        {/* Card B: Trigger Shortcuts */}
        <article className="lg:col-span-5 bg-[#181E24] rounded-2xl border border-[#262F38] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs text-[#94A3B2] mb-1.5">Trigger Shortcuts</p>
            <h3 className="text-lg font-semibold text-[#F1F3F5]">Risky moment? Launch your plan</h3>
            <p className="mt-1.5 text-sm text-[#94A3B2] leading-relaxed">
              Tap a cue to open your pre-planned If-Then counter-routine and 3-minute reset timer.
            </p>

            <div className="mt-5 flex flex-wrap gap-2.5">
              {quickTriggers.map((trigger) => (
                <button
                  key={trigger.id}
                  onClick={() => onSelectTrigger(trigger)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1E262D] hover:bg-[#2B4C5F]/55 border border-[#2C3742] hover:border-[#4E8768]/60 text-sm font-medium text-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
                >
                  {trigger.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#262F38] flex items-center justify-between gap-3">
            <span className="text-xs text-[#94A3B2]">Had a slip? No streak reset.</span>
            <button
              onClick={onOpenLapseLog}
              className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#222B33] transition-colors whitespace-nowrap shrink-0"
            >
              Log check-in
            </button>
          </div>
        </article>
      </section>

      {/* Quiet Recent Momentum List */}
      <section className="bg-[#181E24] rounded-2xl border border-[#262F38] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h3 className="text-base font-semibold text-[#F1F3F5]">Recent momentum</h3>
          <span className="text-xs text-[#94A3B2] tabular-nums">{logs.length} total entries</span>
        </div>

        <div className="divide-y divide-[#222B33]">
          {recentLogs.map((item) => (
            <div
              key={item.id}
              className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#F1F3F5] truncate">
                  {item.type === 'lapse'
                    ? `Reflective check-in · ${item.triggerTag}`
                    : item.type === 'reward_deposit'
                    ? `Saved $${item.amountUsd} toward reward`
                    : `${item.triggerTag} · Habit win`}
                </p>
                {item.note ? (
                  <p className="text-xs text-[#94A3B2] mt-0.5 truncate">{item.note}</p>
                ) : null}
              </div>
              <span className="text-xs text-[#94A3B2] whitespace-nowrap shrink-0 tabular-nums">
                {formatRelativeTime(item.createdAtMs)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
