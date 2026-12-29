import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Trash2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import {
  createReminder,
  deleteNotification,
  deleteReminder,
  listGoals,
  listNotifications,
  listReminders,
  markAllNotificationsRead,
  markNotificationRead,
  reconcileDueReminders,
  toggleReminderActive,
} from '../lib/db';
import { formatIsoDate } from '../lib/validation';
import type { NotificationChannel, ReminderFrequency } from '../types';

export function RemindersPage() {
  const { user, profile } = useAuth();
  const { t } = useI18n();
  const qc = useQueryClient();
  const uid = user?.uid ?? '';

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [scheduledDate, setScheduledDate] = useState(formatIsoDate(new Date()));
  const [reminderTime, setReminderTime] = useState('09:00');
  const [frequency, setFrequency] = useState<ReminderFrequency>('daily');
  const [channel, setChannel] = useState<NotificationChannel>('in_app');
  const [goalId, setGoalId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [pushState, setPushState] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  const { data: reminders = [] } = useQuery({
    queryKey: ['reminders', uid],
    queryFn: () => listReminders(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications', uid],
    queryFn: () => listNotifications(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const { data: goals = [] } = useQuery({
    queryKey: ['goals', uid],
    queryFn: () => listGoals(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const createMut = useMutation({
    mutationFn: async () => {
      if (!uid || !user?.emailVerified) throw new Error(t('auth.verifyNotice'));
      const matched = goals.find((g) => g.id === goalId);
      await createReminder(uid, {
        title,
        message,
        scheduledDate,
        reminderTime,
        frequency,
        notificationType: channel,
        goalId: goalId || undefined,
        goalTitle: matched?.title,
      });
      await reconcileDueReminders(uid, profile?.browserPushEnabled !== false);
    },
    onSuccess: () => {
      setTitle('');
      setMessage('');
      setGoalId('');
      void qc.invalidateQueries({ queryKey: ['reminders', uid] });
      void qc.invalidateQueries({ queryKey: ['notifications', uid] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : t('common.errorGeneric')),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      toggleReminderActive(id, isActive),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['reminders', uid] }),
  });

  const delRemMut = useMutation({
    mutationFn: (id: string) => deleteReminder(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['reminders', uid] }),
  });

  const readMut = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications', uid] }),
  });

  const delNotifMut = useMutation({
    mutationFn: (id: string) => deleteNotification(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications', uid] }),
  });

  const readAllMut = useMutation({
    mutationFn: () => markAllNotificationsRead(notifications),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications', uid] }),
  });

  const requestPushPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPushState(result);
    } catch {
      setPushState('denied');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!title.trim()) return;
    createMut.mutate();
  };

  return (
    <AppLayout title={t('rem.title')}>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-stone-600 dark:text-stone-400">{t('rem.subtitle')}</p>
          {pushState !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void requestPushPermission()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>
                {pushState === 'granted'
                  ? t('rem.pushGranted')
                  : pushState === 'denied'
                    ? t('rem.pushDenied')
                    : t('rem.enablePush')}
              </span>
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Scheduler form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-xl font-semibold">{t('rem.newReminder')}</h2>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                  {t('rem.reminderTitle')} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Morning vision board check-in"
                  className="w-full px-3.5 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                  {t('rem.message')}
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('rem.date')}
                  </label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('rem.time')}
                  </label>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('rem.frequency')}
                  </label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as ReminderFrequency)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  >
                    <option value="once">{t('rem.freqOnce')}</option>
                    <option value="daily">{t('rem.freqDaily')}</option>
                    <option value="weekly">{t('rem.freqWeekly')}</option>
                    <option value="monthly">{t('rem.freqMonthly')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('rem.channel')}
                  </label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as NotificationChannel)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  >
                    <option value="in_app">{t('rem.chInApp')}</option>
                    <option value="browser">{t('rem.chBrowser')}</option>
                    <option value="email">{t('rem.chEmail')}</option>
                    <option value="deadline">{t('rem.chDeadline')}</option>
                    <option value="milestone">{t('rem.chMilestone')}</option>
                    <option value="checkin">{t('rem.chCheckin')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                  {t('rem.linkedGoal')}
                </label>
                <select
                  value={goalId}
                  onChange={(e) => setGoalId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                >
                  <option value="">{t('goals.noneBoard')}</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>{g.title}</option>
                  ))}
                </select>
              </div>
            </div>

            {channel === 'email' && (
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                {t('rem.emailNote')}
              </p>
            )}

            <button
              type="submit"
              disabled={createMut.isPending}
              className="w-full px-4 py-2.5 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium hover:opacity-90 disabled:opacity-60"
            >
              {createMut.isPending ? t('common.loading') : t('rem.save')}
            </button>
          </form>

          {/* Active Reminders & Notification History */}
          <div className="lg:col-span-7 space-y-6">
            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold">Scheduled reminders</h2>
              {reminders.length === 0 ? (
                <p className="text-sm text-stone-500">{t('rem.noReminders')}</p>
              ) : (
                <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                  {reminders.map((r) => (
                    <li key={r.id} className="py-3 flex items-start justify-between gap-4">
                      <div className="min-w-0 space-y-0.5">
                        <p className={`text-sm font-medium ${r.isActive ? '' : 'line-through text-stone-400'}`}>
                          {r.title}
                        </p>
                        <p className="text-xs text-stone-500 tabular-nums">
                          {r.scheduledDate} · {r.reminderTime} · {r.frequency} · {r.notificationType}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="checkbox"
                          checked={r.isActive}
                          onChange={(e) => toggleMut.mutate({ id: r.id, isActive: e.target.checked })}
                          className="w-4 h-4 accent-[#6D28D9]"
                          aria-label="Toggle active"
                        />
                        <button
                          type="button"
                          onClick={() => delRemMut.mutate(r.id)}
                          className="p-1.5 rounded text-stone-400 hover:text-red-600"
                          aria-label={t('common.delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-xl font-semibold">{t('rem.history')}</h2>
                {notifications.some((n) => !n.isRead) && (
                  <button
                    type="button"
                    onClick={() => readAllMut.mutate()}
                    className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline"
                  >
                    {t('rem.markAllRead')}
                  </button>
                )}
              </div>

              {notifications.length === 0 ? (
                <p className="text-sm text-stone-500">{t('rem.noNotifications')}</p>
              ) : (
                <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                  {notifications.map((n) => (
                    <li
                      key={n.id}
                      className={`py-3 flex items-start justify-between gap-3 ${n.isRead ? 'opacity-65' : ''}`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-sm font-medium">{n.title}</p>
                        <p className="text-xs text-stone-600 dark:text-stone-400">{n.message}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => readMut.mutate(n.id)}
                            className="p-1.5 rounded text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                            title="Mark read"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => delNotifMut.mutate(n.id)}
                          className="p-1.5 rounded text-stone-400 hover:text-red-600"
                          aria-label={t('common.delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
