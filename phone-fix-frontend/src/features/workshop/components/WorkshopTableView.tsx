import React from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock
} from 'lucide-react';
import { formatMoney } from '../../../utils/format';

interface WorkshopTableViewProps {
  orders: any[];
  onSelectOrder: (order: any) => void;
  getStatusBadge: (status: string, display: string) => React.ReactNode;
}

export const WorkshopTableView: React.FC<WorkshopTableViewProps> = ({
  orders,
  onSelectOrder,
  getStatusBadge,
}) => {
  if (orders.length === 0) {
    return (
      <div className="py-16 text-center bg-[#0D121F] rounded-2xl border border-[#1E293B] text-xs text-slate-400">
        No hay equipos en esta etapa del taller.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-[#1E293B] bg-[#0D121F]">
      <table className="w-full min-w-[980px] text-left border-collapse text-xs">
        <thead className="bg-[#131926] text-[#64748B] border-b border-[#1E293B] text-[10px] uppercase tracking-wider font-bold">
          <tr>
            <th className="py-3 px-4 whitespace-nowrap">Ticket</th>
            <th className="py-3 px-4 whitespace-nowrap">Equipo</th>
            <th className="py-3 px-4 whitespace-nowrap">Cliente</th>
            <th className="py-3 px-4">Falla / Trabajo</th>
            <th className="py-3 px-4 text-right whitespace-nowrap">Presupuesto</th>
            <th className="py-3 px-4 text-right whitespace-nowrap">Saldo</th>
            <th className="py-3 px-4 whitespace-nowrap">Entrega Est.</th>
            <th className="py-3 px-4 text-center whitespace-nowrap">Días</th>
            <th className="py-3 px-4 whitespace-nowrap">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#1E293B]/60">
          {orders.map((order) => {
            const isOverdue = order.isAbandonmentEligible;
            const days = order.daysInWorkshop || 0;

            return (
              <tr
                key={order.id}
                onClick={() => onSelectOrder(order)}
                className={`hover:bg-[#131926]/80 transition-colors cursor-pointer group ${
                  isOverdue ? 'bg-purple-950/20' : ''
                }`}
              >
                <td className="py-3 px-4 font-mono font-extrabold text-[#00E5FF] group-hover:underline whitespace-nowrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span>#{order.ticketNumber}</span>
                    {order.isQuickService && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-sans font-bold text-[9px] no-underline">
                        ⚡ Rápido
                      </span>
                    )}
                    {order.isWarrantyClaim && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/35 font-sans font-bold text-[9px] no-underline">
                        🛡️ Garantía
                      </span>
                    )}
                  </div>
                </td>

                <td className="py-3 px-4 whitespace-nowrap">
                  <div className="font-bold text-white group-hover:text-cyan-200 transition-colors">
                    {order.device?.brand} {order.device?.model}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    {order.device?.color || 'Sin color'}
                  </div>
                </td>

                <td className="py-3 px-4 whitespace-nowrap">
                  <div className="font-medium text-slate-200">{order.clientName}</div>
                  <div className="text-[11px] text-[#64748B] font-mono">{order.clientPhone}</div>
                </td>

                <td className="py-3 px-4 max-w-[300px]">
                  <div className="text-slate-200 truncate" title={order.authorizedWork || order.issueDescription}>
                    {order.authorizedWork || order.issueDescription}
                  </div>
                  {order.technicianNotes && (
                    <div className="text-[11px] text-[#64748B] truncate" title={order.technicianNotes}>
                      Diag: {order.technicianNotes}
                    </div>
                  )}
                </td>

                <td className="py-3 px-4 text-right font-mono whitespace-nowrap">
                  {order.estimatedTotal === 0 ? (
                    order.isWarrantyClaim ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/35">
                        Garantía (Bs. 0)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        Por cotizar
                      </span>
                    )
                  ) : (
                    <strong className="text-white">{formatMoney(order.estimatedTotal)}</strong>
                  )}
                </td>

                <td className="py-3 px-4 text-right font-mono font-bold whitespace-nowrap">
                  {order.estimatedTotal === 0 ? (
                    <span className="text-[#64748B] font-normal">—</span>
                  ) : order.remainingBalance > 0 ? (
                    <span className="text-[#00E5FF]">{formatMoney(order.remainingBalance)}</span>
                  ) : (
                    <span className="text-emerald-400">Pagado</span>
                  )}
                </td>

                <td className="py-3 px-4 font-mono text-[11px] text-[#94A3B8] whitespace-nowrap">
                  {order.deliveryPromiseDate ? (
                    <span className="inline-flex items-center gap-1 text-slate-200">
                      <Calendar size={11} className="text-[#00E5FF]" />
                      {order.deliveryPromiseDate}
                    </span>
                  ) : (
                    <span className="text-[#64748B]">—</span>
                  )}
                </td>

                <td className="py-3 px-4 text-center whitespace-nowrap">
                  {isOverdue ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/25 text-purple-200 border border-purple-500/50 inline-flex items-center gap-1">
                      <AlertTriangle size={11} /> {days}d
                    </span>
                  ) : (
                    <span className={`text-[11px] font-mono inline-flex items-center gap-1 ${days > 15 ? 'text-amber-400' : 'text-[#64748B]'}`}>
                      <Clock size={11} /> {days}d
                    </span>
                  )}
                </td>

                <td className="py-3 px-4 whitespace-nowrap">
                  {getStatusBadge(order.status, order.statusDisplay)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
