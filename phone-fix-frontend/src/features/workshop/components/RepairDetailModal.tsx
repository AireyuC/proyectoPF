import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import {
  AlertTriangle,
  CheckCircle2,
  X
} from 'lucide-react';
import { WhatsAppActionButton } from '../../../components/common/WhatsAppActionButton';
import { AddLineItemModal } from './AddLineItemModal';
import { QuickAccessoryModal } from './QuickAccessoryModal';
import { OrderReferenceSidebar } from './OrderReferenceSidebar';
import { DiagnosticStagePanel } from './DiagnosticStagePanel';
import { WarrantyDiagnosisPanel } from './WarrantyDiagnosisPanel';
import { PartsStagePanel } from './PartsStagePanel';
import { DeliveryStagePanel, type DeliveryPaymentChannel } from './DeliveryStagePanel';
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
import { formatMoney } from '../../../utils/format';
import { Can } from '../../../components/auth/Can';
import { useNotification } from '../../../components/common/NotificationProvider';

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
  const { notify, confirm } = useNotification();
  const isReparacionPhase = order?.status === 'EN_PROCESO';
  const isRetiroPhase = ['REPARADO_ESPERA', 'NO_REPARABLE_ESPERA', 'RECHAZADO_ESPERA'].includes(order?.status);
  const isOrderClosed = ['ENTREGADO_REPARADO', 'ENTREGADO_SIN_REPARAR', 'DECLARADO_ABANDONO'].includes(order?.status);
  const showDeliveryTab = isRetiroPhase || isOrderClosed;

  const [activeTab, setActiveTab] = useState<'GENERAL' | 'REPUESTOS' | 'ENTREGA'>('GENERAL');
  const [isAddPartOpen, setIsAddPartOpen] = useState(false);
  const [isQuickAccessoryOpen, setIsQuickAccessoryOpen] = useState(false);
  const [isAbandonModalOpen, setIsAbandonModalOpen] = useState(false);
  const [abandonMode, setAbandonMode] = useState<'SALE' | 'PERSONAL'>('SALE');
  const [abandonPrice, setAbandonPrice] = useState<number | ''>('');
  const [abandonAddToInventory, setAbandonAddToInventory] = useState(false);
  const [inlineToast, setInlineToast] = useState<string | null>(null);

  // Estados de Diagnóstico & Cotización
  const [techNotes, setTechNotes] = useState('');
  const [authorizedWork, setAuthorizedWork] = useState('');
  const [techObs, setTechObs] = useState('');
  const [accessoriesNotes, setAccessoriesNotes] = useState('');
  const [deliveryPromiseDate, setDeliveryPromiseDate] = useState('');
  const [quoteAmount, setQuoteAmount] = useState<number | ''>('');

  // Refs para proteger el formulario ante refrescos de repuestos
  const lastTicketRef = useRef<string | null>(null);
  const wasOpenRef = useRef<boolean>(false);
  const lastSyncedRemainingRef = useRef<number | null>(null);
  const lastSyncedEstimatedRef = useRef<number | null>(null);

  // Estados de Liquidación / Entrega y Cambio (método de cobro deseleccionado en primera vista)
  const [paymentChannel, setPaymentChannel] = useState<DeliveryPaymentChannel>(null);
  const [finalCash, setFinalCash] = useState<number | ''>('');
  const [finalQr, setFinalQr] = useState<number | ''>('');
  const [hasChange, setHasChange] = useState(false);
  const [changeMethod, setChangeMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  const [warrantyChoice, setWarrantyChoice] = useState('3_SEMANAS');
  const [warrantyNotes, setWarrantyNotes] = useState('');

  // Estados de Devolución de Seña
  const [refundCash, setRefundCash] = useState<number | ''>('');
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

      setPaymentChannel(null);
      setFinalCash(0);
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
        if (paymentChannel === 'EFECTIVO') {
          setFinalCash(nextRem);
          setFinalQr(0);
        } else if (paymentChannel === 'QR') {
          setFinalCash(0);
          setFinalQr(nextRem);
        } else if (paymentChannel === 'AMBOS') {
          setFinalCash(nextRem);
          setFinalQr(0);
        }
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
      notify(err.message || 'No se pudieron guardar los cambios.', 'error');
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
      notify(err.message || 'No se pudo cambiar a Espera de Autorización.', 'error');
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
      notify(err.message || 'No se pudo enviar a Reparación.', 'error');
    }
  };

  const handleRejectQuote = async () => {
    if (isOrderClosed) return;
    const okReject = await confirm({
      title: 'Rechazar presupuesto',
      message: `¿Marcar el ticket #${order.ticketNumber} como Presupuesto Rechazado / Sin Solución para retiro?`,
      confirmLabel: 'Sí, marcar para retiro',
      variant: 'danger',
    });
    if (!okReject) {
      return;
    }
    try {
      await runQuoteUpdate('RECHAZADO_ESPERA');
      onRefresh?.();
      onStatusChanged?.('RECHAZADO_ESPERA', `#${order.ticketNumber} pasó a Listos para Retiro (Rechazado).`);
      onClose();
    } catch (err: any) {
      notify(err.message || 'No se pudo actualizar el estado.', 'error');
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
      notify(err.message || 'No se pudo marcar como Listo para Retiro.', 'error');
    }
  };

  const handleMarkUnrepairable = async () => {
    if (isOrderClosed) return;
    const okUnrep = await confirm({
      title: 'Marcar sin solución',
      message: `¿Marcar #${order.ticketNumber} como Sin Solución y pasar a Listos para Retiro?`,
      confirmLabel: 'Confirmar',
      variant: 'danger',
    });
    if (!okUnrep) return;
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
      notify(err.message || 'No se pudo actualizar el estado.', 'error');
    }
  };

  const handleRemovePart = async (part: any) => {
    if (isOrderClosed) return;
    const extraMsg = part.addsToTotal && Number(part.price || 0) > 0
      ? ` También se restará ${formatMoney(part.price)} del total a cobrar al cliente.`
      : '';
    const okDelPart = await confirm({
      title: 'Eliminar repuesto / gasto',
      message: `¿Eliminar "${part.name}" de esta orden?${extraMsg}`,
      confirmLabel: 'Sí, eliminar',
      variant: 'danger',
    });
    if (!okDelPart) return;
    try {
      await removePartMutation({ variables: { partId: Number(part.id) } });
      onRefresh?.();
      flashToast(`Pieza "${part.name}" eliminada.`);
    } catch (err: any) {
      notify(err.message || 'No se pudo eliminar el repuesto.', 'error');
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
      notify(err.message || 'No se pudo generar el Recibo PDF.', 'error');
    }
  };

  const handleSelectPaymentChannel = (ch: 'EFECTIVO' | 'QR' | 'AMBOS') => {
    setPaymentChannel(ch);
    setHasChange(false);
    setChangeMethod('EFECTIVO');
    if (ch === 'EFECTIVO') {
      setFinalCash(pendingBalance);
      setFinalQr(0);
    } else if (ch === 'QR') {
      setFinalCash(0);
      setFinalQr(pendingBalance);
    } else {
      setFinalCash(pendingBalance);
      setFinalQr(0);
    }
  };

  const handleDeliver = async (isFixed: boolean) => {
    if (isFixed && pendingBalance > 0 && paymentChannel === null) {
      notify('Selecciona el método de cobro (Efectivo, QR o Ambos) antes de confirmar la entrega.', 'warning');
      return;
    }
    const finalAmount = Number(finalCash || 0) + Number(finalQr || 0);
    if ((finalAmount > 0 || computedChange > 0) && !isCajaOpen) {
      notify('Operación bloqueada: La caja diaria se encuentra CERRADA. Abre la caja antes de cobrar o dar cambio.', 'error');
      return;
    }
    if (isFixed && !hasChange && finalAmount > pendingBalance + 0.01) {
      notify(
        `El monto recibido (${formatMoney(finalAmount)}) es mayor al saldo pendiente (${formatMoney(pendingBalance)}). Activa "Dar Cambio / Vuelto" para entregar ${formatMoney(finalAmount - pendingBalance)} en Efectivo o QR.`,
        'warning'
      );
      return;
    }
    if (isFixed && hasChange && finalAmount < pendingBalance - 0.01) {
      notify(
        `Con cambio activo, el monto entregado (${formatMoney(finalAmount)}) no cubre el saldo pendiente (${formatMoney(pendingBalance)}).`,
        'warning'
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
      notify(err.message || 'Error al registrar la entrega.', 'error');
    }
  };

  const handleRefund = async () => {
    if (Number(refundCash || 0) > 0 && !isCajaOpen) {
      notify('Operación bloqueada: La caja diaria está CERRADA. Abre la caja antes de devolver señas.', 'error');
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
      notify(err.message || 'Error al procesar la devolución.', 'error');
    }
  };

  const handleOpenAbandonModal = () => {
    setAbandonMode('SALE');
    setAbandonPrice(Number(order.estimatedTotal || 0));
    setAbandonAddToInventory(false);
    setIsAbandonModalOpen(true);
  };

  const handleConfirmAbandon = async () => {
    const finalPrice = abandonMode === 'PERSONAL' ? 0 : Math.max(0, Number(abandonPrice || 0));
    const shouldAddInv = abandonMode === 'SALE' && abandonAddToInventory && finalPrice > 0;
    try {
      await abandonMutation({
        variables: {
          ticketNumber: order.ticketNumber,
          salePrice: finalPrice,
          addToInventory: shouldAddInv,
        },
      });
      setIsAbandonModalOpen(false);
      onRefresh?.();
      onStatusChanged?.(
        'DECLARADO_ABANDONO',
        shouldAddInv
          ? `#${order.ticketNumber} absorbido como activo (${formatMoney(finalPrice)}) y agregado a Inventario.`
          : abandonMode === 'PERSONAL'
          ? `#${order.ticketNumber} absorbido para uso interno del taller.`
          : `#${order.ticketNumber} absorbido como activo (${formatMoney(finalPrice)}).`
      );
      onClose();
    } catch (err: any) {
      notify(err.message || 'No se pudo declarar abandono.', 'error');
    }
  };

  const directWhatsAppMessage = `Hola ${order.clientName}, te escribimos de PhoneFix sobre tu ${order.device?.brand} ${order.device?.model} (Ticket #${order.ticketNumber}). Estado: ${order.statusDisplay}.`;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isAddPartOpen && !isQuickAccessoryOpen && !isAbandonModalOpen) {
            onClose();
          }
        }}
      >
        <div
          className="w-full max-w-6xl h-[100dvh] sm:h-[88dvh] sm:max-h-[820px] bg-[#0D121F] border-0 sm:border border-[#1E293B] rounded-none sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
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
            {order.isWarrantyClaim && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/40 whitespace-nowrap">
                🛡️ Garantía{order.parentTicketNumber ? ` de #${order.parentTicketNumber}` : ''}
              </span>
            )}
            {order.warrantyDiscountApplied && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40 whitespace-nowrap">
                🎁 -50% Desc.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeTab !== 'ENTREGA' && (
              <WhatsAppActionButton
                phonePrimary={order.clientPhone}
                phoneReference={order.clientPhoneReference}
                message={directWhatsAppMessage}
                label={<span className="hidden sm:inline">Avisar estado</span>}
                iconSize={14}
                className="px-2.5 py-1.5 rounded-lg bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/30 text-[#10B981] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                title="Enviar aviso de estado por WhatsApp al cliente"
              />
            )}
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
                onClick={handleOpenAbandonModal}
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
            <div className="px-3 sm:px-5 border-b border-[#1E293B] flex items-center gap-1 shrink-0 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveTab('GENERAL')}
                className={`px-3.5 py-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  activeTab === 'GENERAL'
                    ? 'border-[#00E5FF] text-[#00E5FF]'
                    : 'border-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                {order.isWarrantyClaim ? '1. Diagnóstico y Garantía' : '1. Diagnóstico y Cotización'}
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
              order.isWarrantyClaim && !isOrderClosed ? (
                <WarrantyDiagnosisPanel
                  order={order}
                  isCajaOpen={isCajaOpen}
                  onResolved={(newStatus, message, nextTab) => {
                    onRefresh?.();
                    onStatusChanged?.(newStatus, message);
                    if (nextTab) {
                      setActiveTab(nextTab);
                    } else {
                      flashToast(message);
                    }
                  }}
                  onGoToParts={() => setActiveTab('REPUESTOS')}
                />
              ) : (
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
              )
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
                paymentChannel={paymentChannel}
                onSelectPaymentChannel={handleSelectPaymentChannel}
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
                refundCash={refundCash}
                setRefundCash={setRefundCash}
                refundMethod={refundMethod}
                setRefundMethod={setRefundMethod}
                refundReason={refundReason}
                setRefundReason={setRefundReason}
                generatingInvoice={generatingInvoice}
                removingPart={removingPart}
                onGenerateInvoice={handleGenerateInvoice}
                onOpenQuickAccessory={() => setIsQuickAccessoryOpen(true)}
                onRemovePart={handleRemovePart}
                onDeliver={handleDeliver}
                onRefund={handleRefund}
                onRefresh={onRefresh}
                onClose={onClose}
              />
            )}
          </main>
        </div>
      </div>
      </div>

      {/* Modal Hijo Real (hermano fuera del backdrop para no propagar clics al modal padre) */}
      <AddLineItemModal
        isOpen={isAddPartOpen}
        onClose={() => setIsAddPartOpen(false)}
        ticketNumber={order.ticketNumber}
        budgetCap={agreedBudget}
        currentCost={totalPartsCost}
        defaultAddToTotal={isRetiroPhase}
        isWarrantyOrder={Boolean(order.isWarrantyClaim)}
        onSuccess={onRefresh}
      />

      {/* Mini-Mostrador de Accesorios / Productos sin salir de Listo para Retiro */}
      <QuickAccessoryModal
        isOpen={isQuickAccessoryOpen}
        onClose={() => setIsQuickAccessoryOpen(false)}
        ticketNumber={order.ticketNumber}
        onSuccess={() => {
          onRefresh?.();
          flashToast('Accesorio(s) añadido(s) al ticket. Total y saldo actualizados.');
        }}
      />

      {/* Modal de Absorción por Abandono (> 90 días): Precio editable / Uso personal + Check Inventario */}
      {isAbandonModalOpen && (
        <div
          className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAbandonModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md bg-[#0D121F] border border-purple-500/40 rounded-2xl p-5 space-y-4 shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
              <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                <AlertTriangle size={16} className="text-purple-400" />
                <span>Absorber Equipo #{order.ticketNumber}</span>
              </h4>
              <button
                type="button"
                onClick={() => setIsAbandonModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <p className="text-[#94A3B8]">
              Destino del <strong className="text-white">{order.device?.brand} {order.device?.model}</strong> ({order.daysInWorkshop || 90} días en taller):
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAbandonMode('SALE')}
                className={`py-2.5 px-3 rounded-xl border font-bold transition cursor-pointer ${
                  abandonMode === 'SALE'
                    ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                    : 'bg-[#080B11] border-[#1E293B] text-slate-400 hover:text-white'
                }`}
              >
                💰 Para Venta (Activo)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAbandonMode('PERSONAL');
                  setAbandonAddToInventory(false);
                }}
                className={`py-2.5 px-3 rounded-xl border font-bold transition cursor-pointer ${
                  abandonMode === 'PERSONAL'
                    ? 'bg-cyan-500/20 border-[#00E5FF] text-[#00E5FF]'
                    : 'bg-[#080B11] border-[#1E293B] text-slate-400 hover:text-white'
                }`}
              >
                📱 Uso Personal / Taller
              </button>
            </div>

            {abandonMode === 'SALE' ? (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">
                    Precio de Venta como Activo (Bs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={abandonPrice}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setAbandonPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-purple-400 rounded-xl text-white font-mono font-bold text-sm outline-none"
                  />
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#080B11] border border-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={abandonAddToInventory}
                    onChange={(e) => setAbandonAddToInventory(e.target.checked)}
                    className="accent-[#00E5FF] mt-0.5"
                  />
                  <span className="text-[11px] text-slate-300 leading-snug">
                    <strong className="text-white">También crear este equipo en Inventario</strong> (stock: 1 un.) para poder venderlo directamente en Venta Mostrador.
                  </span>
                </label>
              </div>
            ) : (
              <p className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-cyan-200 text-[11px]">
                Se registrará con precio de venta <strong>Bs. 0.00</strong> (uso personal o repuestos internos del taller) sin ingresarlo al catálogo de venta.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#1E293B]">
              <button
                type="button"
                onClick={() => setIsAbandonModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#131926] border border-[#1E293B] text-slate-300 font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmAbandon}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-rose-600 hover:brightness-110 text-white font-extrabold cursor-pointer"
              >
                Confirmar Absorción
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
