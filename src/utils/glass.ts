import type { CSSProperties } from 'react';
import type { GlassSettings } from '../types/instants';

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(normalized, 16);
  if (Number.isNaN(num)) {
    return { r: 255, g: 255, b: 255 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped.toFixed(3)})`;
}

export function getBaseGlassHex(glass: GlassSettings): string {
  if (glass.glassStyle === 'LIGHT') return '#FFFFFF';
  if (glass.glassStyle === 'DARK') return '#0B1220';
  return glass.glassTintHex || '#1D4ED8';
}

function relativeLuminance({ r, g, b }: { r: number; g: number; b: number }): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Estimates WCAG contrast ratio of the widget's text against its blended glass surface.
 */
export function estimateGlassContrast(glass: GlassSettings, backdropIsDark: boolean): number {
  const bgRgb = hexToRgb(getBaseGlassHex(glass));
  const backdropRgb = backdropIsDark ? { r: 22, g: 38, b: 64 } : { r: 222, g: 229, b: 238 };
  const opacity = 1 - Math.max(0, Math.min(100, glass.transparency)) / 100;

  const blended = {
    r: bgRgb.r * opacity + backdropRgb.r * (1 - opacity),
    g: bgRgb.g * opacity + backdropRgb.g * (1 - opacity),
    b: bgRgb.b * opacity + backdropRgb.b * (1 - opacity),
  };

  const fgLum = relativeLuminance(hexToRgb(glass.textColorHex));
  const bgLum = relativeLuminance(blended);
  const bright = Math.max(fgLum, bgLum);
  const dark = Math.min(fgLum, bgLum);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(1));
}

export function buildGlassSurfaceStyle(
  glass: GlassSettings,
  renderMode: 'compose' | 'remoteviews'
): CSSProperties {
  const baseHex = getBaseGlassHex(glass);
  const opacity = Math.max(0.06, Math.min(1, 1 - glass.transparency / 100));
  const blurPx = renderMode === 'compose' ? Math.round((glass.blur / 100) * 26) : 0;
  const borderAlpha = glass.luminousBorder ? Math.max(0.08, (glass.borderIntensity / 100) * 0.78) : 0;
  const shadowAlpha = (glass.shadowElevation / 100) * 0.42;
  const shadowSpread = Math.round((glass.shadowElevation / 100) * 28);
  const shadowY = Math.round((glass.shadowElevation / 100) * 14);

  // RemoteViews on Android cannot sample live wallpaper blur from third-party launchers;
  // it uses an honest translucent ARGB bitmap + subtle specular top highlight instead.
  const background =
    renderMode === 'compose'
      ? `linear-gradient(145deg, ${hexToRgba(baseHex, Math.min(1, opacity + 0.08))} 0%, ${hexToRgba(baseHex, opacity)} 55%, ${hexToRgba(baseHex, Math.max(0.05, opacity - 0.06))} 100%)`
      : `linear-gradient(160deg, ${hexToRgba(baseHex, Math.min(1, opacity + 0.14))} 0%, ${hexToRgba(baseHex, Math.min(1, opacity + 0.04))} 48%, ${hexToRgba(baseHex, Math.min(1, opacity + 0.09))} 100%)`;

  const borderColor = glass.luminousBorder
    ? glass.glassStyle === 'LIGHT'
      ? hexToRgba('#FFFFFF', Math.min(0.95, borderAlpha + 0.15))
      : hexToRgba('#DCEBFF', borderAlpha)
    : 'transparent';

  const insetGlow = glass.luminousBorder
    ? `inset 0 1px 0 ${hexToRgba('#FFFFFF', (glass.borderIntensity / 100) * 0.52)}, inset 0 -1px 0 ${hexToRgba('#FFFFFF', (glass.borderIntensity / 100) * 0.12)}`
    : 'none';

  return {
    background,
    borderRadius: `${glass.cornerRadiusDp}px`,
    borderWidth: glass.luminousBorder ? '1px' : '0px',
    borderStyle: 'solid',
    borderColor,
    boxShadow: `0 ${shadowY}px ${shadowSpread}px rgba(6, 12, 24, ${shadowAlpha.toFixed(3)}), ${insetGlow}`,
    backdropFilter: blurPx > 0 ? `blur(${blurPx}px) saturate(145%)` : undefined,
    WebkitBackdropFilter: blurPx > 0 ? `blur(${blurPx}px) saturate(145%)` : undefined,
    color: glass.textColorHex,
  };
}

export function formatRelativeTimeFr(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'À l’instant';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD === 1) return 'Hier';
  return `Il y a ${diffD} j`;
}

export function countRemainingTasks(items: { isDone: boolean }[]): number {
  return items.filter((item) => !item.isDone).length;
}

export function hexToAndroidColorLiteral(hex: string): string {
  const clean = hex.replace('#', '').trim().toUpperCase();
  const norm =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  return `0xFF${norm}`;
}
