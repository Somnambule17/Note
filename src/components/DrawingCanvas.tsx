import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Brush,
  Eraser,
  Highlighter,
  PenTool,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ColorWheel, hexToHsl, hslToHex } from './ColorWheel';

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
  const [showWheel, setShowWheel] = useState(false);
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
    const { h, s, l } = hexToHsl(hex);
    setHue(h);
    setSat(s);
    setLightness(l);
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

      {/* Zone de dessin tactile transparente agrandie */}
      <div
        className={`relative w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-[#2A374E] ${
          compact ? 'min-h-[280px] aspect-[4/3]' : 'flex-1 min-h-[420px] sm:min-h-[480px]'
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
          width={1080}
          height={840}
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
              {showWheel ? 'Masquer la roue' : 'Roue de couleurs'}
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
