import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  X
} from 'lucide-react';
import { AddLineItemModal } from './AddLineItemModal';
import { OrderReferenceSidebar } from './OrderReferenceSidebar';
import { DiagnosticStagePanel } from './DiagnosticStagePanel';
import { PartsStagePanel } from './PartsStagePanel';
import { DeliveryStagePanel } from './DeliveryStagePanel';
import {
  UPDATE_REPAIR_STATUS,
  DELIVER_REPAIR_ORDER,
  REFUND_REPAIR_DEPOSIT,
  DECLARE_REPAIR_ABANDONMENT,
  UPDATE_REPAIR_QUOTE,
  GENERATE_REPAIR_INVOICE,
  GET_CURRENT_CASH_SESSION,
  REMOVE_REPAIR_PART
} from '../../../api/graphql';
import { formatMoney, createWhatsAppLink } from '../../../utils/format';
import { Can } from '../../../components/auth/Can';

interface RepairDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: any | null;
  onRefresh?: () => void;
  onStatusChanged?: (newStatus: string, message: string) => void;
}

const getStatusBadgeStyle = (status: string) => {
  switch (status) {
    case 'RECIBIDO':
    case 'DIAGNOSTICO':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
    case 'ESPERA_CLIENTE':
      return 'bg-purple-500/15 text-purple-300 border-purple-500/40';
    case 'EN_PROCESO':
      return 'bg-blue-500/15 text-blue-300 border-blue-500/35';
    case 'REPARADO_ESPERA':
      return 'bg-cyan-500/15 text-[#00E5FF] border-[#00E5FF]/40';
    case 'ENTREGADO_REPARADO':
      return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35';
    case 'NO_REPARABLE_ESPERA':
    case 'RECHAZADO_ESPERA':
    case 'ENTREGADO_SIN_REPARAR':
    case 'DECLARADO_ABANDONO':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
    default:
      return 'bg-slate-800 text-slate-300 border-slate-700';
  }
};

export const RepairDetailModal: React.FC<RepairDetailModalProps> = ({
  isOpen,
  onClose,
  order,
  onRefresh,
  onStatusChanged,
}) => {
  const isReparacionPhase = order?.status === 'EN_PROCESO';
  const isRetiroPhase = ['REPARADO_ESPERA', 'NO_REPARABLE_ESPERA', 'RECHAZADO_ESPERA'].includes(order?.status);
  const isOrderClosed = ['ENTREGADO_REPARADO', 'ENTREGADO_SIN_REPARAR', 'DECLARADO_ABANDONO'].includes(order?.status);
  const showDeliveryTab = isRetiroPhase || isOrderClosed;

  const [activeTab, setActiveTab] = useState<'GENERAL' | 'REPUESTOS' | 'ENTREGA'>('GENERAL');
  const [isAddPartOpen, setIsAddPartOpen] = useState(false);
  const [inlineToast, setInlineToast] = useState<string | null>(null);

  // Estados de Diagnóstico & Cotización
  const [techNotes, setTechNotes] = useState('');
  const [authorizedWork, setAuthorizedWork] = useState('');
  const [techObs, setTechObs] = useState('');
  const [accessoriesNotes, setAccessoriesNotes] = useState('');
  const [deliveryPromiseDate, setDeliveryPromiseDate] = useState('');
  const [quoteAmount, setQuoteAmount] = useState<number | ''>(0);

  // Refs para proteger el formulario ante refrescos de repuestos
  const lastTicketRef = useRef<string | null>(null);
  const wasOpenRef = useRef<boolean>(false);
  const lastSyncedRemainingRef = useRef<number | null>(null);
  const lastSyncedEstimatedRef = useRef<number | null>(null);

  // Estados de Liquidación / Entrega y Cambio
  const [finalCash, setFinalCash] = useState<number | ''>(0);
  const [finalQr, setFinalQr] = useState<number | ''>(0);
  const [hasChange, setHasChange] = useState(false);
  const [changeMethod, setChangeMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  const [warrantyChoice, setWarrantyChoice] = useState('3_SEMANAS');
  const [warrantyNotes, setWarrantyNotes] = useState('');

  // Estados de Devolución de Seña
  const [refundCash, setRefundCash] = useState<number | ''>(0);
  const [refundMethod, setRefundMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  const [refundReason, setRefundReason] = useState('');

  // Sesión de Caja Activa
  const { data: sessionData } = useQuery<any>(GET_CURRENT_CASH_SESSION, {
    fetchPolicy: 'cache-and-network',
  });
  const isCajaOpen = sessionData?.currentCashSession?.status === 'ABIERTA';

  // Mutaciones GraphQL
  const [updateStatusMutation, { loading: updatingStatus }] = useMutation<any>(UPDATE_REPAIR_STATUS);
  const [deliverMutation] = useMutation<any>(DELIVER_REPAIR_ORDER);
  const [refundMutation] = useMutation<any>(REFUND_REPAIR_DEPOSIT);
  const [abandonMutation] = useMutation<any>(DECLARE_REPAIR_ABANDONMENT);
  const [updateQuoteMutation, { loading: updatingQuote }] = useMutation<any>(UPDATE_REPAIR_QUOTE);
  const [generateInvoiceMutation, { loading: generatingInvoice }] = useMutation<any>(GENERATE_REPAIR_INVOICE);
  const [removePartMutation, { loading: removingPart }] = useMutation<any>(REMOVE_REPAIR_PART);

  const flashToast = (msg: string) => {
    setInlineToast(msg);
    setTimeout(() => setInlineToast(null), 2800);
  };

  // Extraer secuencia del patrón si existe
  const patternNumbers = useMemo(() => {
    if (!order?.device?.passcode) return [];
    const text = String(order.device.passcode);
    if (!text.toUpperCase().includes('PATRÓN') && !text.toUpperCase().includes('PATRON')) return [];
    const matches = text.match(/\d+/g);
    return matches ? matches.map(Number) : [];
  }, [order?.device?.passcode]);

  // Inicialización reactiva al abrir un ticket (y sincronización silenciosa al agregar/quitar extras)
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      setInlineToast(null);
      return;
    }

    const isNewOpen = !wasOpenRef.current;
    const isDifferentTicket = lastTicketRef.current !== order?.ticketNumber;

    if (order && (isNewOpen || isDifferentTicket)) {
      wasOpenRef.current = true;
      lastTicketRef.current = order.ticketNumber;
      lastSyncedEstimatedRef.current = Number(order.estimatedTotal || 0);
      lastSyncedRemainingRef.current = Number(order.remainingBalance || 0);

      setTechNotes(order.technicianNotes || '');
      setAuthorizedWork(order.authorizedWork || '');
      setTechObs(order.techObservations || '');
      setAccessoriesNotes(order.accessoriesNotes || '');
      setDeliveryPromiseDate(order.deliveryPromiseDate || '');
      setQuoteAmount(order.estimatedTotal || 0);

      setFinalCash(order.remainingBalance || 0);
      setFinalQr(0);
      setHasChange(false);
      setChangeMethod('EFECTIVO');
      setWarrantyChoice(order.warranty || '3_SEMANAS');
      setWarrantyNotes('');

      const totalPaidDeposit = (order.depositCash || 0) + (order.depositQr || 0);
      setRefundCash(totalPaidDeposit > 0 ? totalPaidDeposit : (order.depositCash || 0));
      setRefundMethod(order.depositQr > 0 && order.depositCash === 0 ? 'QR' : 'EFECTIVO');
      setRefundReason('');

      // Pestaña inicial inteligente según la etapa actual (1 solo clic, sin pantallas intermedias)
      if (['REPARADO_ESPERA', 'NO_REPARABLE_ESPERA', 'RECHAZADO_ESPERA', 'ENTREGADO_REPARADO', 'ENTREGADO_SIN_REPARAR', 'DECLARADO_ABANDONO'].includes(order.status)) {
        setActiveTab('ENTREGA');
      } else if (order.status === 'EN_PROCESO') {
        setActiveTab('REPUESTOS');
      } else {
        setActiveTab('GENERAL');
      }
    } else if (order && wasOpenRef.current && !isDifferentTicket) {
      const nextEst = Number(order.estimatedTotal || 0);
      const nextRem = Number(order.remainingBalance || 0);
      if (lastSyncedEstimatedRef.current !== nextEst) {
        lastSyncedEstimatedRef.current = nextEst;
        setQuoteAmount(nextEst);
      }
      if (lastSyncedRemainingRef.current !== nextRem) {
        lastSyncedRemainingRef.current = nextRem;
        setFinalCash(nextRem);
        setFinalQr(0);
        setHasChange(false);
        setChangeMethod('EFECTIVO');
      }
    }
  }, [isOpen, order]);

  if (!isOpen || !order) return null;

  // Cálculos financieros en vivo
  const agreedBudget = Number(order.estimatedTotal || 0);
  const totalPartsCost = (order.parts || []).reduce((acc: number, p: any) => acc + Number(p.cost || 0), 0);
  const extraAddedToTotal = (order.parts || []).reduce(
    (acc: number, p: any) => acc + (p.addsToTotal ? Number(p.price || 0) : 0),
    0
  );
  const unpaidExternalParts = (order.parts || []).filter(
    (p: any) => p.sourceType === 'EXTERNAL' && !p.isPaid && Number(p.cost || 0) > 0
  );
  const unpaidExternalTotal = unpaidExternalParts.reduce(
    (acc: number, p: any) => acc + Number(p.cost || 0),
    0
  );
  const grossProfit = Number(quoteAmount || 0) - totalPartsCost;
  const isOverBudget = Number(quoteAmount || 0) > 0 && totalPartsCost > Number(quoteAmount || 0);

  const pendingBalance = Number(order.remainingBalance || 0);
  const totalHandedByClient = Number(finalCash || 0) + Number(finalQr || 0);
  const computedChange = hasChange
    ? Math.max(0, Number((totalHandedByClient - pendingBalance).toFixed(2)))
    : 0;

  // Helpers de Mutación
  const runQuoteUpdate = async (newStatus: string) => {
    await updateQuoteMutation({
      variables: {
        ticketNumber: order.ticketNumber,
        estimatedTotal: Number(quoteAmount || 0),
        technicianNotes: techNotes,
        authorizedWork: authorizedWork,
        techObservations: techObs,
        accessoriesNotes: accessoriesNotes,
        deliveryPromiseDate: deliveryPromiseDate || null,
        status: newStatus,
      },
    });
  };

  const handleSaveProgress = async () => {
    if (isOrderClosed) return;
    try {
      await runQuoteUpdate(order.status);
      onRefresh?.();
      flashToast('Cambios guardados correctamente.');
    } catch (err: any) {
      alert(err.message || 'No se pudieron guardar los cambios.');
    }
  };

  const handleSendToWaitingAuth = async () => {
    if (isOrderClosed) return;
    try {
      await runQuoteUpdate('ESPERA_CLIENTE');
      onRefresh?.();
      onStatusChanged?.('ESPERA_CLIENTE', `#${order.ticketNumber} pasó a "Espera Autorización" (${formatMoney(Number(quoteAmount || 0))}).`);
      onClose();
    } catch (err: any) {
      alert(err.message || 'No se pudo cambiar a Espera de Autorización.');
    }
  };

  const handleQuickStartRepair = async () => {
    if (isOrderClosed) return;
    try {
      await runQuoteUpdate('EN_PROCESO');
      onRefresh?.();
      setActiveTab('REPUESTOS');
      flashToast(`#${order.ticketNumber} pasó directo a En Reparación.`);
      onStatusChanged?.('EN_PROCESO', `#${order.ticketNumber} pasó a En Reparación.`);
    } catch (err: any) {
      alert(err.message || 'No se pudo enviar a Reparación.');
    }
  };

  const handleRejectQuote = async () => {
    if (isOrderClosed) return;
    if (!window.confirm(`¿Marcar el ticket #${order.ticketNumber} como Presupuesto Rechazado / Sin Solución para retiro?`)) {
      return;
    }
    try {
      await runQuoteUpdate('RECHAZADO_ESPERA');
      onRefresh?.();
      onStatusChanged?.('RECHAZADO_ESPERA', `#${order.ticketNumber} pasó a Listos para Retiro (Rechazado).`);
      onClose();
    } catch (err: any) {
      alert(err.message || 'No se pudo actualizar el estado.');
    }
  };

  const handleMarkReadyForPickup = async () => {
    if (isOrderClosed) return;
    try {
      await updateStatusMutation({
        variables: {
          ticketNumber: order.ticketNumber,
          status: 'REPARADO_ESPERA',
          technicianNotes: techNotes,
          authorizedWork: authorizedWork,
          techObservations: techObs,
          accessoriesNotes: accessoriesNotes,
        },
      });
      onRefresh?.();
      onStatusChanged?.('REPARADO_ESPERA', `#${order.ticketNumber} marcado como Listo para Retiro.`);
      onClose();
    } catch (err: any) {
      alert(err.message || 'No se pudo marcar como Listo para Retiro.');
    }
  };

  const handleMarkUnrepairable = async () => {
    if (isOrderClosed) return;
    if (!window.confirm(`¿Marcar #${order.ticketNumber} como Sin Solución y pasar a Listos para Retiro?`)) return;
    try {
      await updateStatusMutation({
        variables: {
          ticketNumber: order.ticketNumber,
          status: 'NO_REPARABLE_ESPERA',
          technicianNotes: techNotes,
          authorizedWork: authorizedWork,
          techObservations: techObs,
          accessoriesNotes: accessoriesNotes,
        },
      });
      onRefresh?.();
      onStatusChanged?.('NO_REPARABLE_ESPERA', `#${order.ticketNumber} marcado Sin Solución → Listos para Retiro.`);
      onClose();
    } catch (err: any) {
      alert(err.message || 'No se pudo actualizar el estado.');
    }
  };

  const handleRemovePart = async (part: any) => {
    if (isOrderClosed) return;
    const extraMsg = part.addsToTotal && Number(part.price || 0) > 0
      ? ` También se restará ${formatMoney(part.price)} del total a cobrar al cliente.`
      : '';
    if (!window.confirm(`¿Eliminar "${part.name}" de esta orden?${extraMsg}`)) return;
    try {
      await removePartMutation({ variables: { partId: Number(part.id) } });
      onRefresh?.();
      flashToast(`Pieza "${part.name}" eliminada.`);
    } catch (err: any) {
      alert(err.message || 'No se pudo eliminar el repuesto.');
    }
  };

  const handleGenerateInvoice = async () => {
    try {
      if (!isOrderClosed && accessoriesNotes !== (order.accessoriesNotes || '')) {
        await runQuoteUpdate(order.status);
      }
      await generateInvoiceMutation({ variables: { ticketNumber: order.ticketNumber } });
      onRefresh?.();
      flashToast('Recibo PDF generado.');
    } catch (err: any) {
      alert(err.message || 'No se pudo generar el Recibo PDF.');
    }
  };

  const handleDeliver = async (isFixed: boolean) => {
    const finalAmount = Number(finalCash || 0) + Number(finalQr || 0);
    if ((finalAmount > 0 || computedChange > 0) && !isCajaOpen) {
      alert('Operación bloqueada: La caja diaria se encuentra CERRADA. Abre la caja antes de cobrar o dar cambio.');
      return;
    }
    if (isFixed && !hasChange && finalAmount > pendingBalance + 0.01) {
      alert(
        `El monto recibido (${formatMoney(finalAmount)}) es mayor al saldo pendiente (${formatMoney(pendingBalance)}).\n\nActiva el switch "Dar Cambio / Vuelto" para elegir si entregarás ${formatMoney(finalAmount - pendingBalance)} en Efectivo o por QR.`
      );
      return;
    }
    if (isFixed && hasChange && finalAmount < pendingBalance - 0.01) {
      alert(
        `Con la opción de cambio activa, el monto entregado (${formatMoney(finalAmount)}) no cubre el saldo pendiente (${formatMoney(pendingBalance)}).`
      );
      return;
    }
    try {
      await deliverMutation({
        variables: {
          ticketNumber: order.ticketNumber,
          finalPaymentCash: Number(finalCash || 0),
          finalPaymentQr: Number(finalQr || 0),
          isFixed,
          warranty: isFixed ? warrantyChoice : 'SIN_GARANTIA',
          warrantyCustomNotes: warrantyChoice === 'PERSONALIZADO' ? warrantyNotes : null,
          accessoriesNotes: accessoriesNotes,
          changeAmount: hasChange ? computedChange : 0,
          changeMethod: hasChange ? changeMethod : 'EFECTIVO',
        },
      });
      onRefresh?.();
      onStatusChanged?.('ENTREGADO_REPARADO', `#${order.ticketNumber} entregado y liquidado.`);
      onClose();
    } catch (err: any) {
      alert(err.message || 'Error al registrar la entrega.');
    }
  };

  const handleRefund = async () => {
    if (Number(refundCash || 0) > 0 && !isCajaOpen) {
      alert('Operación bloqueada: La caja diaria está CERRADA. Abre la caja antes de devolver señas.');
      return;
    }
    try {
      await refundMutation({
        variables: {
          ticketNumber: order.ticketNumber,
          refundCash: Number(refundCash || 0),
          refundMethod: refundMethod,
          reason: refundReason,
        },
      });
      onRefresh?.();
      onStatusChanged?.('ENTREGADO_SIN_REPARAR', `#${order.ticketNumber} devuelto al cliente.`);
      onClose();
    } catch (err: any) {
      alert(err.message || 'Error al procesar la devolución.');
    }
  };

  const handleAbandon = async () => {
    if (window.confirm(`¿Confirmas declarar en ABANDONO el equipo #${order.ticketNumber}? Pasará a ser activo para venta libre.`)) {
      await abandonMutation({
        variables: { ticketNumber: order.ticketNumber, salePrice: order.estimatedTotal },
      });
      onRefresh?.();
      onStatusChanged?.('DECLARADO_ABANDONO', `#${order.ticketNumber} declarado en abandono.`);
      onClose();
    }
  };

  const directWhatsAppUrl = createWhatsAppLink(
    order.clientPhone,
    `Hola ${order.clientName}, te escribimos de PhoneFix sobre tu ${order.device?.brand} ${order.device?.model} (Ticket #${order.ticketNumber}). Estado: ${order.statusDisplay}.`
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl h-[92vh] sm:h-[88vh] max-h-[820px] bg-[#0D121F] border border-[#1E293B] rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. CABECERA FIJA DE 1 SOLA LÍNEA (CERO DUPLICACIÓN) */}
        <header className="px-4 sm:px-5 py-3 bg-[#131926] border-b border-[#1E293B] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <span className="font-mono font-extrabold text-[#00E5FF] text-sm shrink-0">
              #{order.ticketNumber}
            </span>
            <span className="text-[#1E293B] hidden sm:inline">|</span>
            <h3 className="font-extrabold text-white text-sm sm:text-base truncate">
              {order.device?.brand} {order.device?.model}
            </h3>
            <span className="text-xs text-[#94A3B8] hidden md:inline truncate">
              · {order.clientName}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${getStatusBadgeStyle(order.status)}`}>
              {order.statusDisplay}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={directWhatsAppUrl}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1.5 rounded-lg bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/30 text-[#10B981] font-bold text-xs flex items-center gap-1.5 transition"
              title="Escribir por WhatsApp al cliente"
            >
              <MessageCircle size={14} />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-[#0D121F] border border-[#1E293B] text-slate-400 hover:text-white hover:border-slate-500 transition cursor-pointer"
              title="Cerrar ventana"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* ALERTA DE ABANDONO (> 90 DÍAS) SI CORRESPONDE */}
        {order.isAbandonmentEligible && !order.isAbandoned && (
          <Can permission="taller.ordenes.declarar_abandono">
            <div className="px-5 py-2.5 bg-purple-950/70 border-b border-purple-500/40 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
              <div className="flex items-center gap-2 text-purple-200">
                <AlertTriangle size={15} className="text-rose-400 shrink-0" />
                <span>
                  <strong>Alerta de Abandono ({order.daysInWorkshop || 90} días en taller):</strong> Superó los 90 días reglamentarios.
                </span>
              </div>
              <button
                type="button"
                onClick={handleAbandon}
                className="px-3 py-1 rounded-lg bg-gradient-to-r from-purple-600 to-rose-600 text-white font-extrabold text-[11px] cursor-pointer"
              >
                Absorber como Activo
              </button>
            </div>
          </Can>
        )}

        {/* TOAST INTERNO NO INTRUSIVO */}
        {inlineToast && (
          <div className="px-5 py-2 bg-emerald-500/15 border-b border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2 shrink-0">
            <CheckCircle2 size={14} />
            <span>{inlineToast}</span>
          </div>
        )}

        {/* 2. CUERPO WORKSPACE EN 2 COLUMNAS (32% REFERENCIA | 68% ACCIÓN) */}
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[330px_1fr] overflow-hidden">
          <OrderReferenceSidebar order={order} patternNumbers={patternNumbers} />

          <main className="flex flex-col flex-1 min-h-0 bg-[#0D121F] overflow-hidden">
            {/* Tabs de línea simples */}
            <div className="px-5 border-b border-[#1E293B] flex items-center gap-1 shrink-0 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('GENERAL')}
                className={`px-3.5 py-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'GENERAL'
                    ? 'border-[#00E5FF] text-[#00E5FF]'
                    : 'border-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                1. Diagnóstico y Cotización
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('REPUESTOS')}
                className={`px-3.5 py-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'REPUESTOS'
                    ? 'border-[#00E5FF] text-[#00E5FF]'
                    : 'border-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                <span>2. Piezas y Gastos ({order.parts?.length || 0})</span>
                {isOverBudget && <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />}
              </button>
              {showDeliveryTab && (
                <button
                  type="button"
                  onClick={() => setActiveTab('ENTREGA')}
                  className={`px-3.5 py-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
                    activeTab === 'ENTREGA'
                      ? 'border-[#00E5FF] text-[#00E5FF]'
                      : 'border-transparent text-[#94A3B8] hover:text-white'
                  }`}
                >
                  3. Entrega y Cobro
                </button>
              )}
            </div>

            {/* Contenido del Tab Activo */}
            {activeTab === 'GENERAL' && (
              <DiagnosticStagePanel
                order={order}
                isOrderClosed={isOrderClosed}
                techNotes={techNotes}
                setTechNotes={setTechNotes}
                authorizedWork={authorizedWork}
                setAuthorizedWork={setAuthorizedWork}
                techObs={techObs}
                setTechObs={setTechObs}
                quoteAmount={quoteAmount}
                setQuoteAmount={setQuoteAmount}
                deliveryPromiseDate={deliveryPromiseDate}
                setDeliveryPromiseDate={setDeliveryPromiseDate}
                updatingQuote={updatingQuote}
                onSaveProgress={handleSaveProgress}
                onSendToWaitingAuth={handleSendToWaitingAuth}
                onQuickStartRepair={handleQuickStartRepair}
                onRejectQuote={handleRejectQuote}
                onGoToParts={() => setActiveTab('REPUESTOS')}
              />
            )}

            {activeTab === 'REPUESTOS' && (
              <PartsStagePanel
                order={order}
                isOrderClosed={isOrderClosed}
                isReparacionPhase={isReparacionPhase}
                isRetiroPhase={isRetiroPhase}
                agreedBudget={agreedBudget}
                totalPartsCost={totalPartsCost}
                grossProfit={grossProfit}
                isOverBudget={isOverBudget}
                unpaidExternalParts={unpaidExternalParts}
                unpaidExternalTotal={unpaidExternalTotal}
                removingPart={removingPart}
                updatingStatus={updatingStatus}
                onOpenAddPart={() => setIsAddPartOpen(true)}
                onRemovePart={handleRemovePart}
                onMarkReadyForPickup={handleMarkReadyForPickup}
                onMarkUnrepairable={handleMarkUnrepairable}
                onGoToDelivery={() => setActiveTab('ENTREGA')}
              />
            )}

            {activeTab === 'ENTREGA' && (
              <DeliveryStagePanel
                order={order}
                isOrderClosed={isOrderClosed}
                isCajaOpen={isCajaOpen}
                extraAddedToTotal={extraAddedToTotal}
                unpaidExternalParts={unpaidExternalParts}
                unpaidExternalTotal={unpaidExternalTotal}
                finalCash={finalCash}
                setFinalCash={setFinalCash}
                finalQr={finalQr}
                setFinalQr={setFinalQr}
                hasChange={hasChange}
                setHasChange={setHasChange}
                changeMethod={changeMethod}
                setChangeMethod={setChangeMethod}
                pendingBalance={pendingBalance}
                totalHandedByClient={totalHandedByClient}
                computedChange={computedChange}
                warrantyChoice={warrantyChoice}
                setWarrantyChoice={setWarrantyChoice}
                warrantyNotes={warrantyNotes}
                setWarrantyNotes={setWarrantyNotes}
                accessoriesNotes={accessoriesNotes}
                setAccessoriesNotes={setAccessoriesNotes}
                refundCash={refundCash}
                setRefundCash={setRefundCash}
                refundMethod={refundMethod}
                setRefundMethod={setRefundMethod}
                refundReason={refundReason}
                setRefundReason={setRefundReason}
                generatingInvoice={generatingInvoice}
                onGenerateInvoice={handleGenerateInvoice}
                onDeliver={handleDeliver}
                onRefund={handleRefund}
                onClose={onClose}
              />
            )}
          </main>
        </div>
      </div>

      {/* Modal Hijo Real: Agregar Repuesto / Explorador de Inventario y Casetas */}
      <AddLineItemModal
        isOpen={isAddPartOpen}
        onClose={() => setIsAddPartOpen(false)}
        ticketNumber={order.ticketNumber}
        budgetCap={agreedBudget}
        currentCost={totalPartsCost}
        defaultAddToTotal={isRetiroPhase}
        onSuccess={onRefresh}
      />
    </div>
  );
};
