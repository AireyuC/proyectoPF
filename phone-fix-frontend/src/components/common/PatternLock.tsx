import React, { useState, useRef, useCallback } from 'react';

interface PatternLockProps {
  onChange?: (pattern: number[]) => void;
  size?: number; // Tamaño en píxeles (default: 240)
  compact?: boolean; // Oculta secuencia numérica y botón borrar, dejando solo indicadores Inicio / Fin
}

interface Point {
  id: number;
  x: number;
  y: number;
}

// 9 Puntos en una cuadrícula de 240x240
const DOTS: Point[] = [
  { id: 1, x: 40, y: 40 },
  { id: 2, x: 120, y: 40 },
  { id: 3, x: 200, y: 40 },
  { id: 4, x: 40, y: 120 },
  { id: 5, x: 120, y: 120 },
  { id: 6, x: 200, y: 120 },
  { id: 7, x: 40, y: 200 },
  { id: 8, x: 120, y: 200 },
  { id: 9, x: 200, y: 200 },
];

// Puntos intermedios colineales que deben saltarse/marcarse automáticamente al conectar extremos
const INTERMEDIATE_POINTS: Record<string, number> = {
  '1-3': 2, '3-1': 2,
  '4-6': 5, '6-4': 5,
  '7-9': 8, '9-7': 8,
  '1-7': 4, '7-1': 4,
  '2-8': 5, '8-2': 5,
  '3-9': 6, '9-3': 6,
  '1-9': 5, '9-1': 5,
  '3-7': 5, '7-3': 5,
};

const HIT_RADIUS = 26; // Radio de colisión para enganchar el punto

export const PatternLock: React.FC<PatternLockProps> = ({ onChange, size = 240, compact = false }) => {
  const [selected, setSelected] = useState<number[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Convierte coordenadas de pantalla a espacio local SVG (0-240)
  const getSvgCoordinates = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return null;
    const rect = svgRef.current.getBoundingClientRect();
    const scale = 240 / rect.width;
    return {
      x: (e.clientX - rect.left) * scale,
      y: (e.clientY - rect.top) * scale,
    };
  }, []);

  // Detecta si el puntero está cerca de un punto aún no seleccionado
  const detectHit = useCallback((coords: { x: number; y: number }, currentSelected: number[]): number | null => {
    for (const dot of DOTS) {
      if (!currentSelected.includes(dot.id)) {
        const dist = Math.hypot(coords.x - dot.x, coords.y - dot.y);
        if (dist <= HIT_RADIUS) {
          return dot.id;
        }
      }
    }
    return null;
  }, []);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    // Captura el puntero para arrastre suave incluso si sale del canvas
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const coords = getSvgCoordinates(e);
    if (!coords) return;

    const hit = detectHit(coords, []);
    if (hit) {
      const newPath = [hit];
      setSelected(newPath);
      setIsDrawing(true);
      setPointer(coords);
      if (onChange) {
        onChange(newPath);
      }
    } else {
      setSelected([]);
      setIsDrawing(false);
      setPointer(null);
      if (onChange) {
        onChange([]);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawing) return;
    const coords = getSvgCoordinates(e);
    if (!coords) return;

    setPointer(coords);

    const hit = detectHit(coords, selected);
    if (hit) {
      const last = selected[selected.length - 1];
      const mid = last ? INTERMEDIATE_POINTS[`${last}-${hit}`] : undefined;
      const nextPath = [...selected];

      // Si hay un punto intermedio colineal y no fue seleccionado, intercalarlo antes
      if (mid && !nextPath.includes(mid)) {
        nextPath.push(mid);
      }
      nextPath.push(hit);

      setSelected(nextPath);
      if (onChange) {
        onChange(nextPath);
      }
      if (navigator.vibrate) {
        try { navigator.vibrate(15); } catch {}
      }
    }
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    setPointer(null);
    if (onChange) {
      onChange(selected);
    }
  };

  const handleReset = () => {
    setSelected([]);
    setIsDrawing(false);
    setPointer(null);
    if (onChange) {
      onChange([]);
    }
  };

  const lastDot = selected.length > 0 ? DOTS.find(d => d.id === selected[selected.length - 1]) : null;

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      
      {/* Contenedor del Patrón con Canvas SVG */}
      <div 
        className="relative bg-[#0D121F] border border-[#1E293B] rounded-3xl p-2 glow-cyan-subtle shadow-xl overflow-hidden touch-none"
        style={{ width: size, height: size }}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 240 240"
          className="w-full h-full cursor-crosshair"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            {/* Filtros Neón con userSpaceOnUse para no fallar en líneas rectas (ancho o alto = 0) */}
            <filter id="neon-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">
              <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#00E5FF" floodOpacity="0.8" />
            </filter>
            <filter id="glow-start" filterUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#10B981" floodOpacity="0.9" />
            </filter>
            <filter id="glow-end" filterUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#F59E0B" floodOpacity="0.9" />
            </filter>
            <filter id="dot-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#00E5FF" floodOpacity="0.9" />
            </filter>
          </defs>

          {/* 1. LÍNEAS FIJAS ENTRE PUNTOS CONECTADOS (Base sólida + Resplandor Neón) */}
          {selected.map((dotId, index) => {
            if (index === 0) return null;
            const prevDot = DOTS.find(d => d.id === selected[index - 1])!;
            const currDot = DOTS.find(d => d.id === dotId)!;
            return (
              <g key={`connection-${index}`}>
                {/* Línea base que siempre renderiza sin importar dimensiones */}
                <line
                  x1={prevDot.x}
                  y1={prevDot.y}
                  x2={currDot.x}
                  y2={currDot.y}
                  stroke="#00E5FF"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                {/* Línea con resplandor neón */}
                <line
                  x1={prevDot.x}
                  y1={prevDot.y}
                  x2={currDot.x}
                  y2={currDot.y}
                  stroke="#00E5FF"
                  strokeWidth="4"
                  strokeLinecap="round"
                  filter="url(#neon-glow)"
                  opacity="0.85"
                />
              </g>
            );
          })}

          {/* 2. LÍNEA ELÁSTICA EN VIVO QUE SIGUE EL DEDO / CURSOR (El Hilo Flotante) */}
          {isDrawing && pointer && lastDot && (
            <g>
              <line
                x1={lastDot.x}
                y1={lastDot.y}
                x2={pointer.x}
                y2={pointer.y}
                stroke="#00E5FF"
                strokeWidth="3.5"
                strokeDasharray="4 3"
                strokeLinecap="round"
              />
              <line
                x1={lastDot.x}
                y1={lastDot.y}
                x2={pointer.x}
                y2={pointer.y}
                stroke="#00E5FF"
                strokeWidth="3.5"
                strokeDasharray="4 3"
                strokeLinecap="round"
                opacity="0.85"
                filter="url(#neon-glow)"
              />
            </g>
          )}

          {/* 3. LOS 9 PUNTOS TÁCTILES (Con distinción Inicio=Verde, Fin=Naranja, Intermedio=Cyan) */}
          {DOTS.map((dot) => {
            const isConnected = selected.includes(dot.id);
            const isStart = selected.length > 0 && selected[0] === dot.id;
            const isEnd = selected.length > 1 && selected[selected.length - 1] === dot.id;
            const isIntermediate = isConnected && !isStart && !isEnd;
            const isHead = lastDot?.id === dot.id;

            // Determinar color de tema según posición en el patrón
            let dotColor = '#1E293B';
            let strokeColor = '#334155';
            let haloFilter = 'url(#dot-glow)';
            let haloColor = '#00E5FF';

            if (isStart) {
              dotColor = '#10B981';
              strokeColor = '#A7F3D0';
              haloColor = '#10B981';
              haloFilter = 'url(#glow-start)';
            } else if (isEnd) {
              dotColor = '#F59E0B';
              strokeColor = '#FDE68A';
              haloColor = '#F59E0B';
              haloFilter = 'url(#glow-end)';
            } else if (isIntermediate) {
              dotColor = '#00E5FF';
              strokeColor = '#FFFFFF';
              haloColor = '#00E5FF';
              haloFilter = 'url(#dot-glow)';
            }

            return (
              <g key={dot.id} className="transition-transform duration-100">
                {/* Halo exterior al activarse */}
                {isConnected && (
                  <circle
                    cx={dot.x}
                    cy={dot.y}
                    r={isHead ? "18" : "15"}
                    fill="none"
                    stroke={haloColor}
                    strokeWidth="2.5"
                    strokeOpacity={isHead ? "0.95" : "0.7"}
                    filter={haloFilter}
                  />
                )}

                {/* Base del punto */}
                <circle
                  cx={dot.x}
                  cy={dot.y}
                  r={isConnected ? "8" : "6.5"}
                  fill={dotColor}
                  stroke={strokeColor}
                  strokeWidth={isConnected ? "2" : "1.5"}
                  className="transition-colors duration-150"
                />

                {/* Centro del punto cuando está activo */}
                {isConnected && (
                  <circle
                    cx={dot.x}
                    cy={dot.y}
                    r="3"
                    fill={isStart ? "#064E3B" : isEnd ? "#78350F" : "#080B11"}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Controles, Indicadores de Color y Secuencia */}
      {compact ? (
        <div className="flex items-center justify-center gap-3 text-[10px] font-semibold pt-0.5 min-h-[16px]">
          {selected.length > 0 ? (
            <>
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                Inicio
              </span>
              {selected.length > 1 && (
                <span className="flex items-center gap-1 text-amber-400">
                  <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                  Fin
                </span>
              )}
            </>
          ) : (
            <span className="text-[#64748B] font-normal">Dibuja el patrón (mín. 4 pts)</span>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 w-full max-w-[260px]">
          <div className="flex items-center justify-between w-full px-1 text-xs">
            <button
              type="button"
              onClick={handleReset}
              className="text-[#64748B] hover:text-[#00E5FF] transition-colors cursor-pointer font-medium hover:underline text-[11px]"
            >
              Borrar Patrón
            </button>
            
            {selected.length > 0 && (
              <div className="flex items-center gap-2 text-[10px] font-semibold">
                <span className="flex items-center gap-1 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  Inicio
                </span>
                {selected.length > 1 && (
                  <span className="flex items-center gap-1 text-amber-400">
                    <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                    Fin
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Caja de Secuencia Numérica */}
          <div className="p-2 bg-[#131926] border border-[#1E293B] rounded-xl w-full text-center min-h-[36px] flex items-center justify-center">
            {selected.length === 0 ? (
              <span className="text-[#64748B] text-xs font-mono">Dibuja uniendo los puntos</span>
            ) : (
              <div className="flex items-center justify-center gap-1.5 flex-wrap text-xs font-mono">
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold text-[11px]">
                  Inicio: {selected[0]}
                </span>
                {selected.length > 2 && selected.slice(1, -1).map((dotId, i) => (
                  <React.Fragment key={i}>
                    <span className="text-[#64748B]">→</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30 font-bold text-[11px]">
                      {dotId}
                    </span>
                  </React.Fragment>
                ))}
                {selected.length > 1 && (
                  <>
                    <span className="text-[#64748B]">→</span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/40 font-bold text-[11px]">
                      Fin: {selected[selected.length - 1]}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
