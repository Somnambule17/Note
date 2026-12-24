import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Maximize2, Pencil, Plus } from 'lucide-react';
import type { Note, WidgetConfig } from '../types/instants';
import {
  buildGlassSurfaceStyle,
  buildGrainOverlayStyle,
  buildIridescentOverlayStyle,
  buildSheenOverlayStyle,
  countRemainingTasks,
  getNoteDisplayLabel,
  hexToRgba,
} from '../utils/glass';

interface LiquidGlassWidgetCardProps {
  widget: WidgetConfig;
  note: Note | null;
  renderMode: 'compose' | 'remoteviews';
  interactive?: boolean;
  className?: string;
  noteIndex?: number;
  noteCount?: number;
  onSwitchNote?: (direction: 'prev' | 'next') => void;
  onToggleTask?: (noteId: string, itemId: string) => void;
  onOpenEditor?: (noteId: string) => void;
  onOpenPopup?: (noteId: string | null, widgetId: number) => void;
  onSelectWidget?: (widgetId: number) => void;
}

const NAV_HIDE_DELAY_MS = 1000;

export const LiquidGlassWidgetCard = memo(function LiquidGlassWidgetCard({
  widget,
  note,
  renderMode,
  interactive = true,
  className = '',
  noteIndex = 0,
  noteCount = 0,
  onSwitchNote,
  onToggleTask,
  onOpenEditor,
  onOpenPopup,
  onSelectWidget,
}: LiquidGlassWidgetCardProps) {
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipeRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const [navVisible, setNavVisible] = useState(false);

  const canSwitch = Boolean(interactive && onSwitchNote && noteCount > 1);

  const revealControls = useCallback(() => {
    if (!canSwitch) return;
    setNavVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setNavVisible(false);
      hideTimerRef.current = null;
    }, NAV_HIDE_DELAY_MS);
  }, [canSwitch]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  const surfaceStyle = useMemo(
    () => ({
      ...buildGlassSurfaceStyle(widget.glass, renderMode),
      contain: 'layout paint' as const,
    }),
    [widget.glass, renderMode]
  );
  const sheenStyle = useMemo(() => buildSheenOverlayStyle(widget.glass), [widget.glass]);
  const iridescentStyle = useMemo(() => buildIridescentOverlayStyle(widget.glass), [widget.glass]);
  const grainStyle = useMemo(() => buildGrainOverlayStyle(widget.glass), [widget.glass]);
  const isFullTransparent = Boolean(widget.glass.fullTransparent);
  const textColor = widget.glass.textColorHex;
  const mutedColor = hexToRgba(textColor, 0.72);
  const subtleLineColor = isFullTransparent ? 'transparent' : hexToRgba(textColor, 0.16);
  const emptyPlusBg = isFullTransparent ? 'transparent' : hexToRgba(textColor, 0.1);
  const navPillBg =
    widget.glass.glassStyle === 'LIGHT'
      ? 'rgba(255, 255, 255, 0.72)'
      : 'rgba(10, 15, 26, 0.52)';
  const baseFontPx = widget.glass.textSizeSp;
  const items = useMemo(
    () => (note ? [...note.items].sort((a, b) => a.sortOrder - b.sortOrder) : []),
    [note]
  );
  const remaining = useMemo(() => countRemainingTasks(items), [items]);

  const isLightText =
    widget.glass.glassStyle === 'DARK' || widget.glass.glassStyle === 'TINTED';
  const checkBorder = hexToRgba(textColor, 0.45);
  const checkFill = isLightText ? hexToRgba('#FFFFFF', 0.92) : '#0F5CE0';
  const checkIconColor = isLightText ? '#0F172A' : '#FFFFFF';

  const maxListItems =
    widget.format === '2x1'
      ? 1
      : widget.format === '2x2'
        ? 3
        : widget.format === '4x2'
          ? 4
          : widget.format === '4x4'
            ? 8
            : 0;

  const contentLines =
    widget.format === '2x1'
      ? 'line-clamp-1'
      : widget.format === '2x2'
        ? 'line-clamp-4'
        : widget.format === '4x2'
          ? 'line-clamp-4'
          : 'line-clamp-10';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSwitch) return;
    e.stopPropagation();
    revealControls();
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    didSwipeRef.current = false;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || !canSwitch || !onSwitchNote) return;
    e.stopPropagation();
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    dragStartRef.current = null;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      didSwipeRef.current = true;
      revealControls();
      onSwitchNote(dx < 0 ? 'next' : 'prev');
    }
  };

  const handlePointerCancel = () => {
    dragStartRef.current = null;
  };

  const handleCardClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    revealControls();
    if (onSelectWidget) {
      onSelectWidget(widget.id);
    }
    if (onOpenPopup) {
      onOpenPopup(note?.id ?? null, widget.id);
    }
  };

  const isClickable = Boolean(onSelectWidget || onOpenPopup);

  // Format 1 × 1
  if (widget.format === '1x1') {
    return (
      <div
        role={isClickable ? 'button' : undefined}
        tabIndex={isClickable ? 0 : undefined}
        onClick={handleCardClick}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerMove={revealControls}
        onKeyDown={(e) => {
          if (isClickable && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleCardClick();
          }
        }}
        style={{ ...surfaceStyle, touchAction: canSwitch ? 'pan-y' : undefined }}
        className={`relative flex flex-col items-center justify-center p-3 text-center select-none overflow-hidden transition-transform duration-150 ${isClickable ? 'cursor-pointer hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500' : ''} ${className}`}
      >
        <span className="absolute inset-0" style={iridescentStyle} aria-hidden="true" />
        <span className="absolute inset-0" style={sheenStyle} aria-hidden="true" />
        <span className="absolute inset-0" style={grainStyle} aria-hidden="true" />

        <div
          key={note?.id ?? widget.id}
          className="relative z-10 flex flex-col items-center justify-center animate-note-switch min-h-0 w-full h-full"
        >
          {widget.contentMode === 'DRAWING' ? (
            note?.drawingDataUrl ? (
              <img
                src={note.drawingDataUrl}
                alt="Dessin"
                className="w-full h-full object-contain pointer-events-none"
                draggable={false}
              />
            ) : (
              <span
                className="w-12 h-12 rounded-full border-2 flex items-center justify-center"
                style={{
                  borderColor: hexToRgba(textColor, 0.65),
                  backgroundColor: emptyPlusBg,
                  color: textColor,
                }}
                aria-label="Créer un dessin"
              >
                <Plus className="w-6 h-6 stroke-[2.2]" />
              </span>
            )
          ) : widget.contentMode === 'LIST' ? (
            items.length === 0 ? (
              <span
                className="w-12 h-12 rounded-full border-2 flex items-center justify-center"
                style={{
                  borderColor: hexToRgba(textColor, 0.65),
                  backgroundColor: emptyPlusBg,
                  color: textColor,
                }}
                aria-label="Créer une liste"
              >
                <Plus className="w-6 h-6 stroke-[2.2]" />
              </span>
            ) : (
              <>
                <span
                  className="font-display font-bold leading-none tabular-nums"
                  style={{ fontSize: `${Math.min(34, baseFontPx + 14)}px`, color: textColor }}
                >
                  {remaining}
                </span>
                <span
                  className="mt-1.5 text-[11px] font-medium leading-tight truncate max-w-full"
                  style={{ color: mutedColor }}
                >
                  {remaining <= 1 ? 'tâche' : 'tâches'}
                </span>
              </>
            )
          ) : !note?.content?.trim() ? (
            <span
              className="w-12 h-12 rounded-full border-2 flex items-center justify-center"
              style={{
                borderColor: hexToRgba(textColor, 0.65),
                backgroundColor: emptyPlusBg,
                color: textColor,
              }}
              aria-label="Écrire une note"
            >
              <Plus className="w-6 h-6 stroke-[2.2]" />
            </span>
          ) : (
            <span
              className="font-display font-medium leading-snug line-clamp-3 break-words"
              style={{ fontSize: `${Math.max(11, baseFontPx - 1)}px`, color: textColor }}
            >
              {getNoteDisplayLabel(note, 28)}
            </span>
          )}
        </div>

        {/* Barre flottante auto-masquée au bout de 1 s d'inactivité */}
        {canSwitch && (
          <div
            aria-hidden={!navVisible}
            style={{
              backgroundColor: navPillBg,
              color: textColor,
              borderColor: subtleLineColor,
            }}
            className={`absolute bottom-2 left-2 right-2 z-20 flex items-center justify-between px-1 py-0.5 rounded-full border backdrop-blur-md transition-all duration-300 ${
              navVisible
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-1.5 pointer-events-none'
            }`}
          >
            <button
              type="button"
              tabIndex={navVisible ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                revealControls();
                onSwitchNote?.('prev');
              }}
              aria-label="Note précédente"
              className="p-0.5 rounded-full hover:opacity-100 opacity-85 cursor-pointer"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
            <span className="text-[9px] font-mono tabular-nums">
              {noteIndex + 1}/{noteCount}
            </span>
            <button
              type="button"
              tabIndex={navVisible ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                revealControls();
                onSwitchNote?.('next');
              }}
              aria-label="Note suivante"
              className="p-0.5 rounded-full hover:opacity-100 opacity-85 cursor-pointer"
            >
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={handleCardClick}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerMove={revealControls}
      onKeyDown={(e) => {
        if (isClickable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleCardClick();
        }
      }}
      style={{ ...surfaceStyle, touchAction: canSwitch ? 'pan-y' : undefined }}
      className={`relative flex flex-col p-4 overflow-hidden select-none transition-transform duration-150 ${isClickable ? 'cursor-pointer hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500' : ''} ${className}`}
    >
      <span className="absolute inset-0" style={iridescentStyle} aria-hidden="true" />
      <span className="absolute inset-0" style={sheenStyle} aria-hidden="true" />
      <span className="absolute inset-0" style={grainStyle} aria-hidden="true" />

      <div key={note?.id ?? widget.id} className="relative z-10 flex flex-col flex-1 min-h-0 animate-note-switch">
        {/* Top row: subtle counter (LIST only) + open popup/edit button, zero title */}
        <div className="flex items-center justify-between gap-2 mb-1.5 shrink-0">
          <div className="min-w-0">
            {widget.contentMode === 'LIST' && widget.format !== '2x1' && items.length > 0 && (
              <p
                className="text-[11px] font-medium tabular-nums"
                style={{ color: mutedColor }}
              >
                {remaining === 0
                  ? 'Tout est fait'
                  : `${remaining} tâche${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''}`}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {widget.contentMode === 'LIST' && widget.format === '2x1' && (
              <span
                className="text-[11px] font-medium tabular-nums mr-0.5"
                style={{ color: mutedColor }}
              >
                {remaining}
              </span>
            )}
            {interactive && (onOpenPopup || (note && onOpenEditor)) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  revealControls();
                  if (onOpenPopup) {
                    onOpenPopup(note?.id ?? null, widget.id);
                  } else if (note && onOpenEditor) {
                    onOpenEditor(note.id);
                  }
                }}
                aria-label="Ouvrir en grand pour modifier"
                title="Ouvrir en grand"
                className="p-1.5 rounded-lg transition-opacity hover:opacity-100 opacity-75 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white cursor-pointer"
                style={{ color: textColor, backgroundColor: subtleLineColor }}
              >
                {onOpenPopup ? (
                  <Maximize2 className="w-3 h-3" />
                ) : (
                  <Pencil className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        {widget.contentMode === 'DRAWING' ? (
          <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
            {note?.drawingDataUrl ? (
              <img
                src={note.drawingDataUrl}
                alt="Dessin"
                className="w-full h-full object-contain pointer-events-none"
                draggable={false}
              />
            ) : (
              <span
                className={`${
                  widget.format === '2x1' ? 'w-10 h-10' : 'w-14 h-14'
                } rounded-full border-2 flex items-center justify-center`}
                style={{
                  borderColor: hexToRgba(textColor, 0.65),
                  backgroundColor: emptyPlusBg,
                  color: textColor,
                }}
                aria-label="Créer un dessin"
              >
                <Plus className={`${widget.format === '2x1' ? 'w-5 h-5' : 'w-7 h-7'} stroke-[2.2]`} />
              </span>
            )}
          </div>
        ) : widget.contentMode === 'NOTE' ? (
          note?.content?.trim() ? (
            <p
              className={`leading-relaxed whitespace-pre-line flex-1 min-h-0 overflow-hidden ${contentLines}`}
              style={{
                fontSize: `${Math.max(11, baseFontPx - 1)}px`,
                color: hexToRgba(textColor, 0.86),
              }}
            >
              {note.content.trim()}
            </p>
          ) : (
            <div className="flex-1 min-h-0 flex items-center justify-center">
              <span
                className={`${
                  widget.format === '2x1' ? 'w-10 h-10' : 'w-14 h-14'
                } rounded-full border-2 flex items-center justify-center`}
                style={{
                  borderColor: hexToRgba(textColor, 0.65),
                  backgroundColor: emptyPlusBg,
                  color: textColor,
                }}
                aria-label="Écrire une note"
              >
                <Plus className={`${widget.format === '2x1' ? 'w-5 h-5' : 'w-7 h-7'} stroke-[2.2]`} />
              </span>
            </div>
          )
        ) : (
          <div className={`flex flex-col gap-1.5 overflow-hidden flex-1 min-h-0 ${items.length === 0 ? 'items-center justify-center' : ''}`}>
            {items.length === 0 ? (
              <span
                className={`${
                  widget.format === '2x1' ? 'w-10 h-10' : 'w-14 h-14'
                } rounded-full border-2 flex items-center justify-center`}
                style={{
                  borderColor: hexToRgba(textColor, 0.65),
                  backgroundColor: emptyPlusBg,
                  color: textColor,
                }}
                aria-label="Créer une liste"
              >
                <Plus className={`${widget.format === '2x1' ? 'w-5 h-5' : 'w-7 h-7'} stroke-[2.2]`} />
              </span>
            ) : (
              items.slice(0, maxListItems).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={!interactive || !note || !onToggleTask}
                  onClick={(e) => {
                    e.stopPropagation();
                    revealControls();
                    if (note && onToggleTask) {
                      onToggleTask(note.id, item.id);
                    }
                  }}
                  className={`group flex items-start gap-2 text-left rounded-md py-0.5 transition-opacity ${interactive && note && onToggleTask ? 'cursor-pointer hover:opacity-90' : 'cursor-default'}`}
                >
                  <span
                    className="mt-0.5 w-4 h-4 rounded-[5px] flex items-center justify-center shrink-0 transition-colors"
                    style={{
                      border: `1.5px solid ${item.isDone ? 'transparent' : checkBorder}`,
                      backgroundColor: item.isDone ? checkFill : 'transparent',
                    }}
                  >
                    {item.isDone && (
                      <Check
                        className="w-3 h-3 stroke-[3]"
                        style={{ color: checkIconColor }}
                      />
                    )}
                  </span>
                  <span
                    className={`leading-snug truncate ${item.isDone ? 'line-through opacity-60' : ''}`}
                    style={{
                      fontSize: `${Math.max(11, baseFontPx - 1)}px`,
                      color: item.isDone ? mutedColor : textColor,
                    }}
                  >
                    {item.text}
                  </span>
                </button>
              ))
            )}
            {items.length > maxListItems && (
              <span
                className="text-[11px] tabular-nums"
                style={{ color: mutedColor }}
              >
                + {items.length - maxListItems} autre{items.length - maxListItems > 1 ? 's' : ''}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Barre flottante ‹ 1 / N › : cachée au repos, visible pendant 1 s après interaction */}
      {canSwitch && (
        <div
          aria-hidden={!navVisible}
          className={`absolute bottom-2.5 left-3 right-3 z-20 flex items-center justify-center transition-all duration-300 ${
            navVisible
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 translate-y-2 pointer-events-none'
          }`}
        >
          <div
            style={{
              backgroundColor: navPillBg,
              color: textColor,
              borderColor: subtleLineColor,
            }}
            className="w-full max-w-[168px] flex items-center justify-between px-1.5 py-1 rounded-full border backdrop-blur-md shadow-sm"
          >
            <button
              type="button"
              tabIndex={navVisible ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                revealControls();
                onSwitchNote?.('prev');
              }}
              aria-label="Note précédente"
              className="inline-flex items-center justify-center w-6 h-5 rounded-full hover:opacity-100 opacity-90 transition-opacity cursor-pointer"
              style={{ backgroundColor: subtleLineColor }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <span className="text-[10px] font-mono tabular-nums px-2">
              {noteIndex + 1} / {noteCount}
            </span>

            <button
              type="button"
              tabIndex={navVisible ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                revealControls();
                onSwitchNote?.('next');
              }}
              aria-label="Note suivante"
              className="inline-flex items-center justify-center w-6 h-5 rounded-full hover:opacity-100 opacity-90 transition-opacity cursor-pointer"
              style={{ backgroundColor: subtleLineColor }}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
