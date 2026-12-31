import React, { useState, useMemo } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { 
  Search, 
  Plus, 
  AlertTriangle, 
  DollarSign, 
  Archive,
  ArrowUpDown,
  Edit3,
  Tag
} from 'lucide-react';
import {
  GET_PRODUCTS,
  GET_INVENTORY_CATEGORIES,
  CREATE_PRODUCT,
  UPDATE_PRODUCT,
  ADJUST_STOCK
} from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';
import { Modal } from '../../../components/common/Modal';
import { Can } from '../../../components/auth/Can';
import {
  CategoryManagerModal,
  type InventoryCategoryItem
} from '../components/CategoryManagerModal';

export const InventoryPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [subcategoryFilter, setSubcategoryFilter] = useState<number | null>(null);
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  
  // Modal de Ajuste de Stock
  const [adjustingProduct, setAdjustingProduct] = useState<any | null>(null);
  const [stockDelta, setStockDelta] = useState<number | ''>('');

  // Formulario Nuevo Producto
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('ACCESORIO');
  const [prodSubcategoryId, setProdSubcategoryId] = useState<number | ''>('');
  const [prodCost, setProdCost] = useState<number | ''>('');
  const [prodPrice, setProdPrice] = useState<number | ''>('');
  const [prodStock, setProdStock] = useState<number | ''>('');
  const [prodMinStock, setProdMinStock] = useState<number | ''>(2);
  const [prodManaged, setProdManaged] = useState(false);
  const [prodLocation, setProdLocation] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // GraphQL
  const { data: catData, refetch: refetchCategories } = useQuery<any>(GET_INVENTORY_CATEGORIES, {
    fetchPolicy: 'cache-and-network',
  });
  const categories: InventoryCategoryItem[] = catData?.inventoryCategories || [];

  const activeFilterCategoryObj = useMemo(
    () => categories.find((c) => c.code === categoryFilter) || null,
    [categories, categoryFilter]
  );

  const formCategoryObj = useMemo(
    () => categories.find((c) => c.code === prodCategory) || null,
    [categories, prodCategory]
  );

  const { data, refetch } = useQuery<any>(GET_PRODUCTS, {
    variables: {
      search: searchTerm.trim() || null,
      category: categoryFilter === 'ALL' ? null : categoryFilter,
      subcategoryId: subcategoryFilter,
      lowStockOnly: lowStockFilter
    },
    fetchPolicy: 'network-only'
  });

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName('');
    setProdCategory(categories[0]?.code || 'ACCESORIO');
    setProdSubcategoryId('');
    setProdCost('');
    setProdPrice('');
    setProdStock('');
    setProdMinStock(2);
    setProdManaged(false);
    setProdLocation('');
    setErrorMsg('');
  };

  const openCreateModal = () => {
    resetProductForm();
    setIsNewModalOpen(true);
  };

  const openEditModal = (p: any) => {
    setEditingProductId(Number(p.id));
    setProdName(p.name || '');
    setProdCategory(p.category || 'ACCESORIO');
    setProdSubcategoryId(p.subcategoryId ? Number(p.subcategoryId) : '');
    setProdCost(Number(p.costPrice || 0));
    setProdPrice(Number(p.salePrice || 0));
    setProdStock(Number(p.stock || 0));
    setProdMinStock(Number(p.minStock ?? 2));
    setProdManaged(Boolean(p.isStockManaged));
    setProdLocation(p.location || '');
    setErrorMsg('');
    setIsNewModalOpen(true);
  };

  const [createProductMutation, { loading: creating }] = useMutation<any>(CREATE_PRODUCT, {
    onCompleted: () => {
      setIsNewModalOpen(false);
      resetProductForm();
      refetch();
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Error al guardar producto.');
    }
  });

  const [updateProductMutation, { loading: updating }] = useMutation<any>(UPDATE_PRODUCT, {
    onCompleted: () => {
      setIsNewModalOpen(false);
      resetProductForm();
      refetch();
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Error al actualizar producto.');
    }
  });

  const savingProduct = creating || updating;

  const [adjustStockMutation] = useMutation<any>(ADJUST_STOCK, {
    onCompleted: () => {
      setAdjustingProduct(null);
      setStockDelta(0);
      refetch();
    }
  });

  const products = data?.products || [];

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!prodName.trim()) return;

    const input = {
      name: prodName.trim(),
      category: prodCategory,
      categoryId: formCategoryObj?.id || null,
      subcategoryId: prodSubcategoryId === '' ? null : Number(prodSubcategoryId),
      costPrice: Number(prodCost || 0),
      salePrice: Number(prodPrice || 0),
      isStockManaged: prodManaged,
      stock: Number(prodStock || 0),
      minStock: Number(prodMinStock || 2),
      location: prodLocation.trim() || null
    };

    if (editingProductId !== null) {
      updateProductMutation({ variables: { id: editingProductId, input } });
    } else {
      createProductMutation({ variables: { input } });
    }
  };

  const handleAdjustStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingProduct || stockDelta === '') return;

    adjustStockMutation({
      variables: {
        id: adjustingProduct.id,
        quantityDelta: Number(stockDelta)
      }
    });
  };

  // KPIs
  const totalItems = products.length;
  const criticalStockCount = products.filter((p: any) => p.isLowStock).length;
  const totalInvestment = products.reduce((acc: number, p: any) => acc + (p.costPrice * p.stock), 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      
      {/* Header y Acciones */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            Inventario & Almacén
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Catálogo progresivo de repuestos, accesorios y herramientas de laboratorio
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Can permission="seguridad.usuarios.ver">
            <button
              type="button"
              onClick={() => setIsCategoryModalOpen(true)}
              className="flex items-center gap-2 px-3.5 py-2.5 bg-[#0D121F] hover:bg-[#131926] border border-[#1E293B] hover:border-[#00E5FF]/50 text-slate-200 hover:text-[#00E5FF] font-bold rounded-xl text-xs transition-all cursor-pointer"
            >
              <Tag size={15} className="text-[#00E5FF]" />
              Categorías
            </button>
          </Can>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.99] text-[#080B11] font-extrabold rounded-xl text-xs transition-all cursor-pointer shadow-lg shadow-[#00E5FF]/20"
          >
            <Plus size={16} />
            Nuevo Producto / Repuesto
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 flex items-center gap-4">
          <div className="p-3 bg-[#00E5FF]/10 text-[#00E5FF] rounded-xl">
            <Archive size={22} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-[#94A3B8] uppercase">Total Productos</p>
            <p className="text-2xl font-extrabold text-white">{totalItems}</p>
          </div>
        </div>

        <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 flex items-center gap-4">
          <div className="p-3 bg-red-500/10 text-red-400 rounded-xl">
            <AlertTriangle size={22} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-[#94A3B8] uppercase">Stock Crítico</p>
            <p className="text-2xl font-extrabold text-red-400">{criticalStockCount}</p>
          </div>
        </div>

        <Can permission="inventario.costos.ver">
          <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 flex items-center gap-4">
            <div className="p-3 bg-[#10B981]/10 text-[#10B981] rounded-xl">
              <DollarSign size={22} />
            </div>
            <div>
              <p className="text-[10px] font-bold text-[#94A3B8] uppercase">Capital en Mercadería</p>
              <p className="text-2xl font-extrabold text-[#10B981]">{formatMoney(totalInvestment)}</p>
            </div>
          </div>
        </Can>
      </div>

      {/* Filtros y Buscador */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-3.5 text-[#64748B]" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre o estante..."
            className="w-full pl-10 pr-4 py-2.5 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white text-xs placeholder-[#64748B] outline-none focus:border-[#00E5FF]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={categoryFilter}
            onChange={e => {
              setCategoryFilter(e.target.value);
              setSubcategoryFilter(null);
            }}
            className="flex-1 sm:flex-none px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-xs text-white outline-none focus:border-[#00E5FF]"
          >
            <option value="ALL">Todas las Categorías</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.code}>
                {cat.name}
              </option>
            ))}
          </select>

          {activeFilterCategoryObj && activeFilterCategoryObj.subcategories.length > 0 && (
            <select
              value={subcategoryFilter ?? ''}
              onChange={e => setSubcategoryFilter(e.target.value === '' ? null : Number(e.target.value))}
              className="flex-1 sm:flex-none px-3 py-2 bg-[#0D121F] border border-[#00E5FF]/40 rounded-xl text-xs text-[#00E5FF] font-semibold outline-none"
            >
              <option value="">Todas las subcategorías</option>
              {activeFilterCategoryObj.subcategories.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => setLowStockFilter(!lowStockFilter)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              lowStockFilter 
                ? 'bg-red-500/20 text-red-400 border-red-500/40' 
                : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white'
            }`}
          >
            Alerta de Stock
          </button>
        </div>
      </div>

      {/* Lista Móvil en Tarjetas (< md) + Tabla Escritorio (>= md) */}
      <div className="md:hidden space-y-2.5">
        {products.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64748B] bg-[#0D121F] border border-[#1E293B] rounded-2xl">
            No se encontraron productos en el inventario.
          </div>
        ) : (
          products.map((p: any) => (
            <div key={p.id} className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-3.5 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="font-bold text-white leading-snug">{p.name}</h4>
                  <p className="text-[11px] text-[#94A3B8]">
                    {p.categoryName || p.category}
                    {p.subcategoryName ? ` › ${p.subcategoryName}` : ''}
                    {p.location ? ` · ${p.location}` : ''}
                  </p>
                </div>
                {p.isStockManaged ? (
                  <span className={`px-2 py-0.5 rounded text-[11px] font-bold shrink-0 ${
                    p.isLowStock ? 'bg-red-500/15 text-red-400' : 'bg-[#10B981]/15 text-[#10B981]'
                  }`}>
                    {p.stock} un.
                  </span>
                ) : (
                  <span className="text-[10px] text-[#64748B] shrink-0">Bypass</span>
                )}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]/60">
                <div className="flex items-center gap-3">
                  <div>
                    <span className="text-[9px] uppercase text-[#64748B] block">Venta</span>
                    <strong className="font-mono text-[#00E5FF] text-sm">{formatMoney(p.salePrice)}</strong>
                  </div>
                  <Can permission="inventario.costos.ver">
                    <div>
                      <span className="text-[9px] uppercase text-[#64748B] block">Costo</span>
                      <span className="font-mono text-[#94A3B8]">{formatMoney(p.costPrice)}</span>
                    </div>
                  </Can>
                </div>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#131926] border border-[#1E293B] text-[#94A3B8] hover:text-[#00E5FF] flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <Edit3 size={13} /> Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustingProduct(p);
                      setStockDelta(0);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#131926] border border-[#1E293B] text-[#94A3B8] hover:text-[#00E5FF] flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <ArrowUpDown size={13} /> Stock
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Tabla de Productos (Escritorio) */}
      <div className="hidden md:block bg-[#0D121F] border border-[#1E293B] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#131926] text-[#94A3B8] border-b border-[#1E293B] text-[10px] uppercase tracking-wider">
              <tr>
                <th className="p-4">Producto / Repuesto</th>
                <th className="p-4">Categoría</th>
                <th className="p-4">Precio Público</th>
                <Can permission="inventario.costos.ver">
                  <th className="p-4">Costo Privado</th>
                </Can>
                <th className="p-4">Stock</th>
                <th className="p-4">Ubicación</th>
                <th className="p-4 text-right">Ajuste</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {products.map((p: any) => (
                <tr key={p.id} className="hover:bg-[#131926]/50">
                  <td className="p-4 font-bold text-white">{p.name}</td>
                  <td className="p-4 text-[#94A3B8]">
                    <span className="font-semibold text-slate-200">{p.categoryName || p.category}</span>
                    {p.subcategoryName && (
                      <span className="ml-1.5 px-2 py-0.5 rounded-md bg-[#00E5FF]/10 border border-[#00E5FF]/25 text-[#00E5FF] text-[10px] font-bold">
                        {p.subcategoryName}
                      </span>
                    )}
                  </td>
                  <td className="p-4 font-extrabold text-[#00E5FF]">{formatMoney(p.salePrice)}</td>
                  <Can permission="inventario.costos.ver">
                    <td className="p-4 text-[#94A3B8]">{formatMoney(p.costPrice)}</td>
                  </Can>
                  <td className="p-4">
                    {p.isStockManaged ? (
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        p.isLowStock ? 'bg-red-500/15 text-red-400' : 'bg-[#10B981]/15 text-[#10B981]'
                      }`}>
                        {p.stock} un.
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#64748B]">Bypass Stock</span>
                    )}
                  </td>
                  <td className="p-4 text-[#94A3B8]">{p.location || '—'}</td>
                  <td className="p-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="p-1.5 rounded-lg bg-[#131926] hover:bg-[#1E293B] text-[#94A3B8] hover:text-[#00E5FF] transition-colors cursor-pointer"
                        title="Editar producto y precios"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustingProduct(p);
                          setStockDelta(0);
                        }}
                        className="p-1.5 rounded-lg bg-[#131926] hover:bg-[#1E293B] text-[#94A3B8] hover:text-[#00E5FF] transition-colors cursor-pointer"
                        title="Ajustar stock"
                      >
                        <ArrowUpDown size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#64748B]">
                    No se encontraron productos en el inventario.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Crear / Editar Producto */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => { setIsNewModalOpen(false); resetProductForm(); }}
        title={editingProductId !== null ? 'Editar Producto / Precios' : 'Nuevo Producto o Repuesto'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
          {editingProductId !== null && (
            <p className="text-[11px] text-cyan-300/85 bg-cyan-500/10 border border-cyan-500/25 rounded-xl px-3 py-2">
              Los cambios de precio aplican solo a futuras ventas y órdenes; el historial contable pasado permanece intacto.
            </p>
          )}
          {errorMsg && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-[#94A3B8] font-semibold mb-1">Nombre del Producto / Repuesto *</label>
            <input
              type="text"
              required
              value={prodName}
              onChange={e => setProdName(e.target.value)}
              placeholder="Ej. Batería iPhone 12, Vidrio Cerámico..."
              className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#94A3B8] font-semibold mb-1">Categoría</label>
              <select
                value={prodCategory}
                onChange={e => {
                  setProdCategory(e.target.value);
                  setProdSubcategoryId('');
                }}
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
              >
                {categories.length > 0 ? (
                  categories.map((cat) => (
                    <option key={cat.id} value={cat.code}>
                      {cat.name}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="ACCESORIO">Accesorio</option>
                    <option value="REPUESTO">Repuesto</option>
                    <option value="SERVICIO">Servicio</option>
                    <option value="HERRAMIENTA">Herramienta</option>
                    <option value="OTRO">Otro</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[#94A3B8] font-semibold">Subcategoría</label>
                <Can permission="seguridad.usuarios.ver">
                  <button
                    type="button"
                    onClick={() => setIsCategoryModalOpen(true)}
                    className="text-[10px] font-bold text-[#00E5FF] hover:underline cursor-pointer"
                  >
                    + Gestionar
                  </button>
                </Can>
              </div>
              <select
                value={prodSubcategoryId}
                onChange={e => setProdSubcategoryId(e.target.value === '' ? '' : Number(e.target.value))}
                disabled={!formCategoryObj || formCategoryObj.subcategories.length === 0}
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF] disabled:opacity-50"
              >
                <option value="">
                  {formCategoryObj && formCategoryObj.subcategories.length > 0
                    ? 'Sin subcategoría (general)'
                    : 'Sin subcategorías creadas'}
                </option>
                {(formCategoryObj?.subcategories || []).map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[#94A3B8] font-semibold mb-1">Ubicación (Estante)</label>
            <input
              type="text"
              value={prodLocation}
              onChange={e => setProdLocation(e.target.value)}
              placeholder="Ej. Estante A-2"
              className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none"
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
                value={prodPrice}
                onChange={e => setProdPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none font-bold"
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-[#94A3B8] font-semibold mb-1">Costo Caja Chica (Bs.)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={prodCost}
                onChange={e => setProdCost(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none"
                placeholder="0.00"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 p-3 bg-[#131926] border border-[#1E293B] rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={prodManaged}
              onChange={e => setProdManaged(e.target.checked)}
              className="accent-[#00E5FF]"
            />
            <span className="text-[#94A3B8]">Activar control estricto de existencias (Stock)</span>
          </label>

          {prodManaged && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1">Existencias Iniciales</label>
                <input
                  type="number"
                  min="0"
                  value={prodStock}
                  onChange={e => setProdStock(e.target.value === '' ? '' : parseInt(e.target.value))}
                  className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1">Alerta Mínima</label>
                <input
                  type="number"
                  min="1"
                  value={prodMinStock}
                  onChange={e => setProdMinStock(e.target.value === '' ? '' : parseInt(e.target.value))}
                  className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={savingProduct}
            className="w-full py-3 bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.99] text-[#080B11] font-extrabold rounded-xl transition-all cursor-pointer shadow-lg shadow-[#00E5FF]/20 disabled:opacity-50"
          >
            {savingProduct ? 'Guardando...' : editingProductId !== null ? 'Actualizar Producto' : 'Crear Producto'}
          </button>
        </form>
      </Modal>

      {/* Modal Ajuste de Stock */}
      {adjustingProduct && (
        <Modal isOpen={!!adjustingProduct} onClose={() => setAdjustingProduct(null)} title={`Ajustar Stock: ${adjustingProduct.name}`} maxWidth="max-w-xs">
          <form onSubmit={handleAdjustStock} className="space-y-4 text-xs">
            <p className="text-[#94A3B8]">Stock actual: <strong className="text-white">{adjustingProduct.stock}</strong></p>
            <div>
              <label className="block text-[#94A3B8] font-semibold mb-1">
                Cantidad a agregar (+/- delta)
              </label>
              <input
                type="number"
                required
                value={stockDelta}
                onChange={e => setStockDelta(e.target.value === '' ? '' : parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white text-base font-bold outline-none focus:border-[#00E5FF]"
                placeholder="+5 o -2"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#00E5FF] text-[#080B11] font-bold rounded-xl text-xs hover:brightness-110 cursor-pointer"
            >
              Aplicar Ajuste
            </button>
          </form>
        </Modal>
      )}

      {/* Gestor de Categorías y Subcategorías (Exclusivo Admin) */}
      <CategoryManagerModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={categories}
        onChanged={() => {
          refetchCategories();
          refetch();
        }}
      />

    </div>
  );
};
