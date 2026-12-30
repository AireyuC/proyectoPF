import React from 'react';
import { Clock, DollarSign, TrendingUp, CheckCircle2 } from 'lucide-react';
import { type WorkshopReportsData, fmtBs, fmtHours } from '../types';

interface ReportsKpiGridProps {
  report?: WorkshopReportsData;
}

export const ReportsKpiGrid: React.FC<ReportsKpiGridProps> = ({ report: r }) => {
  return (
    <section className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3.5">
      {/* KPI 1: Ingresos */}
      <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Ingresos Totales
          </span>
          <DollarSign size={15} className="text-[#00E5FF]" />
        </div>
        <div className="text-lg sm:text-2xl font-black text-white mt-1.5 font-mono">
          {fmtBs(r?.totalRevenue ?? 0)}
        </div>
        <div className="flex items-center gap-2 mt-2 text-[11px] text-[#94A3B8] flex-wrap">
          <span>
            Taller: <strong className="text-slate-200">{fmtBs(r?.workshopRevenue ?? 0)}</strong>
          </span>
          <span>•</span>
          <span>
            Mostrador: <strong className="text-slate-200">{fmtBs(r?.posRevenue ?? 0)}</strong>
          </span>
        </div>
      </div>

      {/* KPI 2: Ganancia Neta */}
      <div className="bg-[#0D121F] border border-emerald-500/25 rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Ganancia Neta
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-bold flex items-center gap-1">
            <TrendingUp size={11} />
            {Number(r?.marginPercent ?? 0).toFixed(0)}% margen
          </span>
        </div>
        <div
          className={`text-lg sm:text-2xl font-black mt-1.5 font-mono ${
            (r?.netProfit ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {fmtBs(r?.netProfit ?? 0)}
        </div>
        <div className="text-[11px] text-[#94A3B8] mt-2">
          Repuestos y salidas:{' '}
          <strong className="text-rose-300">-{fmtBs(r?.totalExpenses ?? 0)}</strong>
        </div>
      </div>

      {/* KPI 3: Tiempo Promedio */}
      <div className="bg-[#0D121F] border border-cyan-500/25 rounded-2xl p-4 shadow-[0_0_20px_rgba(0,229,255,0.08)]">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Tiempo Prom. Reparación
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 font-bold flex items-center gap-1">
            <Clock size={10} />
            Ingreso → Listo
          </span>
        </div>
        <div className="text-lg sm:text-2xl font-black text-[#00E5FF] mt-1.5 font-mono">
          {fmtHours(r?.avgRepairHours ?? 0)}
        </div>
        <div className="flex items-center gap-2 mt-2 text-[11px] text-[#94A3B8]">
          <span>
             Apple: <strong className="text-white">{fmtHours(r?.avgRepairHoursApple ?? 0)}</strong>
          </span>
          <span>•</span>
          <span>
            Otras: <strong className="text-slate-300">{fmtHours(r?.avgRepairHoursOther ?? 0)}</strong>
          </span>
        </div>
      </div>

      {/* KPI 4: Equipos Entregados */}
      <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Equipos Entregados
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 font-bold flex items-center gap-1">
            <CheckCircle2 size={11} />
            {Number(r?.successRate ?? 0).toFixed(0)}% éxito
          </span>
        </div>
        <div className="text-lg sm:text-2xl font-black text-white mt-1.5 font-mono">
          {r?.deliveredCount ?? 0} equipos
        </div>
        <div className="flex items-center justify-between mt-2 text-[11px] text-[#94A3B8] gap-2">
          <span>
            Ticket prom: <strong className="text-slate-200">{fmtBs(r?.avgTicket ?? 0)}</strong>
          </span>
          <span className="text-amber-300 font-semibold truncate">
            Deuda: {fmtBs(r?.pendingSupplierDebt ?? 0)}
          </span>
        </div>
      </div>
    </section>
  );
};
