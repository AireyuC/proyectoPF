import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Users } from 'lucide-react';
import { type ReportTechnicianStat, fmtHours } from '../types';

interface TechnicianActivityChartProps {
  technicians: ReportTechnicianStat[];
}

export const TechnicianActivityChart: React.FC<TechnicianActivityChartProps> = ({ technicians }) => {
  const chartData = useMemo(
    () =>
      technicians.map((t) => ({
        name: t.name,
        reparados: t.repairedCount,
        entregados: t.deliveredCount,
        avgRepairHours: t.avgRepairHours,
      })),
    [technicians]
  );

  return (
    <section className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-[#00E5FF]" />
          <div>
            <h3 className="text-sm font-bold text-white">Actividad por Técnico y Mostrador</h3>
            <p className="text-[11px] text-[#94A3B8]">
              Separa equipos reparados técnicamente de entregas cobradas en caja para evitar cruces de rol.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
            Reparados (Técnico)
          </span>
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00E5FF]" />
            Entregados / Cobrados
          </span>
        </div>
      </div>

      {chartData.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
          <div className="lg:col-span-2 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,41,59,0.4)" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="#64748B"
                  tick={{ fill: '#E2E8F0', fontSize: 11, fontWeight: 600 }}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{
                    backgroundColor: '#0D121F',
                    borderColor: '#1E293B',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="reparados" name="Reparados" fill="#10B981" radius={[6, 6, 0, 0]} barSize={28} />
                <Bar dataKey="entregados" name="Entregados" fill="#00E5FF" radius={[6, 6, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2">
            {chartData.map((t) => (
              <div
                key={t.name}
                className="bg-[#131926] border border-[#1E293B] rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-white">{t.name}</div>
                  <div className="text-[11px] text-[#94A3B8]">
                    Prom. reparación:{' '}
                    <strong className="text-[#00E5FF]">{fmtHours(t.avgRepairHours)}</strong>
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="font-bold text-emerald-400">{t.reparados} rep.</div>
                  <div className="text-[10px] text-cyan-300">{t.entregados} entr.</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="py-8 text-center text-xs text-[#64748B] italic">
          Sin actividad técnica registrada en este rango de fechas.
        </div>
      )}
    </section>
  );
};
