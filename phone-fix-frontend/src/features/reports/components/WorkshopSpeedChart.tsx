import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ResponsiveContainer,
} from 'recharts';
import { AlertTriangle, XCircle, Archive } from 'lucide-react';
import type { ReportSpeedBucket } from '../types';

const SPEED_COLORS: Record<string, string> = {
  emerald: '#10B981',
  cyan: '#00E5FF',
  amber: '#F59E0B',
  rose: '#EF4444',
};

interface WorkshopSpeedChartProps {
  speedBuckets: ReportSpeedBucket[];
  sameDayPercent: number;
  unrepairedCount: number;
  rejectedCount: number;
  abandonedCount: number;
}

export const WorkshopSpeedChart: React.FC<WorkshopSpeedChartProps> = ({
  speedBuckets,
  sameDayPercent,
  unrepairedCount,
  rejectedCount,
  abandonedCount,
}) => {
  const chartData = useMemo(
    () =>
      speedBuckets.map((b) => ({
        label: b.label,
        count: b.count,
        fill: SPEED_COLORS[b.colorKey] || '#00E5FF',
      })),
    [speedBuckets]
  );

  return (
    <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-bold text-white">Rapidez de Reparación del Taller</h3>
          <p className="text-[11px] text-[#94A3B8]">
            Tiempo real desde ingreso hasta "Listo para Retiro" (general, sin depender de componentes).
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-bold text-emerald-300 shrink-0">
          {Number(sameDayPercent ?? 0).toFixed(0)}% en el día
        </span>
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,41,59,0.4)" horizontal={false} />
            <XAxis
              type="number"
              allowDecimals={false}
              stroke="#64748B"
              tick={{ fill: '#94A3B8', fontSize: 11 }}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={132}
              stroke="#64748B"
              tick={{ fill: '#E2E8F0', fontSize: 11, fontWeight: 600 }}
            />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.03)' }}
              contentStyle={{
                backgroundColor: '#0D121F',
                borderColor: '#1E293B',
                borderRadius: '0.75rem',
                fontSize: '12px',
              }}
              formatter={(value: any) => [`${value} equipos`, 'Cantidad']}
            />
            <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={22}>
              {chartData.map((entry, idx) => (
                <Cell key={idx} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Trabajos No Concretados y Rechazados por Cliente */}
      <div className="mt-4 pt-3 border-t border-[#1E293B]">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] mb-2">
          Trabajos No Concretados y Rechazados
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-rose-500/10 border border-rose-500/25 rounded-xl p-2">
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-rose-300">
              <XCircle size={12} />
              <span>Sin Reparar</span>
            </div>
            <div className="text-base font-mono font-black text-white mt-0.5">
              {unrepairedCount}
            </div>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-2">
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-amber-300">
              <AlertTriangle size={12} />
              <span>Rechazados</span>
            </div>
            <div className="text-base font-mono font-black text-white mt-0.5">{rejectedCount}</div>
          </div>

          <div className="bg-slate-500/10 border border-slate-500/25 rounded-xl p-2">
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-slate-300">
              <Archive size={12} />
              <span>Abandonados</span>
            </div>
            <div className="text-base font-mono font-black text-white mt-0.5">
              {abandonedCount}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
