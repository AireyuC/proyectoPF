import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { X, Store, ShoppingBag, Plus, RefreshCw, Lock, Search, Check, Clock, Package, ChevronDown } from 'lucide-react';
import { ADD_REPAIR_PART, GET_SUPPLIERS, GET_PRODUCTS, GET_CURRENT_CASH_SESSION, GET_SUPPLIER_PARTS_LEDGER } from '../../../api/graphql';
import { SupplierModal } from './SupplierModal';

interface AddLineItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketNumber: string;
  budgetCap?: number;
  currentCost?: number;
  defaultAddToTotal?: boolean;
  isWarrantyOrder?: boolean;
  onSuccess?: () => void;
}

export const AddLineItemModal: React.FC<AddLineItemModalProps> = ({
  isOpen,
  onClose,
  ticketNumber,
  budgetCap = 0,
  currentCost = 0,
  defaultAddToTotal = false,
  isWarrantyOrder = false,
  onSuccess
}) => {
  const [sourceType, setSourceType] = useState<'INTERNAL' | 'EXTERNAL'>('INTERNAL');
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryCat, setInventoryCat] = useState<'ACCESORIO' | 'REPUESTO' | 'SERVICIO' | null>(null);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);

  const [supplierSearch, setSupplierSearch] = useState('');
  const [isSupplierOpen, setIsSupplierOpen] = useState(false);

  const inventoryBoxRef = useRef<HTMLDivElement>(null);
  const supplierBoxRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState('');
  const [cost, setCost] = useState<number | ''>('');
  const [price, setPrice] = useState<number | ''>('');
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  // Por defecto: en compras externas (caseta) queda Pendiente de Pago / Crédito (false) para liquidar al final del día
  const [isPaid, setIsPaid] = useState(false);
  const [isFreeWarrantySwap, setIsFreeWarrantySwap] = useState(false);
  const [addsToTotal, setAddsToTotal] = useState(Boolean(defaultAddToTotal));
  const [errorMsg, setErrorMsg] = useState('');
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (inventoryBoxRef.current && !inventoryBoxRef.current.contains(e.target as Node)) {
        setIsInventoryOpen(false);
      }
      if (supplierBoxRef.current && !supplierBoxRef.current.contains(e.target as Node)) {
        setIsSupplierOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const resetFormFields = () => {
    setSelectedProductId(null);
    setInventorySearch('');
    setInventoryCat(null);
    setIsInventoryOpen(false);
    setSupplierId(null);
    setSupplierSearch('');
    setIsSupplierOpen(false);
    setName('');
    setCost('');
    setPrice('');
    setPaymentMethod('EFECTIVO');
    setIsPaid(false);
    setIsFreeWarrantySwap(false);
    setAddsToTotal(Boolean(defaultAddToTotal));
    setErrorMsg('');
  };

  useEffect(() => {
    if (isOpen) {
      resetFormFields();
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
      if (inventoryCat && p.category !== inventoryCat) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !(p.location || '').toLowerCase().includes(q) &&
        !(p.categoryName || '').toLowerCase().includes(q) &&
        !(p.subcategoryName || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [productsData, inventorySearch, inventoryCat]);

  const selectedProduct = useMemo(() => {
    if (!selectedProductId) return null;
    return (productsData?.products || []).find((p: any) => p.id === selectedProductId) || null;
  }, [productsData, selectedProductId]);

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

  const selectedSupplier = useMemo(() => {
    if (!supplierId) return null;
    return (suppliersData?.suppliers || []).find((s: any) => s.id === supplierId) || null;
  }, [suppliersData, supplierId]);

  if (!isOpen) return null;

  const handleSwitchSource = (next: 'INTERNAL' | 'EXTERNAL') => {
    if (next === sourceType) return;
    setSourceType(next);
    // Limpiar completamente campos autorrellenados para no arrastrar datos entre Propia Caseta y Otra Caseta
    resetFormFields();
  };

  const handleSelectProduct = (p: any) => {
    setSelectedProductId(p.id);
    setName(p.name);
    setCost(p.costPrice);
    setPrice(p.salePrice);
    setInventorySearch('');
    setIsInventoryOpen(false);
    if (defaultAddToTotal || p.category === 'ACCESORIO' || p.category === 'OTRO') {
      setAddsToTotal(true);
    }
  };

  const handleClearProduct = () => {
    setSelectedProductId(null);
    setName('');
    setCost('');
    setPrice('');
    setInventorySearch('');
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

    if (sourceType === 'EXTERNAL' && !isFreeWarrantySwap && Number(cost || 0) <= 0) {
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
          cost: isFreeWarrantySwap ? 0 : Number(cost || 0),
          price: isFreeWarrantySwap ? 0 : Number(price || 0),
          supplierId: sourceType === 'EXTERNAL' ? supplierId : null,
          paymentMethod: paymentMethod,
          isPaid: sourceType === 'EXTERNAL' ? (isFreeWarrantySwap ? true : isPaid) : false,
          addsToTotal: isFreeWarrantySwap ? false : addsToTotal
        }
      }
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md">
      <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl md:rounded-3xl shadow-2xl w-full max-w-lg max-h-[94dvh] flex flex-col overflow-hidden glow-cyan-subtle">
        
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

          {/* Switch Origen: Inventario Propio vs Caseta Externa (resetea campos al cambiar) */}
          <div className="grid grid-cols-2 gap-1 bg-[#131926] p-1 rounded-xl border border-[#1E293B]">
            <button
              type="button"
              onClick={() => handleSwitchSource('INTERNAL')}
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
              onClick={() => handleSwitchSource('EXTERNAL')}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg font-bold transition-all cursor-pointer ${
                sourceType === 'EXTERNAL'
                  ? 'bg-[#F59E0B] text-black shadow-md'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <ShoppingBag size={15} /> Compra Externa / Caseta
            </button>
          </div>

          {/* EXPLORADOR COMPACTO DE INVENTARIO O CASETAS */}
          {sourceType === 'INTERNAL' ? (
            <div ref={inventoryBoxRef} className="p-3 rounded-xl bg-[#131926] border border-[#1E293B] space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-[#94A3B8] font-bold flex items-center gap-1.5">
                  <Package size={13} className="text-[#00E5FF]" />
                  Inventario Propio
                </label>

                {/* Filtros opcionales de categoría (sin botón "Todos": clic de nuevo deselecciona) */}
                {!selectedProduct && (
                  <div className="flex items-center gap-1">
                    {([
                      ['REPUESTO', 'Repuesto'],
                      ['ACCESORIO', 'Accesorio'],
                      ['SERVICIO', 'Servicio'],
                    ] as const).map(([catKey, catLbl]) => {
                      const active = inventoryCat === catKey;
                      return (
                        <button
                          key={catKey}
                          type="button"
                          onClick={() => {
                            setInventoryCat(active ? null : catKey);
                            setIsInventoryOpen(true);
                          }}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                            active
                              ? 'bg-[#00E5FF]/20 text-[#00E5FF] border border-[#00E5FF]/40'
                              : 'bg-[#0D121F] text-slate-400 border border-[#1E293B] hover:text-white'
                          }`}
                        >
                          {catLbl}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {selectedProduct ? (
                /* Chip del producto seleccionado con botón X para deseleccionar */
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-cyan-500/15 border border-cyan-400/50 text-white">
                  <div className="min-w-0">
                    <div className="font-bold truncate flex items-center gap-1.5">
                      <Check size={13} className="text-cyan-400 shrink-0" />
                      <span className="truncate">{selectedProduct.name}</span>
                    </div>
                    <div className="text-[10px] text-cyan-200/80">
                      {selectedProduct.category} {selectedProduct.isStockManaged ? `• Stock: ${selectedProduct.stock}` : '• Sin límite stock'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearProduct}
                    title="Quitar selección"
                    className="p-1.5 rounded-lg bg-black/30 hover:bg-red-500/20 text-slate-300 hover:text-red-300 transition cursor-pointer shrink-0"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                /* Buscador desplegable compacto (ahorra espacio en pantalla) */
                <div className="relative">
                  <Search size={13} className="absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    value={inventorySearch}
                    onFocus={() => setIsInventoryOpen(true)}
                    onChange={e => {
                      setInventorySearch(e.target.value);
                      setIsInventoryOpen(true);
                    }}
                    placeholder={
                      inventoryCat
                        ? `Buscar en ${inventoryCat.toLowerCase()}s...`
                        : 'Buscar en inventario (todos)...'
                    }
                    className="w-full pl-8 pr-8 py-2 bg-[#0D121F] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {inventorySearch && (
                      <button
                        type="button"
                        onClick={() => setInventorySearch('')}
                        title="Limpiar búsqueda"
                        className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsInventoryOpen(prev => !prev)}
                      title={isInventoryOpen ? 'Colapsar lista' : 'Desplegar lista'}
                      className="p-0.5 text-slate-400 hover:text-[#00E5FF] cursor-pointer"
                    >
                      <ChevronDown
                        size={14}
                        className={`transition-transform duration-150 ${isInventoryOpen ? 'rotate-180 text-[#00E5FF]' : ''}`}
                      />
                    </button>
                  </div>

                  {isInventoryOpen && (
                    <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-[#0D121F] border border-[#1E293B] rounded-xl shadow-2xl max-h-44 overflow-y-auto p-1 space-y-1">
                      {filteredProducts.length === 0 ? (
                        <p className="text-center text-[11px] text-slate-500 py-3 px-2">
                          Sin coincidencias. Puedes escribir el componente manualmente abajo.
                        </p>
                      ) : (
                        filteredProducts.map(p => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handleSelectProduct(p)}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-cyan-500/15 text-slate-200 hover:text-white transition flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="font-bold truncate">{p.name}</div>
                              <div className="text-[10px] text-slate-400">
                                {p.categoryName || p.category}
                                {p.subcategoryName ? ` › ${p.subcategoryName}` : ''}
                                {p.isStockManaged ? ` • Stock: ${p.stock}` : ' • Sin límite'}
                                {p.location ? ` • ${p.location}` : ''}
                              </div>
                            </div>
                            <span className="font-mono font-extrabold text-[#00E5FF] shrink-0">
                              Bs. {Number(p.salePrice).toFixed(0)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div ref={supplierBoxRef} className="p-3 rounded-xl bg-[#131926] border border-[#1E293B] space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[#94A3B8] font-bold">Caseta / Proveedor Externo</label>
                <button
                  type="button"
                  onClick={() => setIsSupplierModalOpen(true)}
                  className="text-[11px] text-[#F59E0B] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} /> Nueva Caseta
                </button>
              </div>

              {selectedSupplier ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/50 text-white">
                  <div className="min-w-0">
                    <div className="font-bold truncate flex items-center gap-1.5">
                      <Check size={13} className="text-amber-400 shrink-0" />
                      <span className="truncate">{selectedSupplier.name}</span>
                    </div>
                    {(selectedSupplier.marketPlace || selectedSupplier.boothNumber) && (
                      <div className="text-[10px] text-amber-200/80 truncate">
                        {selectedSupplier.marketPlace || ''} {selectedSupplier.boothNumber ? `• ${selectedSupplier.boothNumber}` : ''}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSupplierId(null);
                      setSupplierSearch('');
                    }}
                    title="Quitar caseta"
                    className="p-1.5 rounded-lg bg-black/30 hover:bg-red-500/20 text-slate-300 hover:text-red-300 transition cursor-pointer shrink-0"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search size={13} className="absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    value={supplierSearch}
                    onFocus={() => setIsSupplierOpen(true)}
                    onChange={e => {
                      setSupplierSearch(e.target.value);
                      setIsSupplierOpen(true);
                    }}
                    placeholder="Clic para ver o buscar caseta / mercado..."
                    className="w-full pl-8 pr-8 py-2 bg-[#0D121F] border border-[#1E293B] focus:border-[#F59E0B] rounded-xl text-white placeholder-[#64748B] outline-none"
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {supplierSearch && (
                      <button
                        type="button"
                        onClick={() => setSupplierSearch('')}
                        title="Limpiar búsqueda"
                        className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsSupplierOpen(prev => !prev)}
                      title={isSupplierOpen ? 'Colapsar casetas' : 'Desplegar casetas'}
                      className="p-0.5 text-slate-400 hover:text-[#F59E0B] cursor-pointer"
                    >
                      <ChevronDown
                        size={14}
                        className={`transition-transform duration-150 ${isSupplierOpen ? 'rotate-180 text-[#F59E0B]' : ''}`}
                      />
                    </button>
                  </div>

                  {isSupplierOpen && (
                    <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-[#0D121F] border border-[#1E293B] rounded-xl shadow-2xl max-h-40 overflow-y-auto p-1 space-y-1">
                      {externalSuppliers.length === 0 ? (
                        <p className="text-center text-[11px] text-slate-500 py-3 px-2">
                          Sin casetas registradas. Crea una con "+ Nueva Caseta".
                        </p>
                      ) : (
                        externalSuppliers.map(s => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setSupplierId(s.id);
                              setSupplierSearch('');
                              setIsSupplierOpen(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-amber-500/15 text-slate-200 hover:text-white transition cursor-pointer"
                          >
                            <div className="font-bold truncate">{s.name}</div>
                            {(s.marketPlace || s.boothNumber) && (
                              <div className="text-[10px] text-slate-400 truncate">
                                {s.marketPlace || ''} {s.boothNumber ? `• ${s.boothNumber}` : ''}
                              </div>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Descripción manual: se oculta si ya se seleccionó un producto del inventario propio */}
          {(sourceType === 'EXTERNAL' || !selectedProduct) && (
            <div className="space-y-1.5">
              <label className="text-[#94A3B8] font-semibold">
                {sourceType === 'EXTERNAL'
                  ? 'Descripción del Repuesto / Componente Comprado *'
                  : 'Descripción Manual (si no está en inventario) *'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Ej. Pantalla OLED Original, Vidrio Templado 9D, Pin de Carga..."
                className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] outline-none focus:border-[#00E5FF]"
              />
            </div>
          )}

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

          {/* Opción exclusiva de Garantía: Reposición sin costo (Bs. 0) por caseta */}
          {isWarrantyOrder && sourceType === 'EXTERNAL' && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-purple-500/10 border border-purple-500/35 cursor-pointer">
              <input
                type="checkbox"
                checked={isFreeWarrantySwap}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsFreeWarrantySwap(checked);
                  if (checked) {
                    setCost(0);
                    setPrice(0);
                    setIsPaid(true);
                    setAddsToTotal(false);
                  } else {
                    setCost('');
                    setPrice('');
                    setIsPaid(false);
                  }
                }}
                className="accent-purple-400 mt-0.5"
              />
              <span className="text-[11px] text-purple-200 leading-snug">
                <strong className="text-white">🔄 Reposición por garantía sin costo (Bs. 0):</strong>{' '}
                La caseta cambia la pieza defectuosa sin cobrar nada (no genera deuda ni salida de caja).
              </span>
            </label>
          )}

          {/* Costo vs Precio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[#94A3B8] font-semibold">
                Costo Compra / Caseta (Bs.) {sourceType === 'EXTERNAL' && !isFreeWarrantySwap && <span className="text-amber-400">*</span>}
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                required={sourceType === 'EXTERNAL' && !isFreeWarrantySwap}
                disabled={isFreeWarrantySwap}
                value={cost}
                onFocus={e => e.target.select()}
                onChange={e => setCost(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className={`w-full px-3 py-2 bg-[#131926] border rounded-xl text-white outline-none disabled:opacity-50 ${
                  sourceType === 'EXTERNAL'
                    ? 'border-amber-500/50 focus:border-amber-400 font-bold'
                    : 'border-[#1E293B] focus:border-[#00E5FF]'
                }`}
                placeholder="0.00"
              />
              {sourceType === 'EXTERNAL' && (
                <p className="text-[10px] text-amber-300/80">
                  {isFreeWarrantySwap
                    ? 'Reposición sin costo (Bs. 0) por garantía'
                    : isPaid
                    ? 'Se descontará de caja hoy'
                    : 'Se sumará automáticamente a Deudas & Casetas'}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-[#94A3B8] font-semibold">Precio al Cliente (Bs.)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                disabled={isFreeWarrantySwap}
                value={price}
                onFocus={e => e.target.select()}
                onChange={e => setPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-[#00E5FF] font-bold outline-none focus:border-[#00E5FF] disabled:opacity-50"
                placeholder="0.00"
              />
            </div>
          </div>

          {/* Switch de Estado de Pago: SOLO para Compras Externas / Caseta con costo > 0 */}
          {sourceType === 'EXTERNAL' && !isFreeWarrantySwap ? (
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
          ) : sourceType === 'EXTERNAL' && isFreeWarrantySwap ? (
            <div className="px-3 py-2 rounded-xl bg-purple-500/10 border border-purple-500/30 text-[11px] text-purple-200">
              ✓ <strong>Reposición por garantía (Bs. 0):</strong> queda registrada en el historial de la caseta sin generar deuda ni descontar caja.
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
