import { Moon, RotateCcw, Sun } from 'lucide-react';
import { GLASS_PRESETS, WIDGET_FORMATS } from '../data/seedData';
import type {
  GlassSettings,
  GlassStyle,
  Note,
  WallpaperTheme,
  WidgetConfig,
  WidgetFormat,
} from '../types/instants';
import { estimateGlassContrast } from '../utils/glass';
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

const TINT_SWATCHES = ['#0F172A', '#1D4ED8', '#0F766E', '#4338CA', '#7C2D12', '#334155'];
const TEXT_SWATCHES = ['#FFFFFF', '#F8FAFC', '#E2E8F0', '#0F172A', '#1E293B'];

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
      {/* Left: Live Preview & Quick Presets */}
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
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

        {/* Live canvas */}
        <div
          className="rounded-2xl p-6 sm:p-10 min-h-[340px] flex flex-col items-center justify-center gap-6 border border-slate-200/80 dark:border-slate-800 relative"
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
            {renderMode === 'compose'
              ? 'En mode Compose (Android 12+), le flou natif RenderEffect est disponible.'
              : 'En mode Widget natif (AppWidgetProvider / RemoteViews), Android n’autorise pas le flou du fond d’écran tiers : le rendu repose sur GlassWidgetRenderer.kt (Canvas ARGB et reflet spéculaire).'}
          </p>
        </div>

        {/* Contrast readout + Presets */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="tabular-nums">
            Contraste texte estimé :{' '}
            <strong
              className={
                contrastOk
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }
            >
              {contrastRatio}:1 ({contrastOk ? 'lisible' : 'faible'})
            </strong>
          </span>
          <button
            type="button"
            onClick={() => onResetWidget(widget.id)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Réinitialiser le verre
          </button>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Styles rapides
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {GLASS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(widget.id, preset.glass)}
                className="text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121926] hover:border-[#0F5CE0] dark:hover:border-[#4C8DFF] transition-colors cursor-pointer"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {preset.name}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-snug">
                  {preset.description}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Right: Independent Widget Controls */}
      <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#121926] border border-slate-200 dark:border-slate-800 p-6 space-y-6">
        {/* Target widget + format + note */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Widget sélectionné
            </span>
            <select
              value={widget.id}
              onChange={(e) => onSelectWidget(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1018] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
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
              Nom du widget
            </span>
            <input
              type="text"
              value={widget.name}
              onChange={(e) => onUpdateWidget(widget.id, { name: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1018] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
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
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1018] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            >
              <option value="">Aucune note</option>
              {notes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title} ({n.mode === 'LIST' ? 'Liste' : 'Note'})
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400 block">
              Contenu affiché
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => onUpdateWidget(widget.id, { contentMode: 'NOTE' })}
                className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  widget.contentMode === 'NOTE'
                    ? 'bg-white dark:bg-[#121926] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Note
              </button>
              <button
                type="button"
                onClick={() => onUpdateWidget(widget.id, { contentMode: 'LIST' })}
                className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  widget.contentMode === 'LIST'
                    ? 'bg-white dark:bg-[#121926] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Liste
              </button>
            </div>
          </div>
        </div>

        {/* Format */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400 block">
            Format
          </span>
          <div className="grid grid-cols-5 gap-1.5">
            {WIDGET_FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onUpdateWidget(widget.id, { format: f.id })}
                className={`py-2 rounded-lg text-xs font-mono font-medium border transition-colors cursor-pointer ${
                  widget.format === f.id
                    ? 'border-[#0F5CE0] dark:border-[#4C8DFF] bg-blue-50 dark:bg-blue-950/40 text-[#0F5CE0] dark:text-[#4C8DFF]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Glass style */}
        <div className="space-y-3">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400 block">
            Type de verre
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'LIGHT', label: 'Verre clair' },
                { id: 'DARK', label: 'Verre sombre' },
                { id: 'TINTED', label: 'Verre teinté' },
              ] as { id: GlassStyle; label: string }[]
            ).map((style) => (
              <button
                key={style.id}
                type="button"
                onClick={() =>
                  onUpdateGlass(widget.id, {
                    glassStyle: style.id,
                    textColorHex: style.id === 'LIGHT' ? '#0F172A' : '#F8FAFC',
                  })
                }
                className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  widget.glass.glassStyle === style.id
                    ? 'border-[#0F5CE0] dark:border-[#4C8DFF] bg-blue-50 dark:bg-blue-950/40 text-[#0F5CE0] dark:text-[#4C8DFF]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                {style.label}
              </button>
            ))}
          </div>

          {widget.glass.glassStyle === 'TINTED' && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Couleur du verre :
              </span>
              {TINT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdateGlass(widget.id, { glassTintHex: hex })}
                  aria-label={`Teinte ${hex}`}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    widget.glass.glassTintHex.toUpperCase() === hex
                      ? 'ring-2 ring-[#0F5CE0] ring-offset-2 dark:ring-offset-[#121926] scale-110'
                      : 'border border-slate-300 dark:border-slate-600'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={widget.glass.glassTintHex}
                onChange={(e) =>
                  onUpdateGlass(widget.id, { glassTintHex: e.target.value.toUpperCase() })
                }
                aria-label="Choisir une couleur de verre personnalisée"
                className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
              />
            </div>
          )}
        </div>

        {/* Sliders */}
        <div className="space-y-4">
          <SliderRow
            label="Transparence"
            value={widget.glass.transparency}
            min={0}
            max={100}
            unit="%"
            onChange={(v) => onUpdateGlass(widget.id, { transparency: v })}
          />
          <SliderRow
            label="Flou (Compose API 31+ / reflet spéculaire)"
            value={widget.glass.blur}
            min={0}
            max={100}
            unit="%"
            onChange={(v) => onUpdateGlass(widget.id, { blur: v })}
          />
          <div className="flex items-center justify-between gap-4 pt-1">
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Bordure lumineuse
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={widget.glass.luminousBorder}
              onClick={() =>
                onUpdateGlass(widget.id, {
                  luminousBorder: !widget.glass.luminousBorder,
                })
              }
              className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                widget.glass.luminousBorder
                  ? 'bg-[#0F5CE0] dark:bg-[#4C8DFF]'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white transition-transform mx-1 ${
                  widget.glass.luminousBorder ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          {widget.glass.luminousBorder && (
            <SliderRow
              label="Intensité de la bordure"
              value={widget.glass.borderIntensity}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateGlass(widget.id, { borderIntensity: v })}
            />
          )}
          <SliderRow
            label="Arrondis"
            value={widget.glass.cornerRadiusDp}
            min={0}
            max={32}
            unit="dp"
            onChange={(v) => onUpdateGlass(widget.id, { cornerRadiusDp: v })}
          />
          <SliderRow
            label="Ombre portée"
            value={widget.glass.shadowElevation}
            min={0}
            max={100}
            unit="%"
            onChange={(v) => onUpdateGlass(widget.id, { shadowElevation: v })}
          />
          <SliderRow
            label="Taille du texte"
            value={widget.glass.textSizeSp}
            min={10}
            max={22}
            unit="sp"
            onChange={(v) => onUpdateGlass(widget.id, { textSizeSp: v })}
          />
        </div>

        {/* Text Color */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Couleur du texte
          </span>
          <div className="flex items-center gap-2">
            {TEXT_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => onUpdateGlass(widget.id, { textColorHex: hex })}
                aria-label={`Couleur texte ${hex}`}
                className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                  widget.glass.textColorHex.toUpperCase() === hex
                    ? 'ring-2 ring-[#0F5CE0] ring-offset-2 dark:ring-offset-[#121926] scale-110'
                    : 'border border-slate-300 dark:border-slate-600'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <input
              type="color"
              value={widget.glass.textColorHex}
              onChange={(e) =>
                onUpdateGlass(widget.id, { textColorHex: e.target.value.toUpperCase() })
              }
              aria-label="Choisir une couleur de texte personnalisée"
              className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-slate-700 dark:text-slate-300">{label}</span>
        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {value} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="glass-slider"
      />
    </div>
  );
}
