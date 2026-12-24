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
  if (glass.glassStyle === 'DARK') return glass.glassTintHex || '#111A2C';
  return glass.glassTintHex || '#2563EB';
}

export function getEndGlassHex(glass: GlassSettings): string {
  if (glass.glassTintEndHex) return glass.glassTintEndHex;
  if (glass.glassStyle === 'LIGHT') return '#DCE8F8';
  if (glass.glassStyle === 'DARK') return '#070B14';
  return '#0F2A5E';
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
  const opacity = glass.fullTransparent
    ? 0
    : 1 - Math.max(0, Math.min(100, glass.transparency)) / 100;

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
  if (glass.fullTransparent) {
    const frameWidth = glass.borderWidthDp ?? 1.2;
    const frameAlpha = Math.max(0.2, (glass.borderIntensity / 100) * 0.9);
    const iridActiveFrame = glass.iridescent ?? false;
    const frameColor = iridActiveFrame
      ? hexToRgba('#C8E4FF', Math.min(0.95, frameAlpha + 0.1))
      : glass.glassStyle === 'LIGHT'
        ? hexToRgba('#FFFFFF', Math.min(0.95, frameAlpha + 0.1))
        : hexToRgba('#E2EEFF', frameAlpha);

    return {
      background: 'transparent',
      borderRadius: `${glass.cornerRadiusDp}px`,
      borderWidth: `${frameWidth}px`,
      borderStyle: 'solid',
      borderColor: frameColor,
      boxShadow: 'none',
      color: glass.textColorHex,
    };
  }

  const startHex = getBaseGlassHex(glass);
  const endHex = getEndGlassHex(glass);
  const useGradient = (glass.colorMode ?? 'GRADIENT') === 'GRADIENT';
  const angle = glass.gradientAngle ?? 180;
  const opacity = Math.max(0.06, Math.min(1, 1 - glass.transparency / 100));
  const blurPx = renderMode === 'compose' ? Math.round((glass.blur / 100) * 28) : 0;
  const blurSat = glass.blurSaturation ?? 0;
  const borderWidth = glass.luminousBorder ? (glass.borderWidthDp ?? 1.2) : 0;
  const borderAlpha = glass.luminousBorder ? Math.max(0.08, (glass.borderIntensity / 100) * 0.85) : 0;
  const shadowRatio = glass.shadowElevation / 100;
  const shadowAlpha = shadowRatio * 0.48;
  const shadowSpread = Math.round(shadowRatio * 34);
  const shadowY = Math.round(shadowRatio * 16);
  const sheenActive = glass.reflectionEnabled ?? false;
  const sheenAlpha = sheenActive ? ((glass.reflectionIntensity ?? 55) / 100) * (glass.glassStyle === 'LIGHT' ? 0.55 : 0.24) : 0;
  const iridActive = glass.iridescent ?? false;
  const iridAlpha = iridActive ? ((glass.iridescentIntensity ?? 45) / 100) * 0.45 : 0;

  // RemoteViews on Android cannot sample live wallpaper blur from third-party launchers;
  // it uses an honest translucent ARGB bitmap + subtle specular top highlight instead.
  const boost = renderMode === 'remoteviews' ? 0.08 : 0;
  const background = useGradient
    ? `linear-gradient(${angle}deg, ${hexToRgba(startHex, Math.min(1, opacity + 0.07 + boost))} 0%, ${hexToRgba(endHex, Math.max(0.05, opacity - 0.04 + boost))} 100%)`
    : `linear-gradient(155deg, ${hexToRgba(startHex, Math.min(1, opacity + 0.06 + boost))} 0%, ${hexToRgba(startHex, Math.min(1, opacity + boost))} 100%)`;

  const borderColor = glass.luminousBorder
    ? iridActive
      ? hexToRgba('#C8E4FF', Math.min(0.95, borderAlpha + iridAlpha * 0.35))
      : glass.glassStyle === 'LIGHT'
        ? hexToRgba('#FFFFFF', Math.min(0.95, borderAlpha + 0.12))
        : hexToRgba('#E2EEFF', borderAlpha)
    : 'transparent';

  const insetTop = glass.luminousBorder
    ? `inset 0 1px 0 ${hexToRgba('#FFFFFF', Math.min(0.9, (glass.borderIntensity / 100) * 0.62))}`
    : '';
  const insetBottom = glass.luminousBorder
    ? `inset 0 -1px 0 ${hexToRgba('#FFFFFF', (glass.borderIntensity / 100) * 0.14)}`
    : '';
  const insetSheen = sheenAlpha > 0
    ? `inset 0 18px 28px -18px ${hexToRgba('#FFFFFF', sheenAlpha)}`
    : '';
  const outerIrid = iridActive && glass.luminousBorder
    ? `0 0 0 0.5px ${hexToRgba('#A5D8FF', iridAlpha * 0.7)}, 0 0 18px -6px ${hexToRgba('#818CF8', iridAlpha * 0.65)}`
    : '';

  const boxShadowParts = [
    `0 ${shadowY}px ${shadowSpread}px rgba(4, 9, 20, ${shadowAlpha.toFixed(3)})`,
    insetTop,
    insetBottom,
    insetSheen,
    outerIrid,
  ].filter(Boolean);

  return {
    background,
    borderRadius: `${glass.cornerRadiusDp}px`,
    borderWidth: `${borderWidth}px`,
    borderStyle: 'solid',
    borderColor,
    boxShadow: boxShadowParts.join(', '),
    backdropFilter: blurPx > 0 ? `blur(${blurPx}px) saturate(${blurSat}%)` : undefined,
    WebkitBackdropFilter: blurPx > 0 ? `blur(${blurPx}px) saturate(${blurSat}%)` : undefined,
    color: glass.textColorHex,
  };
}

export function buildSheenOverlayStyle(glass: GlassSettings): CSSProperties {
  if (glass.fullTransparent) return { display: 'none' };
  const active = glass.reflectionEnabled ?? false;
  const intensity = (glass.reflectionIntensity ?? 55) / 100;
  if (!active || intensity <= 0.01) return { display: 'none' };
  const alpha = glass.glassStyle === 'LIGHT' ? intensity * 0.42 : intensity * 0.2;
  return {
    background: `linear-gradient(125deg, rgba(255,255,255,${alpha.toFixed(3)}) 0%, rgba(255,255,255,${(alpha * 0.35).toFixed(3)}) 28%, rgba(255,255,255,0) 56%)`,
    pointerEvents: 'none',
  };
}

export function buildIridescentOverlayStyle(glass: GlassSettings): CSSProperties {
  if (glass.fullTransparent) return { display: 'none' };
  const active = glass.iridescent ?? false;
  const intensity = (glass.iridescentIntensity ?? 45) / 100;
  if (!active || intensity <= 0.01) return { display: 'none' };
  const a = (intensity * 0.22).toFixed(3);
  return {
    background: `conic-gradient(from 210deg at 50% 50%, rgba(96,165,250,${a}) 0deg, rgba(255,255,255,0) 95deg, rgba(167,139,250,${a}) 185deg, rgba(45,212,191,${a}) 275deg, rgba(96,165,250,${a}) 360deg)`,
    pointerEvents: 'none',
    mixBlendMode: 'screen',
  };
}

const GRAIN_SVG_URL =
  `url("data:image/svg+xml,%3Csvg viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.88' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

export function buildGrainOverlayStyle(glass: GlassSettings): CSSProperties {
  if (glass.fullTransparent) return { display: 'none' };
  const active = glass.grainEnabled ?? false;
  const intensity = (glass.grainIntensity ?? 22) / 100;
  if (!active || intensity <= 0.01) return { display: 'none' };
  const opacity = Math.min(0.22, intensity * 0.26);
  return {
    backgroundImage: GRAIN_SVG_URL,
    backgroundSize: '120px 120px',
    opacity,
    pointerEvents: 'none',
    mixBlendMode: glass.glassStyle === 'LIGHT' ? 'multiply' : 'overlay',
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

export function formatAlarmTimeFr(timestamp: number): string {
  const d = new Date(timestamp);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}`;
}

export function countRemainingTasks(items: { isDone: boolean }[]): number {
  return items.filter((item) => !item.isDone).length;
}

export function getNoteDisplayLabel(
  note: {
    mode: 'NOTE' | 'LIST' | 'DRAWING';
    content: string;
    items: { text: string; isDone: boolean }[];
  } | null | undefined,
  maxLen = 30
): string {
  if (!note) return 'Vide';
  if (note.mode === 'DRAWING') return 'Dessin';
  if (note.mode === 'LIST') {
    const first = note.items.find((i) => !i.isDone) ?? note.items[0];
    if (!first?.text.trim()) return 'Liste';
    const txt = first.text.trim();
    return txt.length > maxLen ? `${txt.slice(0, maxLen).trimEnd()}…` : txt;
  }
  const firstLine = note.content
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean);
  if (!firstLine) return 'Note';
  return firstLine.length > maxLen ? `${firstLine.slice(0, maxLen).trimEnd()}…` : firstLine;
}

