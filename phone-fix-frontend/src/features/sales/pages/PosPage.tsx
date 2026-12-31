import React, { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation } from '@apollo/client/react';
import { 
  Search, 
  ShoppingCart, 
  Trash2, 
  Plus, 
  Minus, 
  DollarSign, 
  QrCode, 
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Package,
  Lock,
  KeyRound,
  Eye,
  ShieldAlert,
  Wrench
} from 'lucide-react';
import {
  GET_PRODUCTS,
  GET_INVENTORY_CATEGORIES,
  CREATE_SALE,
  GET_CURRENT_CASH_SESSION,
  GET_REPAIR_ORDERS,
  ADD_REPAIR_PART
} from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';
import { Can } from '../../../components/auth/Can';
import { useAuth } from '../../../context/AuthContext';

interface CartItem {
  id: string; // Puede ser 'prod-ID' o 'manual-TIMESTAMP'
  productId?: number;
  isManual: boolean;
  name: string;
  price: number;
  cost: number;
  qty: number;
  saveToCatalog?: boolean;
}

export const PosPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTicketParam = searchParams.get('ticket') || '';
  const isAdmin = user?.role === 'ADMIN' || (user as any)?.isSuperuser;
  const [adminViewOnlyMode, setAdminViewOnlyMode] = useState(false);

  // Destino del carrito: Venta Independiente (cobro inmediato) vs Cargar a Ticket Abierto
  const [cartTargetMode, setCartTargetMode] = useState<'DIRECT' | 'TICKET'>(
    initialTicketParam ? 'TICKET' : 'DIRECT'
  );
  const [targetTicketNumber, setTargetTicketNumber] = useState<string>(initialTicketParam);
  const [attachingToTicket, setAttachingToTicket] = useState(false);
  const [ticketAttachResult, setTicketAttachResult] = useState<{ ticket: string; count: number; total: number } | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const cartSectionRef = useRef<HTMLDivElement>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<number | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCheckout, setShowCheckout] = useState(false);
  const [saleCompleted, setSaleCompleted] = useState<any | null>(null);

  // Venta Libre / Al Aire (Manual)
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualPrice, setManualPrice] = useState<number | ''>('');
  const [manualCost, setManualCost] = useState<number | ''>('');
  const [manualSaveCatalog, setManualSaveCatalog] = useState(false);

  // Formulario Cobro Bicanal + Descuento Opcional
  const [payCash, setPayCash] = useState<number | ''>('');
  const [payQr, setPayQr] = useState<number | ''>('');
  const [cashReceived, setCashReceived] = useState<number | ''>('');
  const [hasDiscount, setHasDiscount] = useState(false);
  const [discountAmount, setDiscountAmount] = useState<number | ''>('');
  const [discountNotes, setDiscountNotes] = useState('');
  const [checkoutError, setCheckoutError] = useState('');

  // GraphQL
  const { data: catData } = useQuery<any>(GET_INVENTORY_CATEGORIES, {
    fetchPolicy: 'cache-and-network',
  });
  const categories: any[] = catData?.inventoryCategories || [];
  const activeCatObj = useMemo(
    () => categories.find((c) => c.code === selectedCategory) || null,
    [categories, selectedCategory]
  );

  const { data: productsData, loading, refetch } = useQuery<any>(GET_PRODUCTS, {
    variables: { 
      search: searchTerm.trim() || null, 
      category: selectedCategory === 'ALL' ? null : selectedCategory,
      subcategoryId: selectedSubcategoryId,
    }
  });

  const { data: sessionData, loading: loadingSession } = useQuery<any>(GET_CURRENT_CASH_SESSION, {
    fetchPolicy: 'cache-and-network'
  });
  const isCajaOpen = sessionData?.currentCashSession && sessionData.currentCashSession.status === 'ABIERTA';

  const { data: openOrdersData } = useQuery<any>(GET_REPAIR_ORDERS, {
    skip: cartTargetMode !== 'TICKET',
    fetchPolicy: 'network-only'
  });

  const openOrders = useMemo(() => {
    const list: any[] = openOrdersData?.repairOrders || [];
    return list.filter(
      (o) => !['ENTREGADO_REPARADO', 'ENTREGADO_SIN_REPARAR', 'DECLARADO_ABANDONO'].includes(o.status)
    );
  }, [openOrdersData]);

  const [createSaleMutation, { loading: creatingSale }] = useMutation<any>(CREATE_SALE);
  const [addRepairPartMutation] = useMutation<any>(ADD_REPAIR_PART);

  const handleAttachCartToTicket = async () => {
    if (!targetTicketNumber || cart.length === 0) return;
    setAttachingToTicket(true);
    setTicketAttachResult(null);
    try {
      let units = 0;
      for (const item of cart) {
        for (let i = 0; i < item.qty; i++) {
          await addRepairPartMutation({
            variables: {
              input: {
                ticketNumber: targetTicketNumber,
                sourceType: 'INTERNAL',
                productId: item.isManual ? null : Number(item.productId),
                name: item.name,
                cost: Number(item.cost || 0),
                price: Number(item.price || 0),
                supplierId: null,
                isPaid: false,
                paymentMethod: 'EFECTIVO',
                addsToTotal: true,
              },
            },
          });
          units += 1;
        }
      }
      setTicketAttachResult({ ticket: targetTicketNumber, count: units, total: totalAmount });
      setCart([]);
      refetch();
    } catch (err: any) {
      alert(err.message || 'No se pudieron cargar los productos al ticket.');
    } finally {
      setAttachingToTicket(false);
    }
  };

  const products = productsData?.products || [];

  // Totales del carrito
  const totalAmount = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);
  const effectiveDiscount = hasDiscount ? Math.min(totalAmount, Math.max(0, Number(discountAmount || 0))) : 0;
  const netCheckoutTotal = Math.max(0, Number((totalAmount - effectiveDiscount).toFixed(2)));

  const addToCart = (prod: any) => {
    if (prod.isStockManaged && prod.stock <= 0) {
      alert(`"${prod.name}" tiene control estricto de stock y está agotado (0 unidades disponibles).`);
      return;
    }
    setCart(prev => {
      const existing = prev.find(item => item.productId === prod.id);
      if (existing) {
        if (prod.isStockManaged && existing.qty >= prod.stock) {
          alert(`Solo quedan ${prod.stock} unidad(es) disponibles de "${prod.name}" en inventario.`);
          return prev;
        }
        return prev.map(item => item.productId === prod.id ? { ...item, qty: item.qty + 1 } : item);
      }
      return [
        ...prev,
        {
          id: `prod-${prod.id}`,
          productId: prod.id,
          isManual: false,
          name: prod.name,
          price: prod.salePrice,
          cost: prod.costPrice,
          qty: 1
        }
      ];
    });
  };

  const addManualItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() || Number(manualPrice || 0) <= 0) return;

    setCart(prev => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        isManual: true,
        name: manualName.trim(),
        price: Number(manualPrice || 0),
        cost: Number(manualCost || 0),
        qty: 1,
        saveToCatalog: manualSaveCatalog
      }
    ]);

    setManualName('');
    setManualPrice(0);
    setManualCost(0);
    setManualSaveCatalog(false);
    setShowManualModal(false);
  };

  const updateQty = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        if (delta > 0 && item.productId) {
          const prod = products.find((p: any) => p.id === item.productId);
          if (prod && prod.isStockManaged && item.qty + delta > prod.stock) {
            alert(`Solo quedan ${prod.stock} unidad(es) disponibles de "${prod.name}".`);
            return item;
          }
        }
        return { ...item, qty: Math.max(1, item.qty + delta) };
      }
      return item;
    }));
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const handleOpenCheckout = () => {
    if (!isCajaOpen || adminViewOnlyMode) {
      alert('Operación bloqueada: La caja diaria se encuentra CERRADA o en Modo Consulta. Debe realizar la Apertura de Caja antes de cobrar ventas.');
      return;
    }
    setHasDiscount(false);
    setDiscountAmount(0);
    setDiscountNotes('');
    setPayCash(totalAmount);
    setPayQr(0);
    setCashReceived(totalAmount);
    setCheckoutError('');
    setShowCheckout(true);
  };

  const handleProcessSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError('');

    if (!isCajaOpen || adminViewOnlyMode) {
      setCheckoutError('Operación bloqueada: La caja se encuentra CERRADA o en Modo Consulta. Realice la apertura de caja para procesar cobros.');
      return;
    }

    const cash = Number(payCash || 0);
    const qr = Number(payQr || 0);
    const paidSum = cash + qr;

    if (Math.abs(paidSum - netCheckoutTotal) > 0.01) {
      setCheckoutError(`La suma de Efectivo + QR (Bs. ${paidSum.toFixed(2)}) debe coincidir con el neto a cobrar (Bs. ${netCheckoutTotal.toFixed(2)}).`);
      return;
    }

    try {
      const itemsPayload = cart.map(item => ({
        productId: item.productId || null,
        isManualEntry: item.isManual,
        customName: item.isManual ? item.name : null,
        saveToCatalog: item.saveToCatalog || false,
        quantity: item.qty,
        unitPrice: item.price,
        unitCost: item.cost
      }));

      const res = await createSaleMutation({
        variables: {
          input: {
            paymentCash: cash,
            paymentQr: qr,
            discount: effectiveDiscount,
            discountNotes: hasDiscount && discountNotes.trim() ? discountNotes.trim() : null,
            items: itemsPayload
          }
        }
      });

      setSaleCompleted(res.data.createSale);
      setShowCheckout(false);
      setCart([]);
      refetch();
    } catch (err: any) {
      setCheckoutError(err.message || 'Error al procesar la venta.');
    }
  };

  const changeDue = Math.max(0, Number(cashReceived || 0) - Number(payCash || 0));

  const isLockedOverlay = !loadingSession && !isCajaOpen && !adminViewOnlyMode;

  return (
    <div className={`relative max-w-7xl mx-auto flex flex-col gap-4 h-full min-h-0 ${isLockedOverlay ? 'overflow-hidden select-none' : ''}`}>
      
      {/* Capa Difuminada de Caja Cerrada (Debajo del Menú Principal z-40/z-50) */}
      {isLockedOverlay && (
        <div className="absolute -inset-4 md:-inset-6 lg:-inset-8 z-30 flex items-center justify-center p-4 bg-[#080B11]/70 backdrop-blur-md animate-fade-in">
          <div className="bg-[#0D121F] border border-red-500/40 rounded-3xl p-6 md:p-8 max-w-lg w-full text-center space-y-6 shadow-2xl shadow-red-950/40">
            <div className="w-16 h-16 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/30 flex items-center justify-center mx-auto shadow-lg shadow-red-500/20">
              <Lock size={32} className="animate-pulse" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/20 text-red-300 border border-red-500/30 text-xs font-bold uppercase tracking-wider">
                <ShieldAlert size={14} />
                Acceso Restringido • Caja Cerrada
              </div>
              <h3 className="text-2xl font-extrabold text-white">Ventas Mostrador Deshabilitadas</h3>
              <p className="text-xs text-[#94A3B8] leading-relaxed max-w-md mx-auto">
                No es posible registrar cobros ni emitir notas de venta porque la caja diaria se encuentra <b>CERRADA</b>. Se requiere realizar la Apertura de Caja para habilitar transacciones.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 border-t border-[#1E293B]">
              <Link
                to="/caja"
                className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-500/25 transition-all cursor-pointer"
              >
                <KeyRound size={16} />
                Realizar Apertura de Caja
              </Link>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setAdminViewOnlyMode(true)}
                  className="w-full sm:w-auto px-5 py-3 bg-[#131926] hover:bg-[#1E293B] text-[#00E5FF] border border-[#00E5FF]/40 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
                >
                  <Eye size={16} />
                  Habilitar Modo Consulta (Solo Lectura)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Banner de Modo Consulta Activo para Administrador */}
      {adminViewOnlyMode && !isCajaOpen && (
        <div className="p-4 bg-gradient-to-r from-amber-500/15 via-[#131926] to-[#0D121F] border border-amber-500/40 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-200 shadow-lg shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
              <Eye size={20} />
            </div>
            <div>
              <h5 className="text-xs font-bold text-white flex items-center gap-2">
                <span>Modo Consulta Activo (Administrador)</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold uppercase tracking-wider">
                  Solo Lectura
                </span>
              </h5>
              <p className="text-[11px] text-amber-300/80">
                La caja diaria está cerrada. Puede consultar el inventario, productos y precios, pero no podrá procesar ventas ni cobros.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAdminViewOnlyMode(false)}
              className="px-3.5 py-2 bg-[#131926] hover:bg-[#1E293B] text-amber-300 border border-amber-500/30 font-semibold rounded-xl text-xs cursor-pointer transition-all"
            >
              Salir de Modo Consulta
            </button>
            <Link
              to="/caja"
              className="px-4 py-2 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow-md"
            >
              <KeyRound size={14} />
              Abrir Caja
            </Link>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
      
      {/* ======================================================== */}
      {/* SECCIÓN IZQUIERDA: CATÁLOGO DE PRODUCTOS */}
      {/* ======================================================== */}
      <div className="flex-1 flex flex-col min-w-0 space-y-4">
        
        {/* Barra de Filtros y Buscador */}
        <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3.5 top-3.5 text-[#64748B]" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar accesorios, cables, pantallas..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white text-xs placeholder-[#64748B] outline-none focus:border-[#00E5FF]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Botón Venta Libre / Al Aire (Exclusivo ADMIN o permiso) */}
            <Can permission="ventas.pos.venta_libre">
              <button
                type="button"
                onClick={() => setShowManualModal(true)}
                className="flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3 py-2 bg-[#00E5FF]/10 text-[#00E5FF] hover:bg-[#00E5FF]/20 border border-[#00E5FF]/30 rounded-xl text-xs font-bold transition-all cursor-pointer glow-cyan-subtle shrink-0"
              >
                <Sparkles size={14} />
                Venta al Aire / Manual
              </button>
            </Can>

            <select
              value={selectedCategory}
              onChange={e => {
                setSelectedCategory(e.target.value);
                setSelectedSubcategoryId(null);
              }}
              className="flex-1 sm:flex-none px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-xs text-[#94A3B8] outline-none"
            >
              <option value="ALL">Todas las Categorías</option>
              {categories.length > 0 ? (
                categories.map((cat: any) => (
                  <option key={cat.id} value={cat.code}>
                    {cat.name}
                  </option>
                ))
              ) : (
                <>
                  <option value="ACCESORIO">Accesorios</option>
                  <option value="REPUESTO">Repuestos</option>
                  <option value="SERVICIO">Servicios Express</option>
                  <option value="HERRAMIENTA">Herramientas</option>
                </>
              )}
            </select>

            {activeCatObj && activeCatObj.subcategories?.length > 0 && (
              <select
                value={selectedSubcategoryId ?? ''}
                onChange={e => setSelectedSubcategoryId(e.target.value === '' ? null : Number(e.target.value))}
                className="flex-1 sm:flex-none px-3 py-2 bg-[#0D121F] border border-[#00E5FF]/40 rounded-xl text-xs text-[#00E5FF] font-semibold outline-none"
              >
                <option value="">Todas las subcategorías</option>
                {activeCatObj.subcategories.map((sub: any) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Grid de Productos */}
        <div className="flex-1 overflow-y-auto pr-1">
          {loading && (
            <div className="py-20 text-center text-xs text-[#94A3B8] flex items-center justify-center gap-2">
              <RefreshCw size={16} className="animate-spin text-[#00E5FF]" />
              <span>Cargando productos del almacén...</span>
            </div>
          )}

          {!loading && products.length === 0 && (
            <div className="py-20 text-center bg-[#0D121F] rounded-2xl border border-[#1E293B] p-6 space-y-2">
              <Package size={32} className="mx-auto text-[#64748B]" />
              <p className="text-xs text-[#94A3B8]">No hay productos registrados con este criterio.</p>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {products.map((prod: any) => (
              <div
                key={prod.id}
                onClick={() => addToCart(prod)}
                className="bg-[#0D121F] border border-[#1E293B] hover:border-[#00E5FF]/40 rounded-2xl p-4 flex flex-col justify-between cursor-pointer transition-all hover:glow-cyan-subtle group space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] text-[#64748B] mb-1 gap-1">
                    <span className="truncate">
                      {prod.categoryName || prod.category}
                      {prod.subcategoryName ? ` › ${prod.subcategoryName}` : ''}
                    </span>
                    {prod.isStockManaged && (
                      <span className={`font-semibold ${prod.isLowStock ? 'text-red-400' : 'text-[#10B981]'}`}>
                        Stock: {prod.stock}
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-white text-xs group-hover:text-[#00E5FF] transition-colors line-clamp-2">
                    {prod.name}
                  </h4>
                </div>

                <div className="pt-2 border-t border-[#1E293B] flex items-center justify-between">
                  <span className="font-extrabold text-[#00E5FF] text-sm">
                    {formatMoney(prod.salePrice)}
                  </span>
                  <button className="w-6 h-6 rounded-lg bg-[#00E5FF]/10 text-[#00E5FF] flex items-center justify-center group-hover:bg-[#00E5FF] group-hover:text-black transition-colors">
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Barra flotante solo móvil para saltar directo al carrito sin duplicarlo */}
      {cart.length > 0 && (
        <div className="lg:hidden sticky bottom-0 -mx-3 sm:-mx-4 z-20 px-3 py-2.5 bg-[#131926]/95 backdrop-blur-md border-t border-[#00E5FF]/35 flex items-center justify-between gap-3 shadow-2xl">
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase text-[#94A3B8]">
              Carrito ({cart.reduce((a, b) => a + b.qty, 0)} ítem{cart.reduce((a, b) => a + b.qty, 0) === 1 ? '' : 's'})
            </span>
            <strong className="font-mono text-sm font-extrabold text-[#00E5FF]">
              {formatMoney(cart.reduce((acc, item) => acc + item.price * item.qty, 0))}
            </strong>
          </div>
          <button
            type="button"
            onClick={() => cartSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="px-4 py-2 rounded-xl bg-[#00E5FF] text-[#080B11] font-extrabold text-xs flex items-center gap-1.5 shadow-lg shrink-0 cursor-pointer"
          >
            <ShoppingCart size={14} /> Ir a Cobrar ↓
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* SECCIÓN DERECHA: CARRITO DE VENTA Y COBRO */}
      {/* ======================================================== */}
      <div
        ref={cartSectionRef}
        className="w-full lg:w-96 bg-[#0D121F] border border-[#1E293B] rounded-2xl p-4 sm:p-5 flex flex-col justify-between shrink-0 space-y-4"
      >
        
        {/* Cabecera Carrito */}
        <div className="space-y-3 pb-3 border-b border-[#1E293B]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingCart size={18} className="text-[#00E5FF]" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Carrito ({cart.reduce((a, b) => a + b.qty, 0)})
              </h3>
            </div>
            {cart.length > 0 && (
              <button
                onClick={() => setCart([])}
                className="text-[11px] text-[#64748B] hover:text-[#EF4444] transition-colors cursor-pointer"
              >
                Vaciar
              </button>
            )}
          </div>

          {/* Selector Destino: Venta Independiente vs Cargar a Ticket Abierto */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#080B11] border border-[#1E293B] rounded-xl text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                setCartTargetMode('DIRECT');
                setSearchParams({});
              }}
              className={`py-1.5 rounded-lg transition cursor-pointer ${
                cartTargetMode === 'DIRECT'
                  ? 'bg-[#00E5FF]/20 text-[#00E5FF]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              🛒 Venta Directa
            </button>
            <button
              type="button"
              onClick={() => setCartTargetMode('TICKET')}
              className={`py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
                cartTargetMode === 'TICKET'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Wrench size={11} /> Cargar a Ticket
            </button>
          </div>

          {cartTargetMode === 'TICKET' && (
            <div className="space-y-1.5 text-xs">
              <label className="block text-[10px] font-bold uppercase text-amber-300">
                Ticket Abierto de Taller
              </label>
              <select
                value={targetTicketNumber}
                onChange={(e) => {
                  setTargetTicketNumber(e.target.value);
                  if (e.target.value) setSearchParams({ ticket: e.target.value });
                  else setSearchParams({});
                }}
                className="w-full px-3 py-2 bg-[#080B11] border border-amber-500/40 focus:border-[#00E5FF] rounded-xl text-white text-xs outline-none cursor-pointer"
              >
                <option value="">-- Seleccionar ticket abierto --</option>
                {openOrders.map((o: any) => (
                  <option key={o.id} value={o.ticketNumber}>
                    #{o.ticketNumber} • {o.device?.brand} {o.device?.model} ({o.clientName})
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-[#94A3B8]">
                Se sumará al total del ticket y se cobrará junto con la reparación al retirar.
              </p>
            </div>
          )}

          {ticketAttachResult && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs space-y-1.5">
              <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 size={14} />
                <span>
                  {ticketAttachResult.count} ítem(s) cargado(s) al Ticket #{ticketAttachResult.ticket} (+{formatMoney(ticketAttachResult.total)})
                </span>
              </div>
              <Link
                to="/taller"
                className="inline-block text-[11px] font-extrabold text-[#00E5FF] hover:underline"
              >
                Ir a Taller Activo para cobrar →
              </Link>
            </div>
          )}
        </div>

        {/* Lista de Ítems */}
        <div className="flex-1 overflow-y-auto space-y-2.5 min-h-[200px] max-h-[420px] pr-1">
          {cart.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#64748B] space-y-2">
              <ShoppingCart size={28} className="mx-auto text-[#334155]" />
              <p>El carrito está vacío.</p>
              <p className="text-[10px]">Toca un producto o usa Venta al Aire para agregar.</p>
            </div>
          ) : (
            cart.map(item => (
              <div
                key={item.id}
                className="p-3 bg-[#131926] border border-[#1E293B] rounded-xl flex items-center justify-between text-xs gap-2"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {item.isManual && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#00E5FF]/20 text-[#00E5FF] font-bold">
                        AIRE
                      </span>
                    )}
                    <p className="font-semibold text-white truncate">{item.name}</p>
                  </div>
                  <p className="text-[11px] text-[#00E5FF] font-bold mt-0.5">
                    {formatMoney(item.price * item.qty)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 bg-[#0D121F] border border-[#1E293B] rounded-lg p-0.5">
                  <button
                    onClick={() => updateQty(item.id, -1)}
                    className="p-1 hover:text-[#00E5FF] text-[#94A3B8] cursor-pointer"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-5 text-center font-bold text-white text-xs">{item.qty}</span>
                  <button
                    onClick={() => updateQty(item.id, 1)}
                    className="p-1 hover:text-[#00E5FF] text-[#94A3B8] cursor-pointer"
                  >
                    <Plus size={12} />
                  </button>
                </div>

                <button
                  onClick={() => removeFromCart(item.id)}
                  className="p-1.5 text-[#64748B] hover:text-[#EF4444] transition-colors cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Totales y Botón Cobrar o Cargar a Ticket */}
        <div className="pt-3 border-t border-[#1E293B] space-y-3">
          <div className="flex justify-between items-center text-sm">
            <span className="text-[#94A3B8]">
              {cartTargetMode === 'TICKET' ? 'Total a Sumar al Ticket:' : 'Total a Cobrar:'}
            </span>
            <span className="text-xl font-extrabold text-[#00E5FF]">
              {formatMoney(totalAmount)}
            </span>
          </div>

          {cartTargetMode === 'TICKET' ? (
            <button
              type="button"
              onClick={handleAttachCartToTicket}
              disabled={cart.length === 0 || !targetTicketNumber || attachingToTicket}
              className="w-full py-3.5 font-extrabold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all text-sm bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 active:scale-[0.99] text-[#080B11] cursor-pointer disabled:opacity-40"
            >
              {attachingToTicket ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  Cargando al Ticket...
                </>
              ) : (
                <>
                  <Wrench size={16} />
                  {targetTicketNumber
                    ? `Cargar al Ticket #${targetTicketNumber}`
                    : 'Selecciona un Ticket Abierto'}
                </>
              )}
            </button>
          ) : (
            <button
              onClick={handleOpenCheckout}
              disabled={cart.length === 0 || !isCajaOpen}
              className={`w-full py-3.5 font-extrabold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all text-sm ${
                !isCajaOpen
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30 cursor-not-allowed opacity-60'
                  : 'bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.99] text-[#080B11] shadow-[#00E5FF]/20 cursor-pointer disabled:opacity-40'
              }`}
            >
              {!isCajaOpen ? (
                <>
                  <Lock size={16} />
                  Caja Cerrada - Cobro Bloqueado
                </>
              ) : (
                <>
                  <DollarSign size={18} />
                  Cobrar Venta
                </>
              )}
            </button>
          )}
        </div>

      </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL VENTA AL AIRE / LIBRE (ADMIN) */}
      {/* ======================================================== */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#0D121F] border border-[#00E5FF]/30 rounded-3xl p-6 max-w-md w-full space-y-5 glow-cyan-subtle">
            <div className="flex justify-between items-center pb-3 border-b border-[#1E293B]">
              <div className="flex items-center gap-2 text-[#00E5FF]">
                <Sparkles size={18} />
                <h3 className="font-bold text-white text-sm">Venta Libre / Al Aire</h3>
              </div>
              <button onClick={() => setShowManualModal(false)} className="text-[#64748B] hover:text-white">✕</button>
            </div>

            <form onSubmit={addManualItem} className="space-y-4 text-xs">
              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1">Descripción del Producto / Ítem *</label>
                <input
                  type="text"
                  required
                  value={manualName}
                  onChange={e => setManualName(e.target.value)}
                  placeholder="Ej. Pegamento B7000, Adaptador OTG..."
                  className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1">Precio Venta (Bs.) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={manualPrice}
                    onChange={e => setManualPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF] font-bold"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1">Costo Caja Chica (Bs.)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={manualCost}
                    onChange={e => setManualCost(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#131926] border border-[#1E293B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={manualSaveCatalog}
                  onChange={e => setManualSaveCatalog(e.target.checked)}
                  className="accent-[#00E5FF]"
                />
                <span className="text-[#94A3B8] text-[11px]">
                  Guardar automáticamente en catálogo para ventas futuras (Poblamiento Orgánico)
                </span>
              </label>

              <button
                type="submit"
                className="w-full py-3 bg-[#00E5FF] text-[#080B11] font-bold rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer"
              >
                Agregar al Carrito
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL DE COBRO BICANAL (EFECTIVO + QR) */}
      {/* ======================================================== */}
      {showCheckout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#0D121F] border border-[#1E293B] rounded-3xl p-6 max-w-md w-full space-y-5 glow-cyan-subtle">
            <div className="flex justify-between items-center pb-3 border-b border-[#1E293B]">
              <h3 className="font-extrabold text-white text-base">Cobro Mostrador</h3>
              <button onClick={() => setShowCheckout(false)} className="text-[#64748B] hover:text-white">✕</button>
            </div>

            {checkoutError && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs">
                {checkoutError}
              </div>
            )}

            <div className="p-4 bg-[#131926] rounded-2xl border border-[#1E293B] text-center space-y-1">
              <span className="text-xs text-[#94A3B8]">
                {effectiveDiscount > 0 ? `Subtotal ${formatMoney(totalAmount)} − Desc. ${formatMoney(effectiveDiscount)}` : 'Total a Liquidar'}
              </span>
              <p className="text-3xl font-extrabold text-[#00E5FF]">{formatMoney(netCheckoutTotal)}</p>
            </div>

            {/* Switch Descuento Opcional */}
            <div className="p-3 bg-[#131926] border border-[#1E293B] rounded-xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white">Aplicar Descuento</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = !hasDiscount;
                    setHasDiscount(next);
                    if (!next) {
                      setDiscountAmount(0);
                      setDiscountNotes('');
                      setPayCash(totalAmount);
                      setPayQr(0);
                      setCashReceived(totalAmount);
                    }
                  }}
                  className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors cursor-pointer ${
                    hasDiscount ? 'bg-amber-400' : 'bg-[#334155]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      hasDiscount ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              {hasDiscount && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <input
                    type="number"
                    min="0"
                    max={totalAmount}
                    step="0.5"
                    value={discountAmount}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      const v = e.target.value === '' ? '' : parseFloat(e.target.value);
                      setDiscountAmount(v);
                      const d = Math.min(totalAmount, Math.max(0, Number(v || 0)));
                      const nextNet = Math.max(0, Number((totalAmount - d).toFixed(2)));
                      setPayCash(nextNet);
                      setPayQr(0);
                      setCashReceived(nextNet);
                    }}
                    placeholder="Monto Bs."
                    className="w-full px-2.5 py-1.5 bg-[#080B11] border border-amber-500/40 rounded-lg text-amber-300 font-mono font-bold outline-none"
                  />
                  <input
                    type="text"
                    value={discountNotes}
                    onChange={(e) => setDiscountNotes(e.target.value)}
                    placeholder="Motivo (opcional)"
                    className="w-full px-2.5 py-1.5 bg-[#080B11] border border-[#1E293B] rounded-lg text-white outline-none"
                  />
                </div>
              )}
            </div>

            <form onSubmit={handleProcessSale} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1 flex items-center gap-1">
                    <DollarSign size={13} className="text-[#10B981]" /> Cobro Efectivo (Bs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={payCash}
                    onChange={e => setPayCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full px-3 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF] font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1 flex items-center gap-1">
                    <QrCode size={13} className="text-[#00E5FF]" /> Cobro QR / Banco (Bs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={payQr}
                    onChange={e => setPayQr(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full px-3 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF] font-bold"
                  />
                </div>
              </div>

              {Number(payCash || 0) > 0 && (
                <div className="p-3 bg-[#131926] rounded-xl border border-[#1E293B] space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[#94A3B8]">Efectivo Recibido en Mano:</label>
                    <input
                      type="number"
                      step="0.5"
                      value={cashReceived}
                      onChange={e => setCashReceived(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-24 px-2 py-1 bg-[#0D121F] border border-[#1E293B] rounded-lg text-white text-right font-bold"
                    />
                  </div>
                  <div className="flex justify-between items-center text-[11px] pt-1 border-t border-[#1E293B]">
                    <span className="text-[#94A3B8]">Cambio / Vuelto:</span>
                    <span className="font-bold text-[#10B981] text-sm">{formatMoney(changeDue)}</span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={creatingSale}
                className="w-full py-3.5 bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.99] text-[#080B11] font-extrabold rounded-xl shadow-lg shadow-[#00E5FF]/20 flex items-center justify-center gap-2 cursor-pointer transition-all text-xs disabled:opacity-50"
              >
                {creatingSale ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={16} />
                )}
                Confirmar y Finalizar Venta
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ÉXITO VENTA */}
      {saleCompleted && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#0D121F] border border-[#00E5FF]/40 rounded-3xl p-6 max-w-sm w-full text-center space-y-4 glow-cyan shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-[#10B981]/15 text-[#10B981] flex items-center justify-center mx-auto">
              <CheckCircle2 size={28} />
            </div>
            <h3 className="text-xl font-extrabold text-white">¡Venta Registrada!</h3>
            <p className="text-xs text-[#94A3B8]">
              Total cobrado: <strong className="text-[#00E5FF]">{formatMoney(saleCompleted.total)}</strong>
            </p>
            <button
              onClick={() => setSaleCompleted(null)}
              className="w-full py-2.5 bg-[#1E293B] hover:bg-[#334155] text-white font-bold rounded-xl text-xs cursor-pointer"
            >
              Cerrar Comprobante
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
