import React, { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import {
  BarChart3,
  Clock,
  DollarSign,
  TrendingUp,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  XCircle,
  Archive,
  Users,
} from 'lucide-react';
import { GET_WORKSHOP_REPORTS } from '../../../api/graphql';

type PeriodPreset = 'today' | '7d' | 'month' | 'prev' | 'custom';
type ChannelFilter = 'ALL' | 'EFECTIVO' | 'QR';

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
  // 'month'
  const firstCurr = new Date(today.getFullYear(), today.getMonth(), 1);
  return { from: toIsoDate(firstCurr), to: toIsoDate(today) };
};

const fmtBs = (v: number) =>
  `Bs. ${Number(v || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

const fmtHours = (h: number) => {
  if (!h || h <= 0) return '0 h';
  if (h >= 48) return `${(h / 24).toFixed(1)} d`;
  return `${h.toFixed(1)} h`;
};

const SPEED_COLORS: Record<string, string> = {
  emerald: '#10B981',
  cyan: '#00E5FF',
  amber: '#F59E0B',
  rose: '#EF4444',
};

const IPHONE_BAR_COLORS = ['#00E5FF', '#22D3EE', '#38BDF8', '#0EA5E9', '#6366F1', '#475569'];

export const ReportsPage: React.FC = () => {
  const initialRange = useMemo(() => getPresetRange('month'), []);
  const [period, setPeriod] = useState<PeriodPreset>('month');
  const [dateFrom, setDateFrom] = useState<string>(initialRange.from);
  const [dateTo, setDateTo] = useState<string>(initialRange.to);
  const [channel, setChannel] = useState<ChannelFilter>('ALL');
  const [appleOnly, setAppleOnly] = useState<boolean>(false);
  const [donutMode, setDonutMode] = useState<'channel' | 'origin'>('channel');
  const [brandMode, setBrandMode] = useState<'brands' | 'models'>('brands');

  const { data, loading, refetch } = useQuery<any>(GET_WORKSHOP_REPORTS, {
    variables: { dateFrom, dateTo, channel, appleOnly },
    fetchPolicy: 'cache-and-network',
  });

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

  const donutData = useMemo(() => {
    if (!r) return [];
    if (donutMode === 'channel') {
      return [
        { name: 'Efectivo', value: Math.max(0, Number(r.cashTotal || 0)), color: '#10B981' },
        { name: 'QR / Banco', value: Math.max(0, Number(r.qrTotal || 0)), color: '#3B82F6' },
      ];
    }
    return [
      { name: 'Reparaciones', value: Math.max(0, Number(r.workshopRevenue || 0)), color: '#00E5FF' },
      { name: 'Mostrador', value: Math.max(0, Number(r.posRevenue || 0)), color: '#A855F7' },
    ];
  }, [r, donutMode]);

  const donutTotal = useMemo(
    () => donutData.reduce((acc, item) => acc + item.value, 0),
    [donutData]
  );

  const showingModels = brandMode === 'models' || appleOnly;
  const brandChartData = useMemo(() => {
    if (!r) return [];
    if (showingModels) {
      return (r.topIphoneModels || []).map((m: any, idx: number) => ({
        name: m.name,
        count: m.count,
        fill: IPHONE_BAR_COLORS[idx % IPHONE_BAR_COLORS.length],
      }));
    }
    return (r.topBrands || []).map((b: any) => ({
      name: b.isApple ? ' Apple' : b.name,
      count: b.count,
      fill: b.isApple ? '#00E5FF' : '#334155',
    }));
  }, [r, showingModels]);

  const speedChartData = useMemo(() => {
    if (!r) return [];
    return (r.speedBuckets || []).map((b: any) => ({
      label: b.label,
      count: b.count,
      fill: SPEED_COLORS[b.colorKey] || '#00E5FF',
    }));
  }, [r]);

  const techChartData = useMemo(() => {
    if (!r) return [];
    return (r.technicians || []).map((t: any) => ({
      name: t.name,
      reparados: t.repairedCount,
      entregados: t.deliveredCount,
      avgRepairHours: t.avgRepairHours,
    }));
  }, [r]);

  const top3Iphones = (r?.topIphoneModels || []).slice(0, 3);
  const iphoneAccents = ['text-cyan-300', 'text-emerald-300', 'text-indigo-300'];

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto pb-8">
      {/* HEADER Y BARRA DE FILTROS */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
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
        </div>

        {/* Filtros en una sola barra */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#0D121F] border border-[#1E293B] rounded-xl p-1 text-xs">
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
            <div className="flex items-center gap-1.5 bg-[#0D121F] border border-[#1E293B] rounded-xl px-2.5 py-1.5 text-xs">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-transparent text-white outline-none text-xs"
              />
              <span className="text-[#64748B]">→</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-transparent text-white outline-none text-xs"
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

      {/* 4 TARJETAS KPI EJECUTIVAS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* KPI 1: Ingresos */}
        <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Ingresos Totales
            </span>
            <DollarSign size={15} className="text-[#00E5FF]" />
          </div>
          <div className="text-2xl font-black text-white mt-1.5 font-mono">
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
            className={`text-2xl font-black mt-1.5 font-mono ${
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
          <div className="text-2xl font-black text-[#00E5FF] mt-1.5 font-mono">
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
          <div className="text-2xl font-black text-white mt-1.5 font-mono">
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

      {/* FILA 1 DE GRÁFICOS: LÍNEA (2/3) + DONUT CON SWITCH (1/3) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Evolución Ingresos vs Ganancia */}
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
              <AreaChart data={r?.evolution || []} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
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

        {/* Donut con Total al Centro */}
        <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                {donutMode === 'channel' ? 'Efectivo vs. QR' : 'Taller vs. Mostrador'}
              </h3>
              <p className="text-[11px] text-[#94A3B8]">
                {donutMode === 'channel' ? 'Proporción por medio de pago' : 'Origen de los ingresos'}
              </p>
            </div>
            <div className="inline-flex bg-[#131926] border border-[#1E293B] rounded-lg p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setDonutMode('channel')}
                className={`px-2 py-1 rounded-md cursor-pointer transition ${
                  donutMode === 'channel'
                    ? 'bg-cyan-500/20 text-cyan-300 font-bold'
                    : 'text-[#94A3B8] hover:text-white font-semibold'
                }`}
              >
                Efec / QR
              </button>
              <button
                type="button"
                onClick={() => setDonutMode('origin')}
                className={`px-2 py-1 rounded-md cursor-pointer transition ${
                  donutMode === 'origin'
                    ? 'bg-cyan-500/20 text-cyan-300 font-bold'
                    : 'text-[#94A3B8] hover:text-white font-semibold'
                }`}
              >
                Origen
              </button>
            </div>
          </div>

          <div className="relative h-48 w-full flex items-center justify-center">
            {donutTotal > 0 ? (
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
              <span className="text-base font-black text-white font-mono">{fmtBs(donutTotal)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
            {donutData.map((item) => {
              const pct = donutTotal > 0 ? Math.round((item.value / donutTotal) * 100) : 0;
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
      </section>

      {/* FILA 2 DE GRÁFICOS: ENFOQUE APPLE & MODELOS IPHONE + RAPIDEZ & NO CONCRETADOS */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Gráfico 3: Enfoque Apple & Top Marcas / Modelos iPhone */}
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
                  onClick={() => {
                    setAppleOnly(false);
                    setBrandMode('brands');
                  }}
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
                  onClick={() => setBrandMode('models')}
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
                {Number(r?.appleSharePercent ?? 0).toFixed(0)}% Apple
              </div>
            </div>
          </div>

          <div className="h-56 w-full">
            {brandChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={brandChartData}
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
                    {brandChartData.map((entry: any, idx: number) => (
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
                {top3Iphones.map((m: any, idx: number) => (
                  <div
                    key={m.name}
                    className="bg-[#131926] border border-[#1E293B] rounded-xl p-2"
                  >
                    <div className="text-[11px] font-bold text-white truncate" title={m.name}>
                      {m.name}
                    </div>
                    <div className={`text-xs font-mono font-extrabold mt-0.5 ${iphoneAccents[idx]}`}>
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

        {/* Gráfico 4: Rapidez del Taller + Trabajos No Concretados / Rechazados */}
        <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-white">Rapidez de Reparación del Taller</h3>
              <p className="text-[11px] text-[#94A3B8]">
                Tiempo real desde ingreso hasta "Listo para Retiro" (general, sin depender de componentes).
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-bold text-emerald-300 shrink-0">
              {Number(r?.sameDayPercent ?? 0).toFixed(0)}% en el día
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={speedChartData}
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
                  {speedChartData.map((entry: any, idx: number) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Bloque de Trabajos No Concretados y Rechazados por Cliente */}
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
                  {r?.unrepairedCount ?? 0}
                </div>
              </div>

              <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-2">
                <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-amber-300">
                  <AlertTriangle size={12} />
                  <span>Rechazados</span>
                </div>
                <div className="text-base font-mono font-black text-white mt-0.5">
                  {r?.rejectedCount ?? 0}
                </div>
              </div>

              <div className="bg-slate-500/10 border border-slate-500/25 rounded-xl p-2">
                <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-slate-300">
                  <Archive size={12} />
                  <span>Abandonados</span>
                </div>
                <div className="text-base font-mono font-black text-white mt-0.5">
                  {r?.abandonedCount ?? 0}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FILA 3: ACTIVIDAD POR TÉCNICO (GRÁFICO DEDICADO ABAJO) */}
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

        {techChartData.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
            <div className="lg:col-span-2 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={techChartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,41,59,0.4)" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748B" tick={{ fill: '#E2E8F0', fontSize: 11, fontWeight: 600 }} />
                  <YAxis allowDecimals={false} stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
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
              {techChartData.map((t: any) => (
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
    </div>
  );
};
