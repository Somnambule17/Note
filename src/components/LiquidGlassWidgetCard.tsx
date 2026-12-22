import { Check, Pencil } from 'lucide-react';
import type { Note, WidgetConfig } from '../types/instants';
import {
  buildGlassSurfaceStyle,
  countRemainingTasks,
  hexToRgba,
} from '../utils/glass';

interface LiquidGlassWidgetCardProps {
  widget: WidgetConfig;
  note: Note | null;
  renderMode: 'compose' | 'remoteviews';
  interactive?: boolean;
  className?: string;
  onToggleTask?: (noteId: string, itemId: string) => void;
  onOpenEditor?: (noteId: string) => void;
  onSelectWidget?: (widgetId: number) => void;
}

export function LiquidGlassWidgetCard({
  widget,
  note,
  renderMode,
  interactive = true,
  className = '',
  onToggleTask,
  onOpenEditor,
  onSelectWidget,
}: LiquidGlassWidgetCardProps) {
  const surfaceStyle = buildGlassSurfaceStyle(widget.glass, renderMode);
  const textColor = widget.glass.textColorHex;
  const mutedColor = hexToRgba(textColor, 0.72);
  const subtleLineColor = hexToRgba(textColor, 0.16);
  const baseFontPx = widget.glass.textSizeSp;
  const items = note ? [...note.items].sort((a, b) => a.sortOrder - b.sortOrder) : [];
  const remaining = countRemainingTasks(items);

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

  const handleCardClick = () => {
    if (onSelectWidget) {
      onSelectWidget(widget.id);
    }
  };

  // Format 1 × 1
  if (widget.format === '1x1') {
    return (
      <div
        role={onSelectWidget ? 'button' : undefined}
        tabIndex={onSelectWidget ? 0 : undefined}
        onClick={handleCardClick}
        onKeyDown={(e) => {
          if (onSelectWidget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onSelectWidget(widget.id);
          }
        }}
        style={surfaceStyle}
        className={`relative flex flex-col items-center justify-center p-3 text-center select-none overflow-hidden transition-transform duration-150 ${onSelectWidget ? 'cursor-pointer hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500' : ''} ${className}`}
      >
        {widget.contentMode === 'LIST' ? (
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
        ) : (
          <span
            className="font-display font-semibold leading-snug line-clamp-3 break-words"
            style={{ fontSize: `${Math.max(11, baseFontPx - 1)}px`, color: textColor }}
          >
            {note?.title || widget.name}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      role={onSelectWidget ? 'button' : undefined}
      tabIndex={onSelectWidget ? 0 : undefined}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (onSelectWidget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelectWidget(widget.id);
        }
      }}
      style={surfaceStyle}
      className={`relative flex flex-col p-4 overflow-hidden transition-transform duration-150 ${onSelectWidget ? 'cursor-pointer hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500' : ''} ${className}`}
    >
      {/* Top row: Title + mode counter or quick edit */}
      <div className="flex items-start justify-between gap-2 mb-2 shrink-0">
        <div className="min-w-0">
          <h4
            className="font-display font-semibold leading-snug truncate"
            style={{ fontSize: `${baseFontPx}px`, color: textColor }}
          >
            {note?.title || widget.name}
          </h4>
          {widget.contentMode === 'LIST' && widget.format !== '2x1' && (
            <p
              className="text-[11px] tabular-nums mt-0.5"
              style={{ color: mutedColor }}
            >
              {remaining === 0
                ? 'Toutes les tâches sont faites'
                : `${remaining} tâche${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''}`}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {widget.contentMode === 'LIST' && widget.format === '2x1' && (
            <span
              className="text-[11px] font-medium tabular-nums"
              style={{ color: mutedColor }}
            >
              {remaining}
            </span>
          )}
          {interactive && note && onOpenEditor && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenEditor(note.id);
              }}
              aria-label="Ouvrir dans l’éditeur"
              className="p-1.5 rounded-lg transition-opacity hover:opacity-100 opacity-75 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
              style={{ color: textColor, backgroundColor: subtleLineColor }}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {widget.contentMode === 'NOTE' ? (
        <p
          className={`leading-relaxed whitespace-pre-line ${contentLines}`}
          style={{
            fontSize: `${Math.max(11, baseFontPx - 1)}px`,
            color: hexToRgba(textColor, 0.86),
          }}
        >
          {note?.content?.trim() || 'Touchez pour rédiger votre note…'}
        </p>
      ) : (
        <div className="flex flex-col gap-1.5 overflow-hidden">
          {items.length === 0 ? (
            <p
              className="text-xs"
              style={{ color: mutedColor }}
            >
              Aucune tâche enregistrée.
            </p>
          ) : (
            items.slice(0, maxListItems).map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={!interactive || !note || !onToggleTask}
                onClick={(e) => {
                  e.stopPropagation();
                  if (note && onToggleTask) {
                    onToggleTask(note.id, item.id);
                  }
                }}
                className={`group flex items-start gap-2.5 text-left rounded-md py-0.5 transition-opacity ${interactive && note && onToggleTask ? 'cursor-pointer hover:opacity-90' : 'cursor-default'}`}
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
              className="text-[11px] mt-0.5 tabular-nums"
              style={{ color: mutedColor }}
            >
              + {items.length - maxListItems} autre{items.length - maxListItems > 1 ? 's' : ''}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
