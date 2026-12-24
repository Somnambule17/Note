import { Copy, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { WIDGET_FORMATS } from '../data/seedData';
import type {
  Note,
  WallpaperTheme,
  WidgetConfig,
  WidgetFormat,
} from '../types/instants';
import { getNoteDisplayLabel } from '../utils/glass';
import { LiquidGlassWidgetCard } from './LiquidGlassWidgetCard';

interface WidgetsViewProps {
  widgets: WidgetConfig[];
  notes: Note[];
  wallpaper: WallpaperTheme;
  wallpapers: WallpaperTheme[];
  renderMode: 'compose' | 'remoteviews';
  onSetRenderMode: (mode: 'compose' | 'remoteviews') => void;
  onSelectWallpaper: (id: string) => void;
  onCreateWidget: (format: WidgetFormat) => void;
  onDuplicateWidget: (widgetId: number) => void;
  onDeleteWidget: (widgetId: number) => void;
  onCustomizeWidget: (widgetId: number) => void;
  onOpenEditor: (noteId: string) => void;
  onToggleTask: (noteId: string, itemId: string) => void;
  onSwitchWidgetNote: (widgetId: number, direction: 'prev' | 'next') => void;
  onOpenPopup: (noteId: string | null, widgetId: number) => void;
}

function getGridSpanClass(format: WidgetFormat): string {
  switch (format) {
    case '1x1':
      return 'col-span-1 row-span-1 min-h-[126px]';
    case '2x1':
      return 'col-span-2 row-span-1 min-h-[126px]';
    case '2x2':
      return 'col-span-2 row-span-2 min-h-[268px]';
    case '4x2':
      return 'col-span-2 sm:col-span-4 row-span-2 min-h-[200px]';
    case '4x4':
      return 'col-span-2 sm:col-span-4 row-span-3 min-h-[290px]';
  }
}

export function WidgetsView({
  widgets,
  notes,
  wallpaper,
  wallpapers,
  renderMode,
  onSetRenderMode,
  onSelectWallpaper,
  onCreateWidget,
  onDuplicateWidget,
  onDeleteWidget,
  onCustomizeWidget,
  onOpenEditor,
  onToggleTask,
  onSwitchWidgetNote,
  onOpenPopup,
}: WidgetsViewProps) {
  return (
    <div className="space-y-8 animate-panel-in">
      {/* Header + Render mode toggle */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Mes widgets indépendants
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Chaque widget possède son propre identifiant, sa note associée, son mode (note ou liste)
            et ses réglages Liquid Glass.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 self-start">
          <button
            type="button"
            onClick={() => onSetRenderMode('compose')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              renderMode === 'compose'
                ? 'bg-white dark:bg-[#121926] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Compose (API 31+)
          </button>
          <button
            type="button"
            onClick={() => onSetRenderMode('remoteviews')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              renderMode === 'remoteviews'
                ? 'bg-white dark:bg-[#121926] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            RemoteViews / Canvas
          </button>
        </div>
      </div>

      {/* Add format bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
          Ajouter un format :
        </span>
        {WIDGET_FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onCreateWidget(f.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121926] hover:border-[#0F5CE0] dark:hover:border-[#4C8DFF] text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {f.label}
          </button>
        ))}
      </div>

      {/* Interactive home screen board */}
      <section
        className="rounded-2xl p-5 sm:p-8 border border-slate-200/80 dark:border-slate-800 space-y-6"
        style={{ background: wallpaper.backgroundCss }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p
            className={`text-xs font-medium ${wallpaper.isDark ? 'text-white/85' : 'text-slate-800/85'}`}
          >
            {renderMode === 'compose'
              ? 'Rendu aperçu Compose (flou temps réel actif sur Android 12+)'
              : 'Rendu natif AppWidgetProvider / RemoteViews (Canvas ARGB + reflet spéculaire sans flou du fond tiers)'}
          </p>
          <div className="flex items-center gap-2">
            {wallpapers.map((wp) => (
              <button
                key={wp.id}
                type="button"
                onClick={() => onSelectWallpaper(wp.id)}
                title={wp.name}
                aria-label={`Fond ${wp.name}`}
                className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                  wp.id === wallpaper.id
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900/40 scale-110'
                    : 'opacity-80 hover:opacity-100'
                }`}
                style={{ background: wp.backgroundCss }}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 auto-rows-[minmax(128px,auto)]">
          {widgets.map((widget) => {
            const wNote = notes.find((n) => n.id === widget.noteId) || null;
            const wNoteIndex = Math.max(0, notes.findIndex((n) => n.id === wNote?.id));
            return (
              <div key={widget.id} className={`${getGridSpanClass(widget.format)} flex`}>
                <LiquidGlassWidgetCard
                  widget={widget}
                  note={wNote}
                  renderMode={renderMode}
                  noteIndex={wNoteIndex}
                  noteCount={notes.length}
                  onSwitchNote={(dir) => onSwitchWidgetNote(widget.id, dir)}
                  onToggleTask={onToggleTask}
                  onOpenEditor={onOpenEditor}
                  onOpenPopup={onOpenPopup}
                  className="w-full h-full"
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Clean structured table of installed widgets */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Inventaire des instances ({widgets.length})
        </h2>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121926]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Nom</th>
                <th className="py-3 px-4">Format</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4">Note liée</th>
                <th className="py-3 px-4">Verre</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {widgets.map((w) => {
                const linkedNote = notes.find((n) => n.id === w.noteId);
                return (
                  <tr
                    key={w.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      #{w.id}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {w.name}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {w.format.replace('x', ' × ')}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {w.contentMode === 'LIST'
                        ? 'Liste'
                        : w.contentMode === 'DRAWING'
                          ? 'Dessin'
                          : 'Note'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-[200px] truncate">
                      {linkedNote ? (
                        <button
                          type="button"
                          onClick={() => onOpenEditor(linkedNote.id)}
                          className="hover:underline text-left cursor-pointer"
                        >
                          {getNoteDisplayLabel(linkedNote, 28)}
                        </button>
                      ) : (
                        <span className="text-slate-400">Non liée</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {w.glass.glassStyle === 'LIGHT'
                        ? 'Clair'
                        : w.glass.glassStyle === 'DARK'
                          ? 'Sombre'
                          : 'Teinté'}{' '}
                      · {w.glass.transparency}%
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onCustomizeWidget(w.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#0F5CE0] dark:text-[#4C8DFF] hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          Régler
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateWidget(w.id)}
                          aria-label="Dupliquer le widget"
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWidget(w.id)}
                          aria-label="Supprimer le widget"
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
