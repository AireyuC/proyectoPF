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
import type { ReportRankItem } from '../types';

const IPHONE_BAR_COLORS = ['#00E5FF', '#22D3EE', '#38BDF8', '#0EA5E9', '#6366F1', '#475569'];
const IPHONE_ACCENTS = ['text-cyan-300', 'text-emerald-300', 'text-indigo-300'];

interface BrandsAndIphoneChartProps {
  topBrands: ReportRankItem[];
  topIphoneModels: ReportRankItem[];
  appleSharePercent: number;
  brandMode: 'brands' | 'models';
  appleOnly: boolean;
  onSelectBrandsMode: () => void;
  onSelectModelsMode: () => void;
}

export const BrandsAndIphoneChart: React.FC<BrandsAndIphoneChartProps> = ({
  topBrands,
  topIphoneModels,
  appleSharePercent,
  brandMode,
  appleOnly,
  onSelectBrandsMode,
  onSelectModelsMode,
}) => {
  const showingModels = brandMode === 'models' || appleOnly;

  const chartData = useMemo(() => {
    if (showingModels) {
      return topIphoneModels.map((m, idx) => ({
        name: m.name,
        count: m.count,
        fill: IPHONE_BAR_COLORS[idx % IPHONE_BAR_COLORS.length],
      }));
    }
    return topBrands.map((b) => ({
      name: b.isApple ? ' Apple' : b.name,
      count: b.count,
      fill: b.isApple ? '#00E5FF' : '#334155',
    }));
  }, [showingModels, topBrands, topIphoneModels]);

  const top3Iphones = topIphoneModels.slice(0, 3);

  return (
    <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-bold text-white">
            {showingModels ? ' Top Modelos iPhone Ingresados' : ' Enfoque Apple & Top Marcas'}
          </h3>
          <p className="text-[11px] text-[#94A3B8]">
            {showingModels
              ? 'Modelos Apple recibidos en el período (catálogo estandarizado hasta iPhone 18 Pro).'
              : 'Volumen de equipos ingresados y participación de Apple en el taller.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex bg-[#131926] border border-[#1E293B] rounded-lg p-0.5 text-[10px]">
            <button
              type="button"
              onClick={onSelectBrandsMode}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                !showingModels
                  ? 'bg-cyan-500/20 text-cyan-300 font-bold'
                  : 'text-[#94A3B8] hover:text-white font-semibold'
              }`}
            >
              Top Marcas
            </button>
            <button
              type="button"
              onClick={onSelectModelsMode}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                showingModels
                  ? 'bg-cyan-500/20 text-cyan-300 font-bold'
                  : 'text-[#94A3B8] hover:text-white font-semibold'
              }`}
            >
               Modelos iPhone
            </button>
          </div>
          <div className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/20 text-[11px] font-black text-white font-mono">
            {Number(appleSharePercent ?? 0).toFixed(0)}% Apple
          </div>
        </div>
      </div>

      <div className="h-56 w-full">
        {chartData.length > 0 ? (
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
                dataKey="name"
                width={118}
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
                formatter={(value: any) => [`${value} equipos`, 'Ingresos']}
              />
              <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={20}>
                {chartData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-[#64748B] italic">
            Sin equipos registrados en este período
          </div>
        )}
      </div>

      {/* Top 3 Modelos iPhone */}
      <div className="mt-4 pt-3 border-t border-[#1E293B]">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] mb-2">
           Top Modelos iPhone del período
        </div>
        {top3Iphones.length > 0 ? (
          <div className="grid grid-cols-3 gap-2 text-center">
            {top3Iphones.map((m, idx) => (
              <div key={m.name} className="bg-[#131926] border border-[#1E293B] rounded-xl p-2">
                <div className="text-[11px] font-bold text-white truncate" title={m.name}>
                  {m.name}
                </div>
                <div className={`text-xs font-mono font-extrabold mt-0.5 ${IPHONE_ACCENTS[idx]}`}>
                  {m.count} eq.
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-[11px] text-[#64748B] italic">
            Aún no ingresaron equipos Apple en este rango de fechas.
          </div>
        )}
      </div>
    </div>
  );
};
