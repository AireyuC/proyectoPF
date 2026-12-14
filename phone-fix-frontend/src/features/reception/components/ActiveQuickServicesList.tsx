import React, { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import {
  Zap,
  CheckCircle2,
  Wrench,
  XCircle,
  X,
  RefreshCw,
} from 'lucide-react';
import {
  GET_REPAIR_ORDERS,
  COMPLETE_QUICK_SERVICE_ORDER,
  DISMISS_QUICK_SERVICE_ORDER,
  GET_CURRENT_CASH_SESSION,
} from '../../../api/graphql';

export interface ActiveQuickOrder {
  id: number;
  ticketNumber: string;
  clientId: number;
  clientName: string;
  clientCi?: string | null;
  clientPhone?: string | null;
  issueDescription: string;
  authorizedWork?: string | null;
  estimatedTotal: number;
  isQuickService: boolean;
  device: {
    brand: string;
    model: string;
  };
  parts?: Array<{
    id: number;
    sourceType: string;
    name: string;
    cost: number;
  }>;
}

interface ActiveQuickServicesListProps {
  onEscalateToNormal: (order: ActiveQuickOrder) => void;
  onNotify?: (msg: string) => void;
}

export const ActiveQuickServicesList: React.FC<ActiveQuickServicesListProps> = ({
  onEscalateToNormal,
  onNotify,
}) => {
  const { data, refetch } = useQuery<any>(GET_REPAIR_ORDERS, {
    variables: { status: 'EN_PROCESO' },
    fetchPolicy: 'cache-and-network',
  });

  const activeQuickOrders: ActiveQuickOrder[] = (data?.repairOrders || []).filter(
    (o: any) => o.isQuickService
  );

  // Modal de cobro rápido
  const [payingOrder, setPayingOrder] = useState<ActiveQuickOrder | null>(null);
  const [payTotal, setPayTotal] = useState<string>('');
  const [payChannel, setPayChannel] = useState<'EFECTIVO' | 'QR' | 'AMBOS' | null>(null);
  const [payCash, setPayCash] = useState<string>('');
  const [payQr, setPayQr] = useState<string>('');
  const [payError, setPayError] = useState('');

  const [completeQuick, { loading: completing }] = useMutation<any>(COMPLETE_QUICK_SERVICE_ORDER, {
    refetchQueries: [
      { query: GET_REPAIR_ORDERS, variables: { status: 'EN_PROCESO' } },
      { query: GET_CURRENT_CASH_SESSION },
    ],
    onCompleted: () => {
      const tk = payingOrder?.ticketNumber || '';
      setPayingOrder(null);
      setPayError('');
      refetch();
      onNotify?.(`✅ Servicio Rápido #${tk} cobrado y entregado.`);
    },
    onError: (err: any) => setPayError(err.message || 'Error al cobrar el servicio rápido.'),
  });

  const [dismissQuick, { loading: dismissing }] = useMutation<any>(DISMISS_QUICK_SERVICE_ORDER, {
    refetchQueries: [{ query: GET_REPAIR_ORDERS, variables: { status: 'EN_PROCESO' } }],
    onCompleted: (res) => {
      refetch();
      onNotify?.(`Ticket #${res?.dismissQuickServiceOrder?.ticketNumber || ''} cerrado sin costo.`);
    },
  });

  const openPayModal = (order: ActiveQuickOrder) => {
    setPayingOrder(order);
    const est = Number(order.estimatedTotal || 0);
    setPayTotal(est > 0 ? String(est) : '');
    setPayChannel(null);
    setPayCash('');
    setPayQr('');
    setPayError('');
  };

  const handleSelectChannel = (ch: 'EFECTIVO' | 'QR' | 'AMBOS') => {
    setPayChannel(ch);
    setPayError('');
    if (ch === 'EFECTIVO') {
      setPayCash(payTotal);
      setPayQr('');
    } else if (ch === 'QR') {
      setPayCash('');
      setPayQr(payTotal);
    } else {
      setPayCash('');
      setPayQr('');
    }
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingOrder) return;
    setPayError('');

    if (!payChannel) {
      setPayError('Selecciona el medio de pago (Efectivo, QR o Ambos).');
      return;
    }

    const totalNum = Number(payTotal || 0);
    const cashNum = payChannel === 'EFECTIVO' ? Number(payCash || totalNum) : payChannel === 'AMBOS' ? Number(payCash || 0) : 0;
    const qrNum = payChannel === 'QR' ? Number(payQr || totalNum) : payChannel === 'AMBOS' ? Number(payQr || 0) : 0;

    if (cashNum + qrNum < totalNum) {
      setPayError(`El monto recibido (Bs. ${(cashNum + qrNum).toFixed(2)}) es menor al total (Bs. ${totalNum.toFixed(2)}).`);
      return;
    }

    completeQuick({
      variables: {
        ticketNumber: payingOrder.ticketNumber,
        totalPrice: totalNum,
        paymentCash: cashNum,
        paymentQr: qrNum,
      },
    });
  };

  const handleDismiss = (order: ActiveQuickOrder) => {
    const hasExternal = (order.parts || []).some((p) => p.sourceType === 'EXTERNAL');
    const msg = hasExternal
      ? `⚠️ El ticket #${order.ticketNumber} tiene una compra en caseta externa asociada. ¿Seguro que deseas cerrarlo sin costo al cliente? (La deuda o pago a caseta permanecerá en Deudas/Caja).`
      : `¿Cerrar el servicio rápido #${order.ticketNumber} (${order.device.brand} ${order.device.model}) como Retirado sin costo (Bs. 0)?`;
    if (!window.confirm(msg)) return;
    dismissQuick({
      variables: {
        ticketNumber: order.ticketNumber,
        reason: 'Retirado sin costo (servicio rápido no concretado)',
      },
    });
  };

  return (
    <>
      <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
            <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
              <Zap size={14} className="text-amber-400" />
              Trabajos Rápidos Abiertos
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-bold">
              {activeQuickOrders.length} {activeQuickOrders.length === 1 ? 'abierto' : 'abiertos'}
            </span>
          </div>
          <span className="text-[11px] text-[#94A3B8]">
            Exclusivo para trabajos rápidos en curso. Al pasar a Diagnóstico, continúan en <strong>Órdenes</strong>.
          </span>
        </div>

        {activeQuickOrders.length === 0 ? (
          <div className="text-center py-6 text-xs text-[#64748B] italic border border-dashed border-[#1E293B] rounded-xl">
            No hay trabajos rápidos abiertos en este momento.
          </div>
        ) : (
          <div className="space-y-2.5">
            {activeQuickOrders.map((order) => (
              <div
                key={order.ticketNumber}
                className="bg-[#131926] border border-[#1E293B] hover:border-amber-500/35 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition"
              >
                <div className="space-y-0.5 text-xs min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-[#00E5FF]">#{order.ticketNumber}</span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold text-[10px]">
                      ⚡ Abierto
                    </span>
                    <strong className="text-white truncate">{order.issueDescription}</strong>
                    <span className="font-mono font-bold text-emerald-400">
                      Bs. {Number(order.estimatedTotal || 0).toFixed(0)}
                    </span>
                  </div>
                  <div className="text-[#94A3B8] truncate">
                    {order.device.brand} {order.device.model} · {order.clientName}
                    {order.clientCi ? ` (CI: ${order.clientCi})` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11px]">
                  <button
                    type="button"
                    onClick={() => openPayModal(order)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 size={13} />
                    Cobrar y Entregar
                  </button>

                  <button
                    type="button"
                    onClick={() => onEscalateToNormal(order)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-[#00E5FF]/40 text-[#00E5FF] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Wrench size={13} />
                    Pasar a Diagnóstico
                  </button>

                  <button
                    type="button"
                    disabled={dismissing}
                    onClick={() => handleDismiss(order)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle size={13} />
                    Sin costo
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL RÁPIDO DE COBRO Y ENTREGA */}
      {payingOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPayingOrder(null);
          }}
        >
          <form
            onSubmit={handleConfirmPayment}
            className="bg-[#0D121F] border border-[#1E293B] rounded-2xl max-w-sm w-full p-5 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div>
                <span className="font-mono font-bold text-[#00E5FF]">#{payingOrder.ticketNumber}</span>
                <h4 className="text-sm font-extrabold text-white">Cobrar y Entregar Servicio Rápido</h4>
              </div>
              <button
                type="button"
                onClick={() => setPayingOrder(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {payError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 font-semibold">
                {payError}
              </div>
            )}

            <div className="bg-[#131926] border border-[#1E293B] rounded-xl p-3 text-slate-300">
              <div className="font-bold text-white">{payingOrder.issueDescription}</div>
              <div className="text-[11px] text-[#94A3B8] mt-0.5">
                {payingOrder.device.brand} {payingOrder.device.model} · {payingOrder.clientName}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Total a cobrar (Bs.) *</label>
              <input
                type="number"
                min="0"
                step="0.5"
                required
                value={payTotal}
                onChange={(e) => {
                  const val = e.target.value;
                  setPayTotal(val);
                  if (payChannel === 'EFECTIVO') setPayCash(val);
                  if (payChannel === 'QR') setPayQr(val);
                }}
                placeholder="0.00"
                className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-emerald-400 rounded-xl text-emerald-400 font-mono font-black text-base placeholder-[#64748B] outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-bold text-[#94A3B8]">Medio de pago *</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['EFECTIVO', '💵 Efectivo'],
                    ['QR', '📱 QR'],
                    ['AMBOS', '💵+📱 Ambos'],
                  ] as const
                ).map(([ch, lbl]) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => handleSelectChannel(ch)}
                    className={`py-2 rounded-xl border font-bold cursor-pointer transition ${
                      payChannel === ch
                        ? ch === 'EFECTIVO'
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                          : ch === 'QR'
                          ? 'bg-blue-500/20 border-blue-400/60 text-blue-300'
                          : 'bg-cyan-500/20 border-cyan-400/60 text-cyan-300'
                        : 'bg-[#080B11] border-[#1E293B] text-slate-400 hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {payChannel === 'AMBOS' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-emerald-300 mb-1">Efectivo (Bs.)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={payCash}
                    onChange={(e) => setPayCash(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-2.5 py-2 bg-[#080B11] border border-[#1E293B] rounded-xl text-white font-mono placeholder-[#64748B] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-blue-300 mb-1">QR / Banco (Bs.)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={payQr}
                    onChange={(e) => setPayQr(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-2.5 py-2 bg-[#080B11] border border-[#1E293B] rounded-xl text-white font-mono placeholder-[#64748B] outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={completing}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {completing ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              <span>{completing ? 'Procesando...' : 'Confirmar Cobro y Entregar'}</span>
            </button>
          </form>
        </div>
      )}
    </>
  );
};
