import { memo, useState } from 'react';
import { Frame, Palette, RotateCcw } from 'lucide-react';
import { GLASS_PRESETS, WIDGET_FORMATS } from '../data/seedData';
import type {
  GlassSettings,
  GlassStyle,
  WidgetConfig,
  WidgetFormat,
} from '../types/instants';
import { buildGlassSurfaceStyle, buildSheenOverlayStyle } from '../utils/glass';
import { ColorWheel, hexToHsl, hslToHex } from './ColorWheel';

const PRESET_SWATCHES = GLASS_PRESETS.map((preset) => {
  const rawStyle = buildGlassSurfaceStyle(preset.glass, 'remoteviews');
  return {
    preset,
    swatchStyle: {
      ...rawStyle,
      borderRadius: '8px',
      boxShadow: 'none',
      backdropFilter: undefined,
      WebkitBackdropFilter: undefined,
    },
    swatchSheen: buildSheenOverlayStyle(preset.glass),
  };
});

interface GlassEffectsInspectorProps {
  widget: WidgetConfig;
  onUpdateWidget: (widgetId: number, patch: Partial<WidgetConfig>) => void;
  onUpdateGlass: (widgetId: number, patch: Partial<GlassSettings>) => void;
  onApplyPreset: (widgetId: number, glass: GlassSettings) => void;
  onResetWidget: (widgetId: number) => void;
}

const TINT_SWATCHES = ['#FFFFFF', '#0F172A', '#1D4ED8', '#0D9488', '#4F46E5', '#BE123C', '#B45309'];
const END_SWATCHES = ['#070B14', '#0F2A5E', '#0B3B3A', '#312E81', '#4C0519', '#1E293B', '#DCE8F8'];
const TEXT_SWATCHES = ['#FFFFFF', '#F8FAFC', '#CBD5E1', '#0F172A', '#1E293B'];

function FormatMiniShape({ format }: { format: WidgetFormat }) {
  const dims: Record<WidgetFormat, string> = {
    '1x1': 'w-3 h-3',
    '2x1': 'w-5 h-2.5',
    '2x2': 'w-4 h-4',
    '4x2': 'w-6 h-3',
    '4x4': 'w-5 h-5',
  };
  return (
    <span
      className={`${dims[format]} rounded-[3px] border border-current opacity-80 block`}
      aria-hidden="true"
    />
  );
}

export const GlassEffectsInspector = memo(function GlassEffectsInspector({
  widget,
  onUpdateWidget,
  onUpdateGlass,
  onApplyPreset,
  onResetWidget,
}: GlassEffectsInspectorProps) {
  const glass = widget.glass;
  const colorMode = glass.colorMode ?? 'GRADIENT';
  const reflectionEnabled = glass.reflectionEnabled ?? false;
  const iridescent = glass.iridescent ?? false;
  const grainEnabled = glass.grainEnabled ?? false;
  const fullTransparent = Boolean(glass.fullTransparent);

  return (
    <div className="space-y-6">
      {/* 1. Styles rapides avec vrais aperçus miniatures */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Styles rapides
          </h3>
          <button
            type="button"
            onClick={() => onResetWidget(widget.id)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Réinitialiser
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {PRESET_SWATCHES.map(({ preset, swatchStyle, swatchSheen }) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(widget.id, preset.glass)}
              className="group text-left p-2 rounded-xl bg-slate-50 dark:bg-[#131B28] border border-slate-200 dark:border-[#243044] hover:border-[#0F5CE0] dark:hover:border-[#60A5FA] transition-colors cursor-pointer"
            >
              <div
                className="relative h-9 w-full rounded-lg overflow-hidden mb-1.5 flex items-center justify-center"
                style={{
                  background:
                    'radial-gradient(circle at 20% 25%, #3b82f6, transparent 60%), radial-gradient(circle at 80% 75%, #0d9488, #0f172a 75%)',
                }}
              >
                <div
                  className="relative w-[86%] h-[72%] overflow-hidden flex items-center px-2"
                  style={swatchStyle}
                >
                  <span
                    className="absolute inset-0"
                    style={swatchSheen}
                    aria-hidden="true"
                  />
                  <span
                    className="relative text-[10px] font-semibold truncate"
                    style={{ color: preset.glass.textColorHex }}
                  >
                    Aa
                  </span>
                </div>
              </div>
              <span className="block text-xs font-medium text-slate-900 dark:text-slate-100 truncate px-0.5">
                {preset.name}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 2. Format du widget */}
      <section className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-[#1E293B]">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Format du widget
        </h3>
        <div className="grid grid-cols-5 gap-1.5">
          {WIDGET_FORMATS.map((f) => {
            const active = widget.format === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onUpdateWidget(widget.id, { format: f.id })}
                className={`py-2 rounded-lg border flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50 dark:bg-[#192844] border-[#0F5CE0] dark:border-[#60A5FA] text-[#0F5CE0] dark:text-[#60A5FA]'
                    : 'bg-slate-50 dark:bg-[#131B28] border-slate-200 dark:border-[#243044] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <FormatMiniShape format={f.id} />
                <span className="text-[10px] font-mono font-medium">
                  {f.id.replace('x', '×')}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Surface & Teinte */}
      <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-[#1E293B]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Surface &amp; Teinte
          </h3>
          <div className="inline-flex p-0.5 rounded-md bg-slate-100 dark:bg-[#161E2C] border border-slate-200 dark:border-[#243044]">
            {(['SOLID', 'GRADIENT'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateGlass(widget.id, { colorMode: mode })}
                className={`px-2 py-0.5 text-[10px] font-medium rounded cursor-pointer transition-colors ${
                  colorMode === mode
                    ? 'bg-white dark:bg-[#24334C] text-slate-900 dark:text-slate-100'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {mode === 'SOLID' ? 'Unie' : 'Dégradé'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'LIGHT', label: 'Clair' },
              { id: 'DARK', label: 'Sombre' },
              { id: 'TINTED', label: 'Teinté' },
            ] as { id: GlassStyle; label: string }[]
          ).map((style) => {
            const active = glass.glassStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() =>
                  onUpdateGlass(widget.id, {
                    glassStyle: style.id,
                    glassTintHex:
                      style.id === 'LIGHT'
                        ? '#FFFFFF'
                        : style.id === 'DARK'
                          ? '#152036'
                          : glass.glassTintHex === '#FFFFFF'
                            ? '#2563EB'
                            : glass.glassTintHex,
                    glassTintEndHex:
                      style.id === 'LIGHT'
                        ? '#DCE8F8'
                        : style.id === 'DARK'
                          ? '#070B14'
                          : glass.glassTintEndHex || '#0F2A5E',
                    textColorHex: style.id === 'LIGHT' ? '#0F172A' : '#F8FAFC',
                  })
                }
                className={`py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50 dark:bg-[#192844] border-[#0F5CE0] dark:border-[#60A5FA] text-[#0F5CE0] dark:text-[#60A5FA]'
                    : 'bg-slate-50 dark:bg-[#131B28] border-slate-200 dark:border-[#243044] text-slate-600 dark:text-slate-300'
                }`}
              >
                {style.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-3 pt-1">
          <ColorRow
            label={colorMode === 'GRADIENT' ? 'Couleur départ' : 'Couleur de fond'}
            value={glass.glassStyle === 'LIGHT' ? '#FFFFFF' : glass.glassTintHex}
            swatches={TINT_SWATCHES}
            onChange={(hex) =>
              onUpdateGlass(widget.id, {
                glassTintHex: hex,
                ...(glass.glassStyle === 'LIGHT' && hex.toUpperCase() !== '#FFFFFF'
                  ? { glassStyle: 'TINTED' }
                  : {}),
              })
            }
          />
          {colorMode === 'GRADIENT' && (
            <>
              <ColorRow
                label="Couleur arrivée"
                value={glass.glassTintEndHex || '#0F2A5E'}
                swatches={END_SWATCHES}
                onChange={(hex) =>
                  onUpdateGlass(widget.id, {
                    glassTintEndHex: hex,
                    ...(glass.glassStyle === 'LIGHT' ? { glassStyle: 'TINTED' } : {}),
                  })
                }
              />
              <FilledSlider
                label="Angle du dégradé"
                value={glass.gradientAngle ?? 180}
                min={0}
                max={360}
                unit="°"
                onChange={(v) => onUpdateGlass(widget.id, { gradientAngle: v })}
              />
            </>
          )}
        </div>
      </section>

      {/* 4. Transparence & Flou */}
      <section className="space-y-3.5 pt-4 border-t border-slate-200 dark:border-[#1E293B]">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Transparence &amp; Optique
        </h3>
        <button
          type="button"
          aria-pressed={fullTransparent}
          onClick={() =>
            onUpdateGlass(widget.id, {
              fullTransparent: !fullTransparent,
              ...(!fullTransparent ? { luminousBorder: true } : {}),
            })
          }
          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
            fullTransparent
              ? 'bg-[#0F5CE0] dark:bg-[#60A5FA] border-[#0F5CE0] dark:border-[#60A5FA] text-white dark:text-[#0B1018]'
              : 'bg-slate-50 dark:bg-[#131B28] border-slate-200 dark:border-[#243044] text-slate-800 dark:text-slate-100 hover:border-[#0F5CE0] dark:hover:border-[#60A5FA]'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Frame className="w-4 h-4 shrink-0" />
            <span className="min-w-0">
              <span className="block text-xs font-semibold leading-tight">
                Fond 100 % transparent
              </span>
              <span
                className={`block text-[10px] leading-tight mt-0.5 ${
                  fullTransparent
                    ? 'text-white/85 dark:text-[#0B1018]/75'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Tout invisible sauf le cadre
              </span>
            </span>
          </span>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
              fullTransparent
                ? 'bg-white/20 dark:bg-[#0B1018]/15'
                : 'bg-slate-200 dark:bg-[#243044] text-slate-600 dark:text-slate-300'
            }`}
          >
            {fullTransparent ? 'Actif' : 'Inactif'}
          </span>
        </button>
        <div className={fullTransparent ? 'opacity-45 space-y-3.5 transition-opacity' : 'space-y-3.5 transition-opacity'}>
        <FilledSlider
          label="Transparence"
          value={glass.transparency}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => onUpdateGlass(widget.id, { transparency: v })}
        />
        <FilledSlider
          label="Flou de profondeur"
          value={glass.blur}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => onUpdateGlass(widget.id, { blur: v })}
        />
        <FilledSlider
          label="Saturation du verre"
          value={glass.blurSaturation ?? 0}
          min={0}
          max={220}
          unit="%"
          onChange={(v) => onUpdateGlass(widget.id, { blurSaturation: v })}
        />
        </div>
      </section>

      {/* 5. Lumière & Matière (nouveaux effets !) */}
      <section className="space-y-3.5 pt-4 border-t border-slate-200 dark:border-[#1E293B]">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Lumière &amp; Matière
        </h3>

        <ToggleRow
          label="Reflet spéculaire"
          description="Éclat diagonal en surface"
          checked={reflectionEnabled}
          onChange={(checked) =>
            onUpdateGlass(widget.id, { reflectionEnabled: checked })
          }
        />
        {reflectionEnabled && (
          <FilledSlider
            label="Intensité du reflet"
            value={glass.reflectionIntensity ?? 55}
            min={0}
            max={100}
            unit="%"
            onChange={(v) => onUpdateGlass(widget.id, { reflectionIntensity: v })}
          />
        )}

        <ToggleRow
          label="Lueur irisée"
          description="Reflets prismatiques sur le verre"
          checked={iridescent}
          onChange={(checked) => onUpdateGlass(widget.id, { iridescent: checked })}
        />
        {iridescent && (
          <FilledSlider
            label="Intensité irisée"
            value={glass.iridescentIntensity ?? 45}
            min={0}
            max={100}
            unit="%"
            onChange={(v) => onUpdateGlass(widget.id, { iridescentIntensity: v })}
          />
        )}

        <ToggleRow
          label="Grain givré"
          description="Texture micro-dépolie tactile"
          checked={grainEnabled}
          onChange={(checked) => onUpdateGlass(widget.id, { grainEnabled: checked })}
        />
        {grainEnabled && (
          <FilledSlider
            label="Intensité du grain"
            value={glass.grainIntensity ?? 22}
            min={0}
            max={100}
            unit="%"
            onChange={(v) => onUpdateGlass(widget.id, { grainIntensity: v })}
          />
        )}
      </section>

      {/* 6. Bordure & Forme */}
      <section className="space-y-3.5 pt-4 border-t border-slate-200 dark:border-[#1E293B]">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Bordure &amp; Forme
        </h3>
        <ToggleRow
          label="Bordure lumineuse"
          description="Contour fin éclairé"
          checked={glass.luminousBorder}
          onChange={(checked) =>
            onUpdateGlass(widget.id, { luminousBorder: checked })
          }
        />
        {glass.luminousBorder && (
          <>
            <FilledSlider
              label="Intensité de la bordure"
              value={glass.borderIntensity}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateGlass(widget.id, { borderIntensity: v })}
            />
            <FilledSlider
              label="Épaisseur du contour"
              value={Math.round((glass.borderWidthDp ?? 1.2) * 10) / 10}
              min={0.5}
              max={3}
              step={0.1}
              unit="dp"
              onChange={(v) => onUpdateGlass(widget.id, { borderWidthDp: v })}
            />
          </>
        )}
        <FilledSlider
          label="Arrondis des coins"
          value={glass.cornerRadiusDp}
          min={0}
          max={32}
          unit="dp"
          onChange={(v) => onUpdateGlass(widget.id, { cornerRadiusDp: v })}
        />
        <FilledSlider
          label="Ombre portée"
          value={glass.shadowElevation}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => onUpdateGlass(widget.id, { shadowElevation: v })}
        />
      </section>

      {/* 7. Typographie */}
      <section className="space-y-3.5 pt-4 border-t border-slate-200 dark:border-[#1E293B]">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Typographie
        </h3>
        <FilledSlider
          label="Taille du texte"
          value={glass.textSizeSp}
          min={10}
          max={22}
          unit="sp"
          onChange={(v) => onUpdateGlass(widget.id, { textSizeSp: v })}
        />
        <ColorRow
          label="Couleur du texte"
          value={glass.textColorHex}
          swatches={TEXT_SWATCHES}
          onChange={(hex) => onUpdateGlass(widget.id, { textColorHex: hex })}
        />
      </section>
    </div>
  );
});

const FilledSlider = memo(function FilledSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const formatted = step < 1 ? value.toFixed(1) : Math.round(value).toString();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-700 dark:text-slate-300 font-medium">
          {label}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#161E2C] px-1.5 py-0.5 rounded">
          {formatted}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          background: `linear-gradient(to right, #3b82f6 0%, #60a5fa ${pct}%, rgba(100,116,139,0.28) ${pct}%, rgba(100,116,139,0.28) 100%)`,
        }}
        className="glass-slider"
      />
    </div>
  );
});

const ToggleRow = memo(function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <span className="block text-xs font-medium text-slate-800 dark:text-slate-200">
          {label}
        </span>
        <span className="block text-[11px] text-slate-500 dark:text-slate-400">
          {description}
        </span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-5 rounded-full transition-colors shrink-0 cursor-pointer ${
          checked
            ? 'bg-[#0F5CE0] dark:bg-[#60A5FA]'
            : 'bg-slate-300 dark:bg-[#2A364B]'
        }`}
      >
        <span
          className={`block w-3.5 h-3.5 rounded-full bg-white dark:bg-[#0B1018] shadow-xs transition-transform mx-0.5 ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
});

const ColorRow = memo(function ColorRow({
  label,
  value,
  swatches,
  onChange,
}: {
  label: string;
  value: string;
  swatches: string[];
  onChange: (hex: string) => void;
}) {
  const [wheelOpen, setWheelOpen] = useState(false);
  const { h, s, l } = hexToHsl(value);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-600 dark:text-slate-400 shrink-0">
          {label}
        </span>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {swatches.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => onChange(hex)}
              aria-label={`${label} ${hex}`}
              className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                value.toUpperCase() === hex
                  ? 'ring-2 ring-[#60A5FA] ring-offset-2 dark:ring-offset-[#0E141E] scale-110'
                  : 'border border-slate-400/40 hover:scale-105'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
          <button
            type="button"
            onClick={() => setWheelOpen((prev) => !prev)}
            title={wheelOpen ? 'Masquer la roue' : 'Ouvrir la roue de couleurs'}
            aria-label={`${label} roue de couleurs`}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors cursor-pointer ${
              wheelOpen
                ? 'bg-blue-50 dark:bg-[#192844] border-[#0F5CE0] dark:border-[#60A5FA] text-[#0F5CE0] dark:text-[#60A5FA]'
                : 'border-slate-300 dark:border-[#2A374E] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2436]'
            }`}
          >
            <Palette className="w-3 h-3" />
            Roue
          </button>
        </div>
      </div>

      {wheelOpen && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#131B28] border border-slate-200 dark:border-[#243044] flex justify-center">
          <ColorWheel
            hue={h}
            sat={s}
            lightness={l}
            size={132}
            onPickHueSat={(nextH, nextS) => onChange(hslToHex(nextH, nextS, l))}
            onChangeLightness={(nextL) => onChange(hslToHex(h, s, nextL))}
          />
        </div>
      )}
    </div>
  );
});
