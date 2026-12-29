import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, Plus, Trash2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { DAILY_AFFIRMATIONS, getTodayQuote } from '../data/quotes';
import { useI18n } from '../i18n/I18nContext';
import {
  addElementToBoard,
  createQuoteEntry,
  deleteQuoteEntry,
  listBoards,
  listQuotes,
  toggleQuoteFavorite,
} from '../lib/db';

export function MotivationPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const qc = useQueryClient();
  const uid = user?.uid ?? '';
  const todayQuote = getTodayQuote();

  const [checkinText, setCheckinText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [selectedBoardId, setSelectedBoardId] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const { data: entries = [] } = useQuery({
    queryKey: ['quotes', uid],
    queryFn: () => listQuotes(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const { data: boards = [] } = useQuery({
    queryKey: ['boards', uid],
    queryFn: () => listBoards(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  const addEntryMut = useMutation({
    mutationFn: (input: { text: string; author?: string; kind: 'quote' | 'affirmation' | 'note' | 'checkin' }) =>
      createQuoteEntry(uid, input),
    onSuccess: () => {
      setCheckinText('');
      setNoteText('');
      setStatusMsg('Saved to your Motivation Center.');
      void qc.invalidateQueries({ queryKey: ['quotes', uid] });
      void qc.invalidateQueries({ queryKey: ['activities', uid] });
    },
  });

  const favMut = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) => toggleQuoteFavorite(id, next),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['quotes', uid] }),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteQuoteEntry(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['quotes', uid] }),
  });

  const sendToBoard = async (quoteText: string) => {
    const target = selectedBoardId || boards[0]?.id;
    if (!target) {
      setStatusMsg('Create a vision board first to add quotes onto it.');
      return;
    }
    try {
      await addElementToBoard(target, uid, {
        elementType: 'quote',
        content: `“${quoteText}”`,
        positionX: 120,
        positionY: 120,
        width: 340,
        height: 150,
        zIndex: 50,
        fontFamily: 'Fraunces',
        fontSize: 20,
        textColor: '#292524',
        bgColor: '#EDE9FE',
        borderRadius: 16,
      });
      setStatusMsg('Added quote card to your vision board.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : t('common.errorGeneric'));
    }
  };

  const handleCheckin = (e: FormEvent) => {
    e.preventDefault();
    if (!checkinText.trim()) return;
    addEntryMut.mutate({ text: checkinText.trim(), kind: 'checkin' });
  };

  const handleNote = (e: FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    addEntryMut.mutate({ text: noteText.trim(), kind: 'affirmation' });
  };

  return (
    <AppLayout title={t('mot.title')}>
      <div className="space-y-8">
        <p className="text-sm text-stone-600 dark:text-stone-400">{t('mot.subtitle')}</p>

        {statusMsg && (
          <div className="p-3.5 rounded-lg bg-[#EDE9FE] dark:bg-[#312651] text-sm text-[#4C1D95] dark:text-[#DDD6FE]">
            {statusMsg}
          </div>
        )}

        {/* Daily Quote Hero */}
        <section
          className="rounded-2xl border border-stone-200 dark:border-stone-800 p-8 sm:p-10 space-y-5"
          style={{ background: 'linear-gradient(135deg, #FFF9F0 0%, #EDE9FE 100%)' }}
        >
          <p className="text-xs font-medium text-[#6D28D9]">{t('mot.dailyQuote')}</p>
          <blockquote className="font-display text-2xl sm:text-3xl font-medium text-[#292524] leading-snug max-w-3xl">
            “{todayQuote.text}”
          </blockquote>
          <p className="text-xs text-stone-600">— {todayQuote.author}</p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {boards.length > 0 && (
              <select
                value={selectedBoardId || boards[0]?.id || ''}
                onChange={(e) => setSelectedBoardId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-white border border-stone-300 text-xs text-[#292524]"
              >
                {boards.map((b) => (
                  <option key={b.id} value={b.id}>{b.title}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => void sendToBoard(todayQuote.text)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#292524] text-white text-xs font-medium hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('mot.addToBoard')}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                addEntryMut.mutate({ text: todayQuote.text, author: todayQuote.author, kind: 'quote' })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-stone-300 text-xs font-medium text-[#292524] hover:bg-stone-50"
            >
              <Heart className="w-3.5 h-3.5" />
              <span>{t('mot.saveFavorite')}</span>
            </button>
          </div>
        </section>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-6">
            <form
              onSubmit={handleCheckin}
              className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-3"
            >
              <h2 className="font-display text-xl font-semibold">{t('mot.dailyCheckin')}</h2>
              <textarea
                rows={3}
                maxLength={600}
                value={checkinText}
                onChange={(e) => setCheckinText(e.target.value)}
                placeholder={t('mot.checkinPlaceholder')}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
              />
              <button
                type="submit"
                disabled={addEntryMut.isPending}
                className="px-4 py-2 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium"
              >
                {t('mot.saveCheckin')}
              </button>
            </form>

            <form
              onSubmit={handleNote}
              className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-3"
            >
              <h2 className="font-display text-xl font-semibold">{t('mot.addAffirmation')}</h2>
              <textarea
                rows={2}
                maxLength={600}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={t('mot.affirmationPlaceholder')}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
              />
              <button
                type="submit"
                disabled={addEntryMut.isPending}
                className="px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-sm font-medium hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                {t('common.save')}
              </button>
            </form>

            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-3">
              <h3 className="font-display text-lg font-semibold">Daily affirmations</h3>
              <ul className="space-y-2.5">
                {DAILY_AFFIRMATIONS.map((aff) => (
                  <li key={aff} className="text-sm text-stone-700 dark:text-stone-300 pb-2 border-b border-stone-100 dark:border-stone-800 last:border-0">
                    {aff}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <section className="lg:col-span-6 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-6 space-y-4 h-fit">
            <h2 className="font-display text-xl font-semibold">{t('mot.savedNotes')}</h2>
            {entries.length === 0 ? (
              <p className="text-sm text-stone-500">Save your favorite quotes or daily check-ins to revisit them here.</p>
            ) : (
              <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                {entries.map((entry) => (
                  <li key={entry.id} className="py-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs text-stone-500 capitalize">{entry.kind}</p>
                        <p className="text-sm text-[#292524] dark:text-[#F5F2EE] leading-relaxed">{entry.text}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => favMut.mutate({ id: entry.id, next: !entry.isFavorite })}
                          className={`p-1.5 rounded ${entry.isFavorite ? 'text-rose-600' : 'text-stone-400'}`}
                          aria-label="Toggle favorite"
                        >
                          <Heart className="w-4 h-4" fill={entry.isFavorite ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => delMut.mutate(entry.id)}
                          className="p-1.5 rounded text-stone-400 hover:text-red-600"
                          aria-label={t('common.delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void sendToBoard(entry.text)}
                      className="text-xs text-[#6D28D9] dark:text-[#C4B5FD] hover:underline"
                    >
                      {t('mot.addToBoard')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
