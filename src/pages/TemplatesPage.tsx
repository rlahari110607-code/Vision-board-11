import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../contexts/AuthContext';
import { BOARD_TEMPLATES, type BoardTemplate } from '../data/templates';
import { useI18n } from '../i18n/I18nContext';
import { createBoardWithElements } from '../lib/db';

export function TemplatesPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [errorMsg, setErrorMsg] = useState('');
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const categories = ['All', ...Array.from(new Set(BOARD_TEMPLATES.map((tpl) => tpl.category)))];
  const filtered =
    selectedCategory === 'All'
      ? BOARD_TEMPLATES
      : BOARD_TEMPLATES.filter((tpl) => tpl.category === selectedCategory);

  const applyMutation = useMutation({
    mutationFn: async (template: BoardTemplate | null) => {
      if (!user) throw new Error('Please sign in first.');
      if (!user.emailVerified) throw new Error(t('auth.verifyNotice'));
      if (!template) {
        return createBoardWithElements(user.uid, {
          title: 'Untitled Vision Board',
          background: '#FFF9F0',
          previewAccent: '#A78BFA',
        });
      }
      return createBoardWithElements(
        user.uid,
        {
          title: template.title,
          description: template.description,
          templateId: template.id,
          background: template.background,
          previewAccent: template.previewAccent,
        },
        template.elements,
      );
    },
    onSuccess: (boardId) => {
      setApplyingId(null);
      if (user) void qc.invalidateQueries({ queryKey: ['boards', user.uid] });
      navigate(`/studio/${boardId}`);
    },
    onError: (err) => {
      setApplyingId(null);
      setErrorMsg(err instanceof Error ? err.message : t('common.errorGeneric'));
    },
  });

  const handleApply = (tpl: BoardTemplate | null) => {
    setErrorMsg('');
    setApplyingId(tpl ? tpl.id : 'blank');
    applyMutation.mutate(tpl);
  };

  return (
    <AppLayout title={t('templates.title')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <p className="text-sm text-stone-600 dark:text-stone-400 max-w-xl">
            {t('templates.subtitle')}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 bg-stone-100 dark:bg-stone-800/80 p-1 rounded-lg">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-white dark:bg-[#221F1D] text-[#292524] dark:text-[#F5F2EE] shadow-sm'
                    : 'text-stone-600 dark:text-stone-400 hover:text-[#292524] dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Blank Canvas Option */}
          <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 bg-[#FFF9F0] dark:bg-[#1C1A18] p-6 flex flex-col justify-between gap-6">
            <div className="h-44 rounded-xl border border-stone-200/80 dark:border-stone-700 bg-white/70 dark:bg-[#221F1D]/60 flex items-center justify-center">
              <Plus className="w-8 h-8 text-stone-400" strokeWidth={1.4} />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-semibold">{t('templates.blankTitle')}</h2>
              <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                {t('templates.blankDesc')}
              </p>
            </div>
            <button
              type="button"
              disabled={applyMutation.isPending}
              onClick={() => handleApply(null)}
              className="w-full px-4 py-2.5 rounded-lg border border-stone-300 dark:border-stone-700 text-sm font-medium hover:bg-white dark:hover:bg-stone-800 transition-colors disabled:opacity-60"
            >
              {applyingId === 'blank' ? t('common.loading') : t('studio.blankCanvas')}
            </button>
          </div>

          {filtered.map((tpl) => {
            const darkCard = tpl.id === 'luxury-lifestyle' || tpl.id === 'entrepreneur';
            return (
              <div
                key={tpl.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] overflow-hidden flex flex-col"
              >
                <div className="h-48 w-full relative overflow-hidden" style={{ background: tpl.gradientStyle }}>
                  {tpl.coverImage ? (
                    <SafeImage
                      src={tpl.coverImage}
                      alt={tpl.title}
                      className="w-full h-full object-cover"
                      fallbackLabel={tpl.title}
                      fallbackGradient={tpl.gradientStyle}
                    />
                  ) : (
                    <div className="w-full h-full p-5 flex flex-col justify-between">
                      <div className="flex items-center gap-1.5">
                        {tpl.palette.map((hex, i) => (
                          <span
                            key={i}
                            className="w-4 h-4 rounded-full border border-black/10"
                            style={{ background: hex }}
                          />
                        ))}
                      </div>
                      <p
                        className="font-display text-2xl font-semibold leading-snug"
                        style={{ color: darkCard ? '#FFF9F0' : '#292524' }}
                      >
                        {tpl.title.replace(' Vision Board', '')}
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {tpl.category} · {tpl.elements.length} editable items
                    </p>
                    <h2 className="font-display text-xl font-semibold">{tpl.title}</h2>
                    <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={applyMutation.isPending}
                    onClick={() => handleApply(tpl)}
                    className="w-full px-4 py-2.5 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-60"
                  >
                    {applyingId === tpl.id ? t('common.loading') : t('templates.apply')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
