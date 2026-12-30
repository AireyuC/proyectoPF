import React, { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { BarChart3, RefreshCw, AlertTriangle } from 'lucide-react';
import { GET_WORKSHOP_REPORTS } from '../../../api/graphql';
import type { ChannelFilter, PeriodPreset, WorkshopReportsData } from '../types';
import { ReportsKpiGrid } from '../components/ReportsKpiGrid';
import { RevenueEvolutionChart } from '../components/RevenueEvolutionChart';
import { DistributionDonutChart } from '../components/DistributionDonutChart';
import { BrandsAndIphoneChart } from '../components/BrandsAndIphoneChart';
import { WorkshopSpeedChart } from '../components/WorkshopSpeedChart';
import { TechnicianActivityChart } from '../components/TechnicianActivityChart';

const toIsoDate = (d: Date) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const getPresetRange = (preset: Exclude<PeriodPreset, 'custom'>): { from: string; to: string } => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (preset === 'today') {
    const s = toIsoDate(today);
    return { from: s, to: s };
  }
  if (preset === '7d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return { from: toIsoDate(start), to: toIsoDate(today) };
  }
  if (preset === 'prev') {
    const firstPrev = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const lastPrev = new Date(today.getFullYear(), today.getMonth(), 0);
    return { from: toIsoDate(firstPrev), to: toIsoDate(lastPrev) };
  }
  const firstCurr = new Date(today.getFullYear(), today.getMonth(), 1);
  return { from: toIsoDate(firstCurr), to: toIsoDate(today) };
};

export const ReportsPage: React.FC = () => {
  const initialRange = useMemo(() => getPresetRange('month'), []);
  const [period, setPeriod] = useState<PeriodPreset>('month');
  const [dateFrom, setDateFrom] = useState<string>(initialRange.from);
  const [dateTo, setDateTo] = useState<string>(initialRange.to);
  const [channel, setChannel] = useState<ChannelFilter>('ALL');
  const [appleOnly, setAppleOnly] = useState<boolean>(false);
  const [brandMode, setBrandMode] = useState<'brands' | 'models'>('brands');

  const { data, loading, error, refetch } = useQuery<{ workshopReports: WorkshopReportsData }>(
    GET_WORKSHOP_REPORTS,
    {
      variables: { dateFrom, dateTo, channel, appleOnly },
      fetchPolicy: 'cache-and-network',
    }
  );

  const r = data?.workshopReports;

  const handleSelectPeriod = (p: Exclude<PeriodPreset, 'custom'>) => {
    setPeriod(p);
    const range = getPresetRange(p);
    setDateFrom(range.from);
    setDateTo(range.to);
  };

  const handleToggleApple = () => {
    setAppleOnly((prev) => {
      const next = !prev;
      if (next) setBrandMode('models');
      return next;
    });
  };

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto pb-8">
      {/* HEADER Y BARRA DE FILTROS */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="p-2 rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF]/30 text-[#00E5FF]">
            <BarChart3 size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl md:text-2xl font-extrabold tracking-tight text-white">
                Reportes del Taller
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                Enfoque Apple & Rentabilidad
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Resumen ejecutivo de rentabilidad, modelos Apple, rapidez de reparación y desempeño del equipo.
            </p>
          </div>
        </div>

        {/* Filtros en una sola barra */}
        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <div className="inline-flex max-w-full overflow-x-auto no-scrollbar bg-[#0D121F] border border-[#1E293B] rounded-xl p-1 text-xs whitespace-nowrap">
            {(
              [
                ['today', 'Hoy'],
                ['7d', '7 días'],
                ['month', 'Este mes'],
                ['prev', 'Mes pasado'],
              ] as Array<[Exclude<PeriodPreset, 'custom'>, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectPeriod(key)}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  period === key
                    ? 'bg-[#00E5FF]/15 text-[#00E5FF] font-bold border border-[#00E5FF]/30'
                    : 'text-[#94A3B8] hover:text-white font-semibold'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPeriod('custom')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                period === 'custom'
                  ? 'bg-[#00E5FF]/15 text-[#00E5FF] font-bold border border-[#00E5FF]/30'
                  : 'text-[#94A3B8] hover:text-white font-semibold'
              }`}
            >
              Rango
            </button>
          </div>

          {period === 'custom' && (
            <div className="flex flex-wrap items-center gap-1.5 bg-[#0D121F] border border-[#1E293B] rounded-xl px-2.5 py-1.5 text-xs w-full sm:w-auto">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="flex-1 sm:flex-none bg-transparent text-white outline-none text-xs"
              />
              <span className="text-[#64748B]">→</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="flex-1 sm:flex-none bg-transparent text-white outline-none text-xs"
              />
            </div>
          )}

          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as ChannelFilter)}
            className="bg-[#0D121F] border border-[#1E293B] text-slate-200 text-xs font-semibold rounded-xl px-3 py-2 outline-none focus:border-[#00E5FF]"
          >
            <option value="ALL">Canal: Todos</option>
            <option value="EFECTIVO">Solo Efectivo</option>
            <option value="QR">Solo QR / Banco</option>
          </select>

          <button
            type="button"
            onClick={handleToggleApple}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              appleOnly
                ? 'bg-white text-black border-white'
                : 'bg-[#0D121F] border-[#1E293B] hover:border-white/40 text-slate-200'
            }`}
          >
            <span></span>
            <span>{appleOnly ? 'Solo Apple' : 'Todas las marcas'}</span>
          </button>

          <button
            type="button"
            onClick={() => refetch()}
            title="Actualizar reportes"
            className="p-2 rounded-xl bg-[#0D121F] border border-[#1E293B] hover:border-[#00E5FF]/50 text-[#94A3B8] hover:text-[#00E5FF] transition cursor-pointer"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin text-[#00E5FF]' : ''} />
          </button>
        </div>
      </div>

      {/* ALERTA DE ERROR */}
      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3.5 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle size={15} className="shrink-0" />
          <span>Error al cargar los reportes: {error.message}</span>
        </div>
      )}

      {/* 4 TARJETAS KPI EJECUTIVAS */}
      <ReportsKpiGrid report={r} />

      {/* FILA 1: EVOLUCIÓN DE INGRESOS (2/3) + DONUT DISTRIBUCIÓN (1/3) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <RevenueEvolutionChart data={r?.evolution || []} />
        <DistributionDonutChart
          cashTotal={r?.cashTotal ?? 0}
          qrTotal={r?.qrTotal ?? 0}
          workshopRevenue={r?.workshopRevenue ?? 0}
          posRevenue={r?.posRevenue ?? 0}
        />
      </section>

      {/* FILA 2: ENFOQUE APPLE / MODELOS (1/2) + RAPIDEZ & NO CONCRETADOS (1/2) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <BrandsAndIphoneChart
          topBrands={r?.topBrands || []}
          topIphoneModels={r?.topIphoneModels || []}
          appleSharePercent={r?.appleSharePercent ?? 0}
          brandMode={brandMode}
          appleOnly={appleOnly}
          onSelectBrandsMode={() => {
            setAppleOnly(false);
            setBrandMode('brands');
          }}
          onSelectModelsMode={() => setBrandMode('models')}
        />
        <WorkshopSpeedChart
          speedBuckets={r?.speedBuckets || []}
          sameDayPercent={r?.sameDayPercent ?? 0}
          unrepairedCount={r?.unrepairedCount ?? 0}
          rejectedCount={r?.rejectedCount ?? 0}
          abandonedCount={r?.abandonedCount ?? 0}
        />
      </section>

      {/* FILA 3: ACTIVIDAD POR TÉCNICO Y MOSTRADOR */}
      <TechnicianActivityChart technicians={r?.technicians || []} />
    </div>
  );
};
