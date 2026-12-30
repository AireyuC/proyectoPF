import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@apollo/client/react';
import {
  Search,
  RefreshCw,
  List,
  LayoutGrid,
  CheckCircle2
} from 'lucide-react';
import { GET_REPAIR_ORDERS } from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';
import { RepairDetailModal } from '../components/RepairDetailModal';
import { WorkshopTableView } from '../components/WorkshopTableView';
import { WhatsAppActionButton } from '../../../components/common/WhatsAppActionButton';

type WorkshopPhase = 'DIAGNOSTICO' | 'ESPERA' | 'REPARACION' | 'RETIRO' | 'ENTREGADOS' | 'TODOS';

export const WorkshopPage: React.FC = () => {
  const [activePhase, setActivePhase] = useState<WorkshopPhase>('DIAGNOSTICO');
  const [viewMode, setViewMode] = useState<'TABLE' | 'CARDS'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'CARDS' : 'TABLE'
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedTicketNumber, setSelectedTicketNumber] = useState<string | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [pageToast, setPageToast] = useState<string | null>(null);

  // Debounce de 250ms para búsqueda eficiente sin disparar una consulta por cada letra
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const { data, loading, refetch } = useQuery<any>(GET_REPAIR_ORDERS, {
    variables: {
      status: null,
      search: debouncedSearch || null,
    },
    fetchPolicy: 'network-only',
  });

  const allOrders: any[] = data?.repairOrders || [];

  // Si venimos del Buscador Global (/taller?ticket=PF-XXXX), abrir ese equipo automáticamente
  useEffect(() => {
    const targetTicket = searchParams.get('ticket');
    if (targetTicket && allOrders.length > 0) {
      const found = allOrders.find((o) => o.ticketNumber === targetTicket);
      if (found) {
        setSelectedTicketNumber(found.ticketNumber);
        setIsDetailOpen(true);
        setSearchParams({}, { replace: true });
      }
    }
  }, [searchParams, allOrders, setSearchParams]);

  // Mantener la orden seleccionada siempre sincronizada con los datos más recientes del refetch
  const selectedOrder = useMemo(() => {
    if (!selectedTicketNumber) return null;
    return allOrders.find((o) => o.ticketNumber === selectedTicketNumber) || null;
  }, [allOrders, selectedTicketNumber]);

  // Conteo de órdenes por las 5 etapas operativas
  const counts = useMemo(() => {
    let diag = 0;
    let espera = 0;
    let rep = 0;
    let retiro = 0;
    let ent = 0;

    allOrders.forEach((o) => {
      if (['RECIBIDO', 'DIAGNOSTICO'].includes(o.status)) {
        diag++;
      } else if (o.status === 'ESPERA_CLIENTE') {
        espera++;
      } else if (o.status === 'EN_PROCESO') {
        rep++;
      } else if (['REPARADO_ESPERA', 'NO_REPARABLE_ESPERA', 'RECHAZADO_ESPERA'].includes(o.status)) {
        retiro++;
      } else if (['ENTREGADO_REPARADO', 'ENTREGADO_SIN_REPARAR', 'DECLARADO_ABANDONO'].includes(o.status)) {
        ent++;
      }
    });

    return { diag, espera, rep, retiro, ent, total: allOrders.length };
  }, [allOrders]);

  // Filtrado por etapa activa
  const displayedOrders = useMemo(() => {
    return allOrders.filter((o) => {
      if (activePhase === 'DIAGNOSTICO') return ['RECIBIDO', 'DIAGNOSTICO'].includes(o.status);
      if (activePhase === 'ESPERA') return o.status === 'ESPERA_CLIENTE';
      if (activePhase === 'REPARACION') return o.status === 'EN_PROCESO';
      if (activePhase === 'RETIRO') return ['REPARADO_ESPERA', 'NO_REPARABLE_ESPERA', 'RECHAZADO_ESPERA'].includes(o.status);
      if (activePhase === 'ENTREGADOS') return ['ENTREGADO_REPARADO', 'ENTREGADO_SIN_REPARAR', 'DECLARADO_ABANDONO'].includes(o.status);
      return true;
    });
  }, [allOrders, activePhase]);

  const handleOpenDetail = (order: any) => {
    setSelectedTicketNumber(order.ticketNumber);
    setIsDetailOpen(true);
  };

  const handleStatusChanged = (newStatus: string, message: string) => {
    setPageToast(message);
    setTimeout(() => setPageToast(null), 3500);
    if (newStatus === 'ESPERA_CLIENTE') setActivePhase('ESPERA');
    else if (newStatus === 'REPARADO_ESPERA' || newStatus === 'NO_REPARABLE_ESPERA' || newStatus === 'RECHAZADO_ESPERA') setActivePhase('RETIRO');
    else if (newStatus === 'ENTREGADO_REPARADO' || newStatus === 'ENTREGADO_SIN_REPARAR' || newStatus === 'DECLARADO_ABANDONO') setActivePhase('ENTREGADOS');
  };

  const getStatusBadge = (status: string, display: string) => {
    switch (status) {
      case 'ENTREGADO_REPARADO':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 whitespace-nowrap inline-flex items-center">
            Entregado
          </span>
        );
      case 'REPARADO_ESPERA':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/40 whitespace-nowrap inline-flex items-center">
            Listo para Retiro
          </span>
        );
      case 'EN_PROCESO':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30 whitespace-nowrap inline-flex items-center">
            En Reparación
          </span>
        );
      case 'DIAGNOSTICO':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap inline-flex items-center">
            En Diagnóstico
          </span>
        );
      case 'RECIBIDO':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap inline-flex items-center">
            Recién Recibido
          </span>
        );
      case 'ESPERA_CLIENTE':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/40 whitespace-nowrap inline-flex items-center">
            Espera Autorización
          </span>
        );
      case 'DECLARADO_ABANDONO':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 whitespace-nowrap inline-flex items-center">
            Activo / Abandono
          </span>
        );
      case 'RECHAZADO_ESPERA':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 whitespace-nowrap inline-flex items-center">
            Rechazado (Retiro)
          </span>
        );
      case 'NO_REPARABLE_ESPERA':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 whitespace-nowrap inline-flex items-center">
            Sin Solución (Retiro)
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#1E293B] text-[#94A3B8] border border-[#334155] whitespace-nowrap inline-flex items-center">
            {display}
          </span>
        );
    }
  };

  const phaseTabs: { key: WorkshopPhase; label: string; count: number; activeCls: string }[] = [
    { key: 'DIAGNOSTICO', label: '1. Por Revisar', count: counts.diag, activeCls: 'border-amber-400 text-amber-300' },
    { key: 'ESPERA', label: '2. Espera Autorización', count: counts.espera, activeCls: 'border-purple-400 text-purple-300' },
    { key: 'REPARACION', label: '3. En Reparación', count: counts.rep, activeCls: 'border-blue-400 text-blue-300' },
    { key: 'RETIRO', label: '4. Listos para Retiro', count: counts.retiro, activeCls: 'border-[#00E5FF] text-[#00E5FF]' },
    { key: 'ENTREGADOS', label: '5. Entregados', count: counts.ent, activeCls: 'border-emerald-400 text-emerald-400' },
    { key: 'TODOS', label: 'Todos', count: counts.total, activeCls: 'border-slate-300 text-white' },
  ];

  return (
    <div className="w-full max-w-[1650px] mx-auto space-y-4">
      {/* 1. CABECERA COMPACTA EN 1 SOLA FILA */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-[#1E293B]">
        <div>
          <h2 className="text-xl font-extrabold text-white tracking-tight">
            Taller Activo
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Haz clic en cualquier equipo para diagnosticar, cotizar, cargar repuestos o entregar.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Buscador integrado en la cabecera */}
          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar ticket, cliente, modelo o IMEI..."
              className="w-full pl-9 pr-3 py-2 bg-[#0D121F] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white text-xs placeholder-[#64748B] outline-none"
            />
          </div>

          {/* Switcher compacto Lista / Tarjetas */}
          <div className="inline-flex items-center bg-[#0D121F] p-1 rounded-xl border border-[#1E293B]">
            <button
              type="button"
              onClick={() => setViewMode('TABLE')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'TABLE'
                  ? 'bg-[#00E5FF]/15 text-[#00E5FF]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <List size={13} />
              <span>Lista</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('CARDS')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'CARDS'
                  ? 'bg-[#00E5FF]/15 text-[#00E5FF]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid size={13} />
              <span>Tarjetas</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            className="p-2 bg-[#0D121F] hover:bg-[#131926] text-[#94A3B8] hover:text-white rounded-xl border border-[#1E293B] transition cursor-pointer"
            title="Actualizar listado"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin text-[#00E5FF]' : ''} />
          </button>
        </div>
      </div>

      {/* 2. BARRA DE 5 ETAPAS LIMPIA (PESTAÑAS DE LÍNEA CON CONTADORES) */}
      <div className="border-b border-[#1E293B] flex items-center gap-1 overflow-x-auto no-scrollbar">
        {phaseTabs.map((tab) => {
          const isActive = activePhase === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActivePhase(tab.key)}
              className={`px-3.5 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                isActive
                  ? tab.activeCls
                  : 'border-transparent text-[#94A3B8] hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                  isActive
                    ? 'bg-white/10 border-current'
                    : 'bg-[#131926] text-[#94A3B8] border-[#1E293B]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. LISTADO PRINCIPAL (TABLA O TARJETAS LIMPIAS) */}
      {loading && allOrders.length === 0 ? (
        <div className="py-16 text-center text-xs text-[#94A3B8] flex items-center justify-center gap-2">
          <RefreshCw size={15} className="animate-spin text-[#00E5FF]" />
          <span>Cargando órdenes de taller...</span>
        </div>
      ) : viewMode === 'TABLE' ? (
        <WorkshopTableView
          orders={displayedOrders}
          onSelectOrder={handleOpenDetail}
          getStatusBadge={getStatusBadge}
        />
      ) : displayedOrders.length === 0 ? (
        <div className="py-16 text-center bg-[#0D121F] rounded-2xl border border-[#1E293B] text-xs text-slate-400">
          No hay equipos en esta etapa.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {displayedOrders.map((order: any) => (
            <div
              key={order.id}
              onClick={() => handleOpenDetail(order)}
              className="bg-[#0D121F] border border-[#1E293B] hover:border-[#00E5FF]/50 rounded-xl p-4 space-y-2.5 cursor-pointer transition"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono font-extrabold text-[#00E5FF] text-xs">
                    #{order.ticketNumber}
                  </span>
                  {order.isQuickService && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold text-[9px]">
                      ⚡ Rápido
                    </span>
                  )}
                  {order.isWarrantyClaim && (
                    <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/35 font-bold text-[9px]">
                      🛡️ Garantía
                    </span>
                  )}
                </div>
                {getStatusBadge(order.status, order.statusDisplay)}
              </div>

              <div>
                <h4 className="font-bold text-white text-sm">
                  {order.device?.brand} {order.device?.model}
                </h4>
                <p className="text-[11px] text-[#94A3B8]">
                  {order.clientName} · <span className="font-mono">{order.clientPhone}</span>
                </p>
              </div>

              <p className="text-xs text-slate-300 line-clamp-2 pt-2 border-t border-[#1E293B]/60">
                {order.authorizedWork || order.issueDescription}
              </p>

              <div className="flex items-center justify-between pt-1 text-[11px]">
                <span className="font-mono text-slate-300">
                  Total:{' '}
                  <strong className="text-white">
                    {order.estimatedTotal > 0
                      ? formatMoney(order.estimatedTotal)
                      : order.isWarrantyClaim
                      ? 'Garantía (Bs. 0)'
                      : 'Por cotizar'}
                  </strong>
                </span>
                <div className="flex items-center gap-2">
                  {order.estimatedTotal > 0 ? (
                    order.remainingBalance > 0 ? (
                      <span className="font-mono font-bold text-[#00E5FF]">
                        Saldo: {formatMoney(order.remainingBalance)}
                      </span>
                    ) : (
                      <span className="font-mono font-bold text-emerald-400">Pagado</span>
                    )
                  ) : (
                    <span className="font-mono text-[#64748B]">Saldo: —</span>
                  )}
                  <WhatsAppActionButton
                    phonePrimary={order.clientPhone}
                    phoneReference={order.clientPhoneReference}
                    message={`Hola ${order.clientName}, te escribimos de PhoneFix sobre tu ticket #${order.ticketNumber}.`}
                    iconSize={13}
                    className="p-1.5 rounded-lg bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/25 inline-flex items-center gap-0.5 cursor-pointer"
                    title="WhatsApp"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4. MODAL WORKSPACE 2 COLUMNAS */}
      <RepairDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        order={selectedOrder}
        onRefresh={() => refetch()}
        onStatusChanged={handleStatusChanged}
      />

      {/* Toast no intrusivo inferior derecho */}
      {pageToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-[#131926] border border-[#00E5FF]/50 text-white text-xs font-bold shadow-2xl flex items-center gap-2">
          <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
          <span>{pageToast}</span>
        </div>
      )}
    </div>
  );
};
