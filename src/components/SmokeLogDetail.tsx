import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Trash2 } from 'lucide-react';
import { PackPurchase, SmokeEvent } from '../types';
import {
  addDays,
  eventContextLabel,
  formatClock,
  formatMoney,
  localDateKey,
  parseDateKey,
  SLOT_LABELS,
} from '../lib/plan';

interface SmokeLogDetailProps {
  events: SmokeEvent[];
  purchases?: PackPurchase[];
  packSpend: number;
  smokedSpend: number;
  nowMs: number;
  onBack: () => void;
  onDelete: (eventId: string) => void;
}

type LogRow =
  | { kind: 'smoke'; id: string; atMs: number; event: SmokeEvent }
  | { kind: 'purchase'; id: string; atMs: number; purchase: PackPurchase };

function dayHeading(dateKey: string, todayKey: string) {
  if (dateKey === todayKey) return 'Hoy';
  if (dateKey === addDays(todayKey, -1)) return 'Ayer';
  return parseDateKey(dateKey).toLocaleDateString('es', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
}

function groupLogByDay(events: SmokeEvent[], purchases: PackPurchase[]) {
  const rows: LogRow[] = [
    ...events.map((event) => ({
      kind: 'smoke' as const,
      id: event.id,
      atMs: event.atMs,
      event,
    })),
    ...purchases.map((purchase) => ({
      kind: 'purchase' as const,
      id: purchase.id,
      atMs: purchase.atMs,
      purchase,
    })),
  ].sort((a, b) => b.atMs - a.atMs);

  const groups = new Map<string, LogRow[]>();
  for (const row of rows) {
    const key = localDateKey(row.atMs);
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.entries()];
}

function dayCountLabel(rows: LogRow[]) {
  const smokeCount = rows.filter((row) => row.kind === 'smoke').length;
  const purchaseCount = rows.length - smokeCount;
  if (smokeCount > 0) {
    return smokeCount === 1 ? '1 cigarro' : `${smokeCount} cigarros`;
  }
  return purchaseCount === 1 ? '1 caja' : `${purchaseCount} cajas`;
}

function useNewIds(ids: string[]) {
  const seen = useRef(new Set<string>());
  const primed = useRef(false);
  const entered = useRef(new Set<string>());
  if (primed.current) {
    for (const id of ids) {
      if (!seen.current.has(id)) entered.current.add(id);
    }
  }
  const idKey = ids.join('\u0001');
  useEffect(() => {
    for (const id of ids) seen.current.add(id);
    primed.current = true;
  }, [idKey]);
  return entered.current;
}

export function SmokeLogDetail({
  events,
  purchases = [],
  packSpend,
  smokedSpend,
  nowMs,
  onBack,
  onDelete,
}: SmokeLogDetailProps) {
  const todayKey = localDateKey(nowMs);
  const groups = groupLogByDay(events, purchases);
  const total = events.length;
  const newIds = useNewIds([
    ...events.map((event) => event.id),
    ...purchases.map((purchase) => purchase.id),
  ]);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const isEmpty = events.length === 0 && purchases.length === 0;

  return (
    <div className="page-detail pb-4">
      <button
        type="button"
        onClick={onBack}
        className="pressable mb-[16px] min-h-[44px] inline-flex items-center gap-[4px] text-[14px] font-medium text-[#8f9d77]"
      >
        <ChevronLeft className="w-[18px] h-[18px]" aria-hidden="true" />
        Inicio
      </button>

      <header className="mb-[24px]">
        <h1 className="m-0 text-[38px] font-bold leading-[42px] tracking-[-0.03em] text-white">
          Registros
        </h1>
        <p className="mt-[4px] text-[14px] font-bold leading-[18px] tracking-[0.01em] text-[#8f9d77]">
          {total === 1 ? '1 cigarrillo' : `${total} cigarrillos`}
        </p>
        <p className="mt-[4px] text-[13px] leading-[18px] text-[#9AABBA] tabular-nums">
          En cajas {formatMoney(packSpend)} · Fumado {formatMoney(smokedSpend)}
        </p>
      </header>

      {isEmpty ? (
        <section className="glass-card rounded-2xl px-[16px] py-[16px]">
          <p className="text-[15px] leading-[20px] text-[#D5DDE4]">
            Todavía no hay cigarrillos registrados.
          </p>
          <p className="mt-[8px] text-[14px] leading-[20px] text-[#9AABBA]">
            Cuando anotes uno, aparece aquí con la hora y el contexto.
          </p>
        </section>
      ) : (
        <div className="flex flex-col gap-[24px]">
          {groups.map(([dateKey, dayRows]) => (
            <section key={dateKey} aria-labelledby={`log-day-${dateKey}`}>
              <div className="mb-[8px] flex items-baseline justify-between gap-3">
                <h2
                  id={`log-day-${dateKey}`}
                  className="m-0 text-[14px] font-bold leading-[18px] tracking-[0.01em] text-[#8f9d77] capitalize"
                >
                  {dayHeading(dateKey, todayKey)}
                </h2>
                <p className="text-[12px] leading-[16px] tabular-nums text-[#9AABBA]">
                  {dayCountLabel(dayRows)}
                </p>
              </div>
              <ol className="glass-card rounded-2xl px-[16px] divide-y divide-white/5">
                {dayRows.map((row) => {
                  if (row.kind === 'purchase') {
                    return (
                      <li
                        key={row.id}
                        className={`py-[12px] flex gap-[12px] ${newIds.has(row.id) ? 'enter-fade-up' : ''}`}
                      >
                        <p className="w-[44px] shrink-0 pt-[1px] text-[13px] leading-[18px] tabular-nums text-[#9AABBA]">
                          {formatClock(row.atMs)}
                        </p>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-bold leading-[18px] tracking-[0.01em] text-[#8f9d77]">
                            Compré una caja
                          </p>
                          <p className="mt-[4px] text-[12px] leading-[16px] text-[#9AABBA]">
                            {formatMoney(row.purchase.price)}
                          </p>
                        </div>
                      </li>
                    );
                  }

                  const event = row.event;
                  const context = eventContextLabel(event);
                  const note =
                    event.contextNote && event.contextNote !== context ? event.contextNote : null;
                  return (
                    <li
                      key={event.id}
                      className={`py-[12px] flex gap-[12px] ${newIds.has(event.id) ? 'enter-fade-up' : ''}`}
                    >
                      <p className="w-[44px] shrink-0 pt-[1px] text-[13px] leading-[18px] tabular-nums text-[#9AABBA]">
                        {formatClock(event.atMs)}
                      </p>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-bold leading-[18px] tracking-[0.01em] text-[#8f9d77]">
                          {context}
                        </p>
                        <p className="mt-[4px] text-[12px] leading-[16px] text-[#9AABBA]">
                          {SLOT_LABELS[event.slot] ?? 'Franja'}
                          {event.firstOfDay ? ' · primero del día' : ''}
                          {event.duringQuit ? ' · desliz' : ''}
                          {event.overQuota ? ' · fuera de cupo' : ''}
                        </p>
                        {note ? (
                          <p className="mt-[6px] text-[13px] leading-[18px] text-[#D5DDE4]">{note}</p>
                        ) : null}
                        {pendingDeleteId === event.id ? (
                          <div className="mt-[8px] flex items-center gap-[12px]">
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(event.id);
                                setPendingDeleteId(null);
                              }}
                              className="pressable min-h-[44px] text-[13px] font-semibold text-[#E7C2B0]"
                            >
                              Eliminar
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(null)}
                              className="pressable min-h-[44px] text-[13px] text-[#9AABBA]"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : null}
                      </div>
                      {pendingDeleteId === event.id ? null : (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(event.id)}
                          aria-label={`Eliminar registro de las ${formatClock(event.atMs)}`}
                          className="pressable min-h-[44px] min-w-[44px] -mr-[8px] inline-flex items-center justify-center text-[#9AABBA]"
                        >
                          <Trash2 className="w-[16px] h-[16px]" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
