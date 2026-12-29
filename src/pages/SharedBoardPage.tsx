import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SafeImage } from '../components/SafeImage';
import { getBoard, listBoardElements } from '../lib/db';
import type { BoardElement, VisionBoard } from '../types';

export function SharedBoardPage() {
  const { boardId } = useParams<{ boardId: string }>();
  const [board, setBoard] = useState<VisionBoard | null>(null);
  const [elements, setElements] = useState<BoardElement[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!boardId) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const b = await getBoard(boardId!);
        if (!b || !b.isPublic) {
          if (!cancelled) {
            setErrorMsg('This vision board is private or does not exist.');
            setLoading(false);
          }
          return;
        }
        const els = await listBoardElements(boardId!, null, true);
        if (!cancelled) {
          setBoard(b);
          setElements(els);
        }
      } catch {
        if (!cancelled) setErrorMsg('This vision board is private or unavailable.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [boardId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-stone-600">
        Loading vision board…
      </div>
    );
  }

  if (errorMsg || !board) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] dark:bg-[#161413] p-6">
        <div className="max-w-md w-full rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold">Unable to view board</h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">{errorMsg}</p>
          <Link
            to="/"
            className="inline-block px-5 py-2.5 rounded-lg bg-[#292524] text-white text-sm font-medium"
          >
            Go to DREAVIQUE
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#161413] text-[#292524] dark:text-[#F5F2EE] p-4 sm:p-8 space-y-6">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
        <div>
          <p className="text-xs text-stone-500">Shared via DREAVIQUE</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">{board.title}</h1>
        </div>
        <Link
          to="/"
          className="px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
        >
          Create your own
        </Link>
      </div>

      <div className="max-w-6xl mx-auto overflow-auto rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-[#110F0E] p-4 flex justify-center">
        <div
          className="relative rounded-xl overflow-hidden shadow-sm shrink-0"
          style={{
            width: board.canvasWidth || 1120,
            height: board.canvasHeight || 680,
            background: board.background || '#FFF9F0',
          }}
        >
          {elements.map((el) => (
            <div
              key={el.id}
              style={{
                position: 'absolute',
                left: el.positionX,
                top: el.positionY,
                width: el.width,
                height: el.height,
                zIndex: el.zIndex,
                transform: `rotate(${el.rotation ?? 0}deg)`,
                opacity: el.opacity ?? 1,
                borderRadius: el.borderRadius ?? 12,
                backgroundColor: el.elementType === 'image' ? 'transparent' : el.bgColor || 'transparent',
                color: el.textColor || '#292524',
                fontFamily: el.fontFamily || 'Plus Jakarta Sans',
                fontSize: el.fontSize || 16,
              }}
              className="flex items-center overflow-hidden"
            >
              {el.elementType === 'image' ? (
                <SafeImage
                  src={el.imageUrl}
                  alt={el.content}
                  className="w-full h-full object-cover"
                  fallbackLabel={el.content}
                />
              ) : (
                <div className={`w-full h-full flex items-center whitespace-pre-wrap break-words ${el.elementType === 'sticker' ? 'justify-center font-semibold px-3' : el.elementType === 'text' ? 'px-2 font-semibold' : 'p-5 font-medium'}`}>
                  {el.content}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
