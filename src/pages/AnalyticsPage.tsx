import { useQuery } from '@tanstack/react-query';
import { Award } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { listBoards, listGoals } from '../lib/db';
import { isGoalOverdue } from '../lib/validation';

const COLORS = ['#6D28D9', '#A78BFA', '#FFCBA4', '#0F766E', '#D97706', '#292524'];

export function AnalyticsPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const uid = user?.uid ?? '';

  const { data: goals = [] } = useQuery({
    queryKey: ['goals', uid],
    queryFn: () => listGoals(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const { data: boards = [] } = useQuery({
    queryKey: ['boards', uid],
    queryFn: () => listBoards(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const total = goals.length;
  const completed = goals.filter((g) => g.status === 'completed').length;
  const inProgress = goals.filter((g) => g.status === 'in_progress').length;
  const overdue = goals.filter((g) => g.status === 'overdue' || isGoalOverdue(g.deadline, g.status)).length;
  const pending = Math.max(0, total - completed - inProgress - overdue);
  const overallPct =
    total > 0 ? Math.round(goals.reduce((s, g) => s + (g.progress || 0), 0) / total) : 0;

  const totalMilestonesCompleted = goals.reduce((s, g) => s + (g.completedMilestones ?? 0), 0);

  const categoryMap = new Map<string, { sum: number; count: number }>();
  goals.forEach((g) => {
    const entry = categoryMap.get(g.category) ?? { sum: 0, count: 0 };
    entry.sum += g.progress || 0;
    entry.count += 1;
    categoryMap.set(g.category, entry);
  });
  const categoryData = Array.from(categoryMap.entries()).map(([cat, v]) => ({
    name: t(`cat.${cat}`),
    progress: Math.round(v.sum / v.count),
    count: v.count,
  }));

  const statusData = [
    { name: t('status.completed'), value: completed },
    { name: t('status.in_progress'), value: inProgress },
    { name: t('status.not_started'), value: pending },
    { name: t('status.overdue'), value: overdue },
  ].filter((d) => d.value > 0);

  const badges = [
    { title: 'First Vision Board', desc: 'Created at least 1 vision board', earned: boards.length >= 1 },
    { title: 'Goal Setter', desc: 'Added 3 or more goals', earned: goals.length >= 3 },
    { title: 'First Achievement', desc: 'Completed your first goal', earned: completed >= 1 },
    { title: 'Milestone Builder', desc: 'Completed 5 milestones', earned: totalMilestonesCompleted >= 5 },
  ];

  return (
    <AppLayout title={t('ana.title')}>
      <div className="space-y-8">
        <p className="text-sm text-stone-600 dark:text-stone-400">{t('ana.subtitle')}</p>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: t('dash.totalGoals'), val: total },
            { label: t('dash.completedGoals'), val: completed },
            { label: t('dash.activeGoals'), val: inProgress },
            { label: t('dash.overdueGoals'), val: overdue },
            { label: t('ana.overall'), val: `${overallPct}%` },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-5 space-y-1.5"
            >
              <p className="text-xs text-stone-500 dark:text-stone-400">{k.label}</p>
              <p className="font-display text-3xl font-semibold tabular-nums">{k.val}</p>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold">{t('ana.categoryBreakdown')}</h2>
            {categoryData.length === 0 ? (
              <p className="text-sm text-stone-500 py-14 text-center">{t('dash.noGoalsYet')}</p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="progress" fill="#6D28D9" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <section className="lg:col-span-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold">{t('ana.statusBreakdown')}</h2>
            {statusData.length === 0 ? (
              <p className="text-sm text-stone-500 py-14 text-center">{t('dash.noGoalsYet')}</p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={56} outerRadius={92} paddingAngle={3}>
                      {statusData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold">{t('ana.achievements')}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {badges.map((b) => (
              <div
                key={b.title}
                className={`rounded-xl border p-5 space-y-2 ${
                  b.earned
                    ? 'border-[#A78BFA] bg-[#EDE9FE]/50 dark:bg-[#312651]/50'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] opacity-60'
                }`}
              >
                <Award className={`w-5 h-5 ${b.earned ? 'text-[#6D28D9] dark:text-[#C4B5FD]' : 'text-stone-400'}`} />
                <p className="text-sm font-semibold">{b.title}</p>
                <p className="text-xs text-stone-600 dark:text-stone-400">{b.desc}</p>
                <p className="text-xs font-medium">{b.earned ? 'Unlocked' : 'Locked'}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
