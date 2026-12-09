import React, { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { 
  Smartphone, 
  MessageCircle, 
  Plus, 
  CheckCircle, 
  XCircle, 
  FileText, 
  Printer, 
  Check, 
  DollarSign,
  AlertTriangle,
  Lock,
  Wrench,
  ArrowRight,
  Calendar,
  User,
  CheckCircle2,
  ShieldAlert,
  Clock,
  Sparkles,
  Trash2
} from 'lucide-react';
import { Modal } from '../../../components/common/Modal';
import { AddLineItemModal } from './AddLineItemModal';
import { DevicePhotoInspection } from '../../reception/components/DevicePhotoInspection';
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
import { normalizeMediaUrl } from '../../../utils/network';

interface RepairDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: any | null;
  onRefresh?: () => void;
}

export const RepairDetailModal: React.FC<RepairDetailModalProps> = ({
  isOpen,
  onClose,
  order,
  onRefresh
}) => {
  // Determinación de la Fase del Ciclo de Vida
  const isDiagnosticoPhase = ['RECIBIDO', 'DIAGNOSTICO', 'ESPERA_CLIENTE'].includes(order?.status);
  const isReparacionPhase = order?.status === 'EN_PROCESO';
  const isRetiroPhase = ['REPARADO_ESPERA', 'NO_REPARABLE_ESPERA', 'RECHAZADO_ESPERA'].includes(order?.status);
  const isOrderClosed = ['ENTREGADO_REPARADO', 'ENTREGADO_SIN_REPARAR', 'DECLARADO_ABANDONO'].includes(order?.status);

  // Tab activo contextual
  const [activeTab, setActiveTab] = useState<'GENERAL' | 'REPUESTOS' | 'ENTREGA'>('GENERAL');
  const [isAddPartOpen, setIsAddPartOpen] = useState(false);

  // Control de Flujo Fase 1: Diagnóstico / Revisión (Ticket Solo Vista -> Split View)
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [showSentToRepairModal, setShowSentToRepairModal] = useState(false);

  // Estados independientes de diagnóstico y cotización
  const [techNotes, setTechNotes] = useState(order?.technicianNotes || '');
  const [authorizedWork, setAuthorizedWork] = useState(order?.authorizedWork || '');
  const [techObs, setTechObs] = useState(order?.techObservations || '');
  const [accessoriesNotes, setAccessoriesNotes] = useState(order?.accessoriesNotes || '');
  const [deliveryPromiseDate, setDeliveryPromiseDate] = useState(order?.deliveryPromiseDate || '');
  const [quoteAmount, setQuoteAmount] = useState<number | ''>(order?.estimatedTotal || 0);
  const [isModifyingCost, setIsModifyingCost] = useState(order?.estimatedTotal === 0);
  
  // Referencias para evitar reseteos de formulario al refrescar repuestos
  const lastTicketRef = React.useRef<string | null>(null);
  const wasOpenRef = React.useRef<boolean>(false);
  const lastSyncedRemainingRef = React.useRef<number | null>(null);
  const lastSyncedEstimatedRef = React.useRef<number | null>(null);
  
  // Estado de Liquidación / Entrega y Cambio (Efectivo / QR)
  const [finalCash, setFinalCash] = useState<number | ''>(order?.remainingBalance || 0);
  const [finalQr, setFinalQr] = useState<number | ''>(0);
  const [hasChange, setHasChange] = useState(false);
  const [changeMethod, setChangeMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  const [warrantyChoice, setWarrantyChoice] = useState('3_SEMANAS');
  const [warrantyNotes, setWarrantyNotes] = useState('');
  
  // Estado de Devolución de seña
  const [refundCash, setRefundCash] = useState<number | ''>(order?.depositCash || 0);
  const [refundMethod, setRefundMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  const [refundReason, setRefundReason] = useState('');

  // Estado de Caja Diaria
  const { data: sessionData } = useQuery<any>(GET_CURRENT_CASH_SESSION, {
    fetchPolicy: 'cache-and-network'
  });
  const isCajaOpen = sessionData?.currentCashSession && sessionData.currentCashSession.status === 'ABIERTA';

  // Mutaciones
  const [updateStatusMutation] = useMutation<any>(UPDATE_REPAIR_STATUS);
  const [deliverMutation] = useMutation<any>(DELIVER_REPAIR_ORDER);
  const [refundMutation] = useMutation<any>(REFUND_REPAIR_DEPOSIT);
  const [abandonMutation] = useMutation<any>(DECLARE_REPAIR_ABANDONMENT);
  const [updateQuoteMutation, { loading: updatingQuote }] = useMutation<any>(UPDATE_REPAIR_QUOTE);
  const [generateInvoiceMutation, { loading: generatingInvoice }] = useMutation<any>(GENERATE_REPAIR_INVOICE);
  const [removePartMutation, { loading: removingPart }] = useMutation<any>(REMOVE_REPAIR_PART);

  // Fecha mínima para el input de fecha (hoy)
  const todayStr = React.useMemo(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  // Extraer secuencia del patrón si está registrado
  const patternNumbers = React.useMemo(() => {
    if (!order?.device?.passcode) return [];
    const text = String(order.device.passcode);
    if (!text.toUpperCase().includes('PATRÓN') && !text.toUpperCase().includes('PATRON')) return [];
    const matches = text.match(/\d+/g);
    return matches ? matches.map(Number) : [];
  }, [order?.device?.passcode]);

  // Inicialización reactiva según orden y fase (protegiendo el formulario contra refrescos de repuestos)
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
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
      setIsModifyingCost(order.estimatedTotal === 0);
      setFinalCash(order.remainingBalance || 0);
      setFinalQr(0);
      setHasChange(false);
      setChangeMethod('EFECTIVO');
      const totalPaidDeposit = (order.depositCash || 0) + (order.depositQr || 0);
      setRefundCash(totalPaidDeposit > 0 ? totalPaidDeposit : (order.depositCash || 0));
      if (order.depositQr > 0 && order.depositCash === 0) {
        setRefundMethod('QR');
      } else {
        setRefundMethod('EFECTIVO');
      }

      // Siempre iniciar mostrando solo el ticket en primera instancia para diagnóstico al abrir
      setIsDiagnosing(false);

      // Asignar tab predeterminado según la fase activa
      if (['REPARADO_ESPERA', 'NO_REPARABLE_ESPERA', 'RECHAZADO_ESPERA', 'ENTREGADO_REPARADO', 'ENTREGADO_SIN_REPARAR', 'DECLARADO_ABANDONO'].includes(order.status)) {
        setActiveTab('ENTREGA');
      } else if (order.status === 'EN_PROCESO') {
        setActiveTab('REPUESTOS');
      } else {
        setActiveTab('GENERAL');
      }
    } else if (order && wasOpenRef.current && !isDifferentTicket) {
      // Si se agregó o eliminó un accesorio/extra que cambió el total o saldo pendiente con el modal abierto,
      // sincronizar automáticamente el monto en Tab 3 (Liquidación & Recibo)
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

  // Cálculos de Techo Presupuestario y Margen en Vivo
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
  const currentProfit = Number(quoteAmount || 0) - totalPartsCost;
  const grossProfit = currentProfit;
  const isOverBudget = Number(quoteAmount || 0) > 0 && totalPartsCost > Number(quoteAmount || 0);
  const quoteDiff = Number(quoteAmount || 0) - agreedBudget;

  const handleStartDiagnostic = async () => {
    setIsDiagnosing(true);
    if (order.status === 'RECIBIDO') {
      await updateStatusMutation({
        variables: {
          ticketNumber: order.ticketNumber,
          status: 'DIAGNOSTICO',
          technicianNotes: techNotes,
          authorizedWork: authorizedWork,
          techObservations: techObs
        }
      });
      onRefresh?.();
    }
  };

  const handleAcceptAndSendToRepair = async () => {
    if (isOrderClosed) return;
    await updateQuoteMutation({
      variables: {
        ticketNumber: order.ticketNumber,
        estimatedTotal: Number(quoteAmount || 0),
        technicianNotes: techNotes,
        authorizedWork: authorizedWork,
        techObservations: techObs,
        accessoriesNotes: accessoriesNotes,
        deliveryPromiseDate: deliveryPromiseDate || null,
        status: 'EN_PROCESO'
      }
    });
    setShowSentToRepairModal(true);
  };

  const handleSaveNotes = async () => {
    if (isOrderClosed) return;
    await updateQuoteMutation({
      variables: {
        ticketNumber: order.ticketNumber,
        estimatedTotal: Number(quoteAmount || 0),
        technicianNotes: techNotes,
        authorizedWork: authorizedWork,
        techObservations: techObs,
        accessoriesNotes: accessoriesNotes,
        deliveryPromiseDate: deliveryPromiseDate || null,
        status: order.status
      }
    });
    onRefresh?.();
  };

  const handleUpdateQuote = async (newStatus?: string) => {
    if (isOrderClosed) return;
    await updateQuoteMutation({
      variables: {
        ticketNumber: order.ticketNumber,
        estimatedTotal: Number(quoteAmount || 0),
        technicianNotes: techNotes,
        authorizedWork: authorizedWork,
        techObservations: techObs,
        accessoriesNotes: accessoriesNotes,
        deliveryPromiseDate: deliveryPromiseDate || null,
        status: newStatus || order.status
      }
    });
    onRefresh?.();
    onClose(); // Cierra automáticamente al decidir estado
  };

  const handleGenerateInvoice = async () => {
    if (!isOrderClosed && accessoriesNotes !== (order.accessoriesNotes || '')) {
      await updateQuoteMutation({
        variables: {
          ticketNumber: order.ticketNumber,
          estimatedTotal: Number(quoteAmount || order.estimatedTotal || 0),
          technicianNotes: techNotes,
          authorizedWork: authorizedWork,
          techObservations: techObs,
          accessoriesNotes: accessoriesNotes,
          deliveryPromiseDate: deliveryPromiseDate || null,
          status: order.status
        }
      });
    }
    await generateInvoiceMutation({
      variables: {
        ticketNumber: order.ticketNumber
      }
    });
    onRefresh?.();
  };

  const handleRemovePart = async (part: any) => {
    if (isOrderClosed) return;
    const extraMsg = part.addsToTotal && Number(part.price || 0) > 0
      ? ` También se restará ${formatMoney(part.price)} del total a cobrar al cliente.`
      : '';
    if (!window.confirm(`¿Eliminar "${part.name}" de esta orden?${extraMsg} Si era de almacén con stock controlado, se restaurará la unidad automáticamente.`)) {
      return;
    }
    try {
      await removePartMutation({
        variables: { partId: Number(part.id) }
      });
      onRefresh?.();
    } catch (err: any) {
      alert(err.message || 'No se pudo eliminar el repuesto.');
    }
  };

  // Cálculos de Liquidación y Cambio al Cliente
  const pendingBalance = Number(order.remainingBalance || 0);
  const totalHandedByClient = Number(finalCash || 0) + Number(finalQr || 0);
  const computedChange = hasChange
    ? Math.max(0, Number((totalHandedByClient - pendingBalance).toFixed(2)))
    : 0;

  const handleDeliver = async (isFixed: boolean) => {
    const finalAmount = Number(finalCash || 0) + Number(finalQr || 0);
    if ((finalAmount > 0 || computedChange > 0) && !isCajaOpen) {
      alert('Operación bloqueada: La caja diaria se encuentra CERRADA. Debe realizar la Apertura de Caja antes de cobrar el saldo o entregar cambio.');
      return;
    }

    if (isFixed && !hasChange && finalAmount > pendingBalance + 0.01) {
      alert(
        `El monto recibido (${formatMoney(finalAmount)}) es mayor al saldo pendiente (${formatMoney(pendingBalance)}).\n\nActiva el switch "Dar Cambio / Vuelto" para elegir si entregarás los ${formatMoney(finalAmount - pendingBalance)} de cambio en Efectivo o por QR.`
      );
      return;
    }

    if (isFixed && hasChange && finalAmount < pendingBalance - 0.01) {
      alert(
        `Con la opción de cambio activa, el monto entregado por el cliente (${formatMoney(finalAmount)}) no cubre el saldo pendiente (${formatMoney(pendingBalance)}).`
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
          changeMethod: hasChange ? changeMethod : 'EFECTIVO'
        }
      });
      onRefresh?.();
      onClose();
    } catch (err: any) {
      alert(err.message || 'Error al registrar la entrega.');
    }
  };

  const handleRefund = async () => {
    if (Number(refundCash || 0) > 0 && !isCajaOpen) {
      alert('Operación bloqueada: La caja diaria se encuentra CERRADA. Debe realizar la Apertura de Caja antes de devolver señas.');
      return;
    }

    try {
      await refundMutation({
        variables: {
          ticketNumber: order.ticketNumber,
          refundCash: Number(refundCash || 0),
          refundMethod: refundMethod,
          reason: refundReason
        }
      });
      onRefresh?.();
      onClose();
    } catch (err: any) {
      alert(err.message || 'Error al procesar la devolución.');
    }
  };

  const handleAbandon = async () => {
    if (confirm(`¿Confirmas declarar en ABANDONO el equipo ticket #${order.ticketNumber}? Pasará a ser activo de la empresa para venta libre.`)) {
      await abandonMutation({
        variables: {
          ticketNumber: order.ticketNumber,
          salePrice: order.estimatedTotal
        }
      });
      onRefresh?.();
      onClose();
    }
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title={`Orden #${order.ticketNumber} • ${order.device?.brand} ${order.device?.model}`}
      maxWidth={isDiagnosticoPhase && isDiagnosing ? "max-w-7xl" : isDiagnosticoPhase ? "max-w-3xl" : "max-w-5xl"}
    >
      <div className="space-y-6">
        
        {/* BANNER DE ABANDONO SI LLEVA >= 90 DÍAS */}
        {order.isAbandonmentEligible && !order.isAbandoned && (
          <Can permission="taller.ordenes.declarar_abandono">
            <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-950/90 via-red-950/90 to-purple-950/90 border-2 border-purple-500 shadow-2xl shadow-purple-600/30 flex flex-col sm:flex-row items-center justify-between gap-4 animate-fade-in">
              <div className="flex items-center gap-3">
                <span className="w-3.5 h-3.5 rounded-full bg-red-500 animate-ping shrink-0" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-red-500/20 text-red-300 text-[10px] font-black uppercase tracking-wider border border-red-500/30">
                      Alerta de Abandono
                    </span>
                    <h4 className="text-sm font-black text-white">
                      Equipo con {order.daysInWorkshop || 90} Días en Taller (Excede 3 Meses)
                    </h4>
                  </div>
                  <p className="text-xs text-purple-200/80 mt-1">
                    Superó los 90 días reglamentarios sin ser retirado. El Administrador puede absorberlo como activo para venta libre.
                  </p>
                </div>
              </div>
              <button
                onClick={handleAbandon}
                className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-purple-600 to-red-600 hover:from-purple-500 hover:to-red-500 text-white font-black text-xs tracking-wider uppercase rounded-xl shadow-xl shadow-purple-600/40 transition active:scale-95 shrink-0 cursor-pointer"
              >
                Absorber como Activo
              </button>
            </div>
          </Can>
        )}

        {/* ALERTA DE INMUTABILIDAD SI LA ORDEN YA FUE ENTREGADA / CERRADA */}
        {isOrderClosed && (
          <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-700/80 text-slate-300 text-xs flex items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-2.5">
              <Lock size={18} className="text-amber-400 shrink-0" />
              <div>
                <h4 className="font-bold text-white text-xs">
                  Orden Finalizada y Cerrada ({order.statusDisplay})
                </h4>
                <p className="text-[11px] text-slate-400">
                  Esta orden se encuentra en modo estrictamente de SOLO LECTURA para garantizar la inmutabilidad contable y auditoría.
                </p>
              </div>
            </div>
            {order.invoicePdfUrl && (
              <a
                href={normalizeMediaUrl(order.invoicePdfUrl)}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 rounded-xl font-bold text-xs flex items-center gap-1.5 shrink-0 transition"
              >
                <Printer size={13} /> Ver Recibo PDF
              </a>
            )}
          </div>
        )}

        {/* Header Superior y Pestañas de Navegación (Solo para Fases 2 y 3: Reparación / Retiro) */}
        {!isDiagnosticoPhase && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#131926] border border-[#1E293B]">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[#00E5FF]/10 text-[#00E5FF] flex items-center justify-center border border-[#00E5FF]/30 glow-cyan-subtle shrink-0">
                  <Smartphone size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-extrabold text-white text-base">
                      {order.device?.brand} {order.device?.model}
                    </h3>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#1E293B] text-[#94A3B8]">
                      {order.device?.color || 'Sin color'}
                    </span>
                    {order.invoiceNumber && (
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 font-mono">
                        {order.invoiceNumber}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#94A3B8] flex items-center gap-2 mt-0.5 flex-wrap">
                    <span>Cliente: <strong className="text-white">{order.clientName}</strong></span>
                    <span>•</span>
                    <span>IMEI: {order.device?.imei || 'No registrado'}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Estado Actual Distintivo */}
                <div className="flex items-center gap-2">
                  {isReparacionPhase && (
                    <span className="px-3 py-1.5 rounded-xl bg-blue-500/15 text-blue-300 border border-blue-500/30 font-bold text-xs flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                      En Reparación Activa
                    </span>
                  )}
                  {isRetiroPhase && (
                    <span className="px-3 py-1.5 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-bold text-xs flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                      Listo para Retiro ({order.statusDisplay})
                    </span>
                  )}
                  {isOrderClosed && (
                    <span className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 border border-slate-700 font-bold text-xs">
                      {order.statusDisplay}
                    </span>
                  )}
                </div>

                {/* WhatsApp Directo */}
                <a
                  href={createWhatsAppLink(order.clientPhone, `Hola ${order.clientName}, te escribimos de PhoneFix sobre tu ${order.device?.brand} ${order.device?.model} (Ticket #${order.ticketNumber}). Estado: ${order.statusDisplay}.`)}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2.5 bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/25 border border-[#10B981]/30 rounded-xl transition-colors cursor-pointer"
                  title="Contactar al WhatsApp del Cliente"
                >
                  <MessageCircle size={18} />
                </a>
              </div>
            </div>

            {/* Tira de Trazabilidad de Personal por Etapa */}
            {(order.receivedByName || order.diagnosedByName || order.repairedByName || order.deliveredByName) && (
              <div className="flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0D121F] border border-[#1E293B] text-[11px]">
                <span className="text-[#64748B] font-bold uppercase tracking-wider text-[10px]">Trazabilidad:</span>
                {order.receivedByName && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-200 border border-slate-700/80">
                    Recibió: <strong className="text-cyan-300">@{order.receivedByName}</strong>
                  </span>
                )}
                {order.diagnosedByName && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-200 border border-slate-700/80">
                    Diagnosticó: <strong className="text-amber-300">@{order.diagnosedByName}</strong>
                  </span>
                )}
                {order.repairedByName && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-200 border border-slate-700/80">
                    Reparó: <strong className="text-blue-300">@{order.repairedByName}</strong>
                  </span>
                )}
                {order.deliveredByName && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-200 border border-slate-700/80">
                    Entregó / Cobró: <strong className="text-emerald-300">@{order.deliveredByName}</strong>
                  </span>
                )}
              </div>
            )}

            {/* PESTAÑAS DE NAVEGACIÓN CONTEXTUALES (FILTRADAS SEGÚN FASE) */}
            <div className="flex border-b border-[#1E293B] gap-6 text-xs font-bold">
              {/* TAB 1: FICHA DE DIAGNÓSTICO */}
              <button
                onClick={() => setActiveTab('GENERAL')}
                className={`pb-3 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'GENERAL'
                    ? 'border-[#00E5FF] text-[#00E5FF]'
                    : 'border-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                Ficha de Diagnóstico
              </button>

              {/* TAB 2: PIEZAS & GASTOS */}
              <button
                onClick={() => setActiveTab('REPUESTOS')}
                className={`pb-3 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'REPUESTOS'
                    ? 'border-[#00E5FF] text-[#00E5FF]'
                    : 'border-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                <span>2. Piezas & Gastos ({order.parts?.length || 0})</span>
                {isOverBudget && (
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" title="Presupuesto excedido" />
                )}
              </button>

              {/* TAB 3: LIQUIDACIÓN & RECIBO (OCULTA EN REPARACIÓN) */}
              {(isRetiroPhase || isOrderClosed) && (
                <button
                  onClick={() => setActiveTab('ENTREGA')}
                  className={`pb-3 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'ENTREGA'
                      ? 'border-[#00E5FF] text-[#00E5FF]'
                      : 'border-transparent text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <span>3. Liquidación & Recibo</span>
                  {order.invoicePdfUrl && <FileText size={12} className="text-cyan-400" />}
                </button>
              )}
            </div>
          </>
        )}

        {/* ======================================================== */}
        {/* TAB 1: DIAGNÓSTICO & COTIZACIÓN                          */}
        {/* ======================================================== */}
        {activeTab === 'GENERAL' && (
          <div className="space-y-4 text-xs">
            {isDiagnosticoPhase ? (
              /* FASE 1: DIAGNÓSTICO / REVISIÓN */
              !isDiagnosing ? (
                /* ESTADO 1: TICKET COMPLETO EN MODO SOLO VISTA + BOTÓN INICIAR DIAGNÓSTICO */
                <div className="max-w-3xl mx-auto space-y-4 animate-fadeIn">
                  {/* Render del Ticket Oficial de Recepción */}
                  <div className="bg-[#131926] border border-[#1E293B] rounded-2xl overflow-hidden shadow-2xl glow-cyan-subtle">
                    {/* Encabezado del Ticket */}
                    <div className="p-4 bg-gradient-to-r from-[#0D121F] via-[#131926] to-[#0D121F] border-b border-[#1E293B] flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#00E5FF]/10 text-[#00E5FF] border border-[#00E5FF]/30 flex items-center justify-center font-extrabold text-sm font-mono glow-cyan-subtle">
                          #
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-white text-base font-mono tracking-wider">
                              Ticket #{order.ticketNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30">
                              Recepción Oficial
                            </span>
                          </div>
                          <p className="text-[11px] text-[#64748B] flex items-center gap-1.5">
                            <Clock size={12} className="text-[#64748B]" />
                            Ingreso: {order.createdAt ? new Date(order.createdAt).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) : 'Fecha no registrada'}
                          </p>
                        </div>
                      </div>

                      <a
                        href={createWhatsAppLink(order.clientPhone, `Hola ${order.clientName}, te escribimos de PhoneFix sobre tu ticket #${order.ticketNumber}.`)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/25 border border-[#10B981]/30 transition text-xs flex items-center gap-1.5 font-bold cursor-pointer"
                      >
                        <MessageCircle size={14} />
                        <span>Chat WhatsApp</span>
                      </a>
                    </div>

                    <div className="p-5 space-y-4">
                      {/* Cliente */}
                      <div className="p-3.5 bg-[#0D121F] rounded-xl border border-[#1E293B] flex items-center justify-between flex-wrap gap-2">
                        <div className="space-y-0.5">
                          <span className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider block flex items-center gap-1">
                            <User size={11} className="text-[#00E5FF]" /> Cliente Registrado
                          </span>
                          <span className="text-white font-extrabold text-sm">{order.clientName}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider block">Celular</span>
                          <span className="text-cyan-400 font-mono font-bold text-xs">{order.clientPhone}</span>
                        </div>
                      </div>

                      {/* Dispositivo y Clave */}
                      <div className="p-3.5 bg-[#0D121F] rounded-xl border border-[#1E293B] space-y-2.5">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div>
                            <span className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider block flex items-center gap-1">
                              <Smartphone size={11} className="text-[#00E5FF]" /> Dispositivo
                            </span>
                            <span className="text-white font-extrabold text-sm">
                              {order.device?.brand} {order.device?.model}
                            </span>
                            <span className="text-xs text-[#94A3B8] ml-2 font-medium">
                              ({order.device?.color || 'Sin color'})
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider block">IMEI</span>
                            <span className="text-[#94A3B8] font-mono text-xs">{order.device?.imei || 'No registrado'}</span>
                          </div>
                        </div>

                        {/* Seguridad / Desbloqueo */}
                        <div className="pt-2 border-t border-[#1E293B] flex items-center justify-between flex-wrap gap-2">
                          <span className="text-[#94A3B8] text-xs font-medium flex items-center gap-1">
                            <Lock size={12} className="text-amber-400" />
                            Seguridad de Desbloqueo:
                          </span>
                          {patternNumbers.length > 0 ? (
                            <div className="flex items-center gap-1 flex-wrap font-mono text-xs">
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold text-[11px]">
                                Inicio: {patternNumbers[0]}
                              </span>
                              {patternNumbers.slice(1, -1).map((n, i) => (
                                <React.Fragment key={i}>
                                  <span className="text-[#64748B]">→</span>
                                  <span className="px-1.5 py-0.5 rounded-md bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30 font-bold text-[11px]">
                                    {n}
                                  </span>
                                </React.Fragment>
                              ))}
                              {patternNumbers.length > 1 && (
                                <>
                                  <span className="text-[#64748B]">→</span>
                                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/40 font-bold text-[11px]">
                                    Fin: {patternNumbers[patternNumbers.length - 1]}
                                  </span>
                                </>
                              )}
                            </div>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg bg-[#131926] border border-[#1E293B] text-cyan-400 font-mono font-bold text-xs">
                              {order.device?.passcode || 'Sin código registrado'}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Trabajo Solicitado */}
                      <div className="p-3.5 bg-[#0D121F] rounded-xl border border-cyan-500/30 space-y-1">
                        <span className="text-cyan-400 font-bold text-[10px] uppercase tracking-wider block flex items-center gap-1">
                          <Wrench size={11} /> 1. Trabajo Solicitado por el Cliente
                        </span>
                        <p className="text-white text-xs font-semibold leading-relaxed">
                          {order.authorizedWork || 'Revisión técnica general solicitada'}
                        </p>
                      </div>

                      {/* Estado Físico y Daños de Entrada */}
                      <div className="p-3.5 bg-[#0D121F] rounded-xl border border-amber-500/20 space-y-2">
                        <span className="text-amber-300 font-bold text-[10px] uppercase tracking-wider block flex items-center gap-1">
                          <ShieldAlert size={11} /> 2. Estado Físico & Daños al Ingresar
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(order.device?.physicalCondition || []).length === 0 ? (
                            <span className="text-[#64748B] text-xs italic">Sin daños aparentes registrados al ingresar</span>
                          ) : (
                            (order.device?.physicalCondition || []).map((cond: string) => (
                              <span
                                key={cond}
                                className="px-2.5 py-1 rounded-lg bg-[#131926] text-[#00E5FF] border border-[#1E293B] text-[11px] font-semibold"
                              >
                                {cond}
                              </span>
                            ))
                          )}
                        </div>
                        {order.issueDescription && (
                          <p className="text-[11px] text-slate-300 leading-tight pt-1.5 border-t border-[#1E293B]">
                            <span className="text-[#64748B] font-semibold">Detalle: </span>
                            {order.issueDescription}
                          </p>
                        )}
                      </div>

                      {/* Inspección Fotográfica de 6 Lados */}
                      <div className="p-3.5 bg-[#0D121F] rounded-xl border border-cyan-500/20 space-y-2">
                        <DevicePhotoInspection
                          ticketNumber={order.ticketNumber}
                          existingPhotos={order.photos || order.device?.photos || []}
                          readOnly={false}
                          onPhotoUploaded={onRefresh}
                        />
                      </div>

                      {/* Finanzas de Recepción */}
                      <div className="p-3.5 bg-[#0D121F] rounded-xl border border-[#1E293B] space-y-2">
                        <span className="text-[#94A3B8] font-bold text-[10px] uppercase tracking-wider block flex items-center gap-1">
                          <DollarSign size={11} className="text-[#10B981]" /> Cotización & Anticipo al Ingresar
                        </span>
                        <div className="grid grid-cols-3 gap-2.5 text-center">
                          <div className="p-2.5 rounded-xl bg-[#131926] border border-[#1E293B]">
                            <span className="text-[10px] text-[#64748B] block">Cotizado Entrada</span>
                            <span className="font-extrabold text-white text-xs font-mono">
                              {order.estimatedTotal === 0 ? 'Bs. 0 (Pendiente)' : formatMoney(order.estimatedTotal)}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-[#131926] border border-[#1E293B]">
                            <span className="text-[10px] text-[#64748B] block">Anticipo Dejado</span>
                            <span className="font-extrabold text-[#10B981] text-xs font-mono">
                              {formatMoney((order.depositCash || 0) + (order.depositQr || 0))}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-[#131926] border border-[#1E293B]">
                            <span className="text-[10px] text-[#64748B] block">Saldo Pendiente</span>
                            <span className="font-extrabold text-[#00E5FF] text-xs font-mono">
                              {formatMoney(order.remainingBalance)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Promesa de Entrega */}
                      <div className="p-3 bg-[#0D121F] rounded-xl border border-[#1E293B] flex items-center justify-between text-xs">
                        <span className="text-[#94A3B8] flex items-center gap-1.5 font-medium">
                          <Calendar size={13} className="text-[#00E5FF]" />
                          Promesa de Entrega al Ingresar:
                        </span>
                        <span className="font-bold text-amber-300 font-mono">
                          {order.deliveryPromiseDate || 'No fijada'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Botón Principal: EMPEZAR DIAGNÓSTICO */}
                  <button
                    type="button"
                    onClick={handleStartDiagnostic}
                    className="w-full py-4 bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-95 text-black font-extrabold rounded-2xl shadow-xl shadow-[#00E5FF]/20 flex items-center justify-center gap-2.5 text-sm transition cursor-pointer"
                  >
                    <Wrench size={18} />
                    <span>{order.status === 'RECIBIDO' ? '🔬 Empezar Diagnóstico' : '🔬 Continuar Diagnóstico Técnico'}</span>
                    <ArrowRight size={18} />
                  </button>
                </div>
              ) : (
                /* ESTADO 2: PANTALLA DIVIDIDA (SPLIT SCREEN) */
                /* IZQUIERDA: TICKET DE RECEPCIÓN | DERECHA: APARTADO DE DIAGNÓSTICO & REPUESTOS */
                <div className="space-y-4 animate-fadeIn">
                  <div className="flex items-center justify-between p-3.5 bg-[#131926] border border-[#1E293B] rounded-2xl shadow-md">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#00E5FF]/10 text-[#00E5FF] flex items-center justify-center border border-[#00E5FF]/20">
                        <Wrench size={16} />
                      </div>
                      <div>
                        <h4 className="text-xs font-extrabold text-white uppercase tracking-wider flex items-center gap-2">
                          <span>Mesa Técnica de Diagnóstico & Evaluación</span>
                          <span className="text-[#00E5FF] font-mono">#{order.ticketNumber}</span>
                        </h4>
                        <p className="text-[11px] text-[#64748B]">
                          {order.device?.brand} {order.device?.model} • Cliente: <strong className="text-slate-300">{order.clientName}</strong>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsDiagnosing(false)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0D121F] border border-[#1E293B] hover:border-[#00E5FF] text-[#94A3B8] hover:text-[#00E5FF] text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
                      title="Volver a la vista del ticket completo centrado"
                    >
                      <span>← Ver solo Ticket</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    
                    {/* ======================================================== */}
                    {/* COLUMNA IZQUIERDA: TICKET DE RECEPCIÓN (SOLO VISTA)      */}
                    {/* ======================================================== */}
                    <div className="lg:col-span-5 space-y-3">
                      <div className="bg-[#131926] border border-[#1E293B] rounded-2xl overflow-hidden shadow-lg sticky top-2">
                        {/* Cabecera Ticket Comprimida */}
                        <div className="p-3 bg-gradient-to-r from-[#0D121F] to-[#131926] border-b border-[#1E293B] flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-[#00E5FF] text-xs">
                              #{order.ticketNumber}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30">
                              Ticket Entrada
                            </span>
                          </div>
                          <span className="text-[10px] text-[#64748B]">
                            {order.createdAt ? new Date(order.createdAt).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) : ''}
                          </span>
                        </div>

                        <div className="p-3.5 space-y-3 text-xs">
                          {/* Cliente */}
                          <div className="p-2.5 bg-[#0D121F] rounded-xl border border-[#1E293B] flex justify-between items-center">
                            <div>
                              <span className="text-[#64748B] text-[9px] uppercase font-bold block">Cliente</span>
                              <span className="font-bold text-white text-xs">{order.clientName}</span>
                            </div>
                            <a
                              href={createWhatsAppLink(order.clientPhone, `Hola ${order.clientName}, te escribimos de PhoneFix sobre tu ticket #${order.ticketNumber}.`)}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/25 border border-[#10B981]/30 text-[10px] font-bold flex items-center gap-1"
                            >
                              <MessageCircle size={11} />
                              <span>{order.clientPhone}</span>
                            </a>
                          </div>

                          {/* Dispositivo y Desbloqueo */}
                          <div className="p-2.5 bg-[#0D121F] rounded-xl border border-[#1E293B] space-y-1.5">
                            <div className="flex justify-between items-center">
                              <div>
                                <span className="text-[#64748B] text-[9px] uppercase font-bold block">Equipo</span>
                                <span className="font-bold text-white text-xs">{order.device?.brand} {order.device?.model}</span>
                                <span className="text-[10px] text-[#94A3B8] ml-1.5">({order.device?.color || 'Sin color'})</span>
                              </div>
                              <span className="text-[10px] text-[#64748B] font-mono">IMEI: {order.device?.imei || 'N/R'}</span>
                            </div>
                            <div className="pt-1.5 border-t border-[#1E293B] flex justify-between items-center text-[10px]">
                              <span className="text-[#64748B] font-medium flex items-center gap-1">
                                <Lock size={10} className="text-amber-400" /> Clave:
                              </span>
                              {patternNumbers.length > 0 ? (
                                <div className="flex items-center gap-0.5 font-mono text-[10px]">
                                  <span className="px-1 rounded bg-emerald-500/20 text-emerald-400 font-bold">In:{patternNumbers[0]}</span>
                                  <span>→</span>
                                  <span className="px-1 rounded bg-amber-500/20 text-amber-400 font-bold">Fin:{patternNumbers[patternNumbers.length - 1]}</span>
                                </div>
                              ) : (
                                <span className="text-cyan-400 font-mono font-bold">{order.device?.passcode || 'Sin código'}</span>
                              )}
                            </div>
                          </div>

                          {/* Trabajo Solicitado */}
                          <div className="p-2.5 bg-[#0D121F] rounded-xl border border-cyan-500/30 space-y-0.5">
                            <span className="text-cyan-400 font-bold text-[9px] uppercase tracking-wider block">
                              1. Trabajo Solicitado por Cliente
                            </span>
                            <p className="text-white text-xs font-semibold">
                              {order.authorizedWork || 'Revisión técnica solicitada'}
                            </p>
                          </div>

                          {/* Daños al Ingresar */}
                          <div className="p-2.5 bg-[#0D121F] rounded-xl border border-amber-500/20 space-y-1">
                            <span className="text-amber-300 font-bold text-[9px] uppercase tracking-wider block">
                              2. Daños Detectados al Ingresar
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {(order.device?.physicalCondition || []).length === 0 ? (
                                <span className="text-[#64748B] text-[10px] italic">Sin daños registrados</span>
                              ) : (
                                (order.device?.physicalCondition || []).map((cond: string) => (
                                  <span
                                    key={cond}
                                    className="px-2 py-0.5 rounded bg-[#131926] text-[#00E5FF] border border-[#1E293B] text-[10px] font-semibold"
                                  >
                                    {cond}
                                  </span>
                                ))
                              )}
                            </div>
                            {order.issueDescription && (
                              <p className="text-[10px] text-slate-300 pt-1 border-t border-[#1E293B]">
                                {order.issueDescription}
                              </p>
                            )}
                          </div>

                          {/* Fotos de Inspección en Split View */}
                          <div className="p-2 bg-[#0D121F] rounded-xl border border-cyan-500/20 space-y-1">
                            <DevicePhotoInspection
                              ticketNumber={order.ticketNumber}
                              existingPhotos={order.photos || order.device?.photos || []}
                              readOnly={false}
                              onPhotoUploaded={onRefresh}
                            />
                          </div>

                          {/* Finanzas Iniciales */}
                          <div className="p-2.5 bg-[#0D121F] rounded-xl border border-[#1E293B] space-y-1">
                            <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                              <div className="p-1 rounded bg-[#131926]">
                                <span className="text-[#64748B] block text-[9px]">Cotizado</span>
                                <span className="font-bold text-white font-mono">
                                  {order.estimatedTotal === 0 ? 'Bs. 0' : formatMoney(order.estimatedTotal)}
                                </span>
                              </div>
                              <div className="p-1 rounded bg-[#131926]">
                                <span className="text-[#64748B] block text-[9px]">Anticipo</span>
                                <span className="font-bold text-[#10B981] font-mono">
                                  {formatMoney((order.depositCash || 0) + (order.depositQr || 0))}
                                </span>
                              </div>
                              <div className="p-1 rounded bg-[#131926]">
                                <span className="text-[#64748B] block text-[9px]">Saldo</span>
                                <span className="font-bold text-[#00E5FF] font-mono">
                                  {formatMoney(order.remainingBalance)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Fecha Prometida */}
                          <div className="p-2 bg-[#0D121F] rounded-xl border border-[#1E293B] flex justify-between text-[11px]">
                            <span className="text-[#94A3B8]">Promesa Entrada:</span>
                            <span className="font-bold text-amber-300 font-mono">{order.deliveryPromiseDate || 'No fijada'}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* ======================================================== */}
                    {/* COLUMNA DERECHA: APARTADO DE DIAGNÓSTICO, PIEZAS Y COSTOS*/}
                    {/* ======================================================== */}
                    <div className="lg:col-span-7 space-y-4">

                      {/* 1. EL DIAGNÓSTICO EN SÍ (Hallazgos en Laboratorio & Solución) */}
                      <div className="p-4 rounded-2xl bg-[#131926] border border-[#1E293B] space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="p-1.5 rounded-lg bg-[#00E5FF]/10 text-[#00E5FF]">
                            <Wrench size={15} />
                          </span>
                          <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                            1. Diagnóstico Técnico de Laboratorio
                          </h4>
                        </div>

                        {/* Textarea de hallazgos */}
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[#94A3B8]">
                            Hallazgos al Desmontar / Pruebas en Laboratorio *
                          </label>
                          <textarea
                            rows={3}
                            disabled={isOrderClosed}
                            value={techNotes}
                            onChange={e => setTechNotes(e.target.value)}
                            placeholder="Detalla qué fallas reales encontraste al desmontar en microscopio, multímetro o fuente de poder..."
                            className="w-full p-3 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF] text-xs resize-none"
                          />
                        </div>

                        {/* Trabajo / Solución a Realizar */}
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[#94A3B8]">
                            Trabajo Técnico a Realizar / Solución Definitiva *
                          </label>
                          <input
                            type="text"
                            disabled={isOrderClosed}
                            value={authorizedWork}
                            onChange={e => setAuthorizedWork(e.target.value)}
                            placeholder="Ej: Cambio de pantalla OLED + reconstrucción de pista de carga..."
                            className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF] text-xs"
                          />
                        </div>
                      </div>

                      {/* 2. SOLICITUD Y COTIZACIÓN DE PIEZAS (CON CONTROL DE TECHO PRESUPUESTARIO) */}
                      <div className="p-4 rounded-2xl bg-[#131926] border border-[#1E293B] space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
                              <DollarSign size={15} />
                            </span>
                            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                              2. Piezas & Repuestos Requeridos ({order.parts?.length || 0})
                            </h4>
                          </div>

                          <button
                            type="button"
                            onClick={() => setIsAddPartOpen(true)}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00E5FF] hover:brightness-110 active:scale-95 text-black font-extrabold rounded-xl text-xs transition cursor-pointer shadow-md shadow-[#00E5FF]/20"
                          >
                            <Plus size={14} />
                            <span>Solicitar / Cotizar Pieza</span>
                          </button>
                        </div>

                        {/* Listado de Piezas Agregadas */}
                        {order.parts?.length > 0 ? (
                          <div className="overflow-x-auto rounded-xl border border-[#1E293B]">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-[#0D121F] text-[#94A3B8] border-b border-[#1E293B] text-[10px] uppercase">
                                <tr>
                                  <th className="p-2.5">Repuesto / Insumo</th>
                                  <th className="p-2.5">Origen / Proveedor</th>
                                  <th className="p-2.5">Costo (Caja)</th>
                                  <th className="p-2.5">Precio Cliente</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#1E293B]">
                                {order.parts.map((p: any) => (
                                  <tr key={p.id} className="hover:bg-[#0D121F]/60">
                                    <td className="p-2.5 font-medium text-white">{p.name}</td>
                                    <td className="p-2.5 text-[#94A3B8]">
                                      {p.sourceType === 'INTERNAL' ? 'Almacén PhoneFix' : `Caseta (${p.supplierName || 'Externa'})`}
                                    </td>
                                    <td className="p-2.5 font-mono text-red-400">{formatMoney(p.cost)}</td>
                                    <td className="p-2.5 font-mono font-bold text-[#00E5FF]">{formatMoney(p.price)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="p-3 bg-[#0D121F] rounded-xl border border-[#1E293B] text-center text-[#64748B] text-xs">
                            No hay piezas agregadas aún. Haz clic en <b>Solicitar / Cotizar Pieza</b> para añadir repuestos de almacén o casetas.
                          </div>
                        )}

                        {/* Barra de Techo Presupuestario */}
                        <div className="p-3 rounded-xl bg-[#0D121F] border border-[#1E293B] space-y-2">
                          <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
                            <div className="p-2 rounded-lg bg-[#131926] border border-[#1E293B] flex flex-col justify-between">
                              <span className="text-[10px] text-[#94A3B8] block font-sans">Presupuesto Cotizado</span>
                              <span className="font-extrabold text-white text-xs">{formatMoney(Number(quoteAmount || 0))}</span>
                              {order.estimatedTotal > 0 && quoteDiff !== 0 ? (
                                <span className={`block text-[10px] font-bold ${
                                  quoteDiff > 0 ? 'text-amber-400' : 'text-emerald-400'
                                }`}>
                                  {quoteDiff > 0 ? `(+Bs. ${quoteDiff.toFixed(2)})` : `(-Bs. ${Math.abs(quoteDiff).toFixed(2)})`}
                                </span>
                              ) : (
                                <span className="block text-[10px] text-[#64748B] font-sans">
                                  {order.estimatedTotal === 0 ? '1ª Cotización' : 'Base recepción'}
                                </span>
                              )}
                            </div>

                            <div className="p-2 rounded-lg bg-[#131926] border border-[#1E293B] flex flex-col justify-between">
                              <span className="text-[10px] text-[#94A3B8] block font-sans">Gasto en Repuestos</span>
                              <span className={`font-extrabold text-xs ${isOverBudget ? 'text-red-400 font-bold' : 'text-amber-400'}`}>
                                {formatMoney(totalPartsCost)}
                              </span>
                              <span className="block text-[10px] text-[#64748B] font-sans">
                                {order.parts?.length || 0} {order.parts?.length === 1 ? 'repuesto' : 'repuestos'}
                              </span>
                            </div>

                            <div className="p-2 rounded-lg bg-[#131926] border border-[#1E293B] flex flex-col justify-between">
                              <span className="text-[10px] text-[#94A3B8] block font-sans">Margen Estimado</span>
                              <span className={`font-extrabold text-xs ${grossProfit < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                                {formatMoney(grossProfit)}
                              </span>
                              {order.estimatedTotal > 0 && quoteDiff !== 0 ? (
                                <span className={`block text-[10px] font-bold ${
                                  quoteDiff > 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}>
                                  {quoteDiff > 0 ? `(+Bs. ${quoteDiff.toFixed(2)})` : `(-Bs. ${Math.abs(quoteDiff).toFixed(2)})`}
                                </span>
                              ) : (
                                <span className="block text-[10px] text-[#64748B] font-sans">Ganancia neta</span>
                              )}
                            </div>
                          </div>

                          {/* Alerta si supera presupuesto */}
                          {isOverBudget && (
                            <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-[11px] flex items-center gap-2 font-bold">
                              <AlertTriangle size={15} className="text-red-400 shrink-0" />
                              <span>⚠️ El costo de repuestos supera lo cotizado. Ajusta el presupuesto o consulta al cliente.</span>
                            </div>
                          )}

                          {/* Alerta de primera cotización si era Bs. 0 */}
                          {order.estimatedTotal === 0 && (
                            <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px] flex items-center gap-2">
                              <Sparkles size={14} className="text-amber-400 shrink-0" />
                              <span>Ingresó en Bs. 0: Los repuestos suman <b>{formatMoney(totalPartsCost)}</b>. Fija la cotización al cliente en el campo siguiente.</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 3. ACTUALIZACIÓN DE COTIZACIÓN Y FECHA (COMPARATIVA CON RECEPCIÓN) */}
                      <div className="p-4 rounded-2xl bg-[#131926] border border-[#1E293B] space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                            <span>3. Modificación de Costo & Compromiso de Entrega</span>
                          </h4>

                          {/* Switch de activación de modificación de costo */}
                          <div className="flex items-center gap-2 bg-[#0D121F] px-3 py-1.5 rounded-xl border border-[#1E293B]">
                            <span className="text-[11px] font-semibold text-[#94A3B8]">
                              Modificar Costo:
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isModifyingCost}
                              onClick={() => {
                                const next = !isModifyingCost;
                                setIsModifyingCost(next);
                                if (!next) {
                                  setQuoteAmount(order.estimatedTotal || 0);
                                }
                              }}
                              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                                isModifyingCost ? 'bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]' : 'bg-[#334155]'
                              }`}
                              title={isModifyingCost ? 'Desactivar modificación de costo' : 'Habilitar modificación de costo'}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform shadow-md ${
                                  isModifyingCost ? 'translate-x-4' : 'translate-x-0.5'
                                }`}
                              />
                            </button>
                            <span className={`text-[10px] font-bold ${isModifyingCost ? 'text-[#00E5FF]' : 'text-slate-400'}`}>
                              {isModifyingCost ? 'Activado' : 'Fijo'}
                            </span>
                          </div>
                        </div>

                        {/* Comparación visual de recepción vs cotización actual */}
                        <div className="p-2.5 rounded-xl bg-[#0D121F] border border-[#1E293B] flex items-center justify-between flex-wrap gap-2 text-xs">
                          <div>
                            <span className="text-[#64748B] text-[10px] block font-semibold">Acordado en Recepción:</span>
                            <span className="font-extrabold text-white font-mono">
                              {order.estimatedTotal === 0 ? 'Bs. 0.00 (Pendiente Diagnóstico)' : formatMoney(order.estimatedTotal)}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-[#64748B] text-[10px] block font-semibold">Nueva Cotización Taller:</span>
                            <span className="font-extrabold text-[#00E5FF] font-mono text-sm">
                              {formatMoney(Number(quoteAmount || 0))}
                            </span>
                            {order.estimatedTotal > 0 && quoteDiff !== 0 && (
                              <span className={`block text-[10px] font-bold ${
                                quoteDiff > 0 ? 'text-amber-400' : 'text-emerald-400'
                              }`}>
                                {quoteDiff > 0 
                                  ? `(+Bs. ${quoteDiff.toFixed(2)})` 
                                  : `(-Bs. ${Math.abs(quoteDiff).toFixed(2)})`}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          {/* Presupuesto Total Editable condicionado por el Switch */}
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] font-semibold text-[#94A3B8]">
                                Presupuesto Total Cotizado (Bs.) *
                              </label>
                              {!isModifyingCost && (
                                <span className="text-[10px] text-amber-400/90 font-medium flex items-center gap-1">
                                  <Lock size={10} /> Costo fijo recepción
                                </span>
                              )}
                            </div>
                            <div className="relative">
                              <input
                                type="number"
                                disabled={isOrderClosed || !isModifyingCost}
                                min="0"
                                step="0.5"
                                value={quoteAmount}
                                onFocus={e => {
                                  if (e.target.value === '0') setQuoteAmount('');
                                  else e.target.select();
                                }}
                                onBlur={e => {
                                  if (e.target.value === '' || isNaN(Number(e.target.value))) {
                                    setQuoteAmount(isModifyingCost ? 0 : (order.estimatedTotal || 0));
                                  }
                                }}
                                onChange={e => setQuoteAmount(e.target.value === '' ? '' : parseFloat(e.target.value))}
                                placeholder="0.00"
                                className={`w-full px-3 py-2 bg-[#0D121F] border rounded-xl text-white font-bold text-sm outline-none transition ${
                                  isModifyingCost 
                                    ? 'border-[#00E5FF] focus:border-[#00E5FF] glow-cyan-subtle' 
                                    : 'border-[#1E293B] opacity-60 cursor-not-allowed text-slate-400'
                                }`}
                              />
                              <span className="absolute right-3 top-2.5 text-xs text-[#64748B] font-bold">Bs.</span>
                            </div>
                            {!isModifyingCost && (
                              <p className="text-[10px] text-[#64748B] mt-1">
                                Activa el switch superior si necesitas modificar este costo por hallazgos adicionales.
                              </p>
                            )}
                          </div>

                          {/* Fecha Prometida de Entrega */}
                          <div>
                            <label className="block text-[11px] font-semibold text-[#94A3B8] mb-1 flex items-center gap-1">
                              <Calendar size={12} className="text-[#00E5FF]" /> Fecha Prometida de Entrega
                            </label>
                            <input
                              type="date"
                              min={todayStr}
                              disabled={isOrderClosed}
                              value={deliveryPromiseDate}
                              onChange={e => setDeliveryPromiseDate(e.target.value)}
                              className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-bold text-xs outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 4. OBSERVACIONES INTERNAS DEL PERSONAL (CONFIDENCIAL) */}
                      <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/30 space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-amber-400 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                            <Lock size={12} />
                            <span>Observaciones Internas del Personal</span>
                            <span className="px-1.5 py-0.5 rounded text-[9px] bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                              Privado • No sale en comprobante
                            </span>
                          </label>
                          <button
                            type="button"
                            disabled={updatingQuote}
                            onClick={handleSaveNotes}
                            className="text-[11px] text-amber-300 hover:text-white font-bold cursor-pointer underline flex items-center gap-1"
                          >
                            <span>💾 Guardar Avance</span>
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          disabled={isOrderClosed}
                          value={techObs}
                          onChange={e => setTechObs(e.target.value)}
                          placeholder="Anotaciones privadas del personal: placa delicada, pistas recalentadas, cliente conflictivo, detalles de caseta..."
                          className="w-full p-2.5 bg-[#0D121F] border border-amber-500/20 rounded-xl text-amber-100 placeholder-slate-500 text-xs outline-none focus:border-amber-400 resize-none disabled:opacity-50"
                        />
                      </div>

                      {/* 5. DECISIÓN DEL CLIENTE & ENVIAR A REPARACIÓN */}
                      <div className="p-4 rounded-2xl bg-[#131926] border border-[#1E293B] flex flex-wrap items-center justify-between gap-3 shadow-xl">
                        {/* WhatsApp con nuevo presupuesto */}
                        <a
                          href={createWhatsAppLink(
                            order.clientPhone, 
                            `Hola ${order.clientName}, te escribimos de PhoneFix Montero. Ya revisamos tu equipo ${order.device?.brand} ${order.device?.model} (Ticket #${order.ticketNumber}). El presupuesto total es de Bs. ${quoteAmount || 0} por ${authorizedWork || techNotes || order.issueDescription}${deliveryPromiseDate ? ` con entrega estimada para el ${deliveryPromiseDate}` : ''}. Por favor confírmanos si autorizas realizar el trabajo.`
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2.5 bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/30 text-[#10B981] font-bold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <MessageCircle size={15} />
                          <span>Enviar Cotización por WhatsApp</span>
                        </a>

                        <div className="flex flex-wrap items-center gap-2">
                          {/* Botón Rechazado */}
                          <button
                            type="button"
                            disabled={updatingQuote}
                            onClick={() => handleUpdateQuote('RECHAZADO_ESPERA')}
                            className="px-3.5 py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 font-bold rounded-xl text-xs transition cursor-pointer"
                            title="El cliente rechazó el presupuesto: pasar a espera de retiro"
                          >
                            ❌ Presupuesto Rechazado
                          </button>

                          {/* Botón Aceptado / Enviar a Reparación con cuadro de confirmación */}
                          <button
                            type="button"
                            disabled={updatingQuote}
                            onClick={handleAcceptAndSendToRepair}
                            className="px-4 py-2.5 bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-95 text-black font-extrabold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shadow-lg shadow-[#00E5FF]/20"
                            title="El cliente autorizó el trabajo: enviar a mesa de reparación"
                          >
                            <Check size={16} />
                            <span>✅ Cliente Aceptó / Enviar a Reparación</span>
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                </div>
              )
            ) : (
              /* MODO SOLO LECTURA: CUANDO YA ESTÁ EN REPARACIÓN, RETIRO O CERRADO */
              <div className="p-5 rounded-2xl bg-[#131926] border border-slate-700/80 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Lock size={16} className="text-cyan-400" />
                    <h4 className="font-bold text-white text-xs uppercase tracking-wider">
                      Ficha de Diagnóstico & Acuerdo (Solo Lectura)
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Registrado en Fase de Revisión
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 bg-[#0D121F] rounded-xl border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Diagnóstico de Laboratorio:</span>
                    <p className="text-white text-xs whitespace-pre-wrap">{order.technicianNotes || 'Sin diagnóstico registrado'}</p>
                  </div>
                  <div className="p-3 bg-[#0D121F] rounded-xl border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Trabajo Autorizado por Cliente:</span>
                    <p className="text-emerald-300 font-semibold text-xs">{order.authorizedWork || 'Trabajo estándar según diagnóstico'}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 items-center">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">Presupuesto Aprobado:</span>
                    <span className="text-sm font-bold text-cyan-400 font-mono">{formatMoney(order.estimatedTotal)}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Calendar size={12} className="text-[#00E5FF]" />
                      Promesa de Entrega:
                    </span>
                    {!isOrderClosed ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="date"
                          value={deliveryPromiseDate}
                          onChange={(e) => setDeliveryPromiseDate(e.target.value)}
                          className="px-2.5 py-1 bg-[#0D121F] border border-[#1E293B] focus:border-[#00E5FF] rounded-lg text-white font-bold text-xs outline-none"
                        />
                        {deliveryPromiseDate !== (order.deliveryPromiseDate || '') && (
                          <button
                            type="button"
                            disabled={updatingQuote}
                            onClick={handleSaveNotes}
                            className="px-2.5 py-1 rounded-lg bg-[#00E5FF] text-black font-extrabold text-[11px] hover:brightness-110 transition cursor-pointer disabled:opacity-50"
                          >
                            {updatingQuote ? '...' : 'Guardar'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-white font-mono">{order.deliveryPromiseDate || 'No fijada'}</span>
                    )}
                  </div>
                </div>

                {/* Resumen de Recepción Solo Lectura */}
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Falla Declarada en Recepción:</span>
                    <p className="text-white text-xs mt-0.5">{order.issueDescription || 'Sin detalle de falla'}</p>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="text-slate-400">Código o Patrón de Seguridad:</span>
                    <span className="font-mono text-cyan-400 font-bold">{order.device?.passcode || 'Sin código'}</span>
                  </div>
                </div>

                {/* Inspección Fotográfica de 6 Lados (Solo Lectura) */}
                <div className="pt-3 border-t border-slate-800">
                  <DevicePhotoInspection
                    ticketNumber={order.ticketNumber}
                    existingPhotos={order.photos || order.device?.photos || []}
                    readOnly={true}
                  />
                </div>
              </div>
            )}

          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: PIEZAS & REPUESTOS ASIGNADOS (CON TECHO PRESUPUESTARIO) */}
        {/* ======================================================== */}
        {activeTab === 'REPUESTOS' && (
          <div className="space-y-4 text-xs">
            
            {/* AUDÍMETRO DE CONTROL PRESUPUESTARIO */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#131926] border border-[#1E293B]">
              <div className="p-3 rounded-xl bg-[#0D121F] border border-slate-800">
                <span className="text-[#94A3B8] block text-[11px] font-semibold">Presupuesto Aprobado Cliente:</span>
                <span className="text-lg font-black text-white font-mono">{formatMoney(agreedBudget)}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#0D121F] border border-slate-800">
                <span className="text-[#94A3B8] block text-[11px] font-semibold">Gasto en Repuestos (Caja Chica):</span>
                <span className={`text-lg font-black font-mono ${isOverBudget ? 'text-red-400' : 'text-amber-400'}`}>
                  {formatMoney(totalPartsCost)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#0D121F] border border-slate-800">
                <span className="text-[#94A3B8] block text-[11px] font-semibold">Margen / Ganancia Taller:</span>
                <span className={`text-lg font-black font-mono ${grossProfit < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {formatMoney(grossProfit)}
                </span>
              </div>
            </div>

            {/* ALERTA VISUAL DE TECHO PRESUPUESTARIO EXCEDIDO */}
            {isOverBudget && (
              <div className="p-3.5 bg-red-500/15 border border-red-500/40 rounded-xl text-red-200 text-xs flex items-center gap-2.5 font-bold shadow-lg shadow-red-500/10">
                <AlertTriangle size={18} className="shrink-0 text-red-400" />
                <span>
                  ⚠️ ATENCIÓN: El costo de los repuestos ({formatMoney(totalPartsCost)}) supera el presupuesto acordado con el cliente ({formatMoney(agreedBudget)}). Se requiere autorización expresa del cliente antes de incurrir en más compras de repuestos.
                </span>
              </div>
            )}

            {/* Listado de Repuestos */}
            <div className="flex items-center justify-between pt-2">
              <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">
                Desglose de Repuestos y Materiales Asignados
              </h4>
              {!isOrderClosed && (
                <button
                  type="button"
                  onClick={() => setIsAddPartOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#00E5FF] text-[#080B11] font-bold rounded-xl shadow-md hover:brightness-110 transition-all cursor-pointer text-xs"
                >
                  <Plus size={14} />
                  Agregar Repuesto o Gasto
                </button>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#1E293B]">
              <table className="w-full text-left">
                <thead className="bg-[#131926] text-[#94A3B8] border-b border-[#1E293B] text-[10px] uppercase tracking-wider">
                  <tr>
                    <th className="p-3">Pieza / Servicio</th>
                    <th className="p-3">Origen / Canal</th>
                    <th className="p-3">Costo (Caja Chica)</th>
                    <th className="p-3">Precio Cliente</th>
                    {!isOrderClosed && <th className="p-3 text-right">Acción</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E293B]">
                  {order.parts?.length === 0 ? (
                    <tr>
                      <td colSpan={isOrderClosed ? 4 : 5} className="p-6 text-center text-[#64748B]">
                        No hay piezas ni gastos registrados para este equipo.
                      </td>
                    </tr>
                  ) : (
                    order.parts?.map((p: any) => (
                      <tr key={p.id} className="hover:bg-[#131926]/50">
                        <td className="p-3 font-semibold text-white">{p.name}</td>
                        <td className="p-3 text-[#94A3B8]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span>{p.sourceType === 'INTERNAL' ? 'Almacén PhoneFix' : `Caseta (${p.supplierName || 'Externa'})`}</span>
                            {p.sourceType === 'EXTERNAL' && p.cost > 0 && (
                              p.isPaid ? (
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  p.paymentMethod === 'QR'
                                    ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                }`}>
                                  Pagado ({p.paymentMethod === 'QR' ? 'QR' : 'Efectivo'})
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                                  Deuda Pendiente
                                </span>
                              )
                            )}
                          </div>
                        </td>
                        <td className="p-3 font-mono text-red-400">{formatMoney(p.cost)}</td>
                        <td className="p-3 font-mono font-bold text-[#00E5FF]">
                          <div>{formatMoney(p.price)}</div>
                          {p.addsToTotal ? (
                            <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                              + Suma al cobro
                            </span>
                          ) : (
                            <span className="inline-block mt-0.5 text-[9px] text-slate-500 font-normal">
                              Incluido en presupuesto
                            </span>
                          )}
                        </td>
                        {!isOrderClosed && (
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              disabled={removingPart}
                              onClick={() => handleRemovePart(p)}
                              className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 border border-red-500/30 text-red-400 hover:text-red-300 transition cursor-pointer disabled:opacity-40"
                              title="Eliminar repuesto cargado por error"
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* BOTÓN DE TRANSICIÓN RÁPIDA DESDE MESA DE TRABAJO */}
            {isReparacionPhase && (
              <div className="p-4 rounded-2xl bg-[#131926] border border-blue-500/30 flex flex-wrap items-center justify-between gap-3 mt-4">
                <div>
                  <h4 className="font-bold text-white text-xs flex items-center gap-2">
                    <Wrench size={14} className="text-blue-400" /> Conclusión de Mesa de Trabajo
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Al terminar de reparar o comprobar falla irreparable, envía la orden a la sección de Listos para Retiro.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateQuote('NO_REPARABLE_ESPERA')}
                    className="px-3.5 py-2 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-bold rounded-xl transition cursor-pointer"
                  >
                    ⚠️ Sin Solución Técnica
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateQuote('REPARADO_ESPERA')}
                    className="px-4 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 font-extrabold rounded-xl transition cursor-pointer shadow-lg shadow-cyan-500/20 flex items-center gap-1.5"
                  >
                    <CheckCircle size={15} />
                    ✅ Marcar Reparado (Listo para Retiro)
                  </button>
                </div>
              </div>
            )}

          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: LIQUIDACIÓN, RETIRO Y FACTURACIÓN MINIO */}
        {/* ======================================================== */}
        {activeTab === 'ENTREGA' && (
          <div className="space-y-6 text-xs">

            {/* SECCIÓN RECIBO / ORDEN DE TRABAJO DIGITAL EN MINIO */}
            <div className="p-5 rounded-2xl bg-[#131926] border border-cyan-500/30 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                    <FileText size={18} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      Recibo — Orden de Trabajo (Formato Eco-Tinta)
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Recibo PDF sin gasto de tinta con logo oficial PhoneFix, estado físico, detalle técnico y garantía.
                    </p>
                  </div>
                </div>

                {order.invoiceNumber && (
                  <span className="px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/40 text-cyan-400 font-mono text-xs font-bold self-start sm:self-auto">
                    {order.invoiceNumber}
                  </span>
                )}
              </div>

              {!isOrderClosed && (
                <div className="pt-1">
                  <label className="block text-[#94A3B8] font-semibold text-[11px] mb-1">
                    Accesorios Adquiridos / Incluidos en el Recibo <span className="text-[#64748B]">(Opcional)</span>
                  </label>
                  <input
                    type="text"
                    value={accessoriesNotes}
                    onChange={e => setAccessoriesNotes(e.target.value)}
                    placeholder="Ej. Vidrio templado 9D, funda protectora, cargador original..."
                    className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none text-xs"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {order.invoicePdfUrl && (
                  <a
                    href={normalizeMediaUrl(order.invoicePdfUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-cyan-300 font-extrabold rounded-xl text-xs flex items-center gap-2 transition shadow-lg shadow-cyan-500/10 cursor-pointer"
                  >
                    <Printer size={15} />
                    Ver / Imprimir Recibo PDF
                  </a>
                )}

                <button
                  type="button"
                  disabled={generatingInvoice}
                  onClick={handleGenerateInvoice}
                  className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-extrabold rounded-xl text-xs flex items-center gap-2 transition shadow-lg shadow-cyan-500/20 active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  <FileText size={15} />
                  {generatingInvoice
                    ? 'Generando Recibo PDF...'
                    : order.invoicePdfUrl
                    ? 'Actualizar Recibo PDF'
                    : 'Generar Recibo PDF'}
                </button>
              </div>
            </div>

            {/* Cuadro de Saldos */}
            <div className="p-4 rounded-xl bg-[#0D121F] border border-[#1E293B] flex flex-wrap justify-between items-center gap-4">
              <div>
                <span className="text-[#94A3B8] block text-[11px]">Total Cotizado / Acordado:</span>
                <span className="font-extrabold text-white text-lg">{formatMoney(order.estimatedTotal)}</span>
                {extraAddedToTotal > 0 && (
                  <span className="block text-[10px] text-cyan-300 font-semibold mt-0.5">
                    Incluye +{formatMoney(extraAddedToTotal)} en extras/accesorios
                  </span>
                )}
              </div>
              <div>
                <span className="text-[#94A3B8] block text-[11px]">Seña Pagada al Ingresar:</span>
                <span className="font-extrabold text-[#10B981] text-lg">
                  {formatMoney(order.depositCash + order.depositQr)}
                </span>
              </div>
              <div>
                <span className="text-[#94A3B8] block text-[11px]">
                  {isOrderClosed ? 'Total Neto Cobrado:' : 'Saldo Pendiente de Cobro:'}
                </span>
                <span className="font-extrabold text-[#00E5FF] text-xl font-mono">
                  {formatMoney(isOrderClosed ? order.totalCollected : order.remainingBalance)}
                </span>
                {isOrderClosed && Number(order.changeAmount || 0) > 0 && (
                  <span className="block text-[10px] text-amber-300 font-semibold mt-0.5">
                    Cambio dado ({order.changeMethod === 'QR' ? 'QR / Banco' : 'Efectivo'}): {formatMoney(order.changeAmount)}
                  </span>
                )}
              </div>
            </div>

            {!isOrderClosed ? (
              <div className="space-y-4">
                {unpaidExternalParts.length > 0 && (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/35 rounded-xl flex items-center gap-2.5 text-amber-200 text-xs">
                    <AlertTriangle size={16} className="shrink-0 text-amber-400" />
                    <span>
                      <b>Aviso de Deuda a Caseta:</b> Esta orden tiene <b>{unpaidExternalParts.length} pieza(s) pendiente(s) de pago</b> ({formatMoney(unpaidExternalTotal)}). Puedes entregar y cobrar al cliente normalmente; la pieza seguirá en <b>Deudas & Casetas</b> hasta que la liquides.
                    </span>
                  </div>
                )}
                {!isCajaOpen && (
                  <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center gap-2 text-red-400 text-xs">
                    <Lock size={16} className="shrink-0" />
                    <span>Caja Diaria Cerrada: No se pueden procesar cobros de saldo ni devoluciones de seña hasta abrir la caja.</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Opción A: Entregar Reparado */}
                <div className="p-5 rounded-2xl bg-[#131926] border border-[#1E293B] space-y-4">
                  <div className="flex items-center gap-2 text-[#10B981] font-bold text-sm">
                    <CheckCircle size={18} />
                    <span>Cobro de Saldo & Entrega Conforme</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-[#94A3B8] font-semibold">
                        {hasChange ? 'Efectivo Recibido (Bs.)' : 'Saldo Efectivo (Bs.)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={finalCash}
                        onFocus={e => e.target.select()}
                        onChange={e => setFinalCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                        className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white font-bold outline-none focus:border-[#00E5FF]"
                        placeholder="0.00"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-[#94A3B8] font-semibold">
                        {hasChange ? 'QR Recibido (Bs.)' : 'Saldo QR / Banco (Bs.)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={finalQr}
                        onFocus={e => e.target.select()}
                        onChange={e => setFinalQr(e.target.value === '' ? '' : parseFloat(e.target.value))}
                        className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white font-bold outline-none focus:border-[#00E5FF]"
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  {/* SWITCH DE CAMBIO / VUELTO DE PARTE DE LA TIENDA (EFECTIVO O QR) */}
                  <div className="p-3.5 bg-[#0D121F] border border-[#1E293B] rounded-xl space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-white">
                          Dar Cambio / Vuelto al Cliente
                        </p>
                        <p className="text-[10px] text-[#64748B]">
                          {hasChange
                            ? 'Elige si devuelves el cambio en efectivo o por QR'
                            : 'Actívalo si el cliente paga con billete mayor (ej. Bs. 100)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !hasChange;
                          setHasChange(next);
                          if (!next) {
                            setFinalCash(order.remainingBalance || 0);
                            setFinalQr(0);
                            setChangeMethod('EFECTIVO');
                          }
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          hasChange ? 'bg-[#00E5FF]' : 'bg-[#334155]'
                        }`}
                        title={hasChange ? 'Desactivar cambio' : 'Habilitar cambio al cliente'}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-md ${
                            hasChange ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    {hasChange && (
                      <div className="pt-2.5 border-t border-[#1E293B] space-y-3">
                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#131926] border border-cyan-500/30">
                          <div>
                            <span className="text-[10px] text-[#94A3B8] block">
                              Recibido: {formatMoney(totalHandedByClient)} • Saldo: {formatMoney(pendingBalance)}
                            </span>
                            <span className="text-xs font-bold text-white">
                              Cambio a Devolver:
                            </span>
                          </div>
                          <span className={`text-base font-extrabold font-mono ${
                            computedChange > 0 ? 'text-[#00E5FF]' : 'text-slate-400'
                          }`}>
                            {formatMoney(computedChange)}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-[#94A3B8] font-semibold text-[11px]">
                            ¿Por qué medio entrega el cambio la tienda?
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setChangeMethod('EFECTIVO')}
                              className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                                changeMethod === 'EFECTIVO'
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                                  : 'bg-[#131926] text-slate-400 border-[#1E293B] hover:text-white'
                              }`}
                            >
                              💵 En Efectivo
                            </button>
                            <button
                              type="button"
                              onClick={() => setChangeMethod('QR')}
                              className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                                changeMethod === 'QR'
                                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-sm'
                                  : 'bg-[#131926] text-slate-400 border-[#1E293B] hover:text-white'
                              }`}
                            >
                              📱 Por QR / Banco
                            </button>
                          </div>
                          <p className="text-[10px] text-[#64748B] leading-relaxed">
                            {changeMethod === 'QR'
                              ? `El efectivo recibido (${formatMoney(Number(finalCash || 0))}) queda íntegro en Caja Física y se descuentan ${formatMoney(computedChange)} del saldo en Banco QR.`
                              : `Se entrega ${formatMoney(computedChange)} en efectivo de la gaveta (ingreso neto en caja: ${formatMoney(Math.max(0, Number(finalCash || 0) - computedChange))}).`}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Selección de Garantía */}
                  <div className="space-y-1.5">
                    <label className="block text-[#94A3B8] font-semibold">
                      Póliza de Garantía Otorgada
                    </label>
                    <select
                      value={warrantyChoice}
                      onChange={e => setWarrantyChoice(e.target.value)}
                      className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
                    >
                      <option value="3_SEMANAS">3 Semanas (Estándar de Taller)</option>
                      <option value="2_SEMANAS">2 Semanas</option>
                      <option value="1_MES">1 Mes</option>
                      <option value="3_MESES">3 Meses (Pantallas OLED / Calidad Original)</option>
                      <option value="SIN_GARANTIA">Sin Garantía</option>
                      <option value="PERSONALIZADO">Personalizada</option>
                    </select>
                    {warrantyChoice === 'PERSONALIZADO' && (
                      <input
                        type="text"
                        value={warrantyNotes}
                        onChange={e => setWarrantyNotes(e.target.value)}
                        placeholder="Especificar condición o plazo de garantía..."
                        className="w-full mt-2 px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF] text-xs"
                      />
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeliver(true)}
                    className="w-full py-3 bg-gradient-to-r from-[#10B981] to-[#059669] text-white font-extrabold rounded-xl shadow-lg shadow-[#10B981]/20 flex items-center justify-center gap-2 cursor-pointer transition-all hover:brightness-110 active:scale-95"
                  >
                    <CheckCircle size={16} />
                    Entregar Reparado & Finalizar Orden
                  </button>
                </div>

                {/* Opción B: Devolver Sin Reparar / Devolución de Seña */}
                <div className="p-5 rounded-2xl bg-[#131926] border border-[#1E293B] space-y-4">
                  <div className="flex items-center gap-2 text-red-400 font-bold text-sm">
                    <XCircle size={18} />
                    <span>Sin Solución / Rechazado</span>
                  </div>

                  <p className="text-[#94A3B8] text-[11px]">
                    Si el equipo no tiene arreglo o el cliente rechazó la cotización, se devuelve el dispositivo sin garantía. Si dejó seña al entrar, registra el reintegro.
                  </p>

                  {/* Selector de Canal de Devolución */}
                  <div className="space-y-1.5">
                    <label className="block text-[#94A3B8] font-semibold text-xs">
                      Canal de Devolución de Seña:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setRefundMethod('EFECTIVO')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          refundMethod === 'EFECTIVO'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                            : 'bg-[#0D121F] text-slate-400 border-slate-850 hover:text-white'
                        }`}
                      >
                        💵 En Efectivo
                      </button>
                      <button
                        type="button"
                        onClick={() => setRefundMethod('QR')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          refundMethod === 'QR'
                            ? 'bg-blue-500/20 text-blue-300 border-blue-500/40 shadow-sm'
                            : 'bg-[#0D121F] text-slate-400 border-slate-850 hover:text-white'
                        }`}
                      >
                        📱 Por QR / Transferencia
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[#94A3B8] font-semibold">
                      Monto a Reintegrar (Bs.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={refundCash}
                      onChange={e => setRefundCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white outline-none focus:border-red-400 font-mono font-bold"
                      placeholder="0.00"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[#94A3B8] font-semibold">
                      Motivo de la Devolución
                    </label>
                    <input
                      type="text"
                      value={refundReason}
                      onChange={e => setRefundReason(e.target.value)}
                      placeholder="Ej. Placa en corto sin repuesto, cliente rechazó..."
                      className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white outline-none focus:border-red-400"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleRefund}
                    className="w-full py-3 bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30 font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
                  >
                    <XCircle size={16} />
                    Devolver Dispositivo & Reintegrar Seña
                  </button>
                </div>

              </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-[#0D121F] border border-slate-800 space-y-4">
                <div className="text-center space-y-1.5">
                  <CheckCircle size={34} className="text-emerald-400 mx-auto" />
                  <h4 className="font-extrabold text-white text-base">
                    {order.isAbandoned ? 'Equipo Absorvido por Abandono' : 'Equipo Entregado y Liquidado'}
                  </h4>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Este equipo ya concluyó su ciclo de taller. Si necesitas una copia del comprobante o historial de garantía, utiliza el botón superior.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80 text-xs">
                  <div className="p-3 rounded-xl bg-[#131926] border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Fecha / Hora de Cierre</span>
                    <span className="font-mono font-bold text-white mt-0.5 block">
                      {order.deliveredAt
                        ? new Date(order.deliveredAt).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })
                        : order.abandonedAt
                        ? new Date(order.abandonedAt).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })
                        : 'No registrada'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#131926] border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Responsable de Cierre</span>
                    <span className="font-bold text-emerald-300 mt-0.5 block">
                      {order.deliveredByName ? `@${order.deliveredByName}` : 'No registrado'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#131926] border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">
                      {Number(order.depositRefunded || 0) > 0
                        ? 'Seña Devuelta'
                        : order.isAbandoned
                        ? 'Precio Activo Abandono'
                        : 'Garantía Vigente'}
                    </span>
                    {Number(order.depositRefunded || 0) > 0 ? (
                      <span className="font-mono font-bold text-rose-400 mt-0.5 block">
                        {formatMoney(order.depositRefunded)} ({order.depositRefundMethod === 'QR' ? 'QR / Banco' : 'Efectivo'})
                      </span>
                    ) : order.isAbandoned ? (
                      <span className="font-mono font-bold text-purple-300 mt-0.5 block">
                        {order.abandonmentSalePrice != null ? formatMoney(order.abandonmentSalePrice) : 'Sin precio asignado'}
                      </span>
                    ) : (
                      <span className="font-bold text-cyan-300 mt-0.5 block">
                        {order.warrantyDisplay || 'Estándar'} {order.warrantyExpiresAt ? `(hasta ${order.warrantyExpiresAt})` : ''}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

      </div>

      {/* Modal Hijo: Agregar Repuesto */}
      <AddLineItemModal
        isOpen={isAddPartOpen}
        onClose={() => setIsAddPartOpen(false)}
        ticketNumber={order.ticketNumber}
        budgetCap={agreedBudget}
        currentCost={totalPartsCost}
        defaultAddToTotal={isRetiroPhase}
        onSuccess={onRefresh}
      />

      {/* Modal Confirmación: Enviado a Reparación */}
      {showSentToRepairModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0D121F] border border-cyan-500/40 rounded-3xl p-6 md:p-8 max-w-md w-full space-y-5 glow-cyan shadow-2xl text-center">
            <div className="w-16 h-16 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 flex items-center justify-center mx-auto glow-cyan-subtle">
              <CheckCircle2 size={36} className="text-[#00E5FF]" />
            </div>

            <div className="space-y-1">
              <span className="px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 text-[10px] font-black uppercase tracking-wider">
                Fase 2: En Reparación
              </span>
              <h3 className="text-xl font-extrabold text-white">¡Enviado a Reparación!</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                El cliente autorizó el presupuesto. El dispositivo ha sido transferido con éxito a la <b>Mesa de Reparación Activa</b>.
              </p>
            </div>

            <div className="bg-[#131926] border border-[#1E293B] rounded-2xl p-4 text-xs space-y-2.5 text-left font-sans">
              <div className="flex justify-between items-center pb-2 border-b border-[#1E293B]">
                <span className="text-slate-400">Nº de Ticket:</span>
                <span className="font-extrabold text-[#00E5FF] font-mono text-sm">#{order.ticketNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Dispositivo:</span>
                <span className="font-bold text-white">{order.device?.brand} {order.device?.model}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Presupuesto Confirmado:</span>
                <span className="font-bold text-emerald-400 font-mono text-sm">{formatMoney(Number(quoteAmount || 0))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Repuestos Asignados:</span>
                <span className="font-semibold text-amber-300">{order.parts?.length || 0} repuestos</span>
              </div>
              {deliveryPromiseDate && (
                <div className="flex justify-between pt-1 border-t border-[#1E293B]/60">
                  <span className="text-slate-400">Fecha de Entrega:</span>
                  <span className="font-semibold text-white font-mono">{deliveryPromiseDate}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowSentToRepairModal(false);
                onRefresh?.();
                onClose();
              }}
              className="w-full py-3.5 bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-95 text-black font-extrabold rounded-xl shadow-lg shadow-[#00E5FF]/20 text-xs transition cursor-pointer"
            >
              Continuar al Taller Activo
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};