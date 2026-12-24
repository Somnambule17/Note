import { memo, useCallback, useEffect, useRef } from 'react';

export function hslToHex(h: number, s: number, l: number): string {
  const s1 = s / 100;
  const l1 = l / 100;
  const c = (1 - Math.abs(2 * l1 - 1)) * s1;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l1 - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '').trim();
  const norm =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = Number.parseInt(norm.slice(0, 2), 16) / 255;
  const g = Number.parseInt(norm.slice(2, 4), 16) / 255;
  const b = Number.parseInt(norm.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

interface ColorWheelProps {
  hue: number;
  sat: number;
  lightness: number;
  size?: number;
  onPickHueSat: (hue: number, sat: number) => void;
  onChangeLightness: (lightness: number) => void;
}

export const ColorWheel = memo(function ColorWheel({
  hue,
  sat,
  lightness,
  size = 132,
  onPickHueSat,
  onChangeLightness,
}: ColorWheelProps) {
  const wheelRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const canvas = wheelRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const r = size / 2;
    ctx.clearRect(0, 0, size, size);

    for (let angle = 0; angle < 360; angle += 1) {
      const start = ((angle - 0.8) * Math.PI) / 180;
      const end = ((angle + 1.2) * Math.PI) / 180;
      const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
      grad.addColorStop(0, `hsl(${angle}, 0%, ${lightness}%)`);
      grad.addColorStop(1, `hsl(${angle}, 100%, ${lightness}%)`);
      ctx.beginPath();
      ctx.moveTo(r, r);
      ctx.arc(r, r, r - 1, start, end);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }, [size, lightness]);

  const pickAt = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = wheelRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const maxR = rect.width / 2;
      const dist = Math.min(maxR, Math.hypot(dx, dy));
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      onPickHueSat(deg, (dist / maxR) * 100);
    },
    [onPickHueSat]
  );

  const cursorRad = (hue * Math.PI) / 180;
  const cursorDist = (sat / 100) * (size / 2 - 4);
  const cursorX = size / 2 + Math.cos(cursorRad) * cursorDist;
  const cursorY = size / 2 + Math.sin(cursorRad) * cursorDist;
  const currentHex = hslToHex(hue, sat, lightness);

  return (
    <div className="flex flex-col items-center gap-2.5 shrink-0">
      <div className="relative" style={{ width: size, height: size }}>
        <canvas
          ref={wheelRef}
          width={size}
          height={size}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingRef.current = true;
            pickAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) pickAt(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className="rounded-full ring-2 ring-slate-200 dark:ring-[#2A374E] cursor-crosshair touch-none shadow-inner"
          aria-label="Roue de couleurs"
        />
        <span
          className="pointer-events-none absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(15,23,42,0.55)]"
          style={{ left: cursorX, top: cursorY, backgroundColor: currentHex }}
        />
      </div>

      <div className="w-full space-y-1">
        <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
          <span>Luminosité</span>
          <span className="font-mono">{currentHex}</span>
        </div>
        <input
          type="range"
          min={6}
          max={96}
          value={Math.round(lightness)}
          onChange={(e) => onChangeLightness(Number(e.target.value))}
          aria-label="Luminosité de la couleur"
          style={{
            background: `linear-gradient(to right, #000000 0%, hsl(${hue}, ${sat}%, 50%) 50%, #ffffff 100%)`,
          }}
          className="glass-slider"
        />
      </div>
    </div>
  );
});
