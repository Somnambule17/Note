import { Moon, Sun } from 'lucide-react';
import type {
  GlassSettings,
  Note,
  WallpaperTheme,
  WidgetConfig,
  WidgetFormat,
} from '../types/instants';
import { estimateGlassContrast, getNoteDisplayLabel } from '../utils/glass';
import { GlassEffectsInspector } from './GlassEffectsInspector';
import { LiquidGlassWidgetCard } from './LiquidGlassWidgetCard';

interface CustomizationViewProps {
  widgets: WidgetConfig[];
  notes: Note[];
  selectedWidgetId: number | null;
  wallpaper: WallpaperTheme;
  wallpapers: WallpaperTheme[];
  renderMode: 'compose' | 'remoteviews';
  appTheme: 'light' | 'dark';
  onSetAppTheme: (theme: 'light' | 'dark') => void;
  onSetRenderMode: (mode: 'compose' | 'remoteviews') => void;
  onSelectWallpaper: (id: string) => void;
  onSelectWidget: (widgetId: number) => void;
  onUpdateWidget: (widgetId: number, patch: Partial<WidgetConfig>) => void;
  onUpdateGlass: (widgetId: number, patch: Partial<GlassSettings>) => void;
  onApplyPreset: (widgetId: number, glass: GlassSettings) => void;
  onResetWidget: (widgetId: number) => void;
  onToggleTask: (noteId: string, itemId: string) => void;
}

export function CustomizationView({
  widgets,
  notes,
  selectedWidgetId,
  wallpaper,
  wallpapers,
  renderMode,
  appTheme,
  onSetAppTheme,
  onSetRenderMode,
  onSelectWallpaper,
  onSelectWidget,
  onUpdateWidget,
  onUpdateGlass,
  onApplyPreset,
  onResetWidget,
  onToggleTask,
}: CustomizationViewProps) {
  const widget =
    widgets.find((w) => w.id === selectedWidgetId) || widgets[0] || null;

  if (!widget) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center text-sm text-slate-600 dark:text-slate-400">
        Créez un widget depuis « Mes widgets » pour personnaliser ses effets Liquid Glass.
      </div>
    );
  }

  const linkedNote = notes.find((n) => n.id === widget.noteId) || null;
  const contrastRatio = estimateGlassContrast(widget.glass, wallpaper.isDark);
  const contrastOk = contrastRatio >= 4.5;

  const previewDimensions: Record<WidgetFormat, string> = {
    '1x1': 'w-[148px] h-[148px]',
    '2x1': 'w-[280px] max-w-full h-[126px]',
    '2x2': 'w-[260px] max-w-full h-[240px]',
    '4x2': 'w-full max-w-[460px] h-[205px]',
    '4x4': 'w-full max-w-[460px] h-[340px]',
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-panel-in">
      <section className="lg:col-span-6 space-y-5 lg:sticky lg:top-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Personnalisation Liquid Glass
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Réglages enregistrés indépendamment pour le widget #{widget.id}.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSetAppTheme(appTheme === 'light' ? 'dark' : 'light')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#243044] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#161E2C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {appTheme === 'light' ? (
              <>
                <Moon className="w-3.5 h-3.5" />
                Thème sombre
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5" />
                Thème clair
              </>
            )}
          </button>
        </div>

        <div
          className="rounded-2xl p-6 sm:p-10 min-h-[340px] flex flex-col items-center justify-center gap-6 border border-slate-200/80 dark:border-[#1E293B]"
          style={{ background: wallpaper.backgroundCss }}
        >
          <div className="w-full flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-black/25 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => onSetRenderMode('compose')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  renderMode === 'compose'
                    ? 'bg-white text-slate-900'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                App Compose
              </button>
              <button
                type="button"
                onClick={() => onSetRenderMode('remoteviews')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  renderMode === 'remoteviews'
                    ? 'bg-white text-slate-900'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Widget natif
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {wallpapers.map((wp) => (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => onSelectWallpaper(wp.id)}
                  title={wp.name}
                  aria-label={`Fond ${wp.name}`}
                  className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                    wp.id === wallpaper.id
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900/40 scale-110'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ background: wp.backgroundCss }}
                />
              ))}
            </div>
          </div>

          <div className="flex-1 w-full flex items-center justify-center py-4">
            <LiquidGlassWidgetCard
              widget={widget}
              note={linkedNote}
              renderMode={renderMode}
              onToggleTask={onToggleTask}
              className={previewDimensions[widget.format]}
            />
          </div>

          <p
            className={`text-xs text-center max-w-md leading-relaxed ${
              wallpaper.isDark ? 'text-white/80' : 'text-slate-900/80'
            }`}
          >
            Contraste estimé :{' '}
            <strong className={contrastOk ? 'text-emerald-300' : 'text-amber-300'}>
              {contrastRatio}:1 ({contrastOk ? 'lisible' : 'faible'})
            </strong>
            {' · '}
            {renderMode === 'compose'
              ? 'Flou RenderEffect actif sur Android 12+.'
              : 'Rendu natif Canvas ARGB (GlassWidgetRenderer.kt).'}
          </p>
        </div>
      </section>

      <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0E141E] border border-slate-200 dark:border-[#1E293B] p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-slate-100 dark:border-[#1E293B]">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Widget sélectionné
            </span>
            <select
              value={widget.id}
              onChange={(e) => onSelectWidget(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#161E2C] border border-slate-200 dark:border-[#243044] text-slate-900 dark:text-slate-100"
            >
              {widgets.map((w) => (
                <option key={w.id} value={w.id}>
                  #{w.id} — {w.name} ({w.format.replace('x', '×')})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Note associée
            </span>
            <select
              value={widget.noteId || ''}
              onChange={(e) =>
                onUpdateWidget(widget.id, { noteId: e.target.value || null })
              }
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#161E2C] border border-slate-200 dark:border-[#243044] text-slate-900 dark:text-slate-100"
            >
              <option value="">Aucune note</option>
              {notes.map((n) => (
                <option key={n.id} value={n.id}>
                  {getNoteDisplayLabel(n, 26)} ({n.mode === 'LIST' ? 'Liste' : n.mode === 'DRAWING' ? 'Dessin' : 'Note'})
                </option>
              ))}
            </select>
          </label>
        </div>

        <GlassEffectsInspector
          widget={widget}
          onUpdateWidget={onUpdateWidget}
          onUpdateGlass={onUpdateGlass}
          onApplyPreset={onApplyPreset}
          onResetWidget={onResetWidget}
        />
      </section>
    </div>
  );
}
