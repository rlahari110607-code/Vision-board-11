import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { listGoals, listReminders } from '../lib/db';
import { formatIsoDate } from '../lib/validation';

interface CalEvent {
  id: string;
  date: string;
  title: string;
  kind: 'deadline' | 'completed' | 'reminder';
  detail: string;
}

export function CalendarPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const uid = user?.uid ?? '';
  const today = new Date();
  const todayStr = formatIsoDate(today);

  const [view, setView] = useState<'month' | 'week'>('month');
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const { data: goals = [] } = useQuery({
    queryKey: ['goals', uid],
    queryFn: () => listGoals(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const { data: reminders = [] } = useQuery({
    queryKey: ['reminders', uid],
    queryFn: () => listReminders(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    const push = (ev: CalEvent) => {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    };
    goals.forEach((g) => {
      if (g.deadline) {
        push({
          id: `g_${g.id}`,
          date: g.deadline,
          title: g.title,
          kind: g.status === 'completed' ? 'completed' : 'deadline',
          detail: `${t(`cat.${g.category}`)} · ${g.progress}% · ${t(`status.${g.status}`)}`,
        });
      }
    });
    reminders.forEach((r) => {
      if (r.isActive && r.scheduledDate) {
        push({
          id: `r_${r.id}`,
          date: r.scheduledDate,
          title: r.title,
          kind: 'reminder',
          detail: `${r.reminderTime} · ${r.frequency}`,
        });
      }
    });
    return map;
  }, [goals, reminders, t]);

  const monthDays = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { date: string; day: number; inMonth: boolean }[] = [];
    for (let i = 0; i < firstDow; i++) {
      const prev = new Date(year, month, i - firstDow + 1);
      cells.push({ date: formatIsoDate(prev), day: prev.getDate(), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const cur = new Date(year, month, d);
      cells.push({ date: formatIsoDate(cur), day: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nxt = new Date(year, month, daysInMonth + (cells.length - firstDow - daysInMonth) + 1);
      cells.push({ date: formatIsoDate(nxt), day: nxt.getDate(), inMonth: false });
    }
    return cells;
  }, [cursor]);

  const weekDays = useMemo(() => {
    const base = new Date(`${selectedDate}T12:00:00`);
    const dow = base.getDay();
    const start = new Date(base);
    start.setDate(base.getDate() - dow);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return { date: formatIsoDate(d), day: d.getDate(), label: d.toLocaleDateString('en-US', { weekday: 'short' }) };
    });
  }, [selectedDate]);

  const selectedEvents = eventsByDate.get(selectedDate) ?? [];
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <AppLayout title={t('cal.title')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))
              }
              className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="font-display text-2xl font-semibold min-w-[180px] text-center">{monthLabel}</h2>
            <button
              type="button"
              onClick={() =>
                setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))
              }
              className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCursor(new Date(today.getFullYear(), today.getMonth(), 1));
                setSelectedDate(todayStr);
              }}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              {t('cal.today')}
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setView('month')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                view === 'month' ? 'bg-white dark:bg-[#221F1D] shadow-sm' : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {t('cal.monthView')}
            </button>
            <button
              type="button"
              onClick={() => setView('week')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                view === 'week' ? 'bg-white dark:bg-[#221F1D] shadow-sm' : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {t('cal.weekView')}
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] overflow-hidden">
            {view === 'month' ? (
              <>
                <div className="grid grid-cols-7 border-b border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-500">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <div key={d} className="p-2.5 text-center">{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {monthDays.map((cell) => {
                    const evs = eventsByDate.get(cell.date) ?? [];
                    const isSelected = cell.date === selectedDate;
                    const isToday = cell.date === todayStr;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onClick={() => setSelectedDate(cell.date)}
                        className={`min-h-[88px] p-2 border-b border-r border-stone-100 dark:border-stone-800 text-left flex flex-col gap-1 transition-colors ${
                          isSelected
                            ? 'bg-[#EDE9FE]/70 dark:bg-[#312651]/60'
                            : 'hover:bg-stone-50 dark:hover:bg-stone-800/40'
                        } ${cell.inMonth ? '' : 'opacity-40'}`}
                      >
                        <span
                          className={`text-xs font-medium tabular-nums ${
                            isToday ? 'text-[#6D28D9] dark:text-[#C4B5FD] font-bold' : ''
                          }`}
                        >
                          {cell.day}
                        </span>
                        <div className="space-y-0.5 w-full overflow-hidden">
                          {evs.slice(0, 2).map((ev) => (
                            <div
                              key={ev.id}
                              className={`text-[10px] leading-tight truncate px-1.5 py-0.5 rounded ${
                                ev.kind === 'completed'
                                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200'
                                  : ev.kind === 'reminder'
                                    ? 'bg-[#FFEDE0] dark:bg-[#3B271B] text-[#9A3412] dark:text-[#FFEDD5]'
                                    : 'bg-[#EDE9FE] dark:bg-[#312651] text-[#4C1D95] dark:text-[#DDD6FE]'
                              }`}
                            >
                              {ev.title}
                            </div>
                          ))}
                          {evs.length > 2 && (
                            <span className="text-[10px] text-stone-500">+{evs.length - 2}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {weekDays.map((wd) => {
                  const evs = eventsByDate.get(wd.date) ?? [];
                  return (
                    <button
                      key={wd.date}
                      type="button"
                      onClick={() => setSelectedDate(wd.date)}
                      className={`w-full p-4 flex items-start justify-between gap-4 text-left ${
                        selectedDate === wd.date ? 'bg-[#EDE9FE]/50 dark:bg-[#312651]/40' : ''
                      }`}
                    >
                      <div className="w-24 shrink-0">
                        <p className="text-xs text-stone-500">{wd.label}</p>
                        <p className="font-display text-lg font-semibold tabular-nums">{wd.day}</p>
                      </div>
                      <div className="flex-1 space-y-1.5">
                        {evs.length === 0 ? (
                          <p className="text-xs text-stone-400">—</p>
                        ) : (
                          evs.map((ev) => (
                            <div key={ev.id} className="text-sm font-medium">{ev.title} <span className="text-xs font-normal text-stone-500">· {ev.detail}</span></div>
                          ))
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="lg:col-span-4 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4 h-fit">
            <div>
              <p className="text-xs text-stone-500">Selected date</p>
              <h3 className="font-display text-xl font-semibold tabular-nums">{selectedDate}</h3>
            </div>
            {selectedEvents.length === 0 ? (
              <p className="text-sm text-stone-500">{t('cal.noEvents')}</p>
            ) : (
              <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                {selectedEvents.map((ev) => (
                  <li key={ev.id} className="py-3 space-y-1">
                    <p className="text-xs font-medium capitalize text-stone-500">{ev.kind}</p>
                    <p className="text-sm font-semibold">{ev.title}</p>
                    <p className="text-xs text-stone-600 dark:text-stone-400">{ev.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      </div>
    </AppLayout>
  );
}
