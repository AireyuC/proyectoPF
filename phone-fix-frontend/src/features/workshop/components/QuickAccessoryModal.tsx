import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import {
  ExternalLink,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  X
} from 'lucide-react';
import { ADD_REPAIR_PART, GET_PRODUCTS } from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';

interface QuickAccessoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketNumber: string;
  onSuccess?: () => void;
}

interface SelectedAccessory {
  product: any;
  qty: number;
}

export const QuickAccessoryModal: React.FC<QuickAccessoryModalProps> = ({
  isOpen,
  onClose,
  ticketNumber,
  onSuccess,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'ALL' | 'ACCESORIO' | 'REPUESTO' | 'SERVICIO'>('ACCESORIO');
  const [selectedMap, setSelectedMap] = useState<Record<number, SelectedAccessory>>({});
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { data: productsData, loading } = useQuery<any>(GET_PRODUCTS, {
    skip: !isOpen,
    fetchPolicy: 'network-only',
  });
  const [addRepairPartMutation] = useMutation<any>(ADD_REPAIR_PART);

  const products: any[] = productsData?.products || [];

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'ALL' && p.category !== category) return false;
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
  }, [products, search, category]);

  const selectedList = Object.values(selectedMap);
  const totalCount = selectedList.reduce((acc, item) => acc + item.qty, 0);
  const totalExtraPrice = selectedList.reduce(
    (acc, item) => acc + Number(item.product.salePrice || 0) * item.qty,
    0
  );

  if (!isOpen) return null;

  const incrementProduct = (prod: any) => {
    setErrorMsg('');
    const current = selectedMap[prod.id]?.qty || 0;
    if (prod.isStockManaged && current >= prod.stock) {
      setErrorMsg(`Stock máximo alcanzado para "${prod.name}" (${prod.stock} disponibles).`);
      return;
    }
    setSelectedMap((prev) => ({
      ...prev,
      [prod.id]: { product: prod, qty: current + 1 },
    }));
  };

  const decrementProduct = (prodId: number) => {
    setSelectedMap((prev) => {
      const curr = prev[prodId];
      if (!curr) return prev;
      if (curr.qty <= 1) {
        const copy = { ...prev };
        delete copy[prodId];
        return copy;
      }
      return { ...prev, [prodId]: { ...curr, qty: curr.qty - 1 } };
    });
  };

  const handleConfirm = async () => {
    if (selectedList.length === 0) return;
    setSaving(true);
    setErrorMsg('');
    try {
      for (const item of selectedList) {
        for (let i = 0; i < item.qty; i++) {
          await addRepairPartMutation({
            variables: {
              input: {
                ticketNumber,
                sourceType: 'INTERNAL',
                productId: Number(item.product.id),
                name: item.product.name,
                cost: Number(item.product.costPrice || 0),
                price: Number(item.product.salePrice || 0),
                supplierId: null,
                isPaid: false,
                paymentMethod: 'EFECTIVO',
                addsToTotal: true,
              },
            },
          });
        }
      }
      setSelectedMap({});
      setSearch('');
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudieron añadir los productos al ticket.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] bg-[#0D121F] border border-[#1E293B] rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#131926] border-b border-[#1E293B] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <ShoppingCart size={16} className="text-[#00E5FF]" />
              <span>Añadir Accesorios / Productos al Ticket #{ticketNumber}</span>
            </h3>
            <p className="text-[11px] text-[#94A3B8]">
              Se suman al total a cobrar, descuentan stock e imprimen en "Accesorios Adquiridos" del Recibo PDF.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[#0D121F] border border-[#1E293B] text-slate-400 hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Buscador y Filtros */}
        <div className="px-5 py-3 border-b border-[#1E293B] space-y-2.5 text-xs">
          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-300 text-[11px]">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative w-full sm:flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar vidrio templado, cargador, cable, funda..."
                className="w-full pl-9 pr-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
              />
            </div>

            <div className="inline-flex p-0.5 rounded-xl bg-[#080B11] border border-[#1E293B]">
              {(
                [
                  ['ACCESORIO', 'Accesorios'],
                  ['REPUESTO', 'Repuestos'],
                  ['ALL', 'Todos'],
                ] as const
              ).map(([catKey, label]) => (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setCategory(catKey)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    category === catKey
                      ? 'bg-[#00E5FF]/20 text-[#00E5FF]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Lista de Productos */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2 text-xs">
          {loading ? (
            <div className="py-12 text-center text-[#94A3B8] flex items-center justify-center gap-2">
              <RefreshCw size={14} className="animate-spin text-[#00E5FF]" />
              <span>Cargando inventario...</span>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-12 text-center text-[#64748B]">
              No se encontraron productos en esta categoría. Prueba cambiando a "Todos".
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredProducts.map((p) => {
                const qty = selectedMap[p.id]?.qty || 0;
                const outOfStock = p.isStockManaged && p.stock <= 0;
                return (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl border transition flex items-center justify-between gap-2 ${
                      qty > 0
                        ? 'bg-[#00E5FF]/10 border-[#00E5FF]/45'
                        : 'bg-[#080B11] border-[#1E293B]'
                    } ${outOfStock ? 'opacity-50' : ''}`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate flex items-center gap-1.5">
                        <Package size={12} className="text-[#00E5FF] shrink-0" />
                        <span className="truncate">{p.name}</span>
                      </div>
                      <div className="text-[10px] text-[#94A3B8] mt-0.5 flex items-center gap-2">
                        <span className="font-mono font-extrabold text-[#00E5FF]">
                          {formatMoney(p.salePrice)}
                        </span>
                        <span>•</span>
                        <span>
                          {p.isStockManaged ? `Stock: ${p.stock}` : 'Sin límite'}
                        </span>
                      </div>
                    </div>

                    {qty > 0 ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => decrementProduct(p.id)}
                          className="w-7 h-7 rounded-lg bg-[#131926] border border-[#1E293B] text-white flex items-center justify-center cursor-pointer hover:border-rose-400"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-5 text-center font-mono font-extrabold text-white">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => incrementProduct(p)}
                          className="w-7 h-7 rounded-lg bg-[#00E5FF] text-[#080B11] flex items-center justify-center cursor-pointer"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => incrementProduct(p)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#131926] hover:bg-[#00E5FF] hover:text-[#080B11] border border-[#1E293B] text-slate-200 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer shrink-0 disabled:cursor-not-allowed"
                      >
                        <Plus size={12} /> Añadir
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#131926] border-t border-[#1E293B] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div>
              <span className="block text-[10px] uppercase font-bold text-[#64748B]">
                Extras Seleccionados ({totalCount})
              </span>
              <strong className="font-mono text-sm text-[#00E5FF]">
                +{formatMoney(totalExtraPrice)}
              </strong>
            </div>
            <Link
              to={`/ventas?ticket=${encodeURIComponent(ticketNumber)}`}
              className="text-[11px] text-slate-400 hover:text-[#00E5FF] flex items-center gap-1 underline"
            >
              <ExternalLink size={11} /> Ir a Venta Mostrador completa
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[#0D121F] border border-[#1E293B] text-slate-300 font-bold text-xs cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving || selectedList.length === 0}
              onClick={handleConfirm}
              className="px-4 py-2 rounded-xl bg-[#00E5FF] hover:brightness-110 text-[#080B11] font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40"
            >
              {saving ? <RefreshCw size={13} className="animate-spin" /> : <Plus size={14} />}
              {saving ? 'Añadiendo...' : `Cargar al Ticket (+${formatMoney(totalExtraPrice)})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
