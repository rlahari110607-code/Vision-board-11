import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bell, Calendar, Plus, Palette } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { getTodayQuote } from '../data/quotes';
import { BOARD_TEMPLATES } from '../data/templates';
import { useI18n } from '../i18n/I18nContext';
import { listActivities, listBoards, listGoals, listReminders } from '../lib/db';
import { daysUntil, formatIsoDate, isGoalOverdue } from '../lib/validation';

export function DashboardPage() {
  const { user, profile } = useAuth();
  const { t, language } = useI18n();
  const uid = user?.uid ?? '';
  const todayStr = formatIsoDate(new Date());
  const todayQuote = getTodayQuote();

  const { data: boards = [], isLoading: loadingBoards } = useQuery({
    queryKey: ['boards', uid],
    queryFn: () => listBoards(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const { data: goals = [], isLoading: loadingGoals } = useQuery({
    queryKey: ['goals', uid],
    queryFn: () => listGoals(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const { data: reminders = [] } = useQuery({
    queryKey: ['reminders', uid],
    queryFn: () => listReminders(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const { data: activities = [] } = useQuery({
    queryKey: ['activities', uid],
    queryFn: () => listActivities(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const totalGoals = goals.length;
  const completedGoals = goals.filter((g) => g.status === 'completed').length;
  const overdueGoals = goals.filter((g) => g.status === 'overdue' || isGoalOverdue(g.deadline, g.status)).length;
  const activeGoals = goals.filter((g) => g.status === 'in_progress').length;
  const avgProgress =
    totalGoals > 0 ? Math.round(goals.reduce((acc, g) => acc + (g.progress || 0), 0) / totalGoals) : 0;

  const upcomingDeadlines = goals
    .filter((g) => g.status !== 'completed' && g.deadline)
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'))
    .slice(0, 5);

  const todaysReminders = reminders.filter(
    (r) => r.isActive && (r.frequency === 'daily' || r.scheduledDate === todayStr),
  );

  const latestBoard = boards[0];
  const matchedTemplate = latestBoard?.templateId
    ? BOARD_TEMPLATES.find((tpl) => tpl.id === latestBoard.templateId)
    : undefined;

  const formattedDate = new Intl.DateTimeFormat(
    language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : language === 'ta' ? 'ta-IN' : 'en-US',
    { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' },
  ).format(new Date());

  return (
    <AppLayout title={t('nav.dashboard')}>
      <div className="space-y-8">
        {/* Welcome banner */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-stone-200 dark:border-stone-800">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">{formattedDate}</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              {t('dash.welcome')}, {profile?.fullName?.split(' ')[0] || user?.displayName?.split(' ')[0] || 'Dreamer'}
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              “{todayQuote.text}”
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/goals?new=1"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t('dash.quickAddGoal')}</span>
            </Link>
            <Link
              to="/templates"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-stone-300 dark:border-stone-700 text-sm font-medium hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
            >
              <Palette className="w-4 h-4" />
              <span>{t('dash.newBoard')}</span>
            </Link>
          </div>
        </section>

        {/* KPI Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: t('dash.totalGoals'), value: totalGoals, tone: 'text-[#292524] dark:text-[#F5F2EE]' },
            { label: t('dash.completedGoals'), value: completedGoals, tone: 'text-emerald-700 dark:text-emerald-400' },
            { label: t('dash.activeGoals'), value: activeGoals, tone: 'text-[#6D28D9] dark:text-[#C4B5FD]' },
            { label: t('dash.overdueGoals'), value: overdueGoals, tone: overdueGoals > 0 ? 'text-red-700 dark:text-red-400' : 'text-stone-600 dark:text-stone-300' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-5 space-y-2"
            >
              <p className="text-xs text-stone-500 dark:text-stone-400">{stat.label}</p>
              <p className={`font-display text-3xl font-semibold tabular-nums ${stat.tone}`}>
                {loadingGoals ? '—' : stat.value}
              </p>
            </div>
          ))}
        </section>

        {/* Progress Overview + Vision Board Preview */}
        <section className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-xl font-semibold">{t('dash.boardPreview')}</h3>
              {latestBoard && (
                <Link
                  to={`/studio/${latestBoard.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline whitespace-nowrap"
                >
                  <span>{t('dash.openStudio')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            {loadingBoards ? (
              <div className="h-56 rounded-xl bg-stone-100 dark:bg-stone-800 animate-pulse" />
            ) : latestBoard ? (
              <Link
                to={`/studio/${latestBoard.id}`}
                className="group block rounded-xl overflow-hidden border border-stone-200 dark:border-stone-700"
              >
                <div
                  className="h-56 p-6 flex flex-col justify-between relative"
                  style={{ background: latestBoard.background || matchedTemplate?.gradientStyle || '#FFF9F0' }}
                >
                  <div className="flex items-center justify-between text-xs text-stone-600">
                    <span>{latestBoard.elementsCount} elements</span>
                    <span>{latestBoard.isPublic ? 'Shared link' : 'Private'}</span>
                  </div>
                  <div>
                    <p
                      className="font-display text-2xl sm:text-3xl font-semibold"
                      style={{ color: latestBoard.background === '#23201E' ? '#FFF9F0' : '#292524' }}
                    >
                      {latestBoard.title}
                    </p>
                    {latestBoard.description && (
                      <p
                        className="mt-1 text-xs line-clamp-2 opacity-80"
                        style={{ color: latestBoard.background === '#23201E' ? '#E7E5E4' : '#57534E' }}
                      >
                        {latestBoard.description}
                      </p>
                    )}
                  </div>
                </div>
              </Link>
            ) : (
              <div className="rounded-xl border border-dashed border-stone-300 dark:border-stone-700 bg-[#FFF9F0] dark:bg-[#1C1A18] p-8 text-center space-y-4">
                <p className="text-sm text-stone-600 dark:text-stone-300 max-w-md mx-auto">
                  {t('dash.noBoardsYet')}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link
                    to="/studio"
                    className="px-4 py-2 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-xs font-medium"
                  >
                    {t('studio.blankCanvas')}
                  </Link>
                  <Link
                    to="/templates"
                    className="px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium"
                  >
                    {t('hero.ctaSecondary')}
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">{t('dash.progressOverview')}</h3>
              <Link to="/analytics" className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline">
                {t('nav.analytics')} →
              </Link>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-stone-600 dark:text-stone-400">{t('ana.overall')}</span>
                <span className="font-display text-2xl font-semibold tabular-nums">{avgProgress}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#6D28D9] dark:bg-[#A78BFA] transition-all duration-300"
                  style={{ width: `${avgProgress}%` }}
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-stone-100 dark:border-stone-800">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" />
                  <span>{t('dash.todaysReminders')}</span>
                </h4>
                <Link to="/reminders" className="text-xs text-[#6D28D9] dark:text-[#C4B5FD] hover:underline">
                  Manage
                </Link>
              </div>
              {todaysReminders.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400">{t('dash.noRemindersToday')}</p>
              ) : (
                <ul className="space-y-2">
                  {todaysReminders.slice(0, 4).map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center justify-between gap-3 text-sm py-1.5 border-b border-stone-100 dark:border-stone-800/80 last:border-0"
                    >
                      <span className="truncate">{r.title}</span>
                      <span className="text-xs font-mono tabular-nums text-stone-500 shrink-0">
                        {r.reminderTime}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* Deadlines & Recent Activity */}
        <section className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold flex items-center gap-2">
                <Calendar className="w-4 h-4 opacity-70" />
                <span>{t('dash.upcomingDeadlines')}</span>
              </h3>
              <Link to="/goals" className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline">
                {t('nav.goals')} →
              </Link>
            </div>
            {upcomingDeadlines.length === 0 ? (
              <p className="text-sm text-stone-500 dark:text-stone-400">{t('dash.noGoalsYet')}</p>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {upcomingDeadlines.map((g) => {
                  const left = daysUntil(g.deadline);
                  const overdue = left !== null && left < 0;
                  return (
                    <div key={g.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{g.title}</p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          {t(`cat.${g.category}`)} · {g.progress}% · {t(`status.${g.status}`)}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-medium tabular-nums whitespace-nowrap shrink-0 ${
                          overdue ? 'text-red-700 dark:text-red-400' : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        {left === null
                          ? g.deadline
                          : overdue
                            ? `${Math.abs(left)} ${t('goals.overdueBy')}`
                            : left === 0
                              ? t('goals.dueToday')
                              : `${left} ${t('goals.daysLeft')}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4">
            <h3 className="font-display text-xl font-semibold">{t('dash.recentActivity')}</h3>
            {activities.length === 0 ? (
              <p className="text-sm text-stone-500 dark:text-stone-400">{t('dash.noActivity')}</p>
            ) : (
              <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                {activities.slice(0, 7).map((act) => (
                  <li key={act.id} className="py-2.5 text-sm text-stone-700 dark:text-stone-300">
                    {act.description}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
