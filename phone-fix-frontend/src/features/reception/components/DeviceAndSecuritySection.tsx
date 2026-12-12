import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Lock, Smartphone, X } from 'lucide-react';
import { PatternLock } from '../../../components/common/PatternLock';
import { DeviceColorSelector } from './DeviceColorSelector';

interface BrandPreset {
  brand: string;
  models: string[];
}

interface DeviceAndSecuritySectionProps {
  brandPresets: BrandPreset[];
  deviceBrand: string;
  setDeviceBrand: (v: string) => void;
  deviceModel: string;
  setDeviceModel: (v: string) => void;
  deviceColor: string;
  setDeviceColor: (v: string) => void;
  deviceImei: string;
  setDeviceImei: (v: string) => void;
  devicePasscode: string;
  setDevicePasscode: (v: string) => void;
  patternSequence: number[];
  setPatternSequence: (seq: number[]) => void;
}

export const DeviceAndSecuritySection: React.FC<DeviceAndSecuritySectionProps> = ({
  brandPresets,
  deviceBrand,
  setDeviceBrand,
  deviceModel,
  setDeviceModel,
  deviceColor,
  setDeviceColor,
  deviceImei,
  setDeviceImei,
  devicePasscode,
  setDevicePasscode,
  patternSequence,
  setPatternSequence,
}) => {
  const [securityMode, setSecurityMode] = useState<'PIN' | 'PATTERN'>('PIN');
  const [patternResetKey, setPatternResetKey] = useState(0);

  const [isBrandOpen, setIsBrandOpen] = useState(false);
  const [isModelOpen, setIsModelOpen] = useState(false);
  const brandRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (brandRef.current && !brandRef.current.contains(e.target as Node)) setIsBrandOpen(false);
      if (modelRef.current && !modelRef.current.contains(e.target as Node)) setIsModelOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const currentBrandPreset = useMemo(
    () => brandPresets.find((p) => p.brand.toLowerCase() === deviceBrand.trim().toLowerCase()),
    [brandPresets, deviceBrand]
  );
  const availableModels = currentBrandPreset?.models || [];

  const filteredBrands = useMemo(() => {
    const q = deviceBrand.trim().toLowerCase();
    if (!q) return brandPresets;
    return brandPresets.filter((p) => p.brand.toLowerCase().includes(q));
  }, [brandPresets, deviceBrand]);

  const filteredModels = useMemo(() => {
    const q = deviceModel.trim().toLowerCase();
    if (!q) return availableModels;
    return availableModels.filter((m) => m.toLowerCase().includes(q));
  }, [availableModels, deviceModel]);

  const handleSwitchMode = (mode: 'PIN' | 'PATTERN') => {
    setSecurityMode(mode);
    if (mode === 'PIN') {
      setPatternSequence([]);
      setPatternResetKey((k) => k + 1);
    } else {
      setDevicePasscode('');
    }
  };

  return (
    <section className="pb-4 mb-4 border-b border-[#1E293B]/60 text-xs">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
          <Smartphone size={12} className="text-[#00E5FF]" />
          3. Dispositivo y Desbloqueo
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_210px] gap-4 items-start">
        {/* Campos del Equipo en una sola columna */}
        <div className="space-y-2.5">
          {/* Marca */}
          <div ref={brandRef} className="relative">
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Marca *</label>
            <div className="relative">
              <input
                type="text"
                required
                value={deviceBrand}
                onFocus={() => setIsBrandOpen(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setDeviceBrand(val);
                  if (val.trim().toLowerCase() !== deviceBrand.trim().toLowerCase()) {
                    setDeviceModel('');
                    setDeviceColor('');
                  }
                  setIsBrandOpen(true);
                }}
                placeholder="Apple, Samsung, Xiaomi..."
                className="w-full pl-3 pr-8 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
              />
              {deviceBrand ? (
                <button
                  type="button"
                  onClick={() => {
                    setDeviceBrand('');
                    setDeviceModel('');
                    setDeviceColor('');
                    setIsBrandOpen(true);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                >
                  <X size={13} />
                </button>
              ) : (
                <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              )}
            </div>
            {isBrandOpen && filteredBrands.length > 0 && (
              <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-[#131926] border border-[#1E293B] rounded-xl shadow-2xl max-h-48 overflow-y-auto">
                {filteredBrands.map((p) => (
                  <button
                    key={p.brand}
                    type="button"
                    onClick={() => {
                      setDeviceBrand(p.brand);
                      setDeviceModel('');
                      setDeviceColor('');
                      setIsBrandOpen(false);
                      setIsModelOpen(true);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#00E5FF]/15 text-slate-200 hover:text-white transition cursor-pointer"
                  >
                    {p.brand}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Modelo */}
          <div ref={modelRef} className="relative">
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Modelo *</label>
            <div className="relative">
              <input
                type="text"
                required
                value={deviceModel}
                onFocus={() => availableModels.length > 0 && setIsModelOpen(true)}
                onChange={(e) => {
                  setDeviceModel(e.target.value);
                  if (availableModels.length > 0) setIsModelOpen(true);
                }}
                placeholder="Ej. iPhone 13 Pro, Galaxy A54..."
                className="w-full pl-3 pr-8 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
              />
              {deviceModel ? (
                <button
                  type="button"
                  onClick={() => {
                    setDeviceModel('');
                    setDeviceColor('');
                    if (availableModels.length > 0) setIsModelOpen(true);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                >
                  <X size={13} />
                </button>
              ) : (
                availableModels.length > 0 && (
                  <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                )
              )}
            </div>
            {isModelOpen && filteredModels.length > 0 && (
              <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-[#131926] border border-[#1E293B] rounded-xl shadow-2xl max-h-48 overflow-y-auto">
                {filteredModels.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setDeviceModel(m);
                      setDeviceColor('');
                      setIsModelOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#00E5FF]/15 text-slate-200 hover:text-white transition cursor-pointer"
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Color Inteligente */}
          <div>
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Color</label>
            <DeviceColorSelector
              brand={deviceBrand}
              model={deviceModel}
              value={deviceColor}
              onChange={setDeviceColor}
            />
          </div>

          {/* IMEI Opcional */}
          <div>
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">
              IMEI <span className="text-[#64748B] font-normal">(Opcional)</span>
            </label>
            <input
              type="text"
              value={deviceImei}
              onChange={(e) => setDeviceImei(e.target.value)}
              placeholder="123456789"
              className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono placeholder-[#64748B] outline-none"
            />
          </div>
        </div>

        {/* BLOQUE DE SEGURIDAD PROPORCIONAL (PIN / PATRÓN EN EL MISMO ESPACIO EXACTO) */}
        <div className="bg-[#080B11] border border-[#1E293B] rounded-xl p-2.5 flex flex-col items-center gap-2">
          <div className="w-full grid grid-cols-2 p-0.5 bg-[#131926] border border-[#1E293B] rounded-lg">
            <button
              type="button"
              onClick={() => handleSwitchMode('PIN')}
              className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center justify-center gap-1 ${securityMode === 'PIN'
                  ? 'bg-[#00E5FF]/20 text-[#00E5FF]'
                  : 'text-slate-400 hover:text-white'
                }`}
            >
              <Lock size={11} /> PIN
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('PATTERN')}
              className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${securityMode === 'PATTERN'
                  ? 'bg-[#00E5FF]/20 text-[#00E5FF]'
                  : 'text-slate-400 hover:text-white'
                }`}
            >
              Patrón
            </button>
          </div>

          {/* Escenario de altura fija (196px) para que PIN y Patrón mantengan idéntica proporción */}
          <div className="w-[184px] h-[196px] flex flex-col justify-between items-center">
            {securityMode === 'PIN' ? (
              <>
                <input
                  type="text"
                  value={devicePasscode}
                  onChange={(e) => setDevicePasscode(e.target.value)}
                  placeholder="PIN o Clave (mín. 4)"
                  className={`w-full px-2 py-1.5 bg-[#131926] border rounded-lg text-center font-mono font-extrabold text-sm outline-none ${devicePasscode.trim().length > 0 && devicePasscode.trim().length < 4
                      ? 'border-rose-500 text-rose-400'
                      : 'border-[#1E293B] focus:border-[#00E5FF] text-[#00E5FF]'
                    }`}
                />
                <div className="grid grid-cols-3 gap-1.5 w-full">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => setDevicePasscode(`${devicePasscode}${digit}`)}
                      className="h-9 rounded-lg bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] hover:border-[#00E5FF]/50 text-white font-mono font-extrabold text-sm transition cursor-pointer active:scale-95"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setDevicePasscode('')}
                    className="h-9 rounded-lg bg-[#131926] hover:bg-rose-500/15 border border-[#1E293B] text-rose-400 font-mono font-bold text-xs transition cursor-pointer"
                  >
                    C
                  </button>
                  <button
                    type="button"
                    onClick={() => setDevicePasscode(`${devicePasscode}0`)}
                    className="h-9 rounded-lg bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] hover:border-[#00E5FF]/50 text-white font-mono font-extrabold text-sm transition cursor-pointer active:scale-95"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={() => setDevicePasscode(devicePasscode.slice(0, -1))}
                    className="h-9 rounded-lg bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-slate-300 font-mono font-bold text-xs transition cursor-pointer"
                  >
                    ⌫
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center">
                <PatternLock
                  key={patternResetKey}
                  size={166}
                  compact={true}
                  onChange={(seq) => setPatternSequence(seq)}
                />
              </div>
            )}
          </div>
          {securityMode === 'PIN' && devicePasscode.trim().length > 0 && devicePasscode.trim().length < 4 && (
            <span className="text-[10px] text-rose-400 font-semibold text-center">
              Mínimo 4 dígitos o dejar vacío
            </span>
          )}
          {securityMode === 'PATTERN' && patternSequence.length > 0 && patternSequence.length < 4 && (
            <span className="text-[10px] text-rose-400 font-semibold text-center">
              Mínimo 4 puntos ({patternSequence.length}/4)
            </span>
          )}
        </div>
      </div>
    </section>
  );
};
