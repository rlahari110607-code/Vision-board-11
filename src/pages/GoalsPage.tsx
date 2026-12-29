import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Circle, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import {
  createGoal,
  createMilestone,
  deleteGoal,
  deleteMilestone,
  listBoards,
  listGoals,
  listMilestones,
  toggleMilestone,
  updateGoal,
} from '../lib/db';
import { daysUntil, formatIsoDate, isGoalOverdue } from '../lib/validation';
import type { Goal, GoalCategory, GoalPriority, GoalStatus } from '../types';

const CATEGORIES: GoalCategory[] = [
  'career',
  'finance',
  'health',
  'travel',
  'education',
  'personal',
  'relationships',
  'creativity',
  'luxury',
  'wellness',
];

const PRIORITIES: GoalPriority[] = ['high', 'medium', 'low'];
const STATUSES: GoalStatus[] = ['not_started', 'in_progress', 'completed', 'overdue', 'on_hold'];

export function GoalsPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const uid = user?.uid ?? '';

  const [searchTerm, setSearchTerm] = useState('');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPrio, setFilterPrio] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'deadline' | 'created' | 'priority' | 'progress'>('deadline');

  const [showModal, setShowModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [activeGoalForMs, setActiveGoalForMs] = useState<Goal | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GoalCategory>('personal');
  const [priority, setPriority] = useState<GoalPriority>('medium');
  const [status, setStatus] = useState<GoalStatus>('not_started');
  const [progress, setProgress] = useState(0);
  const [startDate, setStartDate] = useState(formatIsoDate(new Date()));
  const [deadline, setDeadline] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [boardId, setBoardId] = useState('');

  // Milestone form
  const [msTitle, setMsTitle] = useState('');
  const [msDeadline, setMsDeadline] = useState('');

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const { data: goals = [], isLoading } = useQuery({
    queryKey: ['goals', uid],
    queryFn: () => listGoals(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const { data: boards = [] } = useQuery({
    queryKey: ['boards', uid],
    queryFn: () => listBoards(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const { data: milestones = [] } = useQuery({
    queryKey: ['milestones', activeGoalForMs?.id],
    queryFn: () => listMilestones(uid, activeGoalForMs!.id),
    enabled: Boolean(uid && activeGoalForMs?.id),
  });

  const openCreateModal = () => {
    setEditingGoal(null);
    setTitle('');
    setDescription('');
    setCategory('personal');
    setPriority('medium');
    setStatus('not_started');
    setProgress(0);
    setStartDate(formatIsoDate(new Date()));
    setDeadline('');
    setImageUrl('');
    setNotes('');
    setBoardId('');
    setShowModal(true);
  };

  const openEditModal = (g: Goal) => {
    setEditingGoal(g);
    setTitle(g.title);
    setDescription(g.description || '');
    setCategory(g.category);
    setPriority(g.priority);
    setStatus(g.status);
    setProgress(g.progress);
    setStartDate(g.startDate || formatIsoDate(new Date()));
    setDeadline(g.deadline || '');
    setImageUrl(g.imageUrl || '');
    setNotes(g.notes || '');
    setBoardId(g.boardId || '');
    setShowModal(true);
  };

  const saveGoalMut = useMutation({
    mutationFn: async () => {
      if (!uid || !user?.emailVerified) throw new Error(t('auth.verifyNotice'));
      const computedStatus: GoalStatus =
        progress === 100
          ? 'completed'
          : isGoalOverdue(deadline, status)
            ? 'overdue'
            : status;
      const payload = {
        title,
        description,
        category,
        priority,
        status: computedStatus,
        progress: computedStatus === 'completed' ? 100 : progress,
        startDate,
        deadline,
        imageUrl,
        notes,
        boardId,
      };
      if (editingGoal) {
        await updateGoal(uid, editingGoal.id, payload, editingGoal.status === 'completed');
      } else {
        await createGoal(uid, payload);
      }
    },
    onSuccess: () => {
      setShowModal(false);
      void qc.invalidateQueries({ queryKey: ['goals', uid] });
      void qc.invalidateQueries({ queryKey: ['activities', uid] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : t('common.errorGeneric')),
  });

  const deleteGoalMut = useMutation({
    mutationFn: (id: string) => deleteGoal(uid, id),
    onSuccess: () => {
      setConfirmDeleteId(null);
      if (activeGoalForMs?.id === confirmDeleteId) setActiveGoalForMs(null);
      void qc.invalidateQueries({ queryKey: ['goals', uid] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : t('common.errorGeneric')),
  });

  const addMsMut = useMutation({
    mutationFn: async () => {
      if (!activeGoalForMs || !msTitle.trim()) return;
      await createMilestone(uid, activeGoalForMs.id, {
        title: msTitle.trim(),
        deadline: msDeadline || undefined,
      });
    },
    onSuccess: () => {
      setMsTitle('');
      setMsDeadline('');
      void qc.invalidateQueries({ queryKey: ['milestones', activeGoalForMs?.id] });
      void qc.invalidateQueries({ queryKey: ['goals', uid] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : t('common.errorGeneric')),
  });

  const toggleMsMut = useMutation({
    mutationFn: async ({ msId, next, msText }: { msId: string; next: boolean; msText: string }) => {
      if (!activeGoalForMs) return;
      await toggleMilestone(uid, activeGoalForMs.id, msId, next, msText);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['milestones', activeGoalForMs?.id] });
      void qc.invalidateQueries({ queryKey: ['goals', uid] });
      void qc.invalidateQueries({ queryKey: ['activities', uid] });
    },
  });

  const deleteMsMut = useMutation({
    mutationFn: async (msId: string) => {
      if (!activeGoalForMs) return;
      await deleteMilestone(uid, activeGoalForMs.id, msId);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['milestones', activeGoalForMs?.id] });
      void qc.invalidateQueries({ queryKey: ['goals', uid] });
    },
  });

  const prioWeight: Record<GoalPriority, number> = { high: 3, medium: 2, low: 1 };

  const processed = goals
    .map((g) => ({
      ...g,
      effectiveStatus: isGoalOverdue(g.deadline, g.status) ? ('overdue' as GoalStatus) : g.status,
    }))
    .filter((g) => {
      if (filterCat !== 'all' && g.category !== filterCat) return false;
      if (filterStatus !== 'all' && g.effectiveStatus !== filterStatus) return false;
      if (filterPrio !== 'all' && g.priority !== filterPrio) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return g.title.toLowerCase().includes(q) || (g.description || '').toLowerCase().includes(q);
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'deadline') return (a.deadline || '9999').localeCompare(b.deadline || '9999');
      if (sortBy === 'priority') return prioWeight[b.priority] - prioWeight[a.priority];
      if (sortBy === 'progress') return b.progress - a.progress;
      return 0;
    });

  const handleGoalSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!title.trim()) {
      setErrorMsg('Please enter a goal title.');
      return;
    }
    saveGoalMut.mutate();
  };

  return (
    <AppLayout title={t('goals.title')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-stone-600 dark:text-stone-400">{t('goals.subtitle')}</p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t('goals.newGoal')}</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('goals.search')}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA]"
            />
          </div>

          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-sm"
          >
            <option value="all">{t('goals.allCategories')}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{t(`cat.${c}`)}</option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-sm"
          >
            <option value="all">{t('goals.allStatuses')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{t(`status.${s}`)}</option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={filterPrio}
              onChange={(e) => setFilterPrio(e.target.value)}
              className="flex-1 px-2.5 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-sm min-w-0"
            >
              <option value="all">{t('goals.allPriorities')}</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{t(`prio.${p}`)}</option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="flex-1 px-2.5 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-sm min-w-0"
              aria-label="Sort goals"
            >
              <option value="deadline">{t('goals.sortDeadline')}</option>
              <option value="priority">{t('goals.sortPriority')}</option>
              <option value="progress">{t('goals.sortProgress')}</option>
              <option value="created">{t('goals.sortCreated')}</option>
            </select>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200">
            {errorMsg}
          </div>
        )}

        {/* Goals Grid */}
        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-56 rounded-2xl bg-stone-200/70 dark:bg-stone-800 animate-pulse" />
            ))}
          </div>
        ) : processed.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 bg-[#FFF9F0] dark:bg-[#1C1A18] p-12 text-center space-y-4">
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {goals.length === 0 ? t('dash.noGoalsYet') : t('goals.noMatch')}
            </p>
            {goals.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="px-5 py-2.5 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium"
              >
                {t('goals.newGoal')}
              </button>
            )}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {processed.map((g) => {
              const left = daysUntil(g.deadline);
              const overdue = g.effectiveStatus === 'overdue';
              return (
                <article
                  key={g.id}
                  className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] overflow-hidden flex flex-col"
                >
                  {g.imageUrl && (
                    <div className="h-36 w-full overflow-hidden">
                      <SafeImage src={g.imageUrl} alt={g.title} className="w-full h-full object-cover" fallbackLabel={g.title} />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {t(`cat.${g.category}`)} · {t(`prio.${g.priority}`)} ·{' '}
                        <span className={overdue ? 'text-red-700 dark:text-red-400 font-medium' : g.effectiveStatus === 'completed' ? 'text-emerald-700 dark:text-emerald-400 font-medium' : ''}>
                          {t(`status.${g.effectiveStatus}`)}
                        </span>
                      </p>
                      <h2 className="font-display text-xl font-semibold leading-snug">{g.title}</h2>
                      {g.description && (
                        <p className="text-sm text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                          {g.description}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs text-stone-600 dark:text-stone-400 tabular-nums">
                          <span>{g.progress}%</span>
                          {g.deadline && (
                            <span className={overdue ? 'text-red-700 dark:text-red-400 font-medium' : ''}>
                              {left === null
                                ? g.deadline
                                : overdue
                                  ? `${Math.abs(left)} ${t('goals.overdueBy')}`
                                  : left === 0
                                    ? t('goals.dueToday')
                                    : `${left} ${t('goals.daysLeft')}`}
                            </span>
                          )}
                        </div>
                        <div className="h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              g.effectiveStatus === 'completed'
                                ? 'bg-emerald-600'
                                : overdue
                                  ? 'bg-red-600'
                                  : 'bg-[#6D28D9] dark:bg-[#A78BFA]'
                            }`}
                            style={{ width: `${g.progress}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveGoalForMs(g)}
                          className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline"
                        >
                          {t('goals.milestones')} ({g.completedMilestones ?? 0}/{g.milestoneCount ?? 0})
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(g)}
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                            aria-label={t('common.edit')}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(g.id)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            aria-label={t('common.delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Goal Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
          <form
            onSubmit={handleGoalSubmit}
            className="max-w-xl w-full rounded-2xl bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-800 p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold">
                {editingGoal ? t('goals.editGoal') : t('goals.newGoal')}
              </h2>
              <button type="button" onClick={() => setShowModal(false)} aria-label={t('common.close')}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                  {t('goals.fieldTitle')} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                  {t('goals.fieldDesc')}
                </label>
                <textarea
                  rows={2}
                  maxLength={1500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('goals.fieldCategory')}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GoalCategory)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{t(`cat.${c}`)}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('goals.fieldPriority')}
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as GoalPriority)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{t(`prio.${p}`)}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('goals.fieldStatus')}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => {
                      const next = e.target.value as GoalStatus;
                      setStatus(next);
                      if (next === 'completed') setProgress(100);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{t(`status.${s}`)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('goals.fieldStart')}
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('goals.fieldDeadline')}
                  </label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-stone-600 dark:text-stone-400 mb-1">
                  <span>{t('goals.fieldProgress')}</span>
                  <span className="tabular-nums font-medium">{progress}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="w-full accent-[#6D28D9]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('goals.fieldBoard')}
                  </label>
                  <select
                    value={boardId}
                    onChange={(e) => setBoardId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  >
                    <option value="">{t('goals.noneBoard')}</option>
                    {boards.map((b) => (
                      <option key={b.id} value={b.id}>{b.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    {t('goals.fieldImage')}
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                  {t('goals.fieldNotes')}
                </label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-sm"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={saveGoalMut.isPending}
                className="px-5 py-2 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium disabled:opacity-60"
              >
                {saveGoalMut.isPending ? t('common.loading') : t('goals.saveGoal')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Milestones Modal */}
      {activeGoalForMs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-800 p-6 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-stone-500">{t('goals.milestones')}</p>
                <h3 className="font-display text-xl font-semibold">{activeGoalForMs.title}</h3>
              </div>
              <button type="button" onClick={() => setActiveGoalForMs(null)} aria-label={t('common.close')}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addMsMut.mutate();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                required
                maxLength={140}
                value={msTitle}
                onChange={(e) => setMsTitle(e.target.value)}
                placeholder={t('goals.milestoneTitle')}
                className="flex-1 px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
              />
              <input
                type="date"
                value={msDeadline}
                onChange={(e) => setMsDeadline(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
              />
              <button
                type="submit"
                disabled={addMsMut.isPending}
                className="px-4 py-2 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium whitespace-nowrap"
              >
                {t('goals.addMilestone')}
              </button>
            </form>

            {milestones.length === 0 ? (
              <p className="text-sm text-stone-500 text-center py-6">
                Add your first milestone to track step-by-step progress.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                {milestones.map((m) => (
                  <li key={m.id} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        toggleMsMut.mutate({ msId: m.id, next: !m.isCompleted, msText: m.title })
                      }
                      className="flex items-start gap-3 text-left flex-1 min-w-0"
                    >
                      {m.isCompleted ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-stone-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className={`text-sm font-medium ${m.isCompleted ? 'line-through text-stone-400' : ''}`}>
                          {m.title}
                        </p>
                        {m.deadline && (
                          <p className="text-xs text-stone-500 tabular-nums">{m.deadline}</p>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMsMut.mutate(m.id)}
                      className="p-1.5 rounded text-stone-400 hover:text-red-600"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Delete Goal Confirmation */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-800 p-6 space-y-4">
            <h3 className="font-display text-xl font-semibold">Delete goal?</h3>
            <p className="text-sm text-stone-600 dark:text-stone-400">{t('goals.deleteConfirm')}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-sm"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => deleteGoalMut.mutate(confirmDeleteId)}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium"
              >
                {t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
