import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { QuitPlan } from '../types';
import {
  eventContextLabel,
  eventsOnDay,
  formatClock,
  localDateKey,
  parseDateKey,
} from '../lib/plan';

interface CalendarViewProps {
  plan: QuitPlan;
  nowMs: number;
}

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function monthLabel(year: number, month: number) {
  return new Date(year, month, 1).toLocaleDateString('es', { month: 'long', year: 'numeric' });
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function mondayIndex(year: number, month: number) {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

export function CalendarView({ plan, nowMs }: CalendarViewProps) {
  const todayKey = localDateKey(nowMs);
  const today = parseDateKey(todayKey);
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selectedKey, setSelectedKey] = useState(todayKey);

  const cells = useMemo(() => {
    const blanks = mondayIndex(cursor.year, cursor.month);
    const total = daysInMonth(cursor.year, cursor.month);
    const items: Array<{ key: string; day: number } | null> = [];
    for (let i = 0; i < blanks; i += 1) items.push(null);
    for (let day = 1; day <= total; day += 1) {
      const key = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      items.push({ key, day });
    }
    return items;
  }, [cursor.month, cursor.year]);

  const selectedEvents = eventsOnDay(plan.smokeEvents, selectedKey);
  const monthCount = cells.reduce((sum, cell) => {
    if (!cell) return sum;
    return sum + eventsOnDay(plan.smokeEvents, cell.key).length;
  }, 0);

  const shiftMonth = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <div className="pb-4">
      <header className="mb-[24px]">
        <h1 className="m-0 text-[38px] font-bold leading-[42px] tracking-[-0.03em] text-white">
          Calendario
        </h1>
        <p className="mt-[4px] text-[14px] font-bold leading-[18px] tracking-[0.01em] text-[#8f9d77]">
          {monthCount === 1 ? '1 cigarro este mes' : `${monthCount} cigarros este mes`}
        </p>
      </header>

      <section className="glass-card rounded-2xl px-[12px] py-[12px]">
        <div className="mb-[12px] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Mes anterior"
            className="pressable min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#8f9d77]"
          >
            <ChevronLeft className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
          <p className="m-0 text-[15px] font-semibold capitalize text-[#F4F1EA]">
            {monthLabel(cursor.year, cursor.month)}
          </p>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Mes siguiente"
            className="pressable min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#8f9d77]"
          >
            <ChevronRight className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-[4px] text-center">
          {WEEKDAYS.map((day) => (
            <p key={day} className="m-0 py-[4px] text-[11px] font-semibold text-[#9AABBA]">
              {day}
            </p>
          ))}
          {cells.map((cell, index) => {
            if (!cell) return <span key={`empty-${index}`} />;
            const count = eventsOnDay(plan.smokeEvents, cell.key).length;
            const selected = cell.key === selectedKey;
            const isToday = cell.key === todayKey;
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedKey(cell.key)}
                className={`pressable min-h-[48px] rounded-xl px-[2px] py-[6px] ${
                  selected ? 'bg-[#4E8768]/20' : ''
                }`}
              >
                <span
                  className={`block text-[13px] tabular-nums ${
                    isToday ? 'font-bold text-[#8f9d77]' : 'text-[#F4F1EA]'
                  }`}
                >
                  {cell.day}
                </span>
                <span className="mt-[2px] block text-[11px] tabular-nums text-[#9AABBA]">
                  {count > 0 ? count : '·'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-[12px] glass-card rounded-2xl px-[16px] py-[12px]">
        <p className="m-0 text-[14px] font-bold leading-[18px] tracking-[0.01em] text-[#8f9d77]">
          {selectedKey === todayKey
            ? 'Hoy'
            : parseDateKey(selectedKey).toLocaleDateString('es', {
                weekday: 'long',
                day: 'numeric',
                month: 'short',
              })}
        </p>
        {selectedEvents.length === 0 ? (
          <p className="mt-[8px] text-[13px] text-[#9AABBA]">Sin cigarros este día.</p>
        ) : (
          <ul className="mt-[8px] divide-y divide-white/5">
            {selectedEvents.map((event) => (
              <li key={event.id} className="py-[8px] flex justify-between gap-3">
                <span className="truncate text-[14px] font-bold leading-[18px] tracking-[0.01em] text-[#8f9d77]">
                  {eventContextLabel(event)}
                </span>
                <span className="text-[12px] text-[#9AABBA] tabular-nums shrink-0">
                  {formatClock(event.atMs)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
