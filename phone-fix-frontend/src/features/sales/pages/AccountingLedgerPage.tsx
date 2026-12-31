// src/features/sales/pages/AccountingLedgerPage.tsx
import React, { useState, useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { 
  BookOpen, 
  Download, 
  Calendar, 
  ArrowDownLeft, 
  ArrowUpRight, 
  DollarSign, 
  QrCode, 
  TrendingUp, 
  RefreshCw, 
  Lock, 
  Search, 
  Info,
  ChevronDown,
  ChevronRight,
  Layers,
  ListFilter,
  RotateCcw,
  Wrench,
  ShoppingBag
} from 'lucide-react';
import { GET_ACCOUNTING_LEDGER } from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';
import { FinancialMetricsHelpModal, type MetricKey } from '../components/FinancialMetricsHelpModal';

export interface CompactTicketGroup {
  ticketCode: string;
  isWorkshop: boolean;
  clientAndDevice: string;
  totalIncome: number;
  incomeCash: number;
  incomeQr: number;
  changeQrOut: number;
  changeCashOut: number;
  totalExpense: number;
  expenseCash: number;
  expenseQr: number;
  netProfit: number;
  latestTimestamp: string;
  entriesCount: number;
  entries: any[];
}

export const AccountingLedgerPage: React.FC = () => {
  // Rango de fechas por defecto: Últimos 30 días
  const todayStr = new Date().toISOString().split('T')[0];
  const yesterdayStr = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const thirtyDaysAgoStr = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [startDate, setStartDate] = useState(thirtyDaysAgoStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'CASH' | 'QR'>('ALL');
  const [viewMode, setViewMode] = useState<'TICKETS' | 'MOVEMENTS'>('TICKETS');
  const [expandedTickets, setExpandedTickets] = useState<Record<string, boolean>>({});
  const [helpMetricKey, setHelpMetricKey] = useState<MetricKey | null>(null);

  const { data, loading, refetch } = useQuery<any>(GET_ACCOUNTING_LEDGER, {
    variables: {
      startDate: startDate || null,
      endDate: endDate || null
    },
    fetchPolicy: 'network-only'
  });

  const ledger = data?.accountingLedger;
  const entries: any[] = ledger?.entries || [];

  // Filtrado local en tabla y tarjetas
  const filteredEntries = useMemo(() => {
    return entries.filter((e: any) => {
      // Filtro por tipo de operación
      if (typeFilter !== 'ALL' && e.entryType !== typeFilter) return false;

      // Filtro por canal (Efectivo vs QR)
      if (channelFilter === 'CASH') {
        const hasCash = (e.cashIn && e.cashIn > 0) || (e.cashOut && e.cashOut > 0);
        if (!hasCash) return false;
      } else if (channelFilter === 'QR') {
        const hasQr = (e.qrIn && e.qrIn > 0) || (e.qrOut && e.qrOut > 0);
        if (!hasQr) return false;
      }

      // Buscador de texto en vivo
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchConcept = e.concept?.toLowerCase().includes(q);
        const matchRef = e.referenceCode?.toLowerCase().includes(q);
        const matchUser = e.userOrTech?.toLowerCase().includes(q);
        const matchNotes = e.notes?.toLowerCase().includes(q);
        if (!matchConcept && !matchRef && !matchUser && !matchNotes) return false;
      }

      return true;
    });
  }, [entries, typeFilter, channelFilter, searchTerm]);

  // Recálculo dinámico de métricas para los registros filtrados
  const summary = useMemo(() => {
    let totalCashIn = 0;
    let totalQrIn = 0;
    let totalCashOut = 0;
    let totalQrOut = 0;
    let totalChangeOut = 0;
    let totalTransferIn = 0;
    let totalTransferOut = 0;

    filteredEntries.forEach((e: any) => {
      totalCashIn += e.cashIn || 0;
      totalQrIn += e.qrIn || 0;
      totalCashOut += e.cashOut || 0;
      totalQrOut += e.qrOut || 0;
      if (e.entryType === 'CAMBIO_CLIENTE') {
        totalChangeOut += (e.cashOut || 0) + (e.qrOut || 0);
      } else if (e.entryType === 'TRASPASO_INTERNO') {
        totalTransferIn += (e.cashIn || 0) + (e.qrIn || 0);
        totalTransferOut += (e.cashOut || 0) + (e.qrOut || 0);
      }
    });

    const totalRevenue = (totalCashIn + totalQrIn) - totalChangeOut - totalTransferIn;
    const totalExpenses = (totalCashOut + totalQrOut) - totalChangeOut - totalTransferOut;

    return {
      totalCashIn,
      totalQrIn,
      totalCashOut,
      totalQrOut,
      totalRevenue,
      totalExpenses,
      netCash: totalCashIn - totalCashOut,
      netQr: totalQrIn - totalQrOut,
      netProfit: totalRevenue - totalExpenses,
      totalEntriesCount: filteredEntries.length
    };
  }, [filteredEntries]);

  // Agrupación compactada por Ticket / Orden de Trabajo o Venta
  const groupedTickets = useMemo(() => {
    const map = new Map<string, CompactTicketGroup>();

    filteredEntries.forEach((e: any) => {
      const code = e.referenceCode?.trim() || e.id;
      if (!map.has(code)) {
        const isWorkshop = !['VENTA_MOSTRADOR', 'GASTO_OPERATIVO_CAJA', 'TRASPASO_INTERNO'].includes(e.entryType);
        map.set(code, {
          ticketCode: code,
          isWorkshop,
          clientAndDevice: e.concept || '',
          totalIncome: 0,
          incomeCash: 0,
          incomeQr: 0,
          changeQrOut: 0,
          changeCashOut: 0,
          totalExpense: 0,
          expenseCash: 0,
          expenseQr: 0,
          netProfit: 0,
          latestTimestamp: e.timestamp,
          entriesCount: 0,
          entries: []
        });
      }

      const group = map.get(code)!;
      group.entries.push(e);
      group.entriesCount += 1;
      if (e.entryType === 'TRASPASO_INTERNO') {
        // Traspaso interno: no suma a ingresos cobrados ni a gastos operativos
      } else if (e.entryType === 'CAMBIO_CLIENTE') {
        group.incomeCash += e.cashIn || 0;
        group.incomeQr += e.qrIn || 0;
        group.changeCashOut += e.cashOut || 0;
        group.changeQrOut += e.qrOut || 0;
      } else {
        group.incomeCash += e.cashIn || 0;
        group.incomeQr += e.qrIn || 0;
        group.expenseCash += e.cashOut || 0;
        group.expenseQr += e.qrOut || 0;
      }

      // Usar concepto de Seña o Entrega para capturar cliente y modelo si está disponible
      if (e.entryType === 'SEÑA_TALLER' || e.entryType === 'ENTREGA_TALLER') {
        group.clientAndDevice = e.concept;
      }

      if (new Date(e.timestamp) > new Date(group.latestTimestamp)) {
        group.latestTimestamp = e.timestamp;
      }
    });

    const list = Array.from(map.values()).map(g => {
      g.totalIncome = (g.incomeCash + g.incomeQr) - (g.changeCashOut + g.changeQrOut);
      g.totalExpense = g.expenseCash + g.expenseQr;
      g.netProfit = g.totalIncome - g.totalExpense;
      // Ordenar sub-movimientos internos cronológicamente
      g.entries.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      return g;
    });

    // Ordenar tickets por fecha más reciente
    list.sort((a, b) => new Date(b.latestTimestamp).getTime() - new Date(a.latestTimestamp).getTime());
    return list;
  }, [filteredEntries]);

  const toggleTicketExpand = (code: string) => {
    setExpandedTickets(prev => ({ ...prev, [code]: !prev[code] }));
  };

  const toggleExpandAll = () => {
    const allExpanded = groupedTickets.every(t => expandedTickets[t.ticketCode]);
    if (allExpanded) {
      setExpandedTickets({});
    } else {
      const next: Record<string, boolean> = {};
      groupedTickets.forEach(t => { next[t.ticketCode] = true; });
      setExpandedTickets(next);
    }
  };

  const handleResetFilters = () => {
    setStartDate(thirtyDaysAgoStr);
    setEndDate(todayStr);
    setSearchTerm('');
    setTypeFilter('ALL');
    setChannelFilter('ALL');
  };

  // Exportar a CSV compatible con Microsoft Excel (UTF-8 con BOM)
  const handleExportCSV = () => {
    if (filteredEntries.length === 0) {
      alert('No hay registros en el filtro seleccionado para exportar.');
      return;
    }

    let csvContent = '\uFEFF';

    // Encabezado resumen común
    const summaryHeader = [
      `"REPORTE DE LIBRO CONTABLE - PHONEFIX MONTERO"`,
      `"Rango: ${startDate} al ${endDate}"`,
      `"Vista: ${viewMode === 'TICKETS' ? 'Compactada por Tickets' : 'Movimientos Detallados'}"`,
      `"Generado: ${new Date().toLocaleString('es-BO')}"`,
      `"Dinero Cobrado Total (Bs.): ${summary.totalRevenue.toFixed(2)}"`,
      `"Cobrado en Efectivo (Bs.): ${summary.totalCashIn.toFixed(2)}"`,
      `"Cobrado en QR / Banco (Bs.): ${summary.totalQrIn.toFixed(2)}"`,
      `"Gastos en Repuestos (Bs.): ${summary.totalExpenses.toFixed(2)}"`,
      `"Efectivo en Caja (Bs.): ${summary.netCash.toFixed(2)}"`,
      `"Dinero en Banco QR (Bs.): ${summary.netQr.toFixed(2)}"`,
      `"Ganancia Limpia (Bs.): ${summary.netProfit.toFixed(2)}"`,
      ''
    ].join('\n');

    if (viewMode === 'TICKETS') {
      const headers = [
        'Ticket / Referencia',
        'Fecha Último Movimiento',
        'Tipo de Operación',
        'Concepto / Cliente y Dispositivo',
        'Total Cobrado (Bs.)',
        'Cobrado Efectivo (Bs.)',
        'Cobrado QR (Bs.)',
        'Gasto Repuestos (Bs.)',
        'Repuestos Efectivo (Bs.)',
        'Repuestos QR (Bs.)',
        'Ganancia Limpia (Bs.)',
        'Ganancia Efectivo (Bs.)',
        'Ganancia QR (Bs.)',
        'Movimientos Registrados'
      ];

      const rows = groupedTickets.map(t => {
        const ticketNetCash = t.incomeCash - t.changeCashOut - t.expenseCash;
        const ticketNetQr = t.incomeQr - t.changeQrOut - t.expenseQr;
        return [
          `"${t.ticketCode}"`,
          `"${new Date(t.latestTimestamp).toLocaleString('es-BO')}"`,
          `"${t.isWorkshop ? 'Taller / Reparación' : 'Venta Mostrador'}"`,
          `"${(t.clientAndDevice || '').replace(/"/g, '""')}"`,
          t.totalIncome.toFixed(2),
          t.incomeCash.toFixed(2),
          t.incomeQr.toFixed(2),
          t.totalExpense.toFixed(2),
          t.expenseCash.toFixed(2),
          t.expenseQr.toFixed(2),
          t.netProfit.toFixed(2),
          ticketNetCash.toFixed(2),
          ticketNetQr.toFixed(2),
          t.entriesCount
        ].join(';');
      });

      csvContent += summaryHeader + '\n' + [headers.join(';'), ...rows].join('\n');
    } else {
      const headers = [
        'ID',
        'Fecha y Hora',
        'Tipo de Operación',
        'Concepto',
        'Referencia / Ticket',
        'Cobrado Efectivo (Bs.)',
        'Cobrado QR (Bs.)',
        'Gastado Efectivo (Bs.)',
        'Gastado QR (Bs.)',
        'Suma Neta / Saldo (Bs.)',
        'Responsable',
        'Notas / Auditoría'
      ];

      const rows = filteredEntries.map((e: any) => {
        const typeLabel = 
          e.entryType === 'VENTA_MOSTRADOR' ? 'Venta Mostrador POS' :
          e.entryType === 'SEÑA_TALLER' ? 'Seña Inicial Taller' :
          e.entryType === 'ENTREGA_TALLER' ? 'Liquidación Entrega Taller' :
          e.entryType === 'CAMBIO_CLIENTE' ? 'Cambio / Vuelto al Cliente' :
          e.entryType === 'COMPRA_REPUESTO_CASETA' ? 'Compra Repuesto Caseta Externa' :
          e.entryType === 'DEVOLUCION_SEÑA' ? 'Devolución de Seña' :
          e.entryType === 'DEVOLUCION_GARANTIA' ? 'Reembolso por Garantía' :
          e.entryType === 'GASTO_OPERATIVO_CAJA' ? 'Gasto del Día / Caja Chica' :
          e.entryType === 'TRASPASO_INTERNO' ? 'Traspaso Interno QR <-> Efectivo' : e.entryType;

        return [
          `"${e.id}"`,
          `"${new Date(e.timestamp).toLocaleString('es-BO')}"`,
          `"${typeLabel}"`,
          `"${(e.concept || '').replace(/"/g, '""')}"`,
          `"${e.referenceCode || ''}"`,
          e.cashIn.toFixed(2),
          e.qrIn.toFixed(2),
          e.cashOut.toFixed(2),
          (e.qrOut || 0).toFixed(2),
          e.netAmount.toFixed(2),
          `"${(e.userOrTech || '').replace(/"/g, '""')}"`,
          `"${(e.notes || '').replace(/"/g, '""')}"`
        ].join(';');
      });

      csvContent += summaryHeader + '\n' + [headers.join(';'), ...rows].join('\n');
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Libro_Contable_PhoneFix_${viewMode === 'TICKETS' ? 'Resumen_Tickets' : 'Movimientos'}_${startDate}_a_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getEntryTypeBadge = (type: string) => {
    switch (type) {
      case 'VENTA_MOSTRADOR':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30 flex items-center gap-1 w-fit">
            <DollarSign size={10} /> Venta POS
          </span>
        );
      case 'SEÑA_TALLER':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1 w-fit">
            <ArrowDownLeft size={10} /> Seña Taller
          </span>
        );
      case 'ENTREGA_TALLER':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 w-fit">
            <ArrowDownLeft size={10} /> Liquidación Taller
          </span>
        );
      case 'CAMBIO_CLIENTE':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 flex items-center gap-1 w-fit">
            <ArrowUpRight size={10} /> Cambio al Cliente
          </span>
        );
      case 'COMPRA_REPUESTO_CASETA':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1 w-fit">
            <ArrowUpRight size={10} /> Repuesto Caseta
          </span>
        );
      case 'DEVOLUCION_SEÑA':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30 flex items-center gap-1 w-fit">
            <ArrowUpRight size={10} /> Devolución Seña
          </span>
        );
      case 'DEVOLUCION_GARANTIA':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1 w-fit">
            <ArrowUpRight size={10} /> Reembolso Garantía
          </span>
        );
      case 'GASTO_OPERATIVO_CAJA':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/15 text-orange-300 border border-orange-500/30 flex items-center gap-1 w-fit">
            <ArrowUpRight size={10} /> Gasto Caja Chica
          </span>
        );
      case 'TRASPASO_INTERNO':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 flex items-center gap-1 w-fit">
            <RefreshCw size={10} /> Traspaso Interno
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
            {type}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header Principal */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <BookOpen className="text-cyan-400" size={26} />
            <span>Libro Contable General</span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-800 text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
              <Lock size={10} /> Inmutable (Solo Admin)
            </span>
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Control de cobros al cliente, compras de repuestos en casetas y ganancia neta del negocio
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setHelpMetricKey('INGRESOS_TOTALES')}
            className="px-3.5 py-2.5 bg-[#131926] hover:bg-[#1E293B] border border-cyan-500/30 text-cyan-300 hover:text-cyan-200 text-xs font-bold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-sm active:scale-95"
            title="Explicación detallada de cómo se calcula cada valor financiero"
          >
            <Info size={15} className="text-cyan-400" />
            <span>¿Cómo se calculan?</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-black font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-500/20 flex items-center gap-2 transition active:scale-95 cursor-pointer"
            title="Exportar archivo CSV con formato para Microsoft Excel"
          >
            <Download size={15} />
            <span>Exportar a Excel (.csv)</span>
          </button>

          <button
            onClick={() => refetch()}
            className="p-2.5 bg-[#131926] hover:bg-[#1E293B] text-slate-300 hover:text-white rounded-xl border border-[#1E293B] transition cursor-pointer"
            title="Refrescar datos contables"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin text-cyan-400' : ''} />
          </button>
        </div>
      </div>

      {/* Barra de Filtros, Presets y Búsqueda */}
      <div className="p-4 rounded-2xl bg-[#0D121F] border border-[#1E293B] space-y-3.5">
        
        {/* Fila 1: Fechas y Presets */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-2 text-xs text-slate-300 font-semibold">
              <Calendar size={15} className="text-cyan-400" />
              <span>Desde:</span>
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="px-3 py-1.5 bg-[#131926] border border-slate-700 focus:border-cyan-400 rounded-xl text-white font-mono text-xs outline-none"
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-300 font-semibold">
              <span>Hasta:</span>
              <input
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="px-3 py-1.5 bg-[#131926] border border-slate-700 focus:border-cyan-400 rounded-xl text-white font-mono text-xs outline-none"
              />
            </div>

            {/* Presets rápidos */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => { setStartDate(todayStr); setEndDate(todayStr); }}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition cursor-pointer ${
                  startDate === todayStr && endDate === todayStr
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Hoy
              </button>
              <button
                onClick={() => { setStartDate(yesterdayStr); setEndDate(yesterdayStr); }}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition cursor-pointer ${
                  startDate === yesterdayStr && endDate === yesterdayStr
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Ayer
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
                  setStartDate(firstDay);
                  setEndDate(todayStr);
                }}
                className="px-2.5 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition cursor-pointer"
              >
                Este Mes
              </button>
              <button
                onClick={() => { setStartDate(thirtyDaysAgoStr); setEndDate(todayStr); }}
                className="px-2.5 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition cursor-pointer"
              >
                30 Días
              </button>
            </div>
          </div>

          {/* Botón de limpiar filtros */}
          <button
            onClick={handleResetFilters}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer w-fit"
            title="Restablecer todos los filtros"
          >
            <RotateCcw size={12} />
            <span>Limpiar Filtros</span>
          </button>
        </div>

        {/* Fila 2: Búsqueda, Filtro de Tipo y Filtro de Canal (Efectivo/QR) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-800/60">
          <div className="grid grid-cols-1 sm:flex sm:items-center gap-2 sm:flex-wrap w-full sm:w-auto">
            {/* Buscador de texto */}
            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar ticket, cliente o repuesto..."
                className="pl-8 pr-3 py-1.5 bg-[#131926] border border-slate-700 focus:border-cyan-400 rounded-xl text-white text-xs outline-none w-full"
              />
            </div>

            {/* Filtro por tipo de operación */}
            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-1.5 bg-[#131926] border border-slate-700 focus:border-cyan-400 rounded-xl text-white text-xs outline-none cursor-pointer"
            >
              <option value="ALL">Todas las Operaciones</option>
              <option value="VENTA_MOSTRADOR">Ventas de Mostrador</option>
              <option value="SEÑA_TALLER">Señas de Taller</option>
              <option value="ENTREGA_TALLER">Liquidaciones de Taller</option>
              <option value="CAMBIO_CLIENTE">Cambios Dados al Cliente (QR/Ef)</option>
              <option value="COMPRA_REPUESTO_CASETA">Compras a Casetas</option>
              <option value="DEVOLUCION_SEÑA">Devoluciones de Señas</option>
              <option value="DEVOLUCION_GARANTIA">Reembolsos por Garantía</option>
              <option value="GASTO_OPERATIVO_CAJA">Gastos del Día / Caja Chica</option>
              <option value="TRASPASO_INTERNO">Traspasos Internos (QR ↔ Efectivo)</option>
            </select>

            {/* Filtro por canal (Efectivo vs QR) */}
            <select
              value={channelFilter}
              onChange={e => setChannelFilter(e.target.value as any)}
              className="w-full sm:w-auto px-3 py-1.5 bg-[#131926] border border-slate-700 focus:border-cyan-400 rounded-xl text-white text-xs outline-none cursor-pointer"
            >
              <option value="ALL">Todos los Métodos (Efectivo y QR)</option>
              <option value="CASH">Solo Efectivo (Caja)</option>
              <option value="QR">Solo Banco / QR</option>
            </select>
          </div>

          {/* Selector de Vista: Compactada por Ticket vs Movimientos */}
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-[#101623] rounded-xl border border-slate-800 w-full sm:w-auto">
            <button
              onClick={() => setViewMode('TICKETS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'TICKETS' 
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers size={13} />
              <span>Por Tickets / Trabajos (Resumido)</span>
            </button>
            <button
              onClick={() => setViewMode('MOVEMENTS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'MOVEMENTS' 
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ListFilter size={13} />
              <span>Todos los Movimientos (Detallado)</span>
            </button>
          </div>
        </div>

      </div>

      {/* KPI Cards Financieras Bicanal en Español Cotidiano */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
        
        {/* 1. Dinero Cobrado */}
        <div className="p-4 rounded-2xl bg-[#0D121F] border border-cyan-500/30 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Dinero Cobrado</span>
            <DollarSign size={15} className="text-cyan-400" />
          </div>
          <p className="text-xl font-black text-white font-mono">
            {formatMoney(summary.totalRevenue)}
          </p>
          <div className="text-[10px] text-slate-400 flex items-center justify-between">
            <span className="text-emerald-400 font-mono">💵 Ef: {summary.totalCashIn.toFixed(0)}</span>
            <span className="text-blue-400 font-mono">📱 QR: {summary.totalQrIn.toFixed(0)}</span>
          </div>
          <p className="text-[10px] text-slate-500 font-medium">Ingresos brutos mostrador y taller</p>
        </div>

        {/* 2. Efectivo en Caja */}
        <div className="p-4 rounded-2xl bg-[#0D121F] border border-emerald-500/20 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Efectivo en Caja</span>
            <ArrowDownLeft size={15} className="text-emerald-400" />
          </div>
          <p className="text-xl font-black text-emerald-400 font-mono">
            {formatMoney(summary.netCash)}
          </p>
          <div className="text-[10px] text-slate-400 flex items-center justify-between font-mono">
            <span className="text-emerald-400">+{summary.totalCashIn.toFixed(0)} in</span>
            <span className="text-rose-400">-{summary.totalCashOut.toFixed(0)} out</span>
          </div>
          <p className="text-[10px] text-slate-500 font-medium">Saldo físico en billetes y monedas</p>
        </div>

        {/* 3. Dinero en Banco (QR) */}
        <div className="p-4 rounded-2xl bg-[#0D121F] border border-blue-500/20 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Dinero en Banco (QR)</span>
            <QrCode size={15} className="text-blue-400" />
          </div>
          <p className="text-xl font-black text-blue-400 font-mono">
            {formatMoney(summary.netQr)}
          </p>
          <div className="text-[10px] text-slate-400 flex items-center justify-between font-mono">
            <span className="text-blue-400">+{summary.totalQrIn.toFixed(0)} in</span>
            <span className="text-purple-400">-{(summary.totalQrOut || 0).toFixed(0)} out</span>
          </div>
          <p className="text-[10px] text-slate-500 font-medium">Cobros digitales en cuenta bancaria</p>
        </div>

        {/* 4. Gastos en Repuestos */}
        <div className="p-4 rounded-2xl bg-[#0D121F] border border-rose-500/20 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Gastos en Repuestos</span>
            <ArrowUpRight size={15} className="text-rose-400" />
          </div>
          <p className="text-xl font-black text-rose-400 font-mono">
            {formatMoney(summary.totalExpenses)}
          </p>
          <div className="text-[10px] text-slate-400 flex items-center justify-between font-mono">
            <span className="text-rose-400">💵 Ef: {summary.totalCashOut.toFixed(0)}</span>
            <span className="text-purple-400">📱 QR: {(summary.totalQrOut || 0).toFixed(0)}</span>
          </div>
          <p className="text-[10px] text-slate-500 font-medium">Compras en casetas y salidas</p>
        </div>

        {/* 5. Ganancia Limpia */}
        <div className="p-4 rounded-2xl bg-gradient-to-br from-cyan-950/40 to-emerald-950/40 border border-cyan-400/40 space-y-1 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-cyan-300 text-[11px] font-bold">
            <span>Ganancia Limpia</span>
            <TrendingUp size={15} className="text-cyan-400" />
          </div>
          <p className="text-xl font-black text-cyan-300 font-mono">
            {formatMoney(summary.netProfit)}
          </p>
          <div className="text-[10px] text-slate-300 flex items-center justify-between font-mono">
            <span className="text-emerald-400">💵 Ef: {summary.netCash.toFixed(0)}</span>
            <span className="text-blue-400">📱 QR: {summary.netQr.toFixed(0)}</span>
          </div>
          <p className="text-[10px] text-cyan-400/70 font-medium">
            {filteredEntries.length !== entries.length 
              ? `${filteredEntries.length} de ${entries.length} mov.` 
              : `${summary.totalEntriesCount} mov. auditados`}
          </p>
        </div>

      </div>

      {/* Contenedor Principal de la Tabla según Vista Seleccionada */}
      <div className="rounded-2xl border border-[#1E293B] bg-[#0D121F] overflow-hidden shadow-2xl">
        
        {/* Barra de Título de la Tabla */}
        <div className="p-4 bg-[#131926] border-b border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <h3 className="font-extrabold text-white">
              {viewMode === 'TICKETS' 
                ? 'Resumen Compactado por Ticket / Trabajo' 
                : 'Detalle de Asientos y Movimientos Individuales'}
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">
              ({viewMode === 'TICKETS' ? `${groupedTickets.length} tickets` : `${filteredEntries.length} movimientos`})
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            {viewMode === 'TICKETS' && groupedTickets.length > 0 && (
              <button
                onClick={toggleExpandAll}
                className="text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer transition"
              >
                {groupedTickets.every(t => expandedTickets[t.ticketCode]) ? 'Colapsar todos' : 'Expandir todos'}
              </button>
            )}
            <span>
              Período: <strong className="text-white">{startDate}</strong> al <strong className="text-white">{endDate}</strong>
            </span>
          </div>
        </div>

        {loading ? (
          <div className="py-20 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <RefreshCw size={16} className="animate-spin text-cyan-400" />
            <span>Calculando libro contable general...</span>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400">
            No se encontraron movimientos registrados con los filtros seleccionados.
          </div>
        ) : viewMode === 'TICKETS' ? (
          /* ======================================================== */
          /* VISTA 1: COMPACTADA POR TICKET / TRABAJO                */
          /* ======================================================== */
          <>
          <div className="md:hidden divide-y divide-[#1E293B]/70">
            {groupedTickets.map((group) => {
              const isExpanded = Boolean(expandedTickets[group.ticketCode]);
              return (
                <div key={group.ticketCode} className={isExpanded ? 'bg-[#131926]/80' : ''}>
                  <div
                    onClick={() => toggleTicketExpand(group.ticketCode)}
                    className="p-3.5 space-y-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-cyan-400 text-xs">
                        {group.ticketCode}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {new Date(group.latestTimestamp).toLocaleDateString('es-BO')} · {group.entries.length} mov.
                      </span>
                    </div>
                    <p className="text-xs text-white font-medium line-clamp-2">{group.clientAndDevice}</p>
                    <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-[#1E293B]/60 text-[11px] font-mono">
                      <div>
                        <span className="block text-[9px] text-slate-500 uppercase font-sans">Cobrado</span>
                        <strong className="text-emerald-400">{formatMoney(group.totalIncome)}</strong>
                      </div>
                      <div>
                        <span className="block text-[9px] text-slate-500 uppercase font-sans">Gastos</span>
                        <strong className="text-rose-400">{formatMoney(group.totalExpense)}</strong>
                      </div>
                      <div className="text-right">
                        <span className="block text-[9px] text-slate-500 uppercase font-sans">Neto</span>
                        <strong className={group.netProfit >= 0 ? 'text-cyan-300' : 'text-rose-400'}>
                          {formatMoney(group.netProfit)}
                        </strong>
                      </div>
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="px-3.5 pb-3.5 space-y-1.5 border-t border-[#1E293B]/60 pt-2.5 bg-[#080B11]/60">
                      {group.entries.map((sub: any) => (
                        <div key={sub.id} className="p-2.5 rounded-xl bg-[#0D121F] border border-[#1E293B] text-[11px] space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            {getEntryTypeBadge(sub.entryType)}
                            <span className={`font-mono font-bold ${sub.netAmount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {sub.netAmount >= 0 ? `+${formatMoney(sub.netAmount)}` : formatMoney(sub.netAmount)}
                            </span>
                          </div>
                          <p className="text-slate-200">{sub.concept}</p>
                          <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                            <span>{sub.userOrTech}</span>
                            <span>{new Date(sub.timestamp).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#101623] text-slate-400 border-b border-[#1E293B] text-[10px] uppercase font-semibold tracking-wider">
                <tr>
                  <th className="py-3 px-3.5 w-10 text-center">#</th>
                  <th className="py-3 px-3.5">Ticket / Código</th>
                  <th className="py-3 px-3.5">Fecha</th>
                  <th className="py-3 px-3.5">Cliente / Trabajo / Dispositivo</th>
                  <th className="py-3 px-3.5 text-right text-emerald-400">Total Cobrado</th>
                  <th className="py-3 px-3.5 text-right text-rose-400">Gasto Repuestos</th>
                  <th className="py-3 px-3.5 text-right text-cyan-300">Ganancia Limpia</th>
                  <th className="py-3 px-3.5 text-center">Movimientos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]/70">
                {groupedTickets.map((group) => {
                  const isExpanded = Boolean(expandedTickets[group.ticketCode]);
                  return (
                    <React.Fragment key={group.ticketCode}>
                      {/* Fila Principal del Ticket */}
                      <tr 
                        onClick={() => toggleTicketExpand(group.ticketCode)}
                        className={`hover:bg-[#131926]/80 transition cursor-pointer ${
                          isExpanded ? 'bg-[#131926]/90 border-l-4 border-l-cyan-400' : ''
                        }`}
                      >
                        {/* Indicador Desplegable */}
                        <td className="py-3.5 px-3.5 text-center text-slate-400">
                          {isExpanded ? (
                            <ChevronDown size={15} className="text-cyan-400 inline" />
                          ) : (
                            <ChevronRight size={15} className="text-slate-500 inline" />
                          )}
                        </td>

                        {/* Código de Ticket */}
                        <td className="py-3.5 px-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-mono font-bold text-cyan-300">
                            {group.isWorkshop ? (
                              <Wrench size={13} className="text-amber-400" />
                            ) : (
                              <ShoppingBag size={13} className="text-blue-400" />
                            )}
                            <span>{group.ticketCode}</span>
                          </div>
                        </td>

                        {/* Fecha */}
                        <td className="py-3.5 px-3.5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                          {new Date(group.latestTimestamp).toLocaleDateString('es-BO')}
                        </td>

                        {/* Descripción / Concepto del Trabajo */}
                        <td className="py-3.5 px-3.5 text-white font-medium max-w-sm truncate" title={group.clientAndDevice}>
                          {group.clientAndDevice}
                        </td>

                        {/* Total Cobrado al Cliente */}
                        <td className="py-3.5 px-3.5 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                          {formatMoney(group.totalIncome)}
                          <div className="text-[10px] text-slate-400 font-normal">
                            Ef: {group.incomeCash.toFixed(0)} • QR: {group.incomeQr.toFixed(0)}
                            {(group.changeQrOut + group.changeCashOut) > 0 && (
                              <span className="text-cyan-300">
                                {' '}• Vuelto {group.changeQrOut > 0 ? 'QR' : 'Ef'}: -{(group.changeQrOut + group.changeCashOut).toFixed(0)}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Gasto en Repuestos */}
                        <td className="py-3.5 px-3.5 text-right font-mono font-bold text-rose-400 whitespace-nowrap">
                          {group.totalExpense > 0 ? `-${formatMoney(group.totalExpense)}` : 'Bs. 0.00'}
                          <div className="text-[10px] text-slate-400 font-normal">
                            Ef: {group.expenseCash.toFixed(0)} • QR: {group.expenseQr.toFixed(0)}
                          </div>
                        </td>

                        {/* Ganancia Limpia de este Ticket */}
                        <td className="py-3.5 px-3.5 text-right font-mono font-black whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-lg text-xs inline-block ${
                            group.netProfit > 0 
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' 
                              : group.netProfit === 0 
                              ? 'text-slate-400' 
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          }`}>
                            {group.netProfit > 0 ? `+${formatMoney(group.netProfit)}` : formatMoney(group.netProfit)}
                          </span>
                          <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                            Ef: {(group.incomeCash - group.changeCashOut - group.expenseCash).toFixed(0)} • QR: {(group.incomeQr - group.changeQrOut - group.expenseQr).toFixed(0)}
                          </div>
                        </td>

                        {/* Contador de Movimientos y Botón Ver */}
                        <td className="py-3.5 px-3.5 text-center whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                            {group.entriesCount} mov.
                          </span>
                        </td>
                      </tr>

                      {/* Sub-tabla Desplegable: Movimientos Internos del Ticket */}
                      {isExpanded && (
                        <tr>
                          <td colSpan={8} className="p-0 bg-[#0B0F19]/90 border-b border-[#1E293B]">
                            <div className="p-4 pl-12 space-y-2">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                <span>Detalle de Cobros y Repuestos de {group.ticketCode}:</span>
                              </p>
                              
                              <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#0D121F]">
                                <table className="w-full text-left text-xs">
                                  <thead className="bg-[#131926] text-slate-400 text-[10px] uppercase font-semibold">
                                    <tr>
                                      <th className="py-2 px-3">Fecha y Hora</th>
                                      <th className="py-2 px-3">Operación</th>
                                      <th className="py-2 px-3">Concepto</th>
                                      <th className="py-2 px-3 text-right text-emerald-400">Cobrado Efec.</th>
                                      <th className="py-2 px-3 text-right text-blue-400">Cobrado QR</th>
                                      <th className="py-2 px-3 text-right text-rose-400">Gastado Efec.</th>
                                      <th className="py-2 px-3 text-right text-purple-400">Gastado QR</th>
                                      <th className="py-2 px-3">Responsable</th>
                                      <th className="py-2 px-3">Notas</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-800 text-[11px]">
                                    {group.entries.map((sub: any) => (
                                      <tr key={sub.id} className="hover:bg-slate-800/40">
                                        <td className="py-2 px-3 font-mono text-slate-400 whitespace-nowrap">
                                          {new Date(sub.timestamp).toLocaleString('es-BO', { 
                                            dateStyle: 'short', 
                                            timeStyle: 'short' 
                                          })}
                                        </td>
                                        <td className="py-2 px-3 whitespace-nowrap">
                                          {getEntryTypeBadge(sub.entryType)}
                                        </td>
                                        <td className="py-2 px-3 text-white">
                                          {sub.concept}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono text-emerald-400">
                                          {sub.cashIn > 0 ? `+${sub.cashIn.toFixed(2)}` : '-'}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono text-blue-400">
                                          {sub.qrIn > 0 ? `+${sub.qrIn.toFixed(2)}` : '-'}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono text-rose-400">
                                          {sub.cashOut > 0 ? `-${sub.cashOut.toFixed(2)}` : '-'}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono text-purple-400">
                                          {sub.qrOut > 0 ? `-${sub.qrOut.toFixed(2)}` : '-'}
                                        </td>
                                        <td className="py-2 px-3 text-slate-300">
                                          {sub.userOrTech}
                                        </td>
                                        <td className="py-2 px-3 text-slate-400 italic">
                                          {sub.notes || '-'}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          /* ======================================================== */
          /* VISTA 2: MOVIMIENTOS INDIVIDUALES (DETALLADO)           */
          /* ======================================================== */
          <>
          <div className="md:hidden divide-y divide-[#1E293B]/70">
            {filteredEntries.map((e: any) => (
              <div key={e.id} className="p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  {getEntryTypeBadge(e.entryType)}
                  <span className="font-mono text-[10px] text-slate-400">
                    {new Date(e.timestamp).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
                <p className="text-white font-medium leading-snug">{e.concept}</p>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#1E293B]/60">
                  <span className="font-mono text-[11px] font-bold text-cyan-400">
                    {e.referenceCode} <span className="text-slate-500 font-normal">· {e.userOrTech}</span>
                  </span>
                  <strong className={`font-mono text-sm ${e.netAmount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {e.netAmount >= 0 ? `+${formatMoney(e.netAmount)}` : formatMoney(e.netAmount)}
                  </strong>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#101623] text-slate-400 border-b border-[#1E293B] text-[10px] uppercase font-semibold tracking-wider">
                <tr>
                  <th className="py-3 px-3.5">Fecha / Hora</th>
                  <th className="py-3 px-3.5">Operación</th>
                  <th className="py-3 px-3.5">Concepto</th>
                  <th className="py-3 px-3.5">Ticket / Ref.</th>
                  <th className="py-3 px-3.5 text-right text-emerald-400">Cobrado Efec. (+)</th>
                  <th className="py-3 px-3.5 text-right text-blue-400">Cobrado QR (+)</th>
                  <th className="py-3 px-3.5 text-right text-rose-400">Gastado Efec. (-)</th>
                  <th className="py-3 px-3.5 text-right text-purple-400">Gastado QR (-)</th>
                  <th className="py-3 px-3.5 text-right text-white">Suma Neta (Bs.)</th>
                  <th className="py-3 px-3.5">Responsable</th>
                  <th className="py-3 px-3.5">Notas Auditoría</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]/70">
                {filteredEntries.map((e: any) => (
                  <tr key={e.id} className="hover:bg-[#131926]/60 transition-colors">
                    {/* Fecha / Hora */}
                    <td className="py-3 px-3.5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(e.timestamp).toLocaleString('es-BO', { 
                        dateStyle: 'short', 
                        timeStyle: 'short' 
                      })}
                    </td>

                    {/* Tipo */}
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {getEntryTypeBadge(e.entryType)}
                    </td>

                    {/* Concepto */}
                    <td className="py-3 px-3.5 text-white font-medium max-w-xs truncate" title={e.concept}>
                      {e.concept}
                    </td>

                    {/* Referencia / Ticket */}
                    <td className="py-3 px-3.5 font-mono font-bold text-cyan-400 whitespace-nowrap">
                      {e.referenceCode}
                    </td>

                    {/* Cobrado Efectivo */}
                    <td className="py-3 px-3.5 text-right font-mono">
                      {e.cashIn > 0 ? (
                        <span className="text-emerald-400 font-bold">+{e.cashIn.toFixed(2)}</span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Cobrado QR */}
                    <td className="py-3 px-3.5 text-right font-mono">
                      {e.qrIn > 0 ? (
                        <span className="text-blue-400 font-bold">+{e.qrIn.toFixed(2)}</span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Gastado Efectivo */}
                    <td className="py-3 px-3.5 text-right font-mono">
                      {e.cashOut > 0 ? (
                        <span className="text-rose-400 font-bold">-{e.cashOut.toFixed(2)}</span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Gastado QR */}
                    <td className="py-3 px-3.5 text-right font-mono">
                      {e.qrOut > 0 ? (
                        <span className="text-purple-400 font-bold">-{e.qrOut.toFixed(2)}</span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Neto / Saldo */}
                    <td className="py-3 px-3.5 text-right font-mono font-black">
                      <span className={e.netAmount >= 0 ? 'text-white' : 'text-rose-400'}>
                        {formatMoney(e.netAmount)}
                      </span>
                    </td>

                    {/* Responsable */}
                    <td className="py-3 px-3.5 text-slate-300 text-[11px] whitespace-nowrap">
                      {e.userOrTech}
                    </td>

                    {/* Notas */}
                    <td className="py-3 px-3.5 text-slate-400 text-[11px] max-w-xs truncate" title={e.notes || ''}>
                      {e.notes || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Modal de Ayuda y Fórmulas Financieras */}
      <FinancialMetricsHelpModal
        isOpen={Boolean(helpMetricKey)}
        onClose={() => setHelpMetricKey(null)}
        initialMetric={helpMetricKey || 'INGRESOS_TOTALES'}
      />

    </div>
  );
};
