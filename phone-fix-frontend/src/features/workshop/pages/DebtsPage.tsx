import React, { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  CreditCard,
  Search,
  Calendar,
  CheckCircle2,
  Clock,
  Store,
  RefreshCw,
  Lock,
  DollarSign,
  QrCode,
  RotateCcw,
  AlertTriangle,
  Wrench
} from 'lucide-react';
import {
  GET_SUPPLIER_PARTS_LEDGER,
  GET_SUPPLIERS,
  GET_CURRENT_CASH_SESSION,
  PAY_REPAIR_PARTS
} from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';

export const DebtsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSupplierId = searchParams.get('supplierId') || '';

  const [supplierFilter, setSupplierFilter] = useState<string>(initialSupplierId);
  const [paidFilter, setPaidFilter] = useState<'PENDING' | 'PAID' | 'ALL'>('PENDING');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [payMethod, setPayMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data: suppliersData } = useQuery<any>(GET_SUPPLIERS, { fetchPolicy: 'cache-and-network' });
  const { data: sessionData } = useQuery<any>(GET_CURRENT_CASH_SESSION, { fetchPolicy: 'cache-and-network' });
  const isCajaOpen = sessionData?.currentCashSession?.status === 'ABIERTA';

  const { data, loading, error: ledgerError, refetch } = useQuery<any>(GET_SUPPLIER_PARTS_LEDGER, {
    variables: {
      supplierId: supplierFilter ? Number(supplierFilter) : null,
      isPaid: null,
      startDate: startDate || null,
      endDate: endDate || null,
      search: searchTerm.trim() || null
    },
    fetchPolicy: 'network-only'
  });

  const [payPartsMutation, { loading: paying }] = useMutation<any>(PAY_REPAIR_PARTS);

  const allItems: any[] = data?.supplierPartsLedger || [];
  const suppliers: any[] = (suppliersData?.suppliers || []).filter((s: any) => !s.isInternal);

  const unpaidItems = useMemo(() => allItems.filter(i => !i.isPaid), [allItems]);
  const paidItems = useMemo(() => allItems.filter(i => i.isPaid), [allItems]);

  const items = useMemo(() => {
    if (paidFilter === 'PENDING') return unpaidItems;
    if (paidFilter === 'PAID') return paidItems;
    return allItems;
  }, [allItems, unpaidItems, paidItems, paidFilter]);

  const visibleTableTotal = useMemo(
    () => items.reduce((acc, i) => acc + Number(i.cost || 0), 0),
    [items]
  );

  const totalPendingDebt = useMemo(
    () => unpaidItems.reduce((acc, i) => acc + Number(i.cost || 0), 0),
    [unpaidItems]
  );
  const totalPaidCash = useMemo(
    () => paidItems.filter(i => i.paymentMethod !== 'QR').reduce((acc, i) => acc + Number(i.cost || 0), 0),
    [paidItems]
  );
  const totalPaidQr = useMemo(
    () => paidItems.filter(i => i.paymentMethod === 'QR').reduce((acc, i) => acc + Number(i.cost || 0), 0),
    [paidItems]
  );

  // Resumen agrupado por caseta para ver de un vistazo cuánto se debe a cada proveedor
  const debtsBySupplier = useMemo(() => {
    const map = new Map<string, { supplierId: number | null; supplierName: string; count: number; total: number; partIds: number[] }>();
    unpaidItems.forEach(item => {
      const key = String(item.supplierId || 'none');
      if (!map.has(key)) {
        map.set(key, {
          supplierId: item.supplierId || null,
          supplierName: item.supplierName || 'Sin Caseta Asignada',
          count: 0,
          total: 0,
          partIds: []
        });
      }
      const entry = map.get(key)!;
      entry.count += 1;
      entry.total += Number(item.cost || 0);
      entry.partIds.push(item.id);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [unpaidItems]);

  const selectedTotal = useMemo(
    () => unpaidItems.filter(i => selectedIds.includes(i.id)).reduce((acc, i) => acc + Number(i.cost || 0), 0),
    [unpaidItems, selectedIds]
  );

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const toggleSelectAllUnpaid = () => {
    if (selectedIds.length === unpaidItems.length && unpaidItems.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(unpaidItems.map(i => i.id));
    }
  };

  const handlePayParts = async (idsToPay: number[], method: 'EFECTIVO' | 'QR', label: string) => {
    setFeedbackMsg(null);
    if (!isCajaOpen) {
      setFeedbackMsg({
        type: 'err',
        text: 'Caja Cerrada: Abre la caja diaria antes de liquidar deudas a casetas.'
      });
      return;
    }
    if (idsToPay.length === 0) return;

    const totalAmt = items.filter(i => idsToPay.includes(i.id)).reduce((acc, i) => acc + Number(i.cost || 0), 0);
    if (!window.confirm(`¿Confirmas pagar ${label} por ${formatMoney(totalAmt)} vía ${method === 'QR' ? 'QR / Banco' : 'Efectivo (Caja)'}?`)) {
      return;
    }

    try {
      await payPartsMutation({
        variables: {
          partIds: idsToPay,
          paymentMethod: method
        }
      });
      setSelectedIds(prev => prev.filter(id => !idsToPay.includes(id)));
      setFeedbackMsg({
        type: 'ok',
        text: `Pago registrado con éxito (${formatMoney(totalAmt)} en ${method === 'QR' ? 'QR / Banco' : 'Efectivo'}). Ya figura en tu Arqueo de Caja y Libro Contable.`
      });
      await refetch();
    } catch (err: any) {
      setFeedbackMsg({ type: 'err', text: err.message || 'No se pudo procesar el pago.' });
    }
  };

  const handleSupplierFilterChange = (val: string) => {
    setSupplierFilter(val);
    setSelectedIds([]);
    if (val) {
      setSearchParams({ supplierId: val });
    } else {
      setSearchParams({});
    }
  };

  const handleResetFilters = () => {
    setSupplierFilter('');
    setPaidFilter('PENDING');
    setStartDate('');
    setEndDate('');
    setSearchTerm('');
    setSelectedIds([]);
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <CreditCard className="text-amber-400" size={26} />
            <span>Deudas & Compras a Casetas</span>
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Control de pantallas y repuestos pedidos a crédito por caseta, fecha/hora de adquisición y liquidación en Efectivo o QR
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/proveedores"
            className="px-3.5 py-2 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-slate-300 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <Store size={14} className="text-cyan-400" />
            Directorio Casetas
          </Link>
          <button
            type="button"
            onClick={() => refetch()}
            className="p-2.5 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-slate-300 hover:text-white cursor-pointer transition"
            title="Actualizar deudas"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin text-cyan-400' : ''} />
          </button>
        </div>
      </div>

      {/* Alerta si caja está cerrada */}
      {!isCajaOpen && (
        <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-3 text-xs text-red-300">
          <div className="flex items-center gap-2">
            <Lock size={16} className="shrink-0 text-red-400" />
            <span>La caja diaria está <b>CERRADA</b>. Puedes consultar las deudas pendientes, pero debes abrir caja para registrar pagos.</span>
          </div>
          <Link to="/caja" className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 font-bold text-red-200 whitespace-nowrap">
            Ir a Caja
          </Link>
        </div>
      )}

      {ledgerError && (
        <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/35 text-xs text-red-300 flex items-center gap-2">
          <AlertTriangle size={16} className="shrink-0 text-red-400" />
          <span>Error al consultar deudas a casetas: {ledgerError.message}</span>
        </div>
      )}

      {feedbackMsg && (
        <div className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
          feedbackMsg.type === 'ok'
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
            : 'bg-red-500/10 border-red-500/30 text-red-300'
        }`}>
          <span>{feedbackMsg.text}</span>
          <button type="button" onClick={() => setFeedbackMsg(null)} className="text-xs opacity-70 hover:opacity-100 cursor-pointer">✕</button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-[#0D121F] border border-amber-500/30 space-y-1">
          <div className="flex items-center justify-between text-xs text-amber-300 font-bold">
            <span>Deuda Pendiente (en vista)</span>
            <Clock size={16} />
          </div>
          <p className="text-2xl font-black text-amber-400 font-mono">{formatMoney(totalPendingDebt)}</p>
          <p className="text-[11px] text-slate-400">{unpaidItems.length} pieza(s) sin liquidar a casetas</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#0D121F] border border-emerald-500/25 space-y-1">
          <div className="flex items-center justify-between text-xs text-emerald-300 font-bold">
            <span>Pagado (en vista)</span>
            <CheckCircle2 size={16} />
          </div>
          <p className="text-2xl font-black text-emerald-400 font-mono">{formatMoney(totalPaidCash + totalPaidQr)}</p>
          <div className="text-[11px] text-slate-400 flex items-center gap-3 font-mono">
            <span className="text-emerald-400">💵 Ef: {totalPaidCash.toFixed(0)}</span>
            <span className="text-blue-400">📱 QR: {totalPaidQr.toFixed(0)}</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0D121F] border border-cyan-500/25 space-y-1">
          <div className="flex items-center justify-between text-xs text-cyan-300 font-bold">
            <span>Casetas con Saldo Pendiente</span>
            <Store size={16} />
          </div>
          <p className="text-2xl font-black text-white font-mono">{debtsBySupplier.length}</p>
          <p className="text-[11px] text-slate-400">Proveedores por cuadrar al fin del día</p>
        </div>
      </div>

      {/* Tarjetas rápidas por Caseta con deuda pendiente */}
      {debtsBySupplier.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Resumen Rápido por Caseta (Liquidación en Lote)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {debtsBySupplier.map(group => (
              <div
                key={String(group.supplierId || group.supplierName)}
                className="p-4 rounded-2xl bg-[#0D121F] border border-amber-500/25 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-extrabold text-white text-sm">{group.supplierName}</h4>
                    <span className="text-[11px] text-slate-400">{group.count} componente(s) pendiente(s)</span>
                  </div>
                  <span className="text-base font-black text-amber-400 font-mono">{formatMoney(group.total)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={paying || !isCajaOpen}
                    onClick={() => handlePayParts(group.partIds, 'EFECTIVO', `todas las deudas de ${group.supplierName} (${group.count} pzas)`)}
                    className="flex-1 py-2 px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <DollarSign size={13} /> Pagar Todo Ef.
                  </button>
                  <button
                    type="button"
                    disabled={paying || !isCajaOpen}
                    onClick={() => handlePayParts(group.partIds, 'QR', `todas las deudas de ${group.supplierName} (${group.count} pzas)`)}
                    className="flex-1 py-2 px-2.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/35 text-blue-300 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <QrCode size={13} /> Pagar Todo QR
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Barra de Filtros */}
      <div className="p-4 rounded-2xl bg-[#0D121F] border border-[#1E293B] space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
            <Search size={14} className="absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por pieza, ticket, equipo o cliente..."
              className="w-full pl-8 pr-3 py-2 bg-[#131926] border border-slate-700 focus:border-cyan-400 rounded-xl text-white outline-none"
            />
          </div>

          <select
            value={supplierFilter}
            onChange={e => handleSupplierFilterChange(e.target.value)}
            className="px-3 py-2 bg-[#131926] border border-slate-700 focus:border-cyan-400 rounded-xl text-white outline-none cursor-pointer"
          >
            <option value="">Todas las Casetas</option>
            {suppliers.map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.boothNumber ? `(${s.boothNumber})` : ''}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-[#131926] border border-slate-800 rounded-xl">
            {([
              ['PENDING', `Pendientes (${unpaidItems.length})`],
              ['PAID', `Pagados (${paidItems.length})`],
              ['ALL', `Todos (${allItems.length})`]
            ] as const).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setPaidFilter(val);
                  setSelectedIds([]);
                }}
                className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                  paidFilter === val
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
          <div className="flex items-center gap-2 flex-wrap">
            <Calendar size={14} className="text-cyan-400" />
            <span className="text-slate-400">Adquisición desde:</span>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="px-2.5 py-1 bg-[#131926] border border-slate-700 rounded-lg text-white font-mono outline-none"
            />
            <span className="text-slate-400">hasta:</span>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="px-2.5 py-1 bg-[#131926] border border-slate-700 rounded-lg text-white font-mono outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleResetFilters}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw size={12} /> Limpiar Filtros
          </button>
        </div>
      </div>

      {/* Barra de Liquidación en Lote si hay seleccionados */}
      {selectedIds.length > 0 && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-cyan-950/60 to-blue-950/60 border border-cyan-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xl">
          <div>
            <span className="font-extrabold text-white">
              {selectedIds.length} pieza(s) seleccionada(s) — Total a Pagar:{' '}
              <strong className="text-[#00E5FF] font-mono text-sm">{formatMoney(selectedTotal)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-[#0D121F] border border-slate-700 rounded-xl">
              <button
                type="button"
                onClick={() => setPayMethod('EFECTIVO')}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                  payMethod === 'EFECTIVO' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
                }`}
              >
                💵 Efectivo
              </button>
              <button
                type="button"
                onClick={() => setPayMethod('QR')}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                  payMethod === 'QR' ? 'bg-blue-500/20 text-blue-300' : 'text-slate-400'
                }`}
              >
                📱 QR / Banco
              </button>
            </div>
            <button
              type="button"
              disabled={paying || !isCajaOpen}
              onClick={() => handlePayParts(selectedIds, payMethod, `${selectedIds.length} pieza(s) seleccionada(s)`)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] text-[#080B11] font-extrabold cursor-pointer disabled:opacity-50"
            >
              {paying ? 'Procesando...' : `Liquidar (${formatMoney(selectedTotal)})`}
            </button>
          </div>
        </div>
      )}

      {/* Vista Tarjetas Móvil (< md) */}
      <div className="md:hidden space-y-2.5">
        {loading && items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 bg-[#0D121F] border border-[#1E293B] rounded-2xl">
            Cargando compras y deudas a casetas...
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 bg-[#0D121F] border border-[#1E293B] rounded-2xl">
            No se encontraron registros con los filtros seleccionados.
          </div>
        ) : (
          items.map(item => (
            <div key={item.id} className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-3.5 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  {!item.isPaid ? (
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleSelect(item.id)}
                      className="accent-[#00E5FF] cursor-pointer mt-1 shrink-0"
                    />
                  ) : (
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-white leading-snug">{item.name}</div>
                    <div className="text-[11px] text-amber-300/90 font-semibold">{item.supplierName}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {item.deviceLabel} • {item.clientName}
                    </div>
                  </div>
                </div>
                <strong className="font-mono font-black text-amber-400 text-sm shrink-0">
                  {formatMoney(item.cost)}
                </strong>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E293B]/60">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-cyan-300 text-[11px]">#{item.ticketNumber}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                    {item.orderStatusDisplay}
                  </span>
                </div>
                {item.isPaid ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Pagado ({item.paymentMethod === 'QR' ? 'QR' : 'Ef.'})
                  </span>
                ) : (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={paying || !isCajaOpen}
                      onClick={() => handlePayParts([item.id], 'EFECTIVO', `"${item.name}"`)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-[11px] cursor-pointer disabled:opacity-40"
                    >
                      💵 Ef.
                    </button>
                    <button
                      type="button"
                      disabled={paying || !isCajaOpen}
                      onClick={() => handlePayParts([item.id], 'QR', `"${item.name}"`)}
                      className="px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-300 font-bold text-[11px] cursor-pointer disabled:opacity-40"
                    >
                      📱 QR
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Tabla Principal de Compras y Deudas (Escritorio) */}
      <div className="hidden md:block rounded-2xl border border-[#1E293B] bg-[#0D121F] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#131926] text-slate-400 border-b border-[#1E293B] text-[10px] uppercase font-bold tracking-wider">
              <tr>
                <th className="p-3 w-10 text-center">
                  {unpaidItems.length > 0 && (
                    <input
                      type="checkbox"
                      checked={selectedIds.length === unpaidItems.length && unpaidItems.length > 0}
                      onChange={toggleSelectAllUnpaid}
                      className="accent-[#00E5FF] cursor-pointer"
                    />
                  )}
                </th>
                <th className="p-3">Fecha / Hora Adquisición</th>
                <th className="p-3">Caseta / Proveedor</th>
                <th className="p-3">Componente / Pieza</th>
                <th className="p-3">Ticket & Estado del Equipo</th>
                <th className="p-3 text-right">Costo (Bs.)</th>
                <th className="p-3">Estado de Pago</th>
                <th className="p-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]/70">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400">
                    Cargando compras y deudas a casetas...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-500">
                    No se encontraron registros con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                items.map(item => (
                  <tr key={item.id} className="hover:bg-[#131926]/60 transition">
                    <td className="p-3 text-center">
                      {!item.isPaid ? (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleSelect(item.id)}
                          className="accent-[#00E5FF] cursor-pointer"
                        />
                      ) : (
                        <CheckCircle2 size={14} className="text-emerald-400 inline" />
                      )}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })
                        : '-'}
                    </td>
                    <td className="p-3 font-semibold text-white">{item.supplierName}</td>
                    <td className="p-3">
                      <div className="font-bold text-white">{item.name}</div>
                      <div className="text-[10px] text-slate-400">{item.deviceLabel} • {item.clientName}</div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-cyan-300 flex items-center gap-1">
                        <Wrench size={11} /> #{item.ticketNumber}
                      </div>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                        {item.orderStatusDisplay}
                      </span>
                    </td>
                    <td className="p-3 text-right font-mono font-black text-amber-400 whitespace-nowrap">
                      {formatMoney(item.cost)}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {item.isPaid ? (
                        <div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            Pagado ({item.paymentMethod === 'QR' ? 'QR' : 'Efectivo'})
                          </span>
                          <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                            {item.paidAt ? new Date(item.paidAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' }) : ''}
                            {item.paidByName ? ` • ${item.paidByName}` : ''}
                          </div>
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 inline-flex items-center gap-1">
                          <AlertTriangle size={10} /> Pendiente de Pago
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      {!item.isPaid ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={paying || !isCajaOpen}
                            onClick={() => handlePayParts([item.id], 'EFECTIVO', `"${item.name}"`)}
                            className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold text-[10px] cursor-pointer disabled:opacity-40"
                            title="Pagar en Efectivo"
                          >
                            💵 Ef.
                          </button>
                          <button
                            type="button"
                            disabled={paying || !isCajaOpen}
                            onClick={() => handlePayParts([item.id], 'QR', `"${item.name}"`)}
                            className="px-2 py-1 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 font-bold text-[10px] cursor-pointer disabled:opacity-40"
                            title="Pagar por QR"
                          >
                            📱 QR
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-500">Liquidado</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {items.length > 0 && (
              <tfoot className="bg-[#131926] border-t border-[#1E293B]">
                <tr>
                  <td colSpan={5} className="p-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Total en vista ({items.length} registro{items.length === 1 ? '' : 's'}):
                  </td>
                  <td className="p-3 text-right font-mono font-black text-white whitespace-nowrap">
                    {formatMoney(visibleTableTotal)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
