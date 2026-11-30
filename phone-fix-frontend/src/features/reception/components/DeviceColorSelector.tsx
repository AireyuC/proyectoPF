// src/features/reception/components/DeviceColorSelector.tsx
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Palette, ChevronDown, Check, X, Search, Sparkles } from 'lucide-react';
import { getDeviceColorPalette, type ColorSwatch } from '../utils/deviceColors';

interface DeviceColorSelectorProps {
  brand: string;
  model: string;
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
}

export const DeviceColorSelector: React.FC<DeviceColorSelectorProps> = ({
  brand,
  model,
  value,
  onChange,
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [customInput, setCustomInput] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // Obtener paleta inteligente según la marca y el modelo actual
  const palette = useMemo(() => {
    return getDeviceColorPalette(brand, model);
  }, [brand, model]);

  // Swatch actualmente seleccionado (si coincide con uno de la paleta)
  const selectedSwatch = useMemo<ColorSwatch | undefined>(() => {
    if (!value) return undefined;
    return palette.swatches.find(
      s => s.name.toLowerCase() === value.trim().toLowerCase()
    );
  }, [palette.swatches, value]);

  // Filtrado de colores por búsqueda interna en el desplegable
  const filteredSwatches = useMemo(() => {
    if (!searchTerm.trim()) return palette.swatches;
    const term = searchTerm.trim().toLowerCase();
    return palette.swatches.filter(s => s.name.toLowerCase().includes(term));
  }, [palette.swatches, searchTerm]);

  // Cerrar al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelectColor = (colorName: string) => {
    onChange(colorName);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleApplyCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = customInput.trim();
    if (val) {
      onChange(val);
      setCustomInput('');
      setIsOpen(false);
      setSearchTerm('');
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
  };

  // Badge descriptivo de la paleta
  const getBadgeStyle = () => {
    switch (palette.type) {
      case 'APPLE_MODEL':
        return 'bg-zinc-800 text-zinc-200 border-zinc-700';
      case 'APPLE_GENERIC':
        return 'bg-zinc-800 text-zinc-300 border-zinc-700';
      case 'SAMSUNG_MODEL':
        return 'bg-blue-950/60 text-blue-300 border-blue-800/60';
      case 'SAMSUNG_GENERIC':
        return 'bg-blue-950/40 text-blue-300 border-blue-900/40';
      default:
        return 'bg-[#1E293B] text-[#94A3B8] border-[#334155]';
    }
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <label className="block text-[#94A3B8] font-semibold mb-1.5 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5">
          <Palette size={13} className="text-[#00E5FF]" />
          <span>Color del Dispositivo</span>
        </span>
        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${getBadgeStyle()}`}>
          {palette.modelDetected || palette.title}
        </span>
      </label>

      {/* Botón Desplegable (Trigger) */}
      <div
        onClick={() => !disabled && setIsOpen(prev => !prev)}
        className={`w-full min-h-[42px] px-3.5 py-2 bg-[#131926] border rounded-xl flex items-center justify-between gap-2 transition-all cursor-pointer select-none ${
          disabled
            ? 'opacity-50 cursor-not-allowed border-[#1E293B]'
            : isOpen
            ? 'border-[#00E5FF] shadow-lg shadow-[#00E5FF]/10 ring-1 ring-[#00E5FF]/30'
            : value
            ? 'border-[#334155] hover:border-[#00E5FF]/60'
            : 'border-[#1E293B] hover:border-[#334155]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {value ? (
            <>
              {/* Círculo indicador de color */}
              <span
                className={`w-4 h-4 rounded-full shrink-0 shadow-sm transition-transform ${
                  selectedSwatch?.darkBorder ? 'border border-[#475569]' : ''
                }`}
                style={{
                  backgroundColor: selectedSwatch ? selectedSwatch.hex : '#64748B'
                }}
              />
              <span className="text-white font-bold text-xs truncate">
                {value}
              </span>
            </>
          ) : (
            <>
              <span className="w-3.5 h-3.5 rounded-full border border-dashed border-[#64748B] shrink-0" />
              <span className="text-[#64748B] text-xs">
                Seleccionar color de la paleta desplegable...
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {value && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-md text-[#64748B] hover:text-white hover:bg-[#1E293B] transition"
              title="Quitar color"
            >
              <X size={13} />
            </button>
          )}
          <ChevronDown
            size={16}
            className={`text-[#94A3B8] transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-[#00E5FF]' : ''
            }`}
          />
        </div>
      </div>

      {/* Menú Desplegable (Pop-over) */}
      {isOpen && !disabled && (
        <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-[#0D121F] border border-[#1E293B] rounded-2xl shadow-2xl shadow-black/80 p-3 space-y-3 animate-fade-in backdrop-blur-md">
          {/* Encabezado del Desplegable */}
          <div className="flex items-center justify-between pb-2 border-b border-[#1E293B]">
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-[#00E5FF]" />
              <span className="text-xs font-bold text-white">
                {palette.title}
              </span>
            </div>
            <span className="text-[10px] text-[#64748B] font-medium">
              {palette.swatches.length} colores disponibles
            </span>
          </div>

          {/* Buscador de color si la paleta tiene más de 6 opciones */}
          {palette.swatches.length > 6 && (
            <div className="relative">
              <Search size={13} className="absolute left-3 top-2.5 text-[#64748B]" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar color..."
                className="w-full pl-8 pr-3 py-1.5 bg-[#131926] border border-[#1E293B] rounded-lg text-white placeholder-[#64748B] text-xs outline-none focus:border-[#00E5FF]"
                autoFocus
              />
            </div>
          )}

          {/* Grid de Colores Oficiales */}
          <div className="max-h-56 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
            {filteredSwatches.length === 0 ? (
              <div className="py-4 text-center text-xs text-[#64748B]">
                No se encontraron colores que coincidan.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {filteredSwatches.map(swatch => {
                  const isSelected = value.trim().toLowerCase() === swatch.name.toLowerCase();
                  return (
                    <button
                      type="button"
                      key={swatch.name}
                      onClick={() => handleSelectColor(swatch.name)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-[#00E5FF]/15 text-white border-[#00E5FF] shadow-sm font-bold'
                          : 'bg-[#131926]/80 text-[#CBD5E1] border-[#1E293B] hover:border-[#334155] hover:bg-[#1E293B]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-3.5 h-3.5 rounded-full shrink-0 shadow-sm ${
                            swatch.darkBorder ? 'border border-[#475569]' : ''
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span className="truncate text-[11px]">{swatch.name}</span>
                      </div>
                      {isSelected && (
                        <Check size={13} className="text-[#00E5FF] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sección de Color Manual / Personalizado */}
          <div className="pt-2.5 border-t border-[#1E293B] space-y-2">
            <span className="text-[10px] text-[#94A3B8] font-medium block">
              ¿Otro color o personalización manual?
            </span>
            <form onSubmit={handleApplyCustom} className="flex items-center gap-2">
              <input
                type="text"
                value={customInput}
                onChange={e => setCustomInput(e.target.value)}
                placeholder="Escribe color manual..."
                className="flex-1 px-3 py-1.5 bg-[#131926] border border-[#1E293B] rounded-lg text-white placeholder-[#64748B] text-xs outline-none focus:border-[#00E5FF]"
              />
              <button
                type="submit"
                disabled={!customInput.trim()}
                className="px-3 py-1.5 bg-[#00E5FF] hover:bg-[#00B4D8] disabled:opacity-40 text-black font-bold text-xs rounded-lg transition cursor-pointer disabled:cursor-not-allowed"
              >
                Aplicar
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
