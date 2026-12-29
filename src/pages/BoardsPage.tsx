import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Plus, Share2, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { createBoardWithElements, deleteBoard, listBoards } from '../lib/db';

export function BoardsPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const uid = user?.uid ?? '';
  const [newTitle, setNewTitle] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { data: boards = [], isLoading } = useQuery({
    queryKey: ['boards', uid],
    queryFn: () => listBoards(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const createMut = useMutation({
    mutationFn: async (title: string) => {
      return createBoardWithElements(uid, {
        title: title.trim() || 'My Vision Board',
        background: '#FFF9F0',
        previewAccent: '#A78BFA',
      });
    },
    onSuccess: (boardId) => {
      void qc.invalidateQueries({ queryKey: ['boards', uid] });
      navigate(`/studio/${boardId}`);
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : t('common.errorGeneric')),
  });

  const deleteMut = useMutation({
    mutationFn: (boardId: string) => deleteBoard(boardId, uid),
    onSuccess: () => {
      setConfirmDeleteId(null);
      void qc.invalidateQueries({ queryKey: ['boards', uid] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : t('common.errorGeneric')),
  });

  return (
    <AppLayout title={t('nav.boards')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Create, organize, and return to every vision board you design.
          </p>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/templates"
              className="px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-sm font-medium hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              {t('templates.title')}
            </Link>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t('studio.blankCanvas')}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200">
            {errorMsg}
          </div>
        )}

        {showCreate && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate(newTitle);
            }}
            className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
                {t('studio.boardTitle')}
              </label>
              <input
                type="text"
                autoFocus
                required
                maxLength={120}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. 2027 Dream Year"
                className="w-full px-3.5 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA]"
              />
            </div>
            <button
              type="submit"
              disabled={createMut.isPending}
              className="px-5 py-2 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium disabled:opacity-60"
            >
              {createMut.isPending ? t('common.loading') : t('common.create')}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-sm"
            >
              {t('common.cancel')}
            </button>
          </form>
        )}

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-56 rounded-2xl bg-stone-200/70 dark:bg-stone-800 animate-pulse" />
            ))}
          </div>
        ) : boards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 bg-[#FFF9F0] dark:bg-[#1C1A18] p-12 text-center space-y-4">
            <h2 className="font-display text-2xl font-semibold">Start your first vision board</h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md mx-auto">
              {t('dash.noBoardsYet')}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="px-5 py-2.5 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium"
              >
                {t('studio.blankCanvas')}
              </button>
              <Link
                to="/templates"
                className="px-5 py-2.5 rounded-lg border border-stone-300 dark:border-stone-700 text-sm font-medium"
              >
                {t('hero.ctaSecondary')}
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {boards.map((board) => (
              <div
                key={board.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] overflow-hidden flex flex-col"
              >
                <Link
                  to={`/studio/${board.id}`}
                  className="h-44 p-5 flex flex-col justify-between transition-opacity hover:opacity-95"
                  style={{ background: board.background || '#FFF9F0' }}
                >
                  <div className="flex items-center justify-between text-xs text-stone-600">
                    <span>{board.elementsCount} elements</span>
                    {board.isPublic && (
                      <span className="inline-flex items-center gap-1 text-[#6D28D9]">
                        <Share2 className="w-3 h-3" /> Public
                      </span>
                    )}
                  </div>
                  <p
                    className="font-display text-2xl font-semibold leading-snug line-clamp-2"
                    style={{ color: board.background === '#23201E' ? '#FFF9F0' : '#292524' }}
                  >
                    {board.title}
                  </p>
                </Link>

                <div className="p-4 flex items-center justify-between gap-2 border-t border-stone-100 dark:border-stone-800">
                  <Link
                    to={`/studio/${board.id}`}
                    className="text-sm font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline"
                  >
                    {t('dash.openStudio')}
                  </Link>
                  <div className="flex items-center gap-1">
                    {board.isPublic && (
                      <Link
                        to={`/share/${board.id}`}
                        className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                        title="Open share link"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(board.id)}
                      className="p-2 rounded-lg text-stone-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {confirmDeleteId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
            <div className="max-w-sm w-full rounded-2xl bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-800 p-6 space-y-4">
              <h3 className="font-display text-xl font-semibold">Delete vision board?</h3>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                All elements placed on this board will be permanently removed.
              </p>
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
                  disabled={deleteMut.isPending}
                  onClick={() => deleteMut.mutate(confirmDeleteId)}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-60"
                >
                  {t('common.delete')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
