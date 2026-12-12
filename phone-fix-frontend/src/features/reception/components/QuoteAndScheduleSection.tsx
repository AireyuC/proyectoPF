import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  QrCode,
  Wrench
} from 'lucide-react';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const WEEKDAY_NAMES = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];

const SHIFT_TIME_PRESETS: Record<'MANANA' | 'TARDE', string[]> = {
  MANANA: ['08:30', '09:00', '10:00', '11:00', '11:30', '12:00'],
  TARDE: ['15:00', '16:00', '17:00', '18:00', '19:00', '19:30', '20:00'],
};

interface QuoteAndScheduleSectionProps {
  isPendingQuote: boolean;
  setIsPendingQuote: (v: boolean) => void;
  estimatedTotal: number | '';
  setEstimatedTotal: (v: number | '') => void;
  hasDeposit: boolean;
  setHasDeposit: (v: boolean) => void;
  depositCash: number | '';
  setDepositCash: (v: number | '') => void;
  depositQr: number | '';
  setDepositQr: (v: number | '') => void;
  deliveryPromiseDate: string;
  setDeliveryPromiseDate: (v: string) => void;
  calendarViewDate: Date;
  calendarDays: Array<{ day: number; dateStr: string; isPast: boolean; isToday: boolean } | null>;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onPresetDay: (offsetDays: number) => void;
  deliveryShift: 'MANANA' | 'TARDE' | '';
  setDeliveryShift: (v: 'MANANA' | 'TARDE' | '') => void;
  deliveryTime: string;
  setDeliveryTime: (v: string) => void;
}

export const QuoteAndScheduleSection: React.FC<QuoteAndScheduleSectionProps> = ({
  isPendingQuote,
  setIsPendingQuote,
  estimatedTotal,
  setEstimatedTotal,
  hasDeposit,
  setHasDeposit,
  depositCash,
  setDepositCash,
  depositQr,
  setDepositQr,
  deliveryPromiseDate,
  setDeliveryPromiseDate,
  calendarViewDate,
  calendarDays,
  onPrevMonth,
  onNextMonth,
  onPresetDay,
  deliveryShift,
  setDeliveryShift,
  deliveryTime,
  setDeliveryTime,
}) => {
  const [depositChannel, setDepositChannel] = useState<'EFECTIVO' | 'QR' | 'AMBOS'>('EFECTIVO');

  const handleChannelChange = (ch: 'EFECTIVO' | 'QR' | 'AMBOS') => {
    setDepositChannel(ch);
    if (ch === 'EFECTIVO') {
      setDepositQr(0);
    } else if (ch === 'QR') {
      setDepositCash(0);
    }
  };

  return (
    <section className="text-xs space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
          <DollarSign size={12} className="text-[#00E5FF]" />
          5. Cotización, Adelanto y Fecha de Entrega
        </span>
      </div>

      {/* 1. Modalidad de Cotización + Monto Cotizado */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#1E293B]/50">
        <div className="space-y-2">
          <label className="block text-[11px] font-bold text-[#94A3B8]">
            Modalidad de Cotización
          </label>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#080B11] border border-[#1E293B] rounded-xl text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                setIsPendingQuote(false);
                if (estimatedTotal === 0) setEstimatedTotal('');
              }}
              className={`py-2 px-2 rounded-lg transition cursor-pointer ${
                !isPendingQuote
                  ? 'bg-[#00E5FF] text-[#080B11] font-extrabold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Cotización Acordada
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPendingQuote(true);
                setEstimatedTotal(0);
              }}
              className={`py-2 px-2 rounded-lg transition cursor-pointer ${
                isPendingQuote
                  ? 'bg-amber-500 text-black font-extrabold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Pendiente Diagnóstico
            </button>
          </div>
        </div>

        <div>
          {isPendingQuote ? (
            <div className="h-full px-3 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2 text-amber-200">
              <Wrench size={14} className="text-amber-400 shrink-0" />
              <span className="text-[11px] leading-snug">
                Ingresa en <b>Bs. 0.00</b> para diagnóstico técnico y cotización posterior.
              </span>
            </div>
          ) : (
            <div>
              <label className="block text-[11px] font-bold text-[#94A3B8] mb-1.5">
                Presupuesto Cotizado (Bs.) *
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={estimatedTotal}
                  onFocus={(e) => {
                    if (e.target.value === '0') setEstimatedTotal('');
                    else e.target.select();
                  }}
                  onBlur={(e) => {
                    if (e.target.value === '' || isNaN(Number(e.target.value))) setEstimatedTotal(0);
                  }}
                  onChange={(e) =>
                    setEstimatedTotal(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono text-base font-extrabold outline-none"
                  placeholder="0.00"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] font-bold">
                  Bs.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Adelanto al Ingresar (Switch condicional + Selector Efectivo / QR / Ambos) */}
      <div className="pb-4 border-b border-[#1E293B]/50 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const next = !hasDeposit;
                setHasDeposit(next);
                if (!next) {
                  setDepositCash(0);
                  setDepositQr(0);
                }
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                hasDeposit ? 'bg-emerald-500' : 'bg-[#334155]'
              }`}
              title={hasDeposit ? 'Desactivar adelanto' : 'Activar registro de adelanto'}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  hasDeposit ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <div>
              <p className="font-bold text-white text-xs">Adelanto al Ingresar</p>
              <p className="text-[11px] text-[#64748B]">
                {hasDeposit ? 'El cliente deja un monto adelantado' : 'Sin adelanto (cancela el 100% al retirar)'}
              </p>
            </div>
          </div>

          {hasDeposit && (
            <div className="inline-flex p-0.5 rounded-lg bg-[#080B11] border border-[#1E293B] text-[11px] font-bold">
              <button
                type="button"
                onClick={() => handleChannelChange('EFECTIVO')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  depositChannel === 'EFECTIVO'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                💵 Efectivo
              </button>
              <button
                type="button"
                onClick={() => handleChannelChange('QR')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  depositChannel === 'QR'
                    ? 'bg-cyan-500/20 text-[#00E5FF]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                📱 QR
              </button>
              <button
                type="button"
                onClick={() => handleChannelChange('AMBOS')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  depositChannel === 'AMBOS'
                    ? 'bg-blue-500/20 text-blue-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Ambos
              </button>
            </div>
          )}
        </div>

        {hasDeposit && (
          <div className={`grid gap-3 ${depositChannel === 'AMBOS' ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
            {(depositChannel === 'EFECTIVO' || depositChannel === 'AMBOS') && (
              <div>
                <label className="text-[#94A3B8] text-[11px] font-bold mb-1 flex items-center gap-1">
                  <DollarSign size={12} className="text-emerald-400" /> Adelanto Efectivo (Bs.)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={depositCash}
                  onFocus={(e) => {
                    if (e.target.value === '0') setDepositCash('');
                    else e.target.select();
                  }}
                  onBlur={(e) => {
                    if (e.target.value === '' || isNaN(Number(e.target.value))) setDepositCash(0);
                  }}
                  onChange={(e) =>
                    setDepositCash(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-emerald-400 rounded-xl text-white font-mono font-bold outline-none"
                  placeholder="0.00"
                />
              </div>
            )}

            {(depositChannel === 'QR' || depositChannel === 'AMBOS') && (
              <div>
                <label className="text-[#94A3B8] text-[11px] font-bold mb-1 flex items-center gap-1">
                  <QrCode size={12} className="text-[#00E5FF]" /> Adelanto QR / Banco (Bs.)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={depositQr}
                  onFocus={(e) => {
                    if (e.target.value === '0') setDepositQr('');
                    else e.target.select();
                  }}
                  onBlur={(e) => {
                    if (e.target.value === '' || isNaN(Number(e.target.value))) setDepositQr(0);
                  }}
                  onChange={(e) =>
                    setDepositQr(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono font-bold outline-none"
                  placeholder="0.00"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Calendario Visual Inline + Turno y Hora de Entrega */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* Calendario Mensual Inline */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[#94A3B8] font-bold text-[11px] flex items-center gap-1.5">
              <CalendarIcon size={13} className="text-[#00E5FF]" /> Fecha de Entrega Estimada
            </label>
            {deliveryPromiseDate && (
              <button
                type="button"
                onClick={() => {
                  setDeliveryPromiseDate('');
                  setDeliveryShift('');
                  setDeliveryTime('');
                }}
                className="text-[10px] text-amber-400 hover:underline font-bold cursor-pointer"
              >
                Limpiar
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {[
              [0, 'Hoy'],
              [1, 'Mañana'],
              [2, 'En 2 días'],
            ].map(([offset, label]) => (
              <button
                key={String(offset)}
                type="button"
                onClick={() => onPresetDay(Number(offset))}
                className="py-1 rounded-lg bg-[#080B11] border border-[#1E293B] hover:border-[#00E5FF]/50 text-[#94A3B8] hover:text-white text-[10px] font-bold transition cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="bg-[#080B11] border border-[#1E293B] rounded-xl p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={onPrevMonth}
                className="p-1 rounded-lg hover:bg-[#1E293B] text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="text-[11px] font-bold text-white">
                {MONTH_NAMES[calendarViewDate.getMonth()]} {calendarViewDate.getFullYear()}
              </span>
              <button
                type="button"
                onClick={onNextMonth}
                className="p-1 rounded-lg hover:bg-[#1E293B] text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[9px] font-bold text-[#64748B]">
              {WEEKDAY_NAMES.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarDays.map((cell, idx) => {
                if (!cell) return <span key={`empty-${idx}`} />;
                const isSelected = deliveryPromiseDate === cell.dateStr;
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    disabled={cell.isPast}
                    onClick={() => setDeliveryPromiseDate(cell.dateStr)}
                    className={`py-1 rounded-lg text-[11px] font-mono transition ${
                      isSelected
                        ? 'bg-[#00E5FF] text-[#080B11] font-extrabold'
                        : cell.isToday
                        ? 'border border-[#00E5FF]/50 text-[#00E5FF] font-bold hover:bg-[#00E5FF]/15 cursor-pointer'
                        : cell.isPast
                        ? 'text-slate-700 cursor-not-allowed'
                        : 'text-slate-300 hover:bg-[#1E293B] cursor-pointer'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Turno y Hora de Entrega */}
        <div className="space-y-2.5">
          <label className="text-[#94A3B8] font-bold text-[11px] flex items-center gap-1.5">
            <Clock size={13} className="text-[#00E5FF]" /> Turno y Hora Aproximada
          </label>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = deliveryShift === 'MANANA' ? '' : 'MANANA';
                setDeliveryShift(next);
                if (!next) setDeliveryTime('');
              }}
              className={`py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                deliveryShift === 'MANANA'
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-[#080B11] border-[#1E293B] text-[#94A3B8] hover:text-white'
              }`}
            >
              ☀️ Mañana
            </button>
            <button
              type="button"
              onClick={() => {
                const next = deliveryShift === 'TARDE' ? '' : 'TARDE';
                setDeliveryShift(next);
                if (!next) setDeliveryTime('');
              }}
              className={`py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                deliveryShift === 'TARDE'
                  ? 'bg-blue-500/20 border-blue-400/50 text-blue-300'
                  : 'bg-[#080B11] border-[#1E293B] text-[#94A3B8] hover:text-white'
              }`}
            >
              🌙 Tarde
            </button>
          </div>

          {deliveryShift && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {SHIFT_TIME_PRESETS[deliveryShift].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDeliveryTime(deliveryTime === t ? '' : t)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold border transition cursor-pointer ${
                      deliveryTime === t
                        ? 'bg-[#00E5FF]/20 border-[#00E5FF]/50 text-[#00E5FF]'
                        : 'bg-[#080B11] border-[#1E293B] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <input
                type="time"
                value={deliveryTime}
                onChange={(e) => setDeliveryTime(e.target.value)}
                className="w-full px-3 py-1.5 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono text-xs outline-none"
              />
            </div>
          )}

          {deliveryPromiseDate && (
            <div className="px-3 py-2 rounded-xl bg-[#080B11] border border-[#1E293B] text-[11px] text-slate-300">
              Promesa:{' '}
              <strong className="text-[#00E5FF] font-mono">{deliveryPromiseDate}</strong>
              {deliveryShift && ` (${deliveryShift === 'MANANA' ? 'Mañana' : 'Tarde'})`}
              {deliveryTime && ` • ${deliveryTime}`}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
