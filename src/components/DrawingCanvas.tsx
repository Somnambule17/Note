import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Brush,
  Eraser,
  Highlighter,
  PenTool,
  RotateCcw,
  Trash2,
} from 'lucide-react';

export type DrawingTool = 'pen' | 'marker' | 'highlighter' | 'brush' | 'eraser';

interface ToolMeta {
  id: DrawingTool;
  label: string;
  defaultSize: number;
  alpha: number;
  blur: number;
  icon: typeof PenTool;
}

const DRAWING_TOOLS: ToolMeta[] = [
  { id: 'pen', label: 'Stylo', defaultSize: 3, alpha: 1, blur: 0, icon: PenTool },
  { id: 'marker', label: 'Marqueur', defaultSize: 9, alpha: 0.88, blur: 0.4, icon: Brush },
  { id: 'highlighter', label: 'Surligneur', defaultSize: 20, alpha: 0.34, blur: 0, icon: Highlighter },
  { id: 'brush', label: 'Pinceau', defaultSize: 13, alpha: 0.72, blur: 3.5, icon: Brush },
  { id: 'eraser', label: 'Gomme', defaultSize: 18, alpha: 1, blur: 0, icon: Eraser },
];

const QUICK_COLORS = [
  '#FFFFFF',
  '#0F172A',
  '#60A5FA',
  '#5EEAD4',
  '#F472B6',
  '#FBBF24',
  '#A78BFA',
  '#FB7185',
];

function hslToHex(h: number, s: number, l: number): string {
  const s1 = s / 100;
  const l1 = l / 100;
  const c = (1 - Math.abs(2 * l1 - 1)) * s1;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l1 - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c; g = x;
  } else if (h < 120) {
    r = x; g = c;
  } else if (h < 180) {
    g = c; b = x;
  } else if (h < 240) {
    g = x; b = c;
  } else if (h < 300) {
    r = x; b = c;
  } else {
    r = c; b = x;
  }
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

interface ColorWheelProps {
  hue: number;
  sat: number;
  lightness: number;
  size?: number;
  onPickHueSat: (hue: number, sat: number) => void;
  onChangeLightness: (lightness: number) => void;
}

const ColorWheel = memo(function ColorWheel({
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

    // Draw smooth HSV/HSL radial hue-saturation disc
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

      {/* Curseur de luminosité */}
      <div className="w-full space-y-1">
        <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
          <span>Luminosité</span>
          <span className="font-mono">{currentHex}</span>
        </div>
        <input
          type="range"
          min={8}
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

interface DrawingCanvasProps {
  value?: string;
  onChange: (dataUrl: string) => void;
  compact?: boolean;
}

export const DrawingCanvas = memo(function DrawingCanvas({
  value,
  onChange,
  compact = false,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<string[]>([]);

  const [tool, setTool] = useState<DrawingTool>('pen');
  const [size, setSize] = useState(3);
  const [hue, setHue] = useState(208);
  const [sat, setSat] = useState(90);
  const [lightness, setLightness] = useState(66);
  const [showWheel, setShowWheel] = useState(!compact);
  const [canUndo, setCanUndo] = useState(false);

  const activeColor = hslToHex(hue, sat, lightness);
  const activeToolMeta = DRAWING_TOOLS.find((t) => t.id === tool) || DRAWING_TOOLS[0];

  const paintDataUrlToCanvas = useCallback((dataUrl?: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!dataUrl) return;
    const img = new Image();
    img.onload = () => {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    };
    img.src = dataUrl;
  }, []);

  // Load initial or externally switched note drawing
  useEffect(() => {
    paintDataUrlToCanvas(value);
  }, [value, paintDataUrlToCanvas]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const pushSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const snap = canvas.toDataURL('image/png');
    historyRef.current = [...historyRef.current.slice(-14), snap];
    setCanUndo(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    pushSnapshot();
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPointRef.current = pt;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 2;
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.shadowBlur = 0;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = activeToolMeta.alpha;
      ctx.strokeStyle = activeColor;
      ctx.fillStyle = activeColor;
      ctx.shadowColor = activeColor;
      ctx.shadowBlur = activeToolMeta.blur;
    }
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    const prev = lastPointRef.current;
    const midX = (prev.x + pt.x) / 2;
    const midY = (prev.y + pt.y) / 2;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 2;
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.shadowBlur = 0;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = activeToolMeta.alpha;
      ctx.strokeStyle = activeColor;
      ctx.shadowColor = activeColor;
      ctx.shadowBlur = activeToolMeta.blur;
    }
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.restore();

    lastPointRef.current = pt;
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const handleUndo = () => {
    const prevSnap = historyRef.current.pop();
    setCanUndo(historyRef.current.length > 0);
    paintDataUrlToCanvas(prevSnap);
    onChange(prevSnap || '');
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    pushSnapshot();
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    onChange('');
  };

  const applyQuickHex = (hex: string) => {
    const clean = hex.replace('#', '');
    const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
    const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
    const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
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
    setHue(h);
    setSat(s * 100);
    setLightness(l * 100);
    if (tool === 'eraser') setTool('pen');
  };

  const selectTool = (meta: ToolMeta) => {
    setTool(meta.id);
    setSize(meta.defaultSize);
  };

  return (
    <div className={`flex flex-col gap-3 ${compact ? '' : 'h-full'}`}>
      {/* Barre des 5 stylos / gomme + Undo / Clear */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#172132] border border-slate-200 dark:border-[#28364F]">
          {DRAWING_TOOLS.map((meta) => {
            const Icon = meta.icon;
            const active = tool === meta.id;
            return (
              <button
                key={meta.id}
                type="button"
                onClick={() => selectTool(meta)}
                title={meta.label}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#26354E] text-[#0F5CE0] dark:text-[#60A5FA] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {!compact && <span>{meta.label}</span>}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            aria-label="Annuler le dernier trait"
            title="Annuler"
            className="p-2 rounded-lg border border-slate-200 dark:border-[#28364F] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1D283C] disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            aria-label="Effacer le dessin"
            title="Effacer"
            className="p-2 rounded-lg border border-slate-200 dark:border-[#28364F] text-slate-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Zone de dessin tactile transparente */}
      <div
        className={`relative w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-[#2A374E] ${
          compact ? 'aspect-[4/3]' : 'flex-1 min-h-[240px]'
        }`}
        style={{
          backgroundImage:
            'radial-gradient(rgba(148,163,184,0.16) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
          backgroundColor: 'rgba(11, 16, 26, 0.55)',
        }}
      >
        <canvas
          ref={canvasRef}
          width={960}
          height={640}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="w-full h-full touch-none cursor-crosshair block"
          aria-label="Zone de dessin au doigt"
        />
      </div>

      {/* Palette : roue chromatique + couleurs rapides + épaisseur du stylo */}
      <div
        className={`rounded-2xl bg-slate-50 dark:bg-[#131B28] border border-slate-200 dark:border-[#243044] p-3.5 ${
          compact ? 'space-y-3' : 'flex flex-col sm:flex-row items-center gap-5'
        }`}
      >
        {showWheel && (
          <ColorWheel
            hue={hue}
            sat={sat}
            lightness={lightness}
            size={compact ? 116 : 132}
            onPickHueSat={(h, s) => {
              setHue(h);
              setSat(s);
              if (tool === 'eraser') setTool('pen');
            }}
            onChangeLightness={(l) => {
              setLightness(l);
              if (tool === 'eraser') setTool('pen');
            }}
          />
        )}

        <div className="flex-1 w-full space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Couleurs rapides
            </span>
            <button
              type="button"
              onClick={() => setShowWheel((prev) => !prev)}
              className="text-[11px] font-medium text-[#0F5CE0] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              {showWheel ? 'Masquer la roue' : 'Ouvrir la roue'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {QUICK_COLORS.map((hex) => {
              const isSelected = activeColor === hex && tool !== 'eraser';
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => applyQuickHex(hex)}
                  aria-label={`Couleur ${hex}`}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    isSelected
                      ? 'ring-2 ring-[#60A5FA] ring-offset-2 dark:ring-offset-[#131B28] scale-110'
                      : 'border border-slate-400/40 hover:scale-105'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>

          {/* Épaisseur du stylo avec point d'aperçu réel */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-300 font-medium">
                Épaisseur · {activeToolMeta.label}
              </span>
              <span className="inline-flex items-center gap-2">
                <span
                  className="inline-block rounded-full border border-white/30"
                  style={{
                    width: `${Math.min(22, Math.max(5, size))}px`,
                    height: `${Math.min(22, Math.max(5, size))}px`,
                    backgroundColor: tool === 'eraser' ? 'transparent' : activeColor,
                    opacity: activeToolMeta.alpha,
                  }}
                />
                <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {size} px
                </span>
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={28}
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              aria-label="Épaisseur du trait"
              className="glass-slider"
            />
          </div>
        </div>
      </div>
    </div>
  );
});
