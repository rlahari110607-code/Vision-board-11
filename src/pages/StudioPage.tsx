import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Link2,
  Printer,
  Quote,
  Redo2,
  Save,
  Share2,
  Sticker,
  Target,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../contexts/AuthContext';
import { BACKGROUND_PRESETS, GENERATED_IMAGES, STICKER_PRESETS } from '../data/templates';
import { useI18n } from '../i18n/I18nContext';
import {
  createBoardWithElements,
  getBoard,
  listBoardElements,
  listBoards,
  listGoals,
  syncBoardElements,
  updateBoardMeta,
  uploadUserImage,
} from '../lib/db';
import { clamp, isSafeImageUrl, makeSafeDocId } from '../lib/validation';
import type { BoardElement, ElementType } from '../types';

const FONT_OPTIONS = ['Fraunces', 'Plus Jakarta Sans', 'DM Sans', 'Georgia', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Noto Sans Tamil'];

export function StudioPage() {
  const { boardId: routeBoardId } = useParams<{ boardId?: string }>();
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const uid = user?.uid ?? '';

  const [activeBoardId, setActiveBoardId] = useState<string | null>(routeBoardId || null);
  const [boardTitle, setBoardTitle] = useState('Untitled Vision Board');
  const [background, setBackground] = useState('#FFF9F0');
  const [isPublic, setIsPublic] = useState(false);
  const [canvasWidth, setCanvasWidth] = useState(1120);
  const [canvasHeight, setCanvasHeight] = useState(680);

  const [elements, setElements] = useState<BoardElement[]>([]);
  const savedIdsRef = useRef<string[]>([]);
  const [historyPast, setHistoryPast] = useState<BoardElement[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<BoardElement[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [zoom, setZoom] = useState(0.85);
  const [previewMode, setPreviewMode] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved');
  const [errorMsg, setErrorMsg] = useState('');
  const [loadingBoard, setLoadingBoard] = useState(true);
  const [bootstrapped, setBootstrapped] = useState(false);

  // Modals
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [showStickerPopover, setShowStickerPopover] = useState(false);
  const [showGoalPicker, setShowGoalPicker] = useState(false);
  const [showBgPopover, setShowBgPopover] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exporting, setExporting] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const { data: userGoals = [] } = useQuery({
    queryKey: ['goals', uid],
    queryFn: () => listGoals(uid),
    enabled: Boolean(uid && user?.emailVerified),
  });

  // Resolve board ID (load route board or most recent board or create fresh)
  useEffect(() => {
    if (!uid || !user?.emailVerified) return;
    let cancelled = false;

    async function init() {
      setLoadingBoard(true);
      setErrorMsg('');
      try {
        let targetId = routeBoardId || null;
        if (!targetId) {
          const allBoards = await listBoards(uid);
          if (allBoards.length > 0) {
            targetId = allBoards[0].id;
            navigate(`/studio/${targetId}`, { replace: true });
            return;
          }
          targetId = await createBoardWithElements(uid, {
            title: 'My First Vision Board',
            background: '#FFF9F0',
            previewAccent: '#A78BFA',
          });
          navigate(`/studio/${targetId}`, { replace: true });
          return;
        }

        const board = await getBoard(targetId);
        if (!board || board.ownerId !== uid) {
          if (!cancelled) {
            setErrorMsg('Vision board not found or you do not have access.');
            setLoadingBoard(false);
          }
          return;
        }
        const loadedEls = await listBoardElements(targetId, uid, false);
        if (cancelled) return;
        setActiveBoardId(targetId);
        setBoardTitle(board.title);
        setBackground(board.background || '#FFF9F0');
        setIsPublic(Boolean(board.isPublic));
        setCanvasWidth(board.canvasWidth || 1120);
        setCanvasHeight(board.canvasHeight || 680);
        setElements(loadedEls);
        savedIdsRef.current = loadedEls.map((e) => e.id);
        setHistoryPast([]);
        setHistoryFuture([]);
        setSaveState('saved');
        setBootstrapped(true);
      } catch (err) {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : t('common.errorGeneric'));
      } finally {
        if (!cancelled) setLoadingBoard(false);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [navigate, routeBoardId, t, uid, user?.emailVerified]);

  const commitHistory = useCallback(
    (next: BoardElement[]) => {
      setHistoryPast((prev) => [...prev.slice(-24), elements]);
      setHistoryFuture([]);
      setElements(next);
      setSaveState('dirty');
    },
    [elements],
  );

  const persistBoard = useCallback(
    async (elsToSave = elements, titleToSave = boardTitle, bgToSave = background) => {
      if (!activeBoardId || !uid || !user?.emailVerified) return;
      setSaveState('saving');
      setErrorMsg('');
      try {
        await syncBoardElements(activeBoardId, uid, elsToSave, savedIdsRef.current, {
          title: titleToSave,
          background: bgToSave,
        });
        savedIdsRef.current = elsToSave.map((e) => e.id);
        setSaveState('saved');
        void qc.invalidateQueries({ queryKey: ['boards', uid] });
      } catch (err) {
        setSaveState('error');
        setErrorMsg(err instanceof Error ? err.message : t('common.errorGeneric'));
      }
    },
    [activeBoardId, background, boardTitle, elements, qc, t, uid, user?.emailVerified],
  );

  // Debounced autosave (1.8s after last edit)
  useEffect(() => {
    if (!bootstrapped || saveState !== 'dirty') return;
    const timer = window.setTimeout(() => {
      void persistBoard();
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [bootstrapped, elements, boardTitle, background, saveState, persistBoard]);

  const selectedElement = elements.find((e) => e.id === selectedId) ?? null;

  const addElement = (
    elementType: ElementType,
    overrides: Partial<BoardElement> = {},
  ) => {
    if (!activeBoardId || !uid) return;
    const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
    const offset = (elements.length % 6) * 24;
    const nextEl: BoardElement = {
      id: makeSafeDocId('el'),
      boardId: activeBoardId,
      ownerId: uid,
      elementType,
      content:
        overrides.content ??
        (elementType === 'text'
          ? 'Your dream headline'
          : elementType === 'quote'
            ? '“Small steps every day create extraordinary change.”'
            : elementType === 'sticker'
              ? '✦ Focus'
              : elementType === 'goal_card'
                ? 'Write a clear, inspiring goal milestone here.'
                : 'Vision Image'),
      imageUrl: overrides.imageUrl,
      positionX: overrides.positionX ?? 120 + offset,
      positionY: overrides.positionY ?? 100 + offset,
      width:
        overrides.width ??
        (elementType === 'image' ? 300 : elementType === 'sticker' ? 190 : 320),
      height:
        overrides.height ??
        (elementType === 'image'
          ? 225
          : elementType === 'text'
            ? 72
            : elementType === 'sticker'
              ? 52
              : 140),
      rotation: overrides.rotation ?? 0,
      zIndex: maxZ + 1,
      fontFamily:
        overrides.fontFamily ?? (elementType === 'text' || elementType === 'quote' ? 'Fraunces' : 'Plus Jakarta Sans'),
      fontSize:
        overrides.fontSize ??
        (elementType === 'text' ? 30 : elementType === 'quote' ? 20 : elementType === 'sticker' ? 15 : 16),
      textColor: overrides.textColor ?? '#292524',
      bgColor:
        overrides.bgColor ??
        (elementType === 'quote'
          ? '#EDE9FE'
          : elementType === 'goal_card'
            ? '#FFFFFF'
            : elementType === 'sticker'
              ? '#FFEDE0'
              : 'transparent'),
      borderRadius: overrides.borderRadius ?? (elementType === 'text' ? 8 : 16),
      opacity: overrides.opacity ?? 1,
      linkedGoalId: overrides.linkedGoalId,
    };
    commitHistory([...elements, nextEl]);
    setSelectedId(nextEl.id);
  };

  const updateSelected = (patch: Partial<BoardElement>) => {
    if (!selectedId) return;
    const next = elements.map((el) => (el.id === selectedId ? { ...el, ...patch } : el));
    setElements(next);
    setSaveState('dirty');
  };

  const duplicateSelected = () => {
    if (!selectedElement || !activeBoardId) return;
    const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
    const copy: BoardElement = {
      ...selectedElement,
      id: makeSafeDocId('el'),
      positionX: selectedElement.positionX + 26,
      positionY: selectedElement.positionY + 26,
      zIndex: maxZ + 1,
    };
    commitHistory([...elements, copy]);
    setSelectedId(copy.id);
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    commitHistory(elements.filter((e) => e.id !== selectedId));
    setSelectedId(null);
  };

  const undo = () => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [elements, ...f.slice(0, 24)]);
    setElements(previous);
    setSaveState('dirty');
  };

  const redo = () => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p.slice(-24), elements]);
    setElements(next);
    setSaveState('dirty');
  };

  // Pointer drag & resize (works for mouse & touchscreens!)
  const startPointerDrag = (
    e: ReactPointerEvent,
    el: BoardElement,
    mode: 'move' | 'resize',
  ) => {
    if (previewMode) return;
    e.stopPropagation();
    setSelectedId(el.id);
    dragRef.current = {
      mode,
      id: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.positionX,
      origY: el.positionY,
      origW: el.width,
      origH: el.height,
    };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onPointerMoveCanvas = (e: ReactPointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = (e.clientX - drag.startClientX) / zoom;
    const dy = (e.clientY - drag.startClientY) / zoom;
    setElements((prev) =>
      prev.map((el) => {
        if (el.id !== drag.id) return el;
        if (drag.mode === 'move') {
          return {
            ...el,
            positionX: clamp(Math.round(drag.origX + dx), -100, canvasWidth - 40),
            positionY: clamp(Math.round(drag.origY + dy), -60, canvasHeight - 32),
          };
        }
        return {
          ...el,
          width: clamp(Math.round(drag.origW + dx), 60, 1200),
          height: clamp(Math.round(drag.origH + dy), 40, 1000),
        };
      }),
    );
  };

  const onPointerUpCanvas = () => {
    if (dragRef.current) {
      dragRef.current = null;
      setSaveState('dirty');
    }
  };

  // File upload handler (Firebase Storage)
  const handleFileUpload = async (file: File | null) => {
    if (!file || !uid) return;
    setUploadingImg(true);
    setErrorMsg('');
    try {
      const url = await uploadUserImage(uid, file);
      addElement('image', { imageUrl: url, content: file.name.replace(/\.[^.]+$/, '') });
      setShowImageModal(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} (If Firebase Storage is not enabled yet, you can also paste any HTTPS image URL or choose from the gallery below.)`
          : t('common.errorGeneric'),
      );
    } finally {
      setUploadingImg(false);
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!isSafeImageUrl(trimmed)) {
      setErrorMsg('Please enter a valid https:// image URL.');
      return;
    }
    addElement('image', { imageUrl: trimmed, content: 'Vision photo' });
    setImageUrlInput('');
    setShowImageModal(false);
  };

  const handleExportPng = async () => {
    if (!canvasRef.current) return;
    setExporting(true);
    const prevSelected = selectedId;
    setSelectedId(null);
    await new Promise((r) => setTimeout(r, 120));
    try {
      const dataUrl = await toPng(canvasRef.current, { pixelRatio: 2, cacheBust: true });
      const link = document.createElement('a');
      link.download = `${boardTitle.replace(/[^a-z0-9]+/gi, '_').toLowerCase() || 'dreavique_board'}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setErrorMsg('Could not export PNG. External images without CORS headers may need to be removed or uploaded.');
    } finally {
      setSelectedId(prevSelected);
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (!canvasRef.current) return;
    setExporting(true);
    const prevSelected = selectedId;
    setSelectedId(null);
    await new Promise((r) => setTimeout(r, 120));
    try {
      const dataUrl = await toPng(canvasRef.current, { pixelRatio: 2, cacheBust: true });
      const pdf = new jsPDF({
        orientation: canvasWidth >= canvasHeight ? 'landscape' : 'portrait',
        unit: 'px',
        format: [canvasWidth, canvasHeight],
      });
      pdf.addImage(dataUrl, 'PNG', 0, 0, canvasWidth, canvasHeight);
      pdf.save(`${boardTitle.replace(/[^a-z0-9]+/gi, '_').toLowerCase() || 'dreavique_board'}.pdf`);
    } catch {
      setErrorMsg('Could not export PDF. External images without CORS headers may block canvas capture.');
    } finally {
      setSelectedId(prevSelected);
      setExporting(false);
    }
  };

  const handleToggleShare = async (nextPublic: boolean) => {
    if (!activeBoardId) return;
    setIsPublic(nextPublic);
    try {
      await updateBoardMeta(activeBoardId, { isPublic: nextPublic });
      void qc.invalidateQueries({ queryKey: ['boards', uid] });
    } catch (err) {
      setIsPublic(!nextPublic);
      setErrorMsg(err instanceof Error ? err.message : t('common.errorGeneric'));
    }
  };

  const shareUrl = activeBoardId ? `${window.location.origin}/share/${activeBoardId}` : '';

  const copyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setErrorMsg('Copy failed — please copy the link manually.');
    }
  };

  return (
    <AppLayout title={t('nav.studio')}>
      <div className="space-y-4">
        {/* Top Studio Toolbar */}
        <div className="no-print rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <input
              type="text"
              value={boardTitle}
              onChange={(e) => {
                setBoardTitle(e.target.value);
                setSaveState('dirty');
              }}
              maxLength={120}
              aria-label={t('studio.boardTitle')}
              className="font-display text-lg font-semibold bg-transparent border-b border-transparent hover:border-stone-300 focus:border-[#6D28D9] focus:outline-none px-1 py-0.5 min-w-[140px] max-w-[300px] truncate"
            />
            <span className="text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap shrink-0">
              {saveState === 'saving'
                ? t('studio.saving')
                : saveState === 'dirty'
                  ? t('studio.unsaved')
                  : saveState === 'error'
                    ? 'Save error'
                    : t('studio.saved')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={undo}
              disabled={historyPast.length === 0}
              className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40"
              title={t('studio.undo')}
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={historyFuture.length === 0}
              className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40"
              title={t('studio.redo')}
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => clamp(Number((z - 0.1).toFixed(2)), 0.45, 1.4))}
              className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
              title="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono tabular-nums px-1.5 text-stone-600 dark:text-stone-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => clamp(Number((z + 0.1).toFixed(2)), 0.45, 1.4))}
              className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
              title="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setPreviewMode((p) => !p);
                setSelectedId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{previewMode ? t('studio.exitPreview') : t('studio.preview')}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportPng()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
              title={t('studio.exportPng')}
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
              title={t('studio.exportPdf')}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
              title={t('studio.print')}
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t('studio.share')}</span>
            </button>
            <button
              type="button"
              onClick={() => void persistBoard()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-xs font-medium hover:opacity-90 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{t('studio.saveNow')}</span>
            </button>
          </div>
        </div>

        {/* Element Insertion Toolbar */}
        {!previewMode && (
          <div className="no-print flex flex-wrap items-center gap-2 relative">
            <button
              type="button"
              onClick={() => addElement('text')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-50 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              <Type className="w-3.5 h-3.5" />
              <span>{t('studio.addText')}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowImageModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-50 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{t('studio.addImage')}</span>
            </button>
            <button
              type="button"
              onClick={() => addElement('quote')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-50 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              <Quote className="w-3.5 h-3.5" />
              <span>{t('studio.addQuote')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowStickerPopover((s) => !s);
                setShowBgPopover(false);
                setShowGoalPicker(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-50 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              <Sticker className="w-3.5 h-3.5" />
              <span>{t('studio.addSticker')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowGoalPicker((s) => !s);
                setShowStickerPopover(false);
                setShowBgPopover(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-50 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              <Target className="w-3.5 h-3.5" />
              <span>{t('studio.addGoalCard')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowBgPopover((s) => !s);
                setShowStickerPopover(false);
                setShowGoalPicker(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-50 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              <span
                className="w-3.5 h-3.5 rounded-full border border-stone-300"
                style={{ background }}
              />
              <span>{t('studio.background')}</span>
            </button>

            {showStickerPopover && (
              <div className="absolute top-11 left-0 z-30 w-80 rounded-xl bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 p-3 shadow-lg grid grid-cols-2 gap-2">
                {STICKER_PRESETS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      addElement('sticker', {
                        content: st.label,
                        bgColor: st.bg,
                        textColor: st.color,
                      });
                      setShowStickerPopover(false);
                    }}
                    className="px-3 py-2 rounded-lg text-xs font-medium text-left hover:opacity-90"
                    style={{ background: st.bg, color: st.color }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            )}

            {showGoalPicker && (
              <div className="absolute top-11 left-0 z-30 w-80 rounded-xl bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 p-3 shadow-lg space-y-2 max-h-72 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    addElement('goal_card', { content: 'New Goal Milestone' });
                    setShowGoalPicker(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium bg-[#EDE9FE] text-[#4C1D95] hover:opacity-90"
                >
                  + Blank goal card
                </button>
                {userGoals.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      addElement('goal_card', {
                        content: `${g.title}${g.deadline ? ` · Due ${g.deadline}` : ''}`,
                        linkedGoalId: g.id,
                      });
                      setShowGoalPicker(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-stone-100 dark:hover:bg-stone-800 border border-stone-100 dark:border-stone-800"
                  >
                    <p className="font-medium truncate">{g.title}</p>
                    <p className="text-stone-500">{g.progress}% complete</p>
                  </button>
                ))}
              </div>
            )}

            {showBgPopover && (
              <div className="absolute top-11 left-0 z-30 w-72 rounded-xl bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-700 p-3 shadow-lg space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {BACKGROUND_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setBackground(preset.value);
                        setSaveState('dirty');
                        setShowBgPopover(false);
                      }}
                      className="flex items-center gap-2 p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-xs hover:border-[#6D28D9]"
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-black/10 shrink-0"
                        style={{ background: preset.value }}
                      />
                      <span className="truncate">{preset.name}</span>
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-300 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <span>Custom color</span>
                  <input
                    type="color"
                    value={background.startsWith('#') ? background : '#FFF9F0'}
                    onChange={(e) => {
                      setBackground(e.target.value);
                      setSaveState('dirty');
                    }}
                    className="w-8 h-6 rounded border-0 cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="no-print p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200 flex items-center justify-between">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg('')} aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main Studio Split: Canvas + Inspector */}
        <div className={`grid gap-5 ${previewMode ? 'grid-cols-1' : 'xl:grid-cols-12'}`}>
          <div
            className={`${previewMode ? 'col-span-1' : 'xl:col-span-9'} rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-100/80 dark:bg-[#110F0E] overflow-auto p-4 sm:p-6 min-h-[540px] flex items-start justify-center`}
            onPointerMove={onPointerMoveCanvas}
            onPointerUp={onPointerUpCanvas}
            onClick={() => setSelectedId(null)}
          >
            {loadingBoard ? (
              <div className="w-full h-[520px] rounded-xl bg-stone-200/70 dark:bg-stone-800 animate-pulse" />
            ) : (
              <div
                style={{
                  width: canvasWidth * zoom,
                  height: canvasHeight * zoom,
                  position: 'relative',
                  flexShrink: 0,
                }}
              >
                <div
                  ref={canvasRef}
                  className="print-board-stage relative rounded-xl shadow-sm overflow-hidden select-none"
                  style={{
                    width: canvasWidth,
                    height: canvasHeight,
                    background,
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top left',
                  }}
                >
                  {elements.length === 0 && !previewMode && (
                    <div className="absolute inset-0 flex items-center justify-center p-8 text-center pointer-events-none">
                      <p className="text-sm text-stone-500 max-w-sm">
                        {t('studio.emptyBoardHint')}
                      </p>
                    </div>
                  )}

                  {elements.map((el) => {
                    const isSelected = !previewMode && selectedId === el.id;
                    return (
                      <div
                        key={el.id}
                        onPointerDown={(e) => startPointerDrag(e, el, 'move')}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!previewMode) setSelectedId(el.id);
                        }}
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
                          backgroundColor:
                            el.elementType === 'image' ? 'transparent' : el.bgColor || 'transparent',
                          color: el.textColor || '#292524',
                          fontFamily: el.fontFamily || 'Plus Jakarta Sans',
                          fontSize: el.fontSize || 16,
                          touchAction: 'none',
                        }}
                        className={`group flex items-center justify-center transition-shadow ${
                          previewMode ? '' : 'cursor-move'
                        } ${
                          isSelected
                            ? 'ring-2 ring-[#6D28D9] ring-offset-1'
                            : !previewMode
                              ? 'hover:ring-1 hover:ring-[#A78BFA]/70'
                              : ''
                        } ${
                          el.elementType === 'goal_card' || el.elementType === 'quote'
                            ? 'shadow-sm border border-black/5'
                            : ''
                        }`}
                      >
                        {el.elementType === 'image' ? (
                          <div className="w-full h-full overflow-hidden" style={{ borderRadius: el.borderRadius ?? 14 }}>
                            <SafeImage
                              src={el.imageUrl}
                              alt={el.content || 'Vision board image'}
                              className="w-full h-full object-cover pointer-events-none"
                              fallbackLabel={el.content}
                            />
                          </div>
                        ) : (
                          <div
                            className={`w-full h-full flex items-center overflow-hidden leading-snug whitespace-pre-wrap break-words ${
                              el.elementType === 'sticker'
                                ? 'justify-center text-center px-3 font-semibold'
                                : el.elementType === 'text'
                                  ? 'px-2 font-semibold'
                                  : 'p-5 text-left font-medium'
                            }`}
                          >
                            {el.content}
                          </div>
                        )}

                        {isSelected && (
                          <div
                            onPointerDown={(e) => startPointerDrag(e, el, 'resize')}
                            className="no-print absolute -right-2 -bottom-2 w-5 h-5 rounded-full bg-[#6D28D9] border-2 border-white cursor-nwse-resize shadow"
                            title="Drag to resize"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Properties Inspector */}
          {!previewMode && (
            <aside className="no-print xl:col-span-3 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#221F1D] p-5 space-y-5 h-fit">
              <h2 className="font-display text-lg font-semibold">{t('studio.inspector')}</h2>

              {!selectedElement ? (
                <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                  {t('studio.selectPrompt')}
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-100 dark:border-stone-800">
                    <span className="text-xs font-medium text-stone-500 capitalize">
                      {selectedElement.elementType.replace('_', ' ')}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateSelected({ zIndex: clamp(selectedElement.zIndex + 1, 0, 500) })}
                        className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-stone-800"
                        title={t('studio.bringFront')}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSelected({ zIndex: clamp(selectedElement.zIndex - 1, 0, 500) })}
                        className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-stone-800"
                        title={t('studio.sendBack')}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={duplicateSelected}
                        className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-stone-800"
                        title={t('studio.duplicate')}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={deleteSelected}
                        className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        title={t('studio.delete')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {selectedElement.elementType !== 'image' ? (
                    <>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
                          {t('studio.content')}
                        </label>
                        <textarea
                          rows={3}
                          maxLength={2000}
                          value={selectedElement.content}
                          onChange={(e) => updateSelected({ content: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
                          {t('studio.fontFamily')}
                        </label>
                        <select
                          value={selectedElement.fontFamily || 'Plus Jakarta Sans'}
                          onChange={(e) => updateSelected({ fontFamily: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-xs"
                        >
                          {FONT_OPTIONS.map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-stone-600 dark:text-stone-400">
                          <span>{t('studio.fontSize')}</span>
                          <span className="tabular-nums">{selectedElement.fontSize ?? 16}px</span>
                        </div>
                        <input
                          type="range"
                          min={12}
                          max={72}
                          value={selectedElement.fontSize ?? 16}
                          onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
                          className="w-full accent-[#6D28D9]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1 text-xs text-stone-600 dark:text-stone-400">
                          <span className="block">{t('studio.textColor')}</span>
                          <input
                            type="color"
                            value={selectedElement.textColor?.startsWith('#') ? selectedElement.textColor : '#292524'}
                            onChange={(e) => updateSelected({ textColor: e.target.value })}
                            className="w-full h-8 rounded border border-stone-200 dark:border-stone-700 cursor-pointer"
                          />
                        </label>
                        <label className="space-y-1 text-xs text-stone-600 dark:text-stone-400">
                          <span className="block">{t('studio.fillColor')}</span>
                          <input
                            type="color"
                            value={selectedElement.bgColor?.startsWith('#') ? selectedElement.bgColor : '#ffffff'}
                            onChange={(e) => updateSelected({ bgColor: e.target.value })}
                            className="w-full h-8 rounded border border-stone-200 dark:border-stone-700 cursor-pointer"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateSelected({ bgColor: 'transparent' })}
                        className="text-xs text-stone-500 hover:underline"
                      >
                        Set transparent fill
                      </button>
                    </>
                  ) : (
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
                        Caption
                      </label>
                      <input
                        type="text"
                        value={selectedElement.content}
                        onChange={(e) => updateSelected({ content: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-xs"
                      />
                    </div>
                  )}

                  <div className="space-y-1 pt-2 border-t border-stone-100 dark:border-stone-800">
                    <div className="flex justify-between text-xs text-stone-600 dark:text-stone-400">
                      <span>{t('studio.rotation')}</span>
                      <span className="tabular-nums">{selectedElement.rotation ?? 0}°</span>
                    </div>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      value={selectedElement.rotation ?? 0}
                      onChange={(e) => updateSelected({ rotation: Number(e.target.value) })}
                      className="w-full accent-[#6D28D9]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-stone-600 dark:text-stone-400">
                      <span>{t('studio.radius')}</span>
                      <span className="tabular-nums">{selectedElement.borderRadius ?? 12}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={48}
                      value={selectedElement.borderRadius ?? 12}
                      onChange={(e) => updateSelected({ borderRadius: Number(e.target.value) })}
                      className="w-full accent-[#6D28D9]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-stone-600 dark:text-stone-400">
                      <span>{t('studio.opacity')}</span>
                      <span className="tabular-nums">{Math.round((selectedElement.opacity ?? 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      value={Math.round((selectedElement.opacity ?? 1) * 100)}
                      onChange={(e) => updateSelected({ opacity: Number(e.target.value) / 100 })}
                      className="w-full accent-[#6D28D9]"
                    />
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
      </div>

      {/* Add Image Modal */}
      {showImageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-800 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">{t('studio.addImage')}</h3>
              <button type="button" onClick={() => setShowImageModal(false)} aria-label={t('common.close')}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-stone-300 dark:border-stone-700 rounded-xl p-6 cursor-pointer hover:bg-stone-50 dark:hover:bg-stone-800/40">
              <Upload className="w-5 h-5 text-[#6D28D9]" />
              <span className="text-sm font-medium">
                {uploadingImg ? 'Uploading…' : t('studio.uploadImage')}
              </span>
              <span className="text-xs text-stone-500">JPG, PNG, WebP, or GIF (max 5 MB)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                disabled={uploadingImg}
                onChange={(e) => void handleFileUpload(e.target.files?.[0] ?? null)}
              />
            </label>

            <div className="space-y-2">
              <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
                {t('studio.imageUrl')}
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddImageUrl}
                  className="px-4 py-2 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-sm font-medium whitespace-nowrap"
                >
                  {t('studio.addImageBtn')}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-stone-600 dark:text-stone-400">Curated studio gallery</p>
              <div className="grid grid-cols-3 gap-2">
                {Object.entries(GENERATED_IMAGES).map(([key, url]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      addElement('image', { imageUrl: url, content: key });
                      setShowImageModal(false);
                    }}
                    className="aspect-[4/3] rounded-lg overflow-hidden border border-stone-200 dark:border-stone-700 hover:ring-2 hover:ring-[#6D28D9]"
                  >
                    <SafeImage src={url} alt={key} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#221F1D] border border-stone-200 dark:border-stone-800 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">{t('studio.share')}</h3>
              <button type="button" onClick={() => setShowShareModal(false)} aria-label={t('common.close')}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium">{t('studio.publicLink')}</p>
                <p className="text-xs text-stone-500">
                  Only people with the link can view this board when enabled.
                </p>
              </div>
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => void handleToggleShare(e.target.checked)}
                className="w-5 h-5 accent-[#6D28D9]"
              />
            </label>

            {isPublic && (
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#FAF9F6] dark:bg-[#161413] border border-stone-300 dark:border-stone-700 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void copyShareUrl()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#292524] dark:bg-[#F5F2EE] text-white dark:text-[#292524] text-xs font-medium whitespace-nowrap"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : t('studio.copyLink')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
