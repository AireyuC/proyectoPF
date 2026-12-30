import React, { useState, useMemo } from 'react';
import { useMutation } from '@apollo/client/react';
import {
  ShieldCheck,
  Gift,
  Wrench,
  DollarSign,
  RotateCcw,
  PackageX,
  AlertTriangle,
  ArrowRight,
  Lock,
  CheckCircle2,
  Calendar
} from 'lucide-react';
import { RESOLVE_WARRANTY_CLAIM } from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';

interface WarrantyDiagnosisPanelProps {
  order: any;
  isCajaOpen: boolean;
  onResolved: (newStatus: string, message: string, nextTab?: 'REPUESTOS' | 'ENTREGA') => void;
  onGoToParts: () => void;
}

type ResolutionMode = 'COVERED' | 'NEW_WORK' | 'REFUND' | 'RETURN';
type CoveredSubOption = 'RECONNECT' | 'BOOTH_SWAP' | 'SHOP_BUYS';

const CAUSAS_TECNICAS = [
  {
    value: 'FALLA_PIEZA_DEFECTUOSA',
    label: 'Pieza defectuosa de fábrica / caseta (cubre garantía)',
    suggestedRes: 'COVERED' as ResolutionMode,
    suggestedSub: 'BOOTH_SWAP' as CoveredSubOption,
  },
  {
    value: 'FALLO_INSTALACION_PROPIA',
    label: 'Fallo técnico propio / mala conexión o instalación',
    suggestedRes: 'COVERED' as ResolutionMode,
    suggestedSub: 'RECONNECT' as CoveredSubOption,
  },
  {
    value: 'DANO_PROPIO_EN_REPARACION',
    label: 'Pieza dañada por descuido nuestro (tienda repone)',
    suggestedRes: 'COVERED' as ResolutionMode,
    suggestedSub: 'SHOP_BUYS' as CoveredSubOption,
  },
  {
    value: 'GOLPE_O_FISURA_CLIENTE',
    label: 'Golpe / fisura / caída posterior del cliente (pierde garantía)',
    suggestedRes: 'NEW_WORK' as ResolutionMode,
    suggestedSub: 'RECONNECT' as CoveredSubOption,
  },
  {
    value: 'HUMEDAD_O_SULFATO',
    label: 'Ingreso de humedad / líquido posterior (pierde garantía)',
    suggestedRes: 'NEW_WORK' as ResolutionMode,
    suggestedSub: 'RECONNECT' as CoveredSubOption,
  },
  {
    value: 'OTRA_FALLA_NO_RELACIONADA',
    label: 'Otra falla distinta no cubierta por la reparación anterior',
    suggestedRes: 'NEW_WORK' as ResolutionMode,
    suggestedSub: 'RECONNECT' as CoveredSubOption,
  },
  {
    value: 'SIN_SOLUCION_REEMBOLSO',
    label: 'Sin solución técnica / corresponde reembolso al cliente',
    suggestedRes: 'REFUND' as ResolutionMode,
    suggestedSub: 'RECONNECT' as CoveredSubOption,
  },
];

export const WarrantyDiagnosisPanel: React.FC<WarrantyDiagnosisPanelProps> = ({
  order,
  isCajaOpen,
  onResolved,
  onGoToParts,
}) => {
  const isAlreadyInRepair = order.status === 'EN_PROCESO';
  const isAlreadyWaiting = order.status === 'ESPERA_CLIENTE';

  const [cause, setCause] = useState<string>(order.warrantyClaimReason || 'FALLA_PIEZA_DEFECTUOSA');
  const [resolution, setResolution] = useState<ResolutionMode>(
    Number(order.estimatedTotal || 0) > 0 ? 'NEW_WORK' : 'COVERED'
  );
  const [coveredSub, setCoveredSub] = useState<CoveredSubOption>('BOOTH_SWAP');

  const [techNotes, setTechNotes] = useState<string>(order.technicianNotes || '');
  const [authorizedWork, setAuthorizedWork] = useState<string>(order.authorizedWork || '');

  // Campos para NEW_WORK (con soporte de 50% descuento por Garantía de Garantía)
  const [basePrice, setBasePrice] = useState<number | ''>('');
  const [newQuote, setNewQuote] = useState<number | ''>(
    Number(order.estimatedTotal || 0) > 0 ? Number(order.estimatedTotal) : ''
  );
  const [applyHalfDiscount, setApplyHalfDiscount] = useState<boolean>(
    Boolean(order.warrantyDiscountApplied)
  );
  const [promiseDate, setPromiseDate] = useState<string>(order.deliveryPromiseDate || '');

  // Campos para REFUND
  const maxRefund = Number(order.parentTotalCollected || 0);
  const [refundAmount, setRefundAmount] = useState<number | ''>(maxRefund > 0 ? maxRefund : '');
  const [refundMethod, setRefundMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');

  // Campos para RETURN
  const [voidParentWarranty, setVoidParentWarranty] = useState<boolean>(false);

  const [errorMsg, setErrorMsg] = useState<string>('');

  const [resolveMutation, { loading }] = useMutation<any>(RESOLVE_WARRANTY_CLAIM);

  const handleCauseChange = (val: string) => {
    setCause(val);
    const found = CAUSAS_TECNICAS.find((c) => c.value === val);
    if (found) {
      setResolution(found.suggestedRes);
      setCoveredSub(found.suggestedSub);
    }
  };

  const handleApply50Percent = () => {
    const rawBase = Number(basePrice || newQuote || 0);
    if (rawBase <= 0) {
      setErrorMsg('Ingresa primero el precio normal (o nuevo presupuesto) para calcular el 50% de descuento.');
      return;
    }
    setErrorMsg('');
    if (!basePrice) setBasePrice(rawBase);
    const half = Number((rawBase * 0.5).toFixed(2));
    setNewQuote(half);
    setApplyHalfDiscount(true);
  };

  const handleToggle50Percent = (checked: boolean) => {
    setApplyHalfDiscount(checked);
    if (checked) {
      const rawBase = Number(basePrice || newQuote || 0);
      if (rawBase > 0) {
        if (!basePrice) setBasePrice(rawBase);
        setNewQuote(Number((rawBase * 0.5).toFixed(2)));
      }
    } else if (basePrice && Number(basePrice) > 0) {
      setNewQuote(Number(basePrice));
    }
  };

  const coveredSubLabel = useMemo(() => {
    if (coveredSub === 'RECONNECT') return 'Solo ajuste / reconexión (sin cambio de pieza)';
    if (coveredSub === 'BOOTH_SWAP') return 'Caseta o Stock propio repone pieza (sin costo Bs. 0)';
    return 'Tienda paga pieza nueva por daño propio';
  }, [coveredSub]);

  const handleConfirmResolution = async () => {
    setErrorMsg('');

    if (resolution === 'NEW_WORK' && Number(newQuote || 0) <= 0) {
      setErrorMsg('Ingresa un nuevo presupuesto mayor a Bs. 0 para un nuevo trabajo cobrado.');
      return;
    }

    if (resolution === 'REFUND') {
      const amt = Number(refundAmount || 0);
      if (amt <= 0) {
        setErrorMsg('Ingresa un monto de reembolso mayor a Bs. 0.');
        return;
      }
      if (maxRefund > 0 && amt > maxRefund + 0.01) {
        setErrorMsg(`El reembolso no puede superar lo cobrado en la orden original (${formatMoney(maxRefund)}).`);
        return;
      }
      if (!isCajaOpen) {
        setErrorMsg('Caja Diaria CERRADA: Abre caja antes de emitir un reembolso de garantía.');
        return;
      }
    }

    const causeLabel = CAUSAS_TECNICAS.find((c) => c.value === cause)?.label || cause;
    const finalNotes = techNotes.trim()
      ? techNotes.trim()
      : resolution === 'COVERED'
      ? `${causeLabel} — ${coveredSubLabel}`
      : causeLabel;

    const finalWork = authorizedWork.trim()
      ? authorizedWork.trim()
      : resolution === 'COVERED'
      ? `Garantía: ${coveredSubLabel}`
      : resolution === 'NEW_WORK'
      ? `Nuevo trabajo post-garantía${applyHalfDiscount ? ' (50% desc.)' : ''}`
      : resolution === 'REFUND'
      ? 'Reembolso total/parcial por garantía'
      : 'Devolución sin intervención';

    try {
      const { data } = await resolveMutation({
        variables: {
          input: {
            ticketNumber: order.ticketNumber,
            resolution,
            warrantyClaimReason: cause,
            technicianNotes: finalNotes,
            authorizedWork: finalWork,
            newEstimatedTotal: resolution === 'NEW_WORK' ? Number(newQuote || 0) : 0,
            deliveryPromiseDate: resolution === 'NEW_WORK' && promiseDate ? promiseDate : null,
            applyFiftyPercentDiscount: resolution === 'NEW_WORK' ? applyHalfDiscount : false,
            refundAmount: resolution === 'REFUND' ? Number(refundAmount || 0) : 0,
            refundMethod: resolution === 'REFUND' ? refundMethod : 'EFECTIVO',
            voidParentWarranty: resolution === 'RETURN' ? voidParentWarranty : resolution === 'REFUND',
          },
        },
      });

      const updated = data?.resolveWarrantyClaim;
      if (resolution === 'COVERED') {
        onResolved(
          updated?.status || 'EN_PROCESO',
          `Garantía aprobada (Bs. 0). ${
            coveredSub === 'RECONNECT'
              ? 'Listo para ajustar y entregar.'
              : 'Agrega la pieza en "2. Piezas y Gastos" (puedes usar reposición Bs. 0 o comprar en otra caseta).'
          }`,
          'REPUESTOS'
        );
      } else if (resolution === 'NEW_WORK') {
        onResolved(
          updated?.status || 'ESPERA_CLIENTE',
          `Nuevo presupuesto registrado (${formatMoney(Number(newQuote || 0))}${
            applyHalfDiscount ? ' con 50% desc.' : ''
          }). En Espera de Autorización del cliente.`
        );
      } else if (resolution === 'REFUND') {
        onResolved(
          updated?.status || 'ENTREGADO_SIN_REPARAR',
          `Reembolso de ${formatMoney(Number(refundAmount || 0))} (${refundMethod}) registrado y descontado de Caja.`,
          'ENTREGA'
        );
      } else {
        onResolved(
          updated?.status || 'ENTREGADO_SIN_REPARAR',
          `Equipo cerrado como devuelto sin intervención${voidParentWarranty ? ' (garantía original anulada)' : ''}.`,
          'ENTREGA'
        );
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo guardar la resolución de garantía.');
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-xs">
        {/* 1. FICHA TÉCNICA ANTERIOR (COMPACTA, SOLO LECTURA) */}
        <div className="p-3.5 rounded-xl bg-[#080B11] border border-purple-500/30 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1E293B]/80">
            <span className="font-extrabold text-purple-300 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
              <ShieldCheck size={14} className="text-purple-400" />
              Ficha Técnica Anterior (#{order.parentTicketNumber || '—'})
            </span>
            <div className="flex items-center gap-2 text-[10px] font-mono">
              {order.parentWarrantyExpiresAt && (
                <span className="px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-200">
                  Vence: {order.parentWarrantyExpiresAt}
                </span>
              )}
              {maxRefund > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#131926] border border-[#1E293B] text-slate-300">
                  Cobrado orig.: <strong className="text-white">{formatMoney(maxRefund)}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
            <div>
              <span className="text-[#64748B] block text-[10px] uppercase font-bold">Diagnóstico Anterior</span>
              <p className="text-slate-200 mt-0.5">{order.parentDiagnosis || 'Sin diagnóstico registrado'}</p>
            </div>
            <div>
              <span className="text-[#64748B] block text-[10px] uppercase font-bold">Trabajo Realizado Anterior</span>
              <p className="text-slate-200 mt-0.5">{order.parentWork || 'Sin detalle de trabajo'}</p>
            </div>
          </div>

          {order.parentPartsSummary && (
            <div className="pt-1.5 border-t border-[#1E293B]/60 text-[11px]">
              <span className="text-[#64748B] text-[10px] uppercase font-bold mr-1.5">Piezas / Caseta Anterior:</span>
              <span className="text-cyan-300 font-medium">{order.parentPartsSummary}</span>
            </div>
          )}
        </div>

        {/* ALERTA DE GARANTÍA DE GARANTÍA (50% DESCUENTO DISPONIBLE) */}
        {order.isWarrantyOfWarranty && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-amber-200">
            <div className="flex items-start gap-2">
              <Gift size={16} className="text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-amber-300">
                  Garantía de Garantía detectada (reingreso #{(order.warrantyClaimsCount || 1) + 1})
                </p>
                <p className="text-[11px] text-amber-200/80">
                  El cliente ya consumió una garantía previa. Si corresponde un Nuevo Trabajo cobrado, el Administrador puede aplicar <strong>50% de descuento</strong>.
                </p>
              </div>
            </div>
            {resolution !== 'NEW_WORK' && (
              <button
                type="button"
                onClick={() => {
                  setResolution('NEW_WORK');
                  setApplyHalfDiscount(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-extrabold text-[11px] cursor-pointer"
              >
                Usar Nuevo Trabajo (-50%)
              </button>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 flex items-center gap-2 font-semibold">
            <AlertTriangle size={14} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* 2. CAUSA TÉCNICA DETECTADA */}
        <div className="space-y-1.5">
          <label className="block font-bold text-[#94A3B8] text-[11px]">
            Causa Técnica Detectada en Revisión
          </label>
          <select
            value={cause}
            onChange={(e) => handleCauseChange(e.target.value)}
            className="w-full px-3 py-2.5 bg-[#080B11] border border-[#1E293B] focus:border-purple-400 rounded-xl text-white outline-none"
          >
            {CAUSAS_TECNICAS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {/* 3. RESOLUCIÓN DE GARANTÍA (4 PÍLDORAS COMPACTAS) */}
        <div className="space-y-2">
          <label className="block font-bold text-[#94A3B8] text-[11px]">
            Resolución de Garantía
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setResolution('COVERED')}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                resolution === 'COVERED'
                  ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                  : 'bg-[#080B11] border-[#1E293B] text-slate-400 hover:text-white'
              }`}
            >
              <div className="font-extrabold flex items-center gap-1.5 text-xs">
                <Wrench size={13} className="text-emerald-400" /> Cubre (Bs. 0)
              </div>
              <div className="text-[10px] opacity-80 mt-0.5">Sin costo al cliente</div>
            </button>

            <button
              type="button"
              onClick={() => setResolution('NEW_WORK')}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                resolution === 'NEW_WORK'
                  ? 'bg-cyan-500/15 border-[#00E5FF] text-cyan-200'
                  : 'bg-[#080B11] border-[#1E293B] text-slate-400 hover:text-white'
              }`}
            >
              <div className="font-extrabold flex items-center gap-1.5 text-xs">
                <DollarSign size={13} className="text-[#00E5FF]" /> Nuevo Trabajo
              </div>
              <div className="text-[10px] opacity-80 mt-0.5">Cotizar / 50% desc.</div>
            </button>

            <button
              type="button"
              onClick={() => setResolution('REFUND')}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                resolution === 'REFUND'
                  ? 'bg-rose-500/15 border-rose-400 text-rose-200'
                  : 'bg-[#080B11] border-[#1E293B] text-slate-400 hover:text-white'
              }`}
            >
              <div className="font-extrabold flex items-center gap-1.5 text-xs">
                <RotateCcw size={13} className="text-rose-400" /> Reembolso
              </div>
              <div className="text-[10px] opacity-80 mt-0.5">Devuelve dinero</div>
            </button>

            <button
              type="button"
              onClick={() => setResolution('RETURN')}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                resolution === 'RETURN'
                  ? 'bg-slate-700/40 border-slate-400 text-white'
                  : 'bg-[#080B11] border-[#1E293B] text-slate-400 hover:text-white'
              }`}
            >
              <div className="font-extrabold flex items-center gap-1.5 text-xs">
                <PackageX size={13} className="text-slate-300" /> Sin hacer nada
              </div>
              <div className="text-[10px] opacity-80 mt-0.5">Devolver equipo</div>
            </button>
          </div>
        </div>

        {/* 4. SUB-PANEL DINÁMICO SEGÚN RESOLUCIÓN */}
        {resolution === 'COVERED' && (
          <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/25 space-y-2.5">
            <span className="text-[11px] font-bold text-emerald-300 block">
              ¿Cómo se resolverá el repuesto / trabajo?
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 'RECONNECT', label: '🔧 Solo ajuste / reconexión', sub: '0 piezas nuevas' },
                { id: 'BOOTH_SWAP', label: '🔄 Caseta / Stock repone', sub: 'Cambio sin costo (Bs. 0)' },
                { id: 'SHOP_BUYS', label: '💸 Tienda paga pieza', sub: 'Gasto interno (Otra/Misma caseta)' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCoveredSub(opt.id as CoveredSubOption)}
                  className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                    coveredSub === opt.id
                      ? 'bg-emerald-500/20 border-emerald-400 text-white'
                      : 'bg-[#080B11] border-[#1E293B] text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-bold text-[11px]">{opt.label}</div>
                  <div className="text-[10px] opacity-75 mt-0.5">{opt.sub}</div>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-300">
              Al aprobar, el equipo pasará a <strong>En Reparación (Bs. 0)</strong>. No se precargará ninguna pieza automáticamente: si necesitas reponer o comprar en otra caseta, agrégala en <strong>2. Piezas y Gastos</strong>.
            </p>
          </div>
        )}

        {resolution === 'NEW_WORK' && (
          <div className="p-3.5 rounded-xl bg-cyan-500/5 border border-cyan-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-cyan-300">
                Nueva Cotización (Pérdida de Garantía / Trabajo Adicional)
              </span>
              <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyHalfDiscount}
                  onChange={(e) => handleToggle50Percent(e.target.checked)}
                  className="accent-amber-400"
                />
                <Gift size={12} className="text-amber-400" />
                <span className="font-bold text-[11px]">Aplicar 50% Descuento</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {applyHalfDiscount && (
                <div>
                  <label className="block text-[10px] uppercase font-bold text-amber-300 mb-1">
                    Precio Normal (Bs.)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={basePrice}
                      onChange={(e) => {
                        const v = e.target.value === '' ? '' : parseFloat(e.target.value);
                        setBasePrice(v);
                        if (v !== '' && !Number.isNaN(v)) {
                          setNewQuote(Number((v * 0.5).toFixed(2)));
                        }
                      }}
                      placeholder="0.00"
                      className="w-full px-3 py-2 bg-[#080B11] border border-amber-500/40 rounded-xl text-white font-mono outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[10px] uppercase font-bold text-[#94A3B8] mb-1">
                  {applyHalfDiscount ? 'Presupuesto Final (-50%)' : 'Nuevo Presupuesto (Bs.) *'}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={newQuote}
                    onChange={(e) => setNewQuote(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    placeholder="0.00"
                    className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-[#00E5FF] font-mono font-bold outline-none"
                  />
                  {!applyHalfDiscount && (
                    <button
                      type="button"
                      onClick={handleApply50Percent}
                      title="Calcular 50% de descuento sobre este monto"
                      className="px-2.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold text-[11px] whitespace-nowrap cursor-pointer"
                    >
                      -50%
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-bold text-[#94A3B8] mb-1 flex items-center gap-1">
                  <Calendar size={11} className="text-[#00E5FF]" /> Nueva Entrega Estimada
                </label>
                <input
                  type="date"
                  value={promiseDate}
                  onChange={(e) => setPromiseDate(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {resolution === 'REFUND' && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-3">
            {!isCajaOpen && (
              <div className="px-3 py-2 rounded-lg bg-rose-950/80 border border-rose-500/40 text-rose-200 flex items-center gap-2 text-[11px]">
                <Lock size={13} className="shrink-0" />
                <span>Caja Diaria Cerrada: abre la caja para registrar el egreso del reembolso.</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] uppercase font-bold text-rose-300 mb-1">
                  Monto a Reembolsar (Máx. {formatMoney(maxRefund)})
                </label>
                <input
                  type="number"
                  min="0"
                  max={maxRefund > 0 ? maxRefund : undefined}
                  step="0.5"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="0.00"
                  className="w-full px-3 py-2 bg-[#080B11] border border-rose-500/40 rounded-xl text-white font-mono font-bold outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-rose-300 mb-1">
                  Canal de Devolución
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRefundMethod('EFECTIVO')}
                    className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      refundMethod === 'EFECTIVO'
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#080B11] border-[#1E293B] text-slate-400'
                    }`}
                  >
                    💵 Efectivo
                  </button>
                  <button
                    type="button"
                    onClick={() => setRefundMethod('QR')}
                    className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      refundMethod === 'QR'
                        ? 'bg-blue-500/20 border-blue-400 text-blue-200'
                        : 'bg-[#080B11] border-[#1E293B] text-slate-400'
                    }`}
                  >
                    📱 QR / Banco
                  </button>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-rose-200/80">
              Este reembolso anulará la garantía del ticket original y se descontará automáticamente de <strong>Arqueo de Caja</strong>, <strong>Libro Contable</strong> y <strong>Reportes</strong>.
            </p>
          </div>
        )}

        {resolution === 'RETURN' && (
          <div className="p-3.5 rounded-xl bg-[#080B11] border border-[#1E293B] space-y-2.5">
            <p className="text-[11px] text-slate-300">
              Cierra este ticket de reingreso en <strong>Bs. 0.00</strong> como devuelto sin reparación (ej. cliente decide no hacer nuevo trabajo).
            </p>
            <label className="flex items-center gap-2 text-rose-300 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={voidParentWarranty}
                onChange={(e) => setVoidParentWarranty(e.target.checked)}
                className="accent-rose-500"
              />
              <span>Quitar / Anular garantía de la orden original #{order.parentTicketNumber || ''}</span>
            </label>
          </div>
        )}

        {/* 5. HALLAZGO Y TRABAJO ADICIONAL (SIEMPRE DISPONIBLE ABAJO DE LA FICHA ANTERIOR) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block font-bold text-[#94A3B8] text-[11px] mb-1">
              Nuevo Hallazgo / Diagnóstico de Garantía
            </label>
            <textarea
              rows={2}
              value={techNotes}
              onChange={(e) => setTechNotes(e.target.value)}
              placeholder="Ej. Flex flojo por golpe leve, o pantalla con línea verde de fábrica..."
              className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none resize-none"
            />
          </div>
          <div>
            <label className="block font-bold text-[#94A3B8] text-[11px] mb-1">
              Trabajo a Realizar en este Reingreso
            </label>
            <textarea
              rows={2}
              value={authorizedWork}
              onChange={(e) => setAuthorizedWork(e.target.value)}
              placeholder="Ej. Reconexión de flex, cambio de pantalla por reposición de caseta..."
              className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none resize-none"
            />
          </div>
        </div>
      </div>

      {/* FOOTER FIJO DE ACCIÓN */}
      <div className="px-4 sm:px-5 py-3 bg-[#131926] border-t border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
        <span className="text-[11px] text-[#64748B] hidden sm:inline">
          {isAlreadyInRepair
            ? 'Ya en reparación por garantía. Puedes actualizar resolución o pasar a Piezas y Gastos.'
            : isAlreadyWaiting
            ? 'En Espera de Autorización del cliente.'
            : 'Confirma la resolución para avanzar el ticket.'}
        </span>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {isAlreadyInRepair && (
            <button
              type="button"
              onClick={onGoToParts}
              className="flex-1 sm:flex-none justify-center px-3.5 py-2.5 sm:py-2 rounded-xl bg-[#0D121F] border border-[#1E293B] hover:border-[#00E5FF] text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              Ir a Piezas <ArrowRight size={13} />
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={handleConfirmResolution}
            className={`flex-1 sm:flex-none justify-center px-4 py-2.5 sm:py-2 rounded-xl font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
              resolution === 'REFUND'
                ? 'bg-rose-500 hover:brightness-110 text-white'
                : resolution === 'RETURN'
                ? 'bg-slate-600 hover:bg-slate-500 text-white'
                : resolution === 'NEW_WORK'
                ? 'bg-[#00E5FF] hover:brightness-110 text-[#080B11]'
                : 'bg-emerald-500 hover:brightness-110 text-[#04130D]'
            }`}
          >
            <CheckCircle2 size={14} />
            {loading
              ? 'Guardando...'
              : resolution === 'COVERED'
              ? 'Aprobar Garantía (Bs. 0)'
              : resolution === 'NEW_WORK'
              ? 'Guardar Nueva Cotización'
              : resolution === 'REFUND'
              ? 'Emitir Reembolso y Cerrar'
              : 'Devolver Sin Hacer Nada'}
          </button>
        </div>
      </div>
    </div>
  );
};
