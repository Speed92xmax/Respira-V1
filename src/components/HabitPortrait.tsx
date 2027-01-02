import { ClockSlot } from '../types';
import { CountBars } from './CountBars';

interface HabitPortraitProps {
  average?: number;
  days?: number;
  total: number;
  slots: { slot: ClockSlot; label: string; count: number }[];
  title?: string;
}

const SLOT_HOURS: Record<ClockSlot, string> = {
  wake: '6–9',
  midmorning: '9–12',
  lunch: '12–14',
  afternoon: '14–17',
  leave: '17–20',
  dinner: '20–23',
  night: '23–6',
};

export function HabitPortrait({
  average,
  days,
  total,
  slots,
  title = 'Retrato de estos días',
}: HabitPortraitProps) {
  const cigLabel = total === 1 ? 'cigarrillo' : 'cigarrillos';
  const summary =
    average != null && days != null
      ? `${total} ${cigLabel} · media ${average}/día`
      : `${total} ${cigLabel}`;

  return (
    <section aria-label={title} className="glass-card rounded-2xl px-[16px] py-[12px]">
      <div>
        <h2 className="text-[15px] font-semibold leading-snug text-[#F4F1EA]">{title}</h2>
        <p className="mt-[2px] text-[12px] leading-snug text-[#9AABBA] tabular-nums">{summary}</p>
      </div>

      <div className="mt-[10px]">
        <CountBars
          labels={slots.map((item) => SLOT_HOURS[item.slot])}
          values={slots.map((item) => item.count)}
          ariaLabel={title}
        />
      </div>

      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Franja</th>
            <th>Cigarrillos</th>
          </tr>
        </thead>
        <tbody>
          {slots.map((item) => (
            <tr key={item.slot}>
              <td>{item.label}</td>
              <td>{item.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
