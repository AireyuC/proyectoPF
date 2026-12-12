import React, { useState, useEffect, useMemo } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { X, Store, ShoppingBag, Plus, RefreshCw, Lock, Search, Check, Clock, Package } from 'lucide-react';
import { ADD_REPAIR_PART, GET_SUPPLIERS, GET_PRODUCTS, GET_CURRENT_CASH_SESSION, GET_SUPPLIER_PARTS_LEDGER } from '../../../api/graphql';
import { SupplierModal } from './SupplierModal';

interface AddLineItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketNumber: string;
  budgetCap?: number;
  currentCost?: number;
  defaultAddToTotal?: boolean;
  onSuccess?: () => void;
}

export const AddLineItemModal: React.FC<AddLineItemModalProps> = ({
  isOpen,
  onClose,
  ticketNumber,
  budgetCap = 0,
  currentCost = 0,
  defaultAddToTotal = false,
  onSuccess
}) => {
  const [sourceType, setSourceType] = useState<'INTERNAL' | 'EXTERNAL'>('INTERNAL');
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryCat, setInventoryCat] = useState<'ALL' | 'ACCESORIO' | 'REPUESTO' | 'SERVICIO'>('ALL');
  const [supplierSearch, setSupplierSearch] = useState('');

  const [name, setName] = useState('');
  const [cost, setCost] = useState<number | ''>(0);
  const [price, setPrice] = useState<number | ''>(0);
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  // Por defecto: en compras externas (caseta) queda Pendiente de Pago / Crédito (false) para liquidar al final del día
  const [isPaid, setIsPaid] = useState(false);
  const [addsToTotal, setAddsToTotal] = useState(Boolean(defaultAddToTotal));
  const [errorMsg, setErrorMsg] = useState('');
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAddsToTotal(Boolean(defaultAddToTotal));
      setIsPaid(false);
      setInventorySearch('');
      setSupplierSearch('');
      setErrorMsg('');
    }
  }, [isOpen, defaultAddToTotal]);

  const { data: suppliersData, refetch: refetchSuppliers } = useQuery<any>(GET_SUPPLIERS);
  const { data: productsData } = useQuery<any>(GET_PRODUCTS);
  const { data: sessionData } = useQuery<any>(GET_CURRENT_CASH_SESSION, {
    fetchPolicy: 'cache-and-network'
  });
  const isCajaOpen = sessionData?.currentCashSession && sessionData.currentCashSession.status === 'ABIERTA';

  const [addPartMutation, { loading }] = useMutation<any>(ADD_REPAIR_PART, {
    refetchQueries: [{ query: GET_SUPPLIER_PARTS_LEDGER }],
    onCompleted: () => {
      onSuccess?.();
      onClose();
      setName('');
      setCost(0);
      setPrice(0);
      setSelectedProductId(null);
      setSupplierId(null);
      setPaymentMethod('EFECTIVO');
      setIsPaid(false);
      setAddsToTotal(Boolean(defaultAddToTotal));
      setInventorySearch('');
      setSupplierSearch('');
      setErrorMsg('');
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Error al agregar el repuesto.');
    }
  });

  const filteredProducts = useMemo(() => {
    const all: any[] = productsData?.products || [];
    const q = inventorySearch.trim().toLowerCase();
    return all.filter(p => {
      if (inventoryCat !== 'ALL' && p.category !== inventoryCat) return false;
      if (q && !p.name.toLowerCase().includes(q) && !(p.location || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [productsData, inventorySearch, inventoryCat]);

  const externalSuppliers = useMemo(() => {
    const all: any[] = (suppliersData?.suppliers || []).filter((s: any) => !s.isInternal);
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      s =>
        s.name.toLowerCase().includes(q) ||
        (s.marketPlace || '').toLowerCase().includes(q) ||
        (s.boothNumber || '').toLowerCase().includes(q)
    );
  }, [suppliersData, supplierSearch]);

  if (!isOpen) return null;

  const handleSelectProduct = (p: any) => {
    setSelectedProductId(p.id);
    setName(p.name);
    setCost(p.costPrice);
    setPrice(p.salePrice);
    if (defaultAddToTotal || p.category === 'ACCESORIO' || p.category === 'OTRO') {
      setAddsToTotal(true);
    }
  };

  const requiresOpenCashNow = sourceType === 'EXTERNAL' && isPaid && Number(cost || 0) > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (requiresOpenCashNow && !isCajaOpen) {
      setErrorMsg('Operación bloqueada: La caja diaria se encuentra CERRADA. Abre caja o desactiva "Pagado al Contado" para dejarlo como Deuda Pendiente.');
      return;
    }

    if (!name.trim()) {
      setErrorMsg('Ingresa una descripción para el repuesto, accesorio o servicio.');
      return;
    }

    if (sourceType === 'EXTERNAL' && Number(cost || 0) <= 0) {
      setErrorMsg('Para una compra externa / caseta debes ingresar el "Costo Compra / Caseta (Bs.)" mayor a 0 para que se refleje y calcule en Deudas & Casetas.');
      return;
    }

    addPartMutation({
      variables: {
        input: {
          ticketNumber,
          sourceType,
          productId: sourceType === 'INTERNAL' ? selectedProductId : null,
          name: name.trim(),
          cost: Number(cost || 0),
          price: Number(price || 0),
          supplierId: sourceType === 'EXTERNAL' ? supplierId : null,
          paymentMethod: paymentMethod,
          isPaid: sourceType === 'EXTERNAL' ? isPaid : false,
          addsToTotal
        }
      }
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md">
      <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl md:rounded-3xl shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden glow-cyan-subtle">
        
        {/* Header */}
        <div className="bg-[#0A0E18] px-5 py-4 border-b border-[#1E293B] flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 bg-[#00E5FF] rounded-full" />
            <h3 className="text-sm font-bold text-white tracking-wide">
              Agregar Repuesto, Accesorio o Gasto
            </h3>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#131926] transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs overflow-y-auto">
          {errorMsg && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Switch Origen: Inventario Propio vs Caseta Externa */}
          <div className="grid grid-cols-2 gap-1 bg-[#131926] p-1 rounded-xl border border-[#1E293B]">
            <button
              type="button"
              onClick={() => setSourceType('INTERNAL')}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg font-bold transition-all cursor-pointer ${
                sourceType === 'INTERNAL'
                  ? 'bg-[#00E5FF] text-[#080B11] shadow-md'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Store size={15} /> De Inventario Propio
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceType('EXTERNAL');
                setSelectedProductId(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg font-bold transition-all cursor-pointer ${
                sourceType === 'EXTERNAL'
                  ? 'bg-[#F59E0B] text-black shadow-md'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <ShoppingBag size={15} /> Compra Externa / Caseta
            </button>
          </div>

          {/* EXPLORADOR INTERACTIVO DE INVENTARIO O CASETAS (SIN OPCIONES INÚTILES) */}
          {sourceType === 'INTERNAL' ? (
            <div className="p-3 rounded-xl bg-[#131926] border border-[#1E293B] space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[#94A3B8] font-bold flex items-center gap-1.5">
                  <Package size={13} className="text-[#00E5FF]" />
                  Explorar Inventario PhoneFix
                </label>
                {selectedProductId && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProductId(null);
                      setName('');
                      setCost(0);
                      setPrice(0);
                    }}
                    className="text-[10px] text-amber-400 hover:underline font-bold cursor-pointer"
                  >
                    Limpiar selección (manual)
                  </button>
                )}
              </div>

              {/* Buscador + Filtros rápidos de categoría */}
              <div className="relative">
                <Search size={13} className="absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  value={inventorySearch}
                  onChange={e => setInventorySearch(e.target.value)}
                  placeholder="Buscar pantalla, vidrio templado, funda, batería..."
                  className="w-full pl-8 pr-3 py-2 bg-[#0D121F] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
                />
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                {([
                  ['ALL', 'Todos'],
                  ['ACCESORIO', 'Accesorios'],
                  ['REPUESTO', 'Repuestos'],
                  ['SERVICIO', 'Servicios']
                ] as const).map(([catKey, catLbl]) => (
                  <button
                    key={catKey}
                    type="button"
                    onClick={() => setInventoryCat(catKey)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                      inventoryCat === catKey
                        ? 'bg-[#00E5FF]/20 text-[#00E5FF] border border-[#00E5FF]/40'
                        : 'bg-[#0D121F] text-slate-400 border border-[#1E293B] hover:text-white'
                    }`}
                  >
                    {catLbl}
                  </button>
                ))}
              </div>

              {/* Lista táctil de productos */}
              <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                {filteredProducts.length === 0 ? (
                  <p className="text-center text-[11px] text-slate-500 py-3">
                    No hay coincidencias en inventario. Puedes escribir el ítem manualmente abajo.
                  </p>
                ) : (
                  filteredProducts.map(p => {
                    const isSelected = selectedProductId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectProduct(p)}
                        className={`w-full text-left px-3 py-2 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? 'bg-cyan-500/15 border-cyan-400 text-white'
                            : 'bg-[#0D121F] border-[#1E293B] text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate flex items-center gap-1.5">
                            {isSelected && <Check size={12} className="text-cyan-400 shrink-0" />}
                            <span className="truncate">{p.name}</span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {p.category} {p.isStockManaged ? `• Stock: ${p.stock}` : '• Sin límite stock'}
                            {p.location ? ` • ${p.location}` : ''}
                          </div>
                        </div>
                        <span className="font-mono font-extrabold text-[#00E5FF] shrink-0">
                          Bs. {Number(p.salePrice).toFixed(0)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#131926] border border-[#1E293B] space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[#94A3B8] font-bold">Seleccionar Caseta / Proveedor</label>
                <button
                  type="button"
                  onClick={() => setIsSupplierModalOpen(true)}
                  className="text-[11px] text-[#F59E0B] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} /> Nueva Caseta
                </button>
              </div>

              <div className="relative">
                <Search size={13} className="absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  value={supplierSearch}
                  onChange={e => setSupplierSearch(e.target.value)}
                  placeholder="Buscar caseta o mercado (ej. Chiriguano, Ramada)..."
                  className="w-full pl-8 pr-3 py-2 bg-[#0D121F] border border-[#1E293B] focus:border-[#F59E0B] rounded-xl text-white placeholder-[#64748B] outline-none"
                />
              </div>

              <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                {externalSuppliers.length === 0 ? (
                  <p className="text-center text-[11px] text-slate-500 py-2">
                    Sin casetas externas registradas. Crea una con "+ Nueva Caseta".
                  </p>
                ) : (
                  externalSuppliers.map(s => {
                    const isSelected = supplierId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSupplierId(isSelected ? null : s.id)}
                        className={`w-full text-left px-3 py-2 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? 'bg-amber-500/15 border-amber-400 text-white'
                            : 'bg-[#0D121F] border-[#1E293B] text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate flex items-center gap-1.5">
                            {isSelected && <Check size={12} className="text-amber-400 shrink-0" />}
                            <span className="truncate">{s.name}</span>
                          </div>
                          {(s.marketPlace || s.boothNumber) && (
                            <div className="text-[10px] text-slate-400 truncate">
                              {s.marketPlace || ''} {s.boothNumber ? `• ${s.boothNumber}` : ''}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Descripción */}
          <div className="space-y-1.5">
            <label className="text-[#94A3B8] font-semibold">Descripción de la Pieza, Accesorio o Servicio *</label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ej. Pantalla OLED Original, Vidrio Templado 9D, Pin de Carga..."
              className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] outline-none focus:border-[#00E5FF]"
            />
          </div>

          {/* Indicador de Presupuesto */}
          {budgetCap > 0 && (
            <div className="p-2.5 bg-[#0D121F] rounded-xl border border-slate-800 text-[11px] flex items-center justify-between">
              <span className="text-slate-400">Presupuesto Actual: <strong className="text-white font-mono">Bs. {budgetCap}</strong></span>
              <span className="text-slate-400">Costo Piezas: <strong className={`font-mono ${currentCost > budgetCap ? 'text-red-400' : 'text-cyan-400'}`}>Bs. {currentCost}</strong></span>
            </div>
          )}

          {budgetCap > 0 && Number(cost || 0) + currentCost > (budgetCap + (addsToTotal ? Number(price || 0) : 0)) && (
            <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-[11px] font-bold">
              ⚠️ Este costo superará el total acordado con el cliente (Bs. {(budgetCap + (addsToTotal ? Number(price || 0) : 0)).toFixed(2)}).
            </div>
          )}

          {/* Costo vs Precio */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[#94A3B8] font-semibold">
                Costo Compra / Caseta (Bs.) {sourceType === 'EXTERNAL' && <span className="text-amber-400">*</span>}
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                required={sourceType === 'EXTERNAL'}
                value={cost}
                onFocus={e => e.target.select()}
                onChange={e => setCost(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className={`w-full px-3 py-2 bg-[#131926] border rounded-xl text-white outline-none ${
                  sourceType === 'EXTERNAL'
                    ? 'border-amber-500/50 focus:border-amber-400 font-bold'
                    : 'border-[#1E293B] focus:border-[#00E5FF]'
                }`}
                placeholder="0.00"
              />
              {sourceType === 'EXTERNAL' && (
                <p className="text-[10px] text-amber-300/80">
                  {isPaid ? 'Se descontará de caja hoy' : 'Se sumará automáticamente a Deudas & Casetas'}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-[#94A3B8] font-semibold">Precio al Cliente (Bs.)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={price}
                onFocus={e => e.target.select()}
                onChange={e => setPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-[#00E5FF] font-bold outline-none focus:border-[#00E5FF]"
                placeholder="0.00"
              />
            </div>
          </div>

          {/* Switch de Estado de Pago: SOLO para Compras Externas / Caseta (nunca para Stock Propio) */}
          {sourceType === 'EXTERNAL' ? (
            <div className={`p-3 rounded-xl border space-y-2.5 transition-all ${
              isPaid
                ? 'bg-emerald-500/10 border-emerald-500/35'
                : 'bg-amber-500/10 border-amber-500/35'
            }`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    {isPaid ? (
                      <>
                        <Check size={13} className="text-emerald-400" />
                        <span>Pagado al Contado Ahora</span>
                      </>
                    ) : (
                      <>
                        <Clock size={13} className="text-amber-400" />
                        <span>Pendiente de Pago (Deuda a Caseta)</span>
                      </>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-300">
                    {isPaid
                      ? 'Se descontará de tu Caja / Banco QR en este instante.'
                      : 'NO descuenta caja todavía; queda en "Deudas & Casetas" para pagar al final del día.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPaid(prev => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    isPaid ? 'bg-emerald-500' : 'bg-[#334155]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-md ${
                      isPaid ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {isPaid && (
                <div className="pt-2 border-t border-emerald-500/20 space-y-1.5">
                  <label className="text-[#94A3B8] font-semibold text-[11px] block">
                    Canal de Pago Utilizado:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('EFECTIVO')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        paymentMethod === 'EFECTIVO'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-[#0D121F] text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      💵 Efectivo (Caja)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('QR')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        paymentMethod === 'QR'
                          ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                          : 'bg-[#0D121F] text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      📱 QR / Banco
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-300">
              ✓ <strong>Stock Propio:</strong> descuenta inventario y calcula tu margen de ganancia, sin generar deuda ni salida de caja hoy.
            </div>
          )}

          {/* Switch: Sumar precio extra al total a cobrar al cliente */}
          <div className={`p-3 rounded-xl border transition-all space-y-1.5 ${
            addsToTotal
              ? 'bg-cyan-500/10 border-cyan-500/40'
              : 'bg-[#131926] border-[#1E293B]'
          }`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-white">
                  Sumar al Total a Cobrar al Cliente
                </p>
                <p className="text-[10px] text-[#94A3B8]">
                  {addsToTotal
                    ? 'Accesorio o extra: aumenta el saldo a pagar en Liquidación y Recibo'
                    : 'Repuesto interno: ya está incluido dentro del presupuesto acordado'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddsToTotal(prev => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  addsToTotal ? 'bg-[#00E5FF]' : 'bg-[#334155]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-md ${
                    addsToTotal ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            {addsToTotal && Number(price || 0) > 0 && (
              <div className="pt-1.5 border-t border-cyan-500/20 flex items-center justify-between text-[11px]">
                <span className="text-cyan-200/80">Nuevo Total Orden:</span>
                <span className="font-mono font-extrabold text-[#00E5FF]">
                  Bs. {budgetCap.toFixed(2)} + Bs. {Number(price || 0).toFixed(2)} = Bs. {(budgetCap + Number(price || 0)).toFixed(2)}
                </span>
              </div>
            )}
          </div>

          {!isCajaOpen && requiresOpenCashNow && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center gap-2 text-red-400 text-xs">
              <Lock size={16} className="shrink-0" />
              <span>Caja Cerrada: Para pagar al contado ahora debes abrir la caja, o desactivar el switch para dejarlo como Deuda Pendiente.</span>
            </div>
          )}

          {/* Botón Submit */}
          <div className="pt-1">
            <button
              type="submit"
              disabled={loading || (!isCajaOpen && requiresOpenCashNow)}
              className={`w-full py-3 font-extrabold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all text-xs ${
                !isCajaOpen && requiresOpenCashNow
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30 cursor-not-allowed opacity-60'
                  : 'bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.99] text-[#080B11] shadow-[#00E5FF]/20 cursor-pointer disabled:opacity-50'
              }`}
            >
              {loading ? (
                <RefreshCw size={14} className="animate-spin" />
              ) : (
                <>
                  <Plus size={16} />
                  Agregar a la Orden de Servicio
                </>
              )}
            </button>
          </div>
        </form>

        <SupplierModal
          isOpen={isSupplierModalOpen}
          onClose={() => setIsSupplierModalOpen(false)}
          onSaved={(newSup) => {
            refetchSuppliers();
            if (newSup?.id) setSupplierId(newSup.id);
          }}
        />
      </div>
    </div>
  );
};
