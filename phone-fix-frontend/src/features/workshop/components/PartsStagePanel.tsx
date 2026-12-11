import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  XCircle
} from 'lucide-react';
import { formatMoney } from '../../../utils/format';

interface PartsStagePanelProps {
  order: any;
  isOrderClosed: boolean;
  isReparacionPhase: boolean;
  isRetiroPhase: boolean;
  agreedBudget: number;
  totalPartsCost: number;
  grossProfit: number;
  isOverBudget: boolean;
  unpaidExternalParts: any[];
  unpaidExternalTotal: number;
  removingPart: boolean;
  updatingStatus: boolean;
  onOpenAddPart: () => void;
  onRemovePart: (part: any) => void;
  onMarkReadyForPickup: () => void;
  onMarkUnrepairable: () => void;
  onGoToDelivery: () => void;
}

export const PartsStagePanel: React.FC<PartsStagePanelProps> = ({
  order,
  isOrderClosed,
  isReparacionPhase,
  isRetiroPhase,
  agreedBudget,
  totalPartsCost,
  grossProfit,
  isOverBudget,
  unpaidExternalParts,
  unpaidExternalTotal,
  removingPart,
  updatingStatus,
  onOpenAddPart,
  onRemovePart,
  onMarkReadyForPickup,
  onMarkUnrepairable,
  onGoToDelivery,
}) => {
  const parts: any[] = order.parts || [];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-xs">
        {/* Tira Resumen de 1 sola línea (reemplaza las 3 tarjetas KPI gigantes) */}
        <div className="px-4 py-3 rounded-xl bg-[#080B11] border border-[#1E293B] flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="block text-[10px] uppercase font-bold text-[#64748B]">Presupuesto Cliente</span>
            <strong className="text-sm font-mono text-white">{formatMoney(agreedBudget)}</strong>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold text-[#64748B]">Costo Repuestos</span>
            <strong className={`text-sm font-mono ${isOverBudget ? 'text-rose-400' : 'text-amber-400'}`}>
              {formatMoney(totalPartsCost)}
            </strong>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold text-[#64748B]">Margen Taller</span>
            <strong className={`text-sm font-mono ${grossProfit < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {formatMoney(grossProfit)}
            </strong>
          </div>
          {!isOrderClosed && (
            <button
              type="button"
              onClick={onOpenAddPart}
              className="px-3.5 py-2 rounded-xl bg-[#00E5FF] hover:brightness-110 text-[#080B11] font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-md shadow-[#00E5FF]/15"
            >
              <Plus size={14} /> Agregar Repuesto / Extra
            </button>
          )}
        </div>

        {/* Alerta de sobrepresupuesto */}
        {isOverBudget && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-300 flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0" />
            <span>
              El costo de repuestos ({formatMoney(totalPartsCost)}) supera el presupuesto acordado ({formatMoney(agreedBudget)}).
            </span>
          </div>
        )}

        {/* Aviso no bloqueante de deuda a caseta */}
        {unpaidExternalParts.length > 0 && (
          <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0 text-amber-400" />
            <span>
              <strong>{unpaidExternalParts.length} pieza(s) a crédito</strong> ({formatMoney(unpaidExternalTotal)}) pendientes de liquidar en <strong>Deudas & Casetas</strong>.
            </span>
          </div>
        )}

        {/* Tabla limpia de piezas */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E293B] text-[10px] uppercase tracking-wider text-[#64748B]">
                <th className="py-2 pr-3 font-bold">Pieza / Accesorio</th>
                <th className="py-2 px-3 font-bold">Origen / Caseta</th>
                <th className="py-2 px-3 font-bold">Estado Pago</th>
                <th className="py-2 px-3 font-bold text-right">Costo</th>
                {!isOrderClosed && <th className="py-2 pl-2 text-right"></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]/60">
              {parts.length === 0 ? (
                <tr>
                  <td colSpan={isOrderClosed ? 4 : 5} className="py-10 text-center text-[#64748B]">
                    No hay repuestos ni accesorios registrados en esta orden.
                  </td>
                </tr>
              ) : (
                parts.map((p: any) => (
                  <tr key={p.id} className="hover:bg-[#131926]/50 transition">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                        <span>{p.name}</span>
                        {p.addsToTotal && Number(p.price || 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                            +{formatMoney(p.price)} al total
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[#94A3B8]">
                      {p.sourceType === 'INTERNAL'
                        ? 'Stock Propio'
                        : p.supplierName || 'Caseta Externa'}
                    </td>
                    <td className="py-2.5 px-3">
                      {p.sourceType === 'INTERNAL' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          Almacén Propio
                        </span>
                      ) : p.isPaid ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          Pagado ({p.paymentMethod === 'QR' ? 'QR' : 'Ef.'})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                          Deuda Pendiente
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-200 whitespace-nowrap">
                      {formatMoney(p.cost)}
                    </td>
                    {!isOrderClosed && (
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          disabled={removingPart}
                          onClick={() => onRemovePart(p)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer disabled:opacity-40"
                          title="Eliminar pieza"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer fijo de decisiones de Reparación */}
      <div className="px-5 py-3 bg-[#131926] border-t border-[#1E293B] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        {isReparacionPhase ? (
          <>
            <button
              type="button"
              disabled={updatingStatus}
              onClick={onMarkUnrepairable}
              className="px-3 py-2 rounded-xl border border-rose-500/35 text-rose-400 hover:bg-rose-500/15 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <XCircle size={14} /> Sin Solución → Retiro
            </button>
            <button
              type="button"
              disabled={updatingStatus}
              onClick={onMarkReadyForPickup}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:brightness-110 text-[#04130D] font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-lg shadow-emerald-500/20 disabled:opacity-50"
            >
              <CheckCircle2 size={15} /> Marcar Listo para Retiro
            </button>
          </>
        ) : (
          <>
            <span className="text-[11px] text-[#64748B]">
              {parts.length} pieza(s) registradas • Costo total: {formatMoney(totalPartsCost)}
            </span>
            {isRetiroPhase && (
              <button
                type="button"
                onClick={onGoToDelivery}
                className="px-3.5 py-2 rounded-xl bg-[#00E5FF] text-[#080B11] font-extrabold text-xs hover:brightness-110 transition cursor-pointer"
              >
                Ir a Entrega y Cobro →
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
