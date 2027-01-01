import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { LIMITS, UserProfile } from '../types';

interface RewardGoalModalProps {
  profile: UserProfile;
  onClose: () => void;
  onSave: (updates: {
    displayName: string;
    rewardTitle: string;
    rewardSaved: number;
    rewardGoal: number;
    dailySpendUsd: number;
    smokeFreeStartedAtMs: number;
  }) => void;
}

function toLocalDateInput(ms: number) {
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function RewardGoalModal({ profile, onClose, onSave }: RewardGoalModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [rewardTitle, setRewardTitle] = useState(profile.rewardTitle);
  const [rewardSaved, setRewardSaved] = useState(String(profile.rewardSaved));
  const [rewardGoal, setRewardGoal] = useState(String(profile.rewardGoal));
  const [dailySpendUsd, setDailySpendUsd] = useState(String(profile.dailySpendUsd));
  const [startDate, setStartDate] = useState(toLocalDateInput(profile.smokeFreeStartedAtMs));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Friend';
    const cleanReward =
      rewardTitle.trim().slice(0, LIMITS.REWARD_TITLE_MAX) || 'Noise-Cancelling Headphones';
    const parsedSaved = Math.max(0, Math.min(100000, Math.round(Number(rewardSaved) || 0)));
    const parsedGoal = Math.max(1, Math.min(100000, Math.round(Number(rewardGoal) || 200)));
    const parsedSpend = Math.max(0, Math.min(500, Number(dailySpendUsd) || 0));

    const parsedDate = startDate ? new Date(`${startDate}T08:00:00`).getTime() : profile.smokeFreeStartedAtMs;
    const safeStart =
      Number.isFinite(parsedDate) && parsedDate > 0 && parsedDate <= Date.now()
        ? parsedDate
        : profile.smokeFreeStartedAtMs;

    onSave({
      displayName: cleanName,
      rewardTitle: cleanReward,
      rewardSaved: parsedSaved,
      rewardGoal: parsedGoal,
      dailySpendUsd: parsedSpend,
      smokeFreeStartedAtMs: safeStart,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reward-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#181E24] rounded-t-3xl sm:rounded-2xl border border-[#262F38] p-6 space-y-4 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="reward-modal-title" className="text-lg font-semibold text-[#F1F3F5]">
            Reward &amp; journey settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[40px] min-w-[40px] rounded-xl text-[#94A3B2] hover:text-[#F1F3F5] hover:bg-[#222B33] flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label htmlFor="pref-name" className="block text-xs text-[#94A3B2] mb-1.5">
            First name
          </label>
          <input
            id="pref-name"
            type="text"
            maxLength={LIMITS.DISPLAY_NAME_MAX}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm text-[#F1F3F5] outline-none"
          />
        </div>

        <div>
          <label htmlFor="pref-reward" className="block text-xs text-[#94A3B2] mb-1.5">
            Dopamine Vault reward
          </label>
          <input
            id="pref-reward"
            type="text"
            maxLength={LIMITS.REWARD_TITLE_MAX}
            value={rewardTitle}
            onChange={(e) => setRewardTitle(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm text-[#F1F3F5] outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="pref-saved" className="block text-xs text-[#94A3B2] mb-1.5">
              Saved so far ($)
            </label>
            <input
              id="pref-saved"
              type="number"
              min={0}
              max={100000}
              value={rewardSaved}
              onChange={(e) => setRewardSaved(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm font-mono text-[#F1F3F5] tabular-nums outline-none"
            />
          </div>
          <div>
            <label htmlFor="pref-goal" className="block text-xs text-[#94A3B2] mb-1.5">
              Goal price ($)
            </label>
            <input
              id="pref-goal"
              type="number"
              min={1}
              max={100000}
              value={rewardGoal}
              onChange={(e) => setRewardGoal(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm font-mono text-[#F1F3F5] tabular-nums outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="pref-spend" className="block text-xs text-[#94A3B2] mb-1.5">
              Daily spend ($)
            </label>
            <input
              id="pref-spend"
              type="number"
              min={0}
              max={500}
              step="1"
              value={dailySpendUsd}
              onChange={(e) => setDailySpendUsd(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3.5 py-2 text-sm font-mono text-[#F1F3F5] tabular-nums outline-none"
            />
          </div>
          <div>
            <label htmlFor="pref-start" className="block text-xs text-[#94A3B2] mb-1.5">
              Start date
            </label>
            <input
              id="pref-start"
              type="date"
              max={toLocalDateInput(Date.now())}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#12161A] border border-[#262F38] focus:border-[#4E8768] px-3 py-2 text-sm text-[#F1F3F5] outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-[#1E262D] hover:bg-[#262F38] text-xs font-medium text-[#94A3B2] hover:text-[#F1F3F5] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-[#4E8768] hover:bg-[#5A9976] text-xs font-semibold text-[#F1F3F5] transition-colors"
          >
            Save changes
          </button>
        </div>
      </form>
    </div>
  );
}
