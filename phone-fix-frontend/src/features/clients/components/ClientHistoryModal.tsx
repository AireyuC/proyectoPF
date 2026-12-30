import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@apollo/client/react';
import {
  X,
  Wrench,
  Calendar,
  DollarSign,
  FileText,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Zap,
} from 'lucide-react';
import { GET_REPAIR_ORDERS } from '../../../api/graphql';
import { RepairDetailModal } from '../../workshop/components/RepairDetailModal';
import { normalizeMediaUrl } from '../../../utils/network';
import { formatMoney } from '../../../utils/format';

interface ClientHistoryModalProps {
  client: {
    id: number;
    fullName: string;
    ci?: string | null;
    phonePrimary?: string | null;
    phoneReference?: string | null;
    isVip?: boolean;
  } | null;
  onClose: () => void;
}

const getStatusStyle = (status: string) => {
  switch (status) {
    case 'ENTREGADO_REPARADO':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'ENTREGADO_SIN_REPARAR':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    case 'REPARADO_ESPERA':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
    case 'EN_PROCESO':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'ESPERA_CLIENTE':
      return 'bg-purple-500/15 text-purple-300 border-purple-500/30';
    default:
      return 'bg-slate-500/15 text-slate-300 border-slate-500/30';
  }
};

export const ClientHistoryModal: React.FC<ClientHistoryModalProps> = ({ client, onClose }) => {
  const navigate = useNavigate();
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  const { data, loading, refetch } = useQuery<any>(GET_REPAIR_ORDERS, {
    variables: { clientId: client ? Number(client.id) : null },
    skip: !client,
    fetchPolicy: 'cache-and-network',
  });

  const orders: any[] = data?.repairOrders || [];

  const stats = useMemo(() => {
    const totalOrders = orders.length;
    const delivered = orders.filter((o) => o.status === 'ENTREGADO_REPARADO').length;
    const totalSpent = orders.reduce((acc, o) => acc + Number(o.totalCollected || 0), 0);
    const lastVisit = orders[0]?.createdAt
      ? new Date(orders[0].createdAt).toLocaleDateString('es-BO')
      : '—';
    return { totalOrders, delivered, totalSpent, lastVisit };
  }, [orders]);

  if (!client) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 bg-[#0A0E18] border-b border-[#1E293B] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#00E5FF]/20 to-[#3B82F6]/20 border border-[#00E5FF]/35 flex items-center justify-center font-extrabold text-[#00E5FF] shrink-0">
                {client.fullName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                  Historial de Trabajos — {client.fullName}
                </h3>
                <p className="text-[11px] text-[#94A3B8] truncate">
                  CI: <strong className="text-slate-200 font-mono">{client.ci || 'Sin CI'}</strong>
                  {client.phonePrimary ? ` • Tel: ${client.phonePrimary}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#94A3B8] hover:text-white hover:bg-[#131926] transition cursor-pointer shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          {/* 3 Mini KPIs del Cliente */}
          <div className="grid grid-cols-3 gap-2 px-3 sm:px-5 py-3 bg-[#080B11]/60 border-b border-[#1E293B] text-xs shrink-0">
            <div className="bg-[#131926] border border-[#1E293B] rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
                <Wrench size={11} className="text-[#00E5FF]" /> Trabajos
              </div>
              <div className="text-base font-black text-white font-mono mt-0.5">
                {stats.totalOrders}{' '}
                <span className="text-[10px] font-sans font-semibold text-emerald-400">
                  ({stats.delivered} ok)
                </span>
              </div>
            </div>

            <div className="bg-[#131926] border border-[#1E293B] rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
                <DollarSign size={11} className="text-emerald-400" /> Total Cobrado
              </div>
              <div className="text-base font-black text-emerald-400 font-mono mt-0.5">
                {formatMoney(stats.totalSpent)}
              </div>
            </div>

            <div className="bg-[#131926] border border-[#1E293B] rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
                <Calendar size={11} className="text-amber-400" /> Última Visita
              </div>
              <div className="text-sm sm:text-base font-black text-white font-mono mt-0.5">
                {stats.lastVisit}
              </div>
            </div>
          </div>

          {/* Lista de Órdenes */}
          <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
            {loading && orders.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#94A3B8] flex items-center justify-center gap-2">
                <RefreshCw size={15} className="animate-spin text-[#00E5FF]" />
                <span>Cargando historial de trabajos...</span>
              </div>
            ) : orders.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748B] italic border border-dashed border-[#1E293B] rounded-2xl">
                Este cliente aún no tiene trabajos registrados en el taller.
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="bg-[#131926] border border-[#1E293B] hover:border-[#00E5FF]/40 rounded-xl p-3.5 transition space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-extrabold text-[#00E5FF]">
                        #{order.ticketNumber}
                      </span>
                      {order.isQuickService && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold text-[10px] flex items-center gap-0.5">
                          <Zap size={10} /> Rápido
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusStyle(
                          order.status
                        )}`}
                      >
                        {order.statusDisplay}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-[#64748B] font-mono">
                        {order.createdAt
                          ? new Date(order.createdAt).toLocaleDateString('es-BO')
                          : ''}
                      </span>
                      <span className="font-mono font-extrabold text-emerald-400">
                        {formatMoney(order.totalCollected || order.estimatedTotal || 0)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <Smartphone size={13} className="text-[#94A3B8] shrink-0" />
                        <span>
                          {order.device?.brand} {order.device?.model}
                          {order.device?.color ? ` (${order.device.color})` : ''}
                        </span>
                      </div>
                      <p className="text-[#94A3B8] line-clamp-2">
                        {order.authorizedWork || order.issueDescription}
                      </p>
                      {order.warrantyExpiresAt && order.status === 'ENTREGADO_REPARADO' && (
                        <div className="text-[10px] text-cyan-300 flex items-center gap-1 pt-0.5">
                          <ShieldCheck size={11} />
                          <span>
                            Garantía: {order.warrantyDisplay} (vence {order.warrantyExpiresAt})
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {order.status === 'ENTREGADO_REPARADO' && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            navigate(`/?warrantyFrom=${encodeURIComponent(order.ticketNumber)}`);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/40 text-purple-300 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                          title="Abrir reingreso por garantía para este trabajo"
                        >
                          <ShieldCheck size={12} /> Garantía
                        </button>
                      )}
                      {order.invoicePdfUrl && (
                        <a
                          href={normalizeMediaUrl(order.invoicePdfUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-[#0D121F] hover:bg-emerald-500/15 border border-[#1E293B] hover:border-emerald-500/40 text-emerald-300 font-bold text-[11px] flex items-center gap-1 transition"
                          title="Abrir Recibo PDF"
                        >
                          <FileText size={12} /> Recibo
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#00E5FF]/15 hover:bg-[#00E5FF]/25 border border-[#00E5FF]/35 text-[#00E5FF] font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                      >
                        <ExternalLink size={12} /> Ver Detalle
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Reutiliza RepairDetailModal al abrir un trabajo específico */}
      <RepairDetailModal
        isOpen={Boolean(selectedOrder)}
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onRefresh={() => {
          refetch();
        }}
      />
    </>
  );
};
