import React, { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { fmtBs } from '../types';

interface DistributionDonutChartProps {
  cashTotal: number;
  qrTotal: number;
  workshopRevenue: number;
  posRevenue: number;
}

export const DistributionDonutChart: React.FC<DistributionDonutChartProps> = ({
  cashTotal,
  qrTotal,
  workshopRevenue,
  posRevenue,
}) => {
  const [mode, setMode] = useState<'channel' | 'origin'>('channel');

  const donutData = useMemo(() => {
    if (mode === 'channel') {
      return [
        { name: 'Efectivo', value: Math.max(0, Number(cashTotal || 0)), color: '#10B981' },
        { name: 'QR / Banco', value: Math.max(0, Number(qrTotal || 0)), color: '#3B82F6' },
      ];
    }
    return [
      { name: 'Reparaciones', value: Math.max(0, Number(workshopRevenue || 0)), color: '#00E5FF' },
      { name: 'Mostrador', value: Math.max(0, Number(posRevenue || 0)), color: '#A855F7' },
    ];
  }, [mode, cashTotal, qrTotal, workshopRevenue, posRevenue]);

  const total = useMemo(() => donutData.reduce((acc, item) => acc + item.value, 0), [donutData]);

  return (
    <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-bold text-white">
            {mode === 'channel' ? 'Efectivo vs. QR' : 'Taller vs. Mostrador'}
          </h3>
          <p className="text-[11px] text-[#94A3B8]">
            {mode === 'channel' ? 'Proporción por medio de pago' : 'Origen de los ingresos'}
          </p>
        </div>
        <div className="inline-flex bg-[#131926] border border-[#1E293B] rounded-lg p-0.5 text-[10px]">
          <button
            type="button"
            onClick={() => setMode('channel')}
            className={`px-2 py-1 rounded-md cursor-pointer transition ${
              mode === 'channel'
                ? 'bg-cyan-500/20 text-cyan-300 font-bold'
                : 'text-[#94A3B8] hover:text-white font-semibold'
            }`}
          >
            Efec / QR
          </button>
          <button
            type="button"
            onClick={() => setMode('origin')}
            className={`px-2 py-1 rounded-md cursor-pointer transition ${
              mode === 'origin'
                ? 'bg-cyan-500/20 text-cyan-300 font-bold'
                : 'text-[#94A3B8] hover:text-white font-semibold'
            }`}
          >
            Origen
          </button>
        </div>
      </div>

      <div className="relative h-48 w-full flex items-center justify-center">
        {total > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={donutData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={80}
                paddingAngle={3}
                stroke="#0D121F"
                strokeWidth={3}
              >
                {donutData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0D121F',
                  borderColor: '#1E293B',
                  borderRadius: '0.75rem',
                  fontSize: '12px',
                }}
                formatter={(value: any) => [fmtBs(Number(value)), 'Monto']}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-xs text-[#64748B] italic">Sin cobros en este período</div>
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[10px] uppercase tracking-wider text-[#94A3B8] font-semibold">
            Total
          </span>
          <span className="text-base font-black text-white font-mono">{fmtBs(total)}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
        {donutData.map((item) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div
              key={item.name}
              className="bg-[#131926] border border-[#1E293B] rounded-xl px-2.5 py-2 flex items-center justify-between"
            >
              <span className="flex items-center gap-1.5 text-slate-300 truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate">{item.name}</span>
              </span>
              <span className="font-mono font-bold text-white">{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
