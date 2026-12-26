import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  FileText,
  Lock,
  Printer,
  ShoppingCart,
  Trash2,
  XCircle
} from 'lucide-react';
import { formatMoney } from '../../../utils/format';
import { normalizeMediaUrl } from '../../../utils/network';
import { WhatsAppActionButton } from '../../../components/common/WhatsAppActionButton';
import { ClientSignatureSection } from '../../signatures/components/ClientSignatureSection';

export type DeliveryPaymentChannel = 'EFECTIVO' | 'QR' | 'AMBOS' | null;

interface DeliveryStagePanelProps {
  order: any;
  isOrderClosed: boolean;
  isCajaOpen: boolean;
  extraAddedToTotal: number;
  unpaidExternalParts: any[];
  unpaidExternalTotal: number;
  paymentChannel: DeliveryPaymentChannel;
  onSelectPaymentChannel: (ch: 'EFECTIVO' | 'QR' | 'AMBOS') => void;
  finalCash: number | '';
  setFinalCash: (v: number | '') => void;
  finalQr: number | '';
  setFinalQr: (v: number | '') => void;
  hasChange: boolean;
  setHasChange: (v: boolean) => void;
  changeMethod: 'EFECTIVO' | 'QR';
  setChangeMethod: (v: 'EFECTIVO' | 'QR') => void;
  pendingBalance: number;
  totalHandedByClient: number;
  computedChange: number;
  warrantyChoice: string;
  setWarrantyChoice: (v: string) => void;
  warrantyNotes: string;
  setWarrantyNotes: (v: string) => void;
  refundCash: number | '';
  setRefundCash: (v: number | '') => void;
  refundMethod: 'EFECTIVO' | 'QR';
  setRefundMethod: (v: 'EFECTIVO' | 'QR') => void;
  refundReason: string;
  setRefundReason: (v: string) => void;
  generatingInvoice: boolean;
  removingPart: boolean;
  onGenerateInvoice: () => void;
  onOpenQuickAccessory: () => void;
  onRemovePart: (part: any) => void;
  onDeliver: (isFixed: boolean) => void;
  onRefund: () => void;
  onRefresh?: () => void;
  onClose: () => void;
}

export const DeliveryStagePanel: React.FC<DeliveryStagePanelProps> = ({
  order,
  isOrderClosed,
  isCajaOpen,
  extraAddedToTotal,
  unpaidExternalParts,
  unpaidExternalTotal,
  paymentChannel,
  onSelectPaymentChannel,
  finalCash,
  setFinalCash,
  finalQr,
  setFinalQr,
  hasChange,
  setHasChange,
  changeMethod,
  setChangeMethod,
  pendingBalance,
  totalHandedByClient,
  computedChange,
  warrantyChoice,
  setWarrantyChoice,
  warrantyNotes,
  setWarrantyNotes,
  refundCash,
  setRefundCash,
  refundMethod,
  setRefundMethod,
  refundReason,
  setRefundReason,
  generatingInvoice,
  removingPart,
  onGenerateInvoice,
  onOpenQuickAccessory,
  onRemovePart,
  onDeliver,
  onRefund,
  onRefresh,
  onClose,
}) => {
  const defaultMode =
    order.status === 'NO_REPARABLE_ESPERA' || order.status === 'RECHAZADO_ESPERA'
      ? 'REFUND'
      : 'PAY';
  const [subMode, setSubMode] = useState<'PAY' | 'REFUND'>(defaultMode);

  const extraAccessories: any[] = (order.parts || []).filter((p: any) => Boolean(p.addsToTotal));
  const needsPaymentMethodSelection = pendingBalance > 0 && paymentChannel === null;

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-xs">
        {/* Tira Resumen Financiero de 1 línea + Recibo PDF */}
        <div className="px-4 py-3 rounded-xl bg-[#080B11] border border-[#1E293B] flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="block text-[10px] uppercase font-bold text-[#64748B]">Total Acordado</span>
            <strong className="text-sm font-mono text-white">{formatMoney(order.estimatedTotal)}</strong>
            {extraAddedToTotal > 0 && (
              <span className="block text-[10px] text-cyan-300">
                +{formatMoney(extraAddedToTotal)} en accesorios
              </span>
            )}
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold text-[#64748B]">Adelanto Pagado</span>
            <strong className="text-sm font-mono text-emerald-400">
              {formatMoney((order.depositCash || 0) + (order.depositQr || 0))}
            </strong>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold text-[#64748B]">
              {isOrderClosed ? 'Total Neto Cobrado' : 'Saldo a Cobrar'}
            </span>
            <strong className="text-base font-mono text-[#00E5FF]">
              {formatMoney(isOrderClosed ? order.totalCollected : order.remainingBalance)}
            </strong>
            {isOrderClosed && Number(order.changeAmount || 0) > 0 && (
              <span className="block text-[10px] text-amber-300">
                Cambio ({order.changeMethod === 'QR' ? 'QR' : 'Ef.'}): {formatMoney(order.changeAmount)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {order.invoicePdfUrl && (
              <>
                <a
                  href={normalizeMediaUrl(order.invoicePdfUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 font-bold text-[11px] flex items-center gap-1.5 transition"
                >
                  <Printer size={13} /> Ver / Imprimir PDF
                </a>
                <WhatsAppActionButton
                  phonePrimary={order.clientPhone}
                  phoneReference={order.clientPhoneReference}
                  message={`Hola ${order.clientName}, te enviamos tu Recibo Digital de PhoneFix (Orden #${order.ticketNumber} - ${order.device?.brand} ${order.device?.model}):\n${normalizeMediaUrl(order.invoicePdfUrl)}`}
                  label="Enviar Recibo"
                  iconSize={13}
                  className="px-3 py-1.5 rounded-xl bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/35 text-[#10B981] font-bold text-[11px] flex items-center gap-1.5 transition cursor-pointer"
                  title="Enviar enlace del Recibo PDF por WhatsApp"
                />
              </>
            )}
            {!isOrderClosed && (
              <button
                type="button"
                disabled={generatingInvoice}
                onClick={onGenerateInvoice}
                className="px-3 py-1.5 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-slate-200 font-bold text-[11px] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                <FileText size={13} className="text-[#00E5FF]" />
                {generatingInvoice ? 'Generando...' : order.invoicePdfUrl ? 'Actualizar PDF' : 'Generar Recibo PDF'}
              </button>
            )}
          </div>
        </div>

        {/* FIRMA DIGITAL DEL CLIENTE (EN PANTALLA, QR OTRO DISPOSITIVO O PANTALLA MOSTRADOR) */}
        <ClientSignatureSection order={order} onSigned={onRefresh} />

        {/* MODO SOLO LECTURA: ORDEN YA CERRADA */}
        {isOrderClosed ? (
          <div className="space-y-4">
            <div className="py-5 text-center space-y-1 border-b border-[#1E293B]/60">
              <CheckCircle size={32} className="text-emerald-400 mx-auto" />
              <h4 className="font-extrabold text-white text-sm">
                {order.isAbandoned ? 'Equipo Absorbido por Abandono' : 'Equipo Entregado y Liquidado'}
              </h4>
              <p className="text-[11px] text-[#94A3B8]">
                Orden en modo solo lectura para auditoría contable y garantía.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#080B11] border border-[#1E293B]">
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">Fecha / Hora Cierre</span>
                <span className="font-mono font-bold text-white mt-0.5 block">
                  {order.deliveredAt
                    ? new Date(order.deliveredAt).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })
                    : order.abandonedAt
                    ? new Date(order.abandonedAt).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })
                    : 'No registrada'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#080B11] border border-[#1E293B]">
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">Responsable Cierre</span>
                <span className="font-mono font-bold text-emerald-300 mt-0.5 block">
                  {order.deliveredByName ? `@${order.deliveredByName}` : 'No registrado'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#080B11] border border-[#1E293B]">
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">
                  {Number(order.warrantyRefundAmount || 0) > 0
                    ? 'Reembolso Garantía'
                    : Number(order.depositRefunded || 0) > 0
                    ? 'Seña Devuelta'
                    : order.isAbandoned
                    ? 'Precio Activo Abandono'
                    : 'Garantía Vigente'}
                </span>
                {Number(order.warrantyRefundAmount || 0) > 0 ? (
                  <span className="font-mono font-bold text-rose-400 mt-0.5 block">
                    {formatMoney(order.warrantyRefundAmount)} ({order.warrantyRefundMethod === 'QR' ? 'QR' : 'Ef.'})
                  </span>
                ) : Number(order.depositRefunded || 0) > 0 ? (
                  <span className="font-mono font-bold text-rose-400 mt-0.5 block">
                    {formatMoney(order.depositRefunded)} ({order.depositRefundMethod === 'QR' ? 'QR' : 'Ef.'})
                  </span>
                ) : order.isAbandoned ? (
                  <span className="font-mono font-bold text-purple-300 mt-0.5 block">
                    {order.abandonmentSalePrice != null ? formatMoney(order.abandonmentSalePrice) : 'Sin precio'}
                  </span>
                ) : (
                  <span className="font-bold text-cyan-300 mt-0.5 block">
                    {order.warrantyDisplay || 'Estándar'}{' '}
                    {order.warrantyExpiresAt ? `(hasta ${order.warrantyExpiresAt})` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* MODO ACTIVO */
          <div className="space-y-4">
            {unpaidExternalParts.length > 0 && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-amber-200 flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0 text-amber-400" />
                <span>
                  <strong>Aviso de Deuda a Caseta:</strong> Hay {unpaidExternalParts.length} pieza(s) sin pagar ({formatMoney(unpaidExternalTotal)}). Puedes entregar normalmente; seguirá en <strong>Deudas & Casetas</strong>.
                </span>
              </div>
            )}

            {!isCajaOpen && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-300 flex items-center gap-2">
                <Lock size={15} className="shrink-0" />
                <span>
                  Caja Diaria Cerrada: Abre la caja antes de cobrar saldos o devolver señas.
                </span>
              </div>
            )}

            {/* Toggle Cobro vs Devolución + Botón Añadir Producto/Accesorio al Ticket */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-[#080B11] border border-[#1E293B]">
                <button
                  type="button"
                  onClick={() => setSubMode('PAY')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    subMode === 'PAY'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <CheckCircle size={13} /> Cobro y Entrega
                </button>
                <button
                  type="button"
                  onClick={() => setSubMode('REFUND')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    subMode === 'REFUND'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/35'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <XCircle size={13} /> Devolver Equipo y Seña
                </button>
              </div>

              {subMode === 'PAY' && (
                <button
                  type="button"
                  onClick={onOpenQuickAccessory}
                  className="px-3.5 py-2 rounded-xl bg-[#00E5FF]/15 hover:bg-[#00E5FF]/25 border border-[#00E5FF]/40 text-[#00E5FF] font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ShoppingCart size={14} /> + Añadir Accesorio / Producto
                </button>
              )}
            </div>

            {subMode === 'PAY' ? (
              <div className="space-y-4">
                {/* Accesorios / Extras añadidos al ticket (si existen) */}
                {extraAccessories.length > 0 && (
                  <div className="pb-3.5 border-b border-[#1E293B]/60 space-y-1.5">
                    <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                      Accesorios / Productos añadidos al Ticket (salen en el Recibo PDF)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {extraAccessories.map((acc: any) => (
                        <span
                          key={acc.id}
                          className="px-2.5 py-1 rounded-lg bg-[#00E5FF]/10 border border-[#00E5FF]/35 text-cyan-200 text-[11px] font-semibold inline-flex items-center gap-2"
                        >
                          <span>{acc.name}</span>
                          <strong className="font-mono text-[#00E5FF]">{formatMoney(acc.price)}</strong>
                          <button
                            type="button"
                            disabled={removingPart}
                            onClick={() => onRemovePart(acc)}
                            className="text-slate-400 hover:text-rose-400 cursor-pointer"
                            title="Quitar accesorio"
                          >
                            <Trash2 size={11} />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* MÉTODO DE COBRO (DESELECCIONADO EN PRIMERA VISTA) */}
                {pendingBalance > 0 ? (
                  <div className="pb-4 border-b border-[#1E293B]/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-[#94A3B8] text-[11px] uppercase tracking-wider">
                        Método de Cobro del Saldo ({formatMoney(pendingBalance)}) *
                      </label>
                      {paymentChannel === null && (
                        <span className="text-[10px] text-amber-300 font-bold">
                          Selecciona una opción
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectPaymentChannel('EFECTIVO')}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition cursor-pointer ${
                          paymentChannel === 'EFECTIVO'
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-md shadow-emerald-500/10'
                            : 'bg-[#080B11] border-[#1E293B] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        💵 Efectivo
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectPaymentChannel('QR')}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition cursor-pointer ${
                          paymentChannel === 'QR'
                            ? 'bg-cyan-500/20 border-[#00E5FF] text-[#00E5FF] shadow-md shadow-cyan-500/10'
                            : 'bg-[#080B11] border-[#1E293B] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        📱 QR / Banco
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectPaymentChannel('AMBOS')}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition cursor-pointer ${
                          paymentChannel === 'AMBOS'
                            ? 'bg-blue-500/20 border-blue-400 text-blue-300 shadow-md shadow-blue-500/10'
                            : 'bg-[#080B11] border-[#1E293B] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        💵+📱 Ambos
                      </button>
                    </div>

                    {paymentChannel === null ? (
                      <p className="text-[11px] text-[#64748B] bg-[#080B11] border border-dashed border-[#1E293B] rounded-xl px-3 py-2.5 text-center">
                        Elige si el cliente paga en <strong>Efectivo</strong>, por <strong>QR / Banco</strong> o <strong>Ambos</strong> para ingresar el monto.
                      </p>
                    ) : (
                      <div className="space-y-3 pt-1">
                        <div className={`grid gap-3 ${paymentChannel === 'AMBOS' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                          {(paymentChannel === 'EFECTIVO' || paymentChannel === 'AMBOS') && (
                            <div>
                              <label className="block font-bold text-[#94A3B8] text-[11px] mb-1">
                                {hasChange ? 'Efectivo Recibido (Bs.)' : 'Monto Efectivo (Bs.)'}
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={finalCash}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) =>
                                  setFinalCash(e.target.value === '' ? '' : parseFloat(e.target.value))
                                }
                                className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-emerald-400 rounded-xl text-white font-mono font-bold outline-none"
                                placeholder="0.00"
                              />
                            </div>
                          )}

                          {(paymentChannel === 'QR' || paymentChannel === 'AMBOS') && (
                            <div>
                              <label className="block font-bold text-[#94A3B8] text-[11px] mb-1">
                                {hasChange ? 'QR / Banco Recibido (Bs.)' : 'Monto QR / Banco (Bs.)'}
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={finalQr}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) =>
                                  setFinalQr(e.target.value === '' ? '' : parseFloat(e.target.value))
                                }
                                className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono font-bold outline-none"
                                placeholder="0.00"
                              />
                            </div>
                          )}
                        </div>

                        {/* Switch Dar Cambio / Vuelto (disponible en Efectivo o Ambos) */}
                        {(paymentChannel === 'EFECTIVO' || paymentChannel === 'AMBOS') && (
                          <div className="pt-2 space-y-2.5">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="font-bold text-white">Dar Cambio / Vuelto al Cliente</p>
                                <p className="text-[11px] text-[#64748B]">
                                  Actívalo si paga con billete mayor y entregas cambio en Efectivo o por QR.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = !hasChange;
                                  setHasChange(next);
                                  if (!next) {
                                    if (paymentChannel === 'EFECTIVO') {
                                      setFinalCash(pendingBalance);
                                      setFinalQr(0);
                                    }
                                    setChangeMethod('EFECTIVO');
                                  }
                                }}
                                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                  hasChange ? 'bg-[#00E5FF]' : 'bg-[#334155]'
                                }`}
                              >
                                <span
                                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                    hasChange ? 'translate-x-6' : 'translate-x-1'
                                  }`}
                                />
                              </button>
                            </div>

                            {hasChange && (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#080B11] border border-cyan-500/30">
                                  <span className="text-[#94A3B8]">
                                    Recibido: {formatMoney(totalHandedByClient)} • Saldo: {formatMoney(pendingBalance)}
                                  </span>
                                  <span className="font-mono font-extrabold text-[#00E5FF] text-sm">
                                    Cambio: {formatMoney(computedChange)}
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setChangeMethod('EFECTIVO')}
                                    className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                      changeMethod === 'EFECTIVO'
                                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                        : 'bg-[#080B11] text-slate-400 border-[#1E293B]'
                                    }`}
                                  >
                                    💵 Cambio en Efectivo
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setChangeMethod('QR')}
                                    className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                      changeMethod === 'QR'
                                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                                        : 'bg-[#080B11] text-slate-400 border-[#1E293B]'
                                    }`}
                                  >
                                    📱 Cambio por QR / Banco
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-semibold">
                    {order.isWarrantyClaim && Number(order.estimatedTotal || 0) === 0
                      ? '✓ Garantía cubierta al 100% (Bs. 0.00). Puedes confirmar la entrega directamente sin cobro.'
                      : '✓ Saldo cubierto al 100% con el adelanto inicial. Puedes entregar directamente.'}
                  </div>
                )}

                {/* Garantía Otorgada */}
                <div>
                  <label className="block font-bold text-[#94A3B8] text-[11px] mb-1.5">
                    Garantía Otorgada
                  </label>
                  <select
                    value={warrantyChoice}
                    onChange={(e) => setWarrantyChoice(e.target.value)}
                    className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white outline-none"
                  >
                    <option value="3_SEMANAS">3 Semanas (Estándar)</option>
                    <option value="2_SEMANAS">2 Semanas</option>
                    <option value="1_MES">1 Mes</option>
                    <option value="3_MESES">3 Meses (OLED / Original)</option>
                    <option value="SIN_GARANTIA">Sin Garantía</option>
                    <option value="PERSONALIZADO">Personalizada</option>
                  </select>
                  {warrantyChoice === 'PERSONALIZADO' && (
                    <input
                      type="text"
                      value={warrantyNotes}
                      onChange={(e) => setWarrantyNotes(e.target.value)}
                      placeholder="Especificar plazo o condición..."
                      className="w-full mt-2 px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white outline-none"
                    />
                  )}
                </div>
              </div>
            ) : (
              /* SUB-MODO DEVOLUCIÓN DE SEÑA */
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-[#94A3B8] text-[11px] mb-1.5">
                      Monto de Seña a Reintegrar (Bs.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={refundCash}
                      onChange={(e) => setRefundCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-rose-400 rounded-xl text-white font-mono font-bold outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] text-[11px] mb-1.5">
                      Canal de Devolución
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setRefundMethod('EFECTIVO')}
                        className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          refundMethod === 'EFECTIVO'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-[#080B11] text-slate-400 border-[#1E293B]'
                        }`}
                      >
                        💵 Efectivo
                      </button>
                      <button
                        type="button"
                        onClick={() => setRefundMethod('QR')}
                        className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          refundMethod === 'QR'
                            ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                            : 'bg-[#080B11] text-slate-400 border-[#1E293B]'
                        }`}
                      >
                        📱 QR / Banco
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#94A3B8] text-[11px] mb-1.5">
                    Motivo de la Devolución
                  </label>
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Ej. Placa en corto sin repuesto, cliente rechazó presupuesto..."
                    className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-rose-400 rounded-xl text-white outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Fijo de Entrega */}
      <div className="px-4 sm:px-5 py-3 bg-[#131926] border-t border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
        {isOrderClosed ? (
          <>
            <span className="text-[11px] text-[#64748B] hidden sm:inline">Ciclo de taller finalizado.</span>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#0D121F] border border-[#1E293B] text-white font-bold text-xs cursor-pointer"
            >
              Cerrar
            </button>
          </>
        ) : subMode === 'PAY' ? (
          <>
            <span className="text-[11px] text-[#64748B] hidden sm:inline">
              {needsPaymentMethodSelection
                ? 'Selecciona Efectivo, QR o Ambos para habilitar el cobro.'
                : 'Se registrará tu usuario como responsable y se generará el Recibo PDF.'}
            </span>
            <button
              type="button"
              disabled={needsPaymentMethodSelection}
              onClick={() => onDeliver(true)}
              className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 rounded-xl bg-emerald-500 hover:brightness-110 text-[#04130D] font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-lg shadow-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <CheckCircle size={15} /> Confirmar Cobro y Entregar Equipo
            </button>
          </>
        ) : (
          <>
            <span className="text-[11px] text-[#64748B] hidden sm:inline">
              El equipo pasará a Entregado sin Reparar.
            </span>
            <button
              type="button"
              onClick={onRefund}
              className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              <XCircle size={15} /> Devolver Dispositivo y Reintegrar Seña
            </button>
          </>
        )}
      </div>
    </div>
  );
};
