import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { type ReportEvolutionPoint, fmtBs } from '../types';

interface RevenueEvolutionChartProps {
  data: ReportEvolutionPoint[];
}

export const RevenueEvolutionChart: React.FC<RevenueEvolutionChartProps> = ({ data }) => {
  return (
    <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 lg:col-span-2 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-bold text-white">Evolución de Ingresos vs. Ganancia Neta</h3>
          <p className="text-[11px] text-[#94A3B8]">
            Facturación cobrada frente a ganancia libre después de repuestos pagados y gastos menores.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00E5FF]" />
            Ingresos
          </span>
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
            Ganancia Neta
          </span>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradRev" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00E5FF" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#00E5FF" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradProfit" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,41,59,0.5)" />
            <XAxis dataKey="label" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
            <YAxis
              stroke="#64748B"
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              tickFormatter={(v) => `Bs ${v}`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0D121F',
                borderColor: '#1E293B',
                borderRadius: '0.75rem',
                fontSize: '12px',
              }}
              formatter={(value: any, name: any) => [
                fmtBs(Number(value)),
                name === 'revenue' ? 'Ingresos' : 'Ganancia Neta',
              ]}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="#00E5FF"
              strokeWidth={2.5}
              fill="url(#gradRev)"
            />
            <Area
              type="monotone"
              dataKey="netProfit"
              stroke="#10B981"
              strokeWidth={2.5}
              fill="url(#gradProfit)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
