import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Eraser, Check, PenTool } from 'lucide-react';

interface SignaturePadCanvasProps {
  height?: number;
  confirmLabel?: string;
  saving?: boolean;
  onConfirm: (dataUrl: string) => void;
  onCancel?: () => void;
  hint?: string;
}

/**
 * Lienzo de firma digital de alta precisión basado en HTML5 Pointer Events.
 * Soporta nativamente: Mouse, Dedo (celular/tablet), S-Pen, Apple Pencil
 * y tabletas gráficas con pantalla/lápiz (Wacom, Huion, XP-Pen) con touch-action: none.
 */
export const SignaturePadCanvas: React.FC<SignaturePadCanvasProps> = ({
  height = 180,
  confirmLabel = 'Guardar Firma',
  saving = false,
  onConfirm,
  onCancel,
  hint = 'Firma dentro del recuadro con tu dedo, lápiz o mouse',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const [hasInk, setHasInk] = useState(false);

  const setupCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const rect = container.getBoundingClientRect();
    const cssWidth = Math.max(240, Math.floor(rect.width));
    const cssHeight = height;

    // Preservar contenido si ya se había dibujado
    const prevData = hasInk ? canvas.toDataURL('image/png') : null;

    canvas.width = Math.floor(cssWidth * dpr);
    canvas.height = Math.floor(cssHeight * dpr);
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0B1220';
    ctx.lineWidth = 2.6;

    if (prevData) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, cssWidth, cssHeight);
      };
      img.src = prevData;
    }
  }, [height, hasInk]);

  useEffect(() => {
    setupCanvasSize();
    window.addEventListener('resize', setupCanvasSize);
    return () => window.removeEventListener('resize', setupCanvasSize);
  }, [setupCanvasSize]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (saving) return;
    // Si ya hay un puntero activo (ej. palma apoyada mientras usa lápiz), ignorar segundo puntero
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
      return;
    }
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    isDrawingRef.current = true;

    const pt = getLocalPoint(e);
    lastPointRef.current = pt;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.55;
      ctx.lineWidth = Math.max(1.8, Math.min(4.2, 1.8 + pressure * 2.4));
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fillStyle = '#0B1220';
      ctx.fill();
    }
    setHasInk(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const last = lastPointRef.current;
    if (!canvas || !last) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getLocalPoint(e);
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.55;
    ctx.lineWidth = Math.max(1.8, Math.min(4.2, 1.8 + pressure * 2.4));
    ctx.strokeStyle = '#0B1220';

    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    activePointerIdRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignorar si ya fue liberado
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    setHasInk(false);
  };

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasInk) return;
    const dataUrl = canvas.toDataURL('image/png');
    onConfirm(dataUrl);
  };

  return (
    <div className="space-y-2.5">
      <div
        ref={containerRef}
        className="relative w-full rounded-xl bg-white border-2 border-[#334155] focus-within:border-[#00E5FF] overflow-hidden select-none shadow-inner"
      >
        {/* Línea guía inferior estilo recibo físico */}
        <div
          className="pointer-events-none absolute left-6 right-6 bottom-8 border-b border-dashed border-slate-300"
          aria-hidden="true"
        />
        {!hasInk && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400 text-xs gap-1 px-4 text-center">
            <PenTool size={18} className="opacity-60" />
            <span>{hint}</span>
          </div>
        )}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none' }}
          className="block w-full cursor-crosshair"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleClear}
          disabled={!hasInk || saving}
          className="px-3 py-2 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-slate-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40"
        >
          <Eraser size={14} /> Limpiar
        </button>

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="px-3 py-2 rounded-xl bg-[#080B11] border border-[#1E293B] text-slate-400 hover:text-white font-bold text-xs cursor-pointer"
            >
              Cancelar
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!hasInk || saving}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:brightness-110 text-[#04130D] font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-lg shadow-emerald-500/20 disabled:opacity-40"
          >
            <Check size={14} />
            {saving ? 'Guardando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
