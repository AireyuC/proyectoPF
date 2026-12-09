import React, { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { X, Store, ShoppingBag, Plus, RefreshCw, Lock } from 'lucide-react';
import { ADD_REPAIR_PART, GET_SUPPLIERS, GET_PRODUCTS, GET_CURRENT_CASH_SESSION } from '../../../api/graphql';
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
  const [name, setName] = useState('');
  const [cost, setCost] = useState<number | ''>(0);
  const [price, setPrice] = useState<number | ''>(0);
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  const [isPaid, setIsPaid] = useState(false);
  const [addsToTotal, setAddsToTotal] = useState(Boolean(defaultAddToTotal));
  const [errorMsg, setErrorMsg] = useState('');
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAddsToTotal(Boolean(defaultAddToTotal));
    }
  }, [isOpen, defaultAddToTotal]);

  const { data: suppliersData, refetch: refetchSuppliers } = useQuery<any>(GET_SUPPLIERS);
  const { data: productsData } = useQuery<any>(GET_PRODUCTS);
  const { data: sessionData } = useQuery<any>(GET_CURRENT_CASH_SESSION, {
    fetchPolicy: 'cache-and-network'
  });
  const isCajaOpen = sessionData?.currentCashSession && sessionData.currentCashSession.status === 'ABIERTA';

  const [addPartMutation, { loading }] = useMutation<any>(ADD_REPAIR_PART, {
    onCompleted: () => {
      onSuccess?.();
      onClose();
      // Reset
      setName('');
      setCost(0);
      setPrice(0);
      setSelectedProductId(null);
      setSupplierId(null);
      setPaymentMethod('EFECTIVO');
      setIsPaid(false);
      setAddsToTotal(Boolean(defaultAddToTotal));
      setErrorMsg('');
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Error al agregar el repuesto.');
    }
  });

  if (!isOpen) return null;

  const handleProductSelect = (prodIdStr: string) => {
    const id = parseInt(prodIdStr);
    setSelectedProductId(id || null);
    if (id && productsData?.products) {
      const p = productsData.products.find((item: any) => item.id === id);
      if (p) {
        setName(p.name);
        setCost(p.costPrice);
        setPrice(p.salePrice);
        if (defaultAddToTotal || p.category === 'ACCESORIO' || p.category === 'OTRO') {
          setAddsToTotal(true);
        }
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if ((sourceType === 'EXTERNAL' || Number(cost) > 0) && !isCajaOpen) {
      setErrorMsg('Operación bloqueada: La caja diaria se encuentra CERRADA. Debe realizar la Apertura de Caja antes de comprar repuestos o realizar salidas de dinero.');
      return;
    }

    if (!name.trim()) {
      setErrorMsg('Ingresa una descripción para el repuesto o servicio.');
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
          paymentMethod: sourceType === 'EXTERNAL' ? paymentMethod : 'EFECTIVO',
          isPaid,
          addsToTotal
        }
      }
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md">
      <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl md:rounded-3xl shadow-2xl w-full max-w-md overflow-hidden glow-cyan-subtle">
        
        {/* Header */}
        <div className="bg-[#0A0E18] px-5 py-4 border-b border-[#1E293B] flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 bg-[#00E5FF] rounded-full" />
            <h3 className="text-sm font-bold text-white tracking-wide">
              Agregar Repuesto / Pieza a la Orden
            </h3>
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#131926] transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 md:p-6 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Switch Origen */}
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
              <Store size={15} /> De Almacén
            </button>
            <button
              type="button"
              onClick={() => setSourceType('EXTERNAL')}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg font-bold transition-all cursor-pointer ${
                sourceType === 'EXTERNAL'
                  ? 'bg-[#F59E0B] text-black shadow-md'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <ShoppingBag size={15} /> Compra Externa / Caseta
            </button>
          </div>

          {/* Selección o Descripción */}
          {sourceType === 'INTERNAL' ? (
            <div className="space-y-1.5">
              <label className="text-[#94A3B8] font-semibold">Seleccionar de Inventario Propio</label>
              <select
                value={selectedProductId || ''}
                onChange={e => handleProductSelect(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
              >
                <option value="">-- Seleccionar pieza o escribir manual --</option>
                {productsData?.products?.map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Stock: {p.stock}) - Bs. {p.salePrice}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[#94A3B8] font-semibold">Proveedor / Caseta</label>
                <button
                  type="button"
                  onClick={() => setIsSupplierModalOpen(true)}
                  className="text-[11px] text-[#F59E0B] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} /> Nueva Caseta
                </button>
              </div>
              <select
                value={supplierId || ''}
                onChange={e => setSupplierId(parseInt(e.target.value) || null)}
                className="w-full px-3 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#F59E0B]"
              >
                <option value="">-- Seleccionar Caseta / Proveedor --</option>
                {suppliersData?.suppliers?.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.boothNumber ? `(Caseta ${s.boothNumber})` : ''}
                  </option>
                ))}
              </select>

              {/* Selector de Canal de Egreso */}
              <div className="space-y-1 pt-1">
                <label className="text-[#94A3B8] font-semibold text-[11px] block">
                  Canal de Egreso / Pago a Caseta:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('EFECTIVO')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      paymentMethod === 'EFECTIVO'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                        : 'bg-[#131926] text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    💵 Efectivo (Caja Chica)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('QR')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      paymentMethod === 'QR'
                        ? 'bg-blue-500/20 text-blue-300 border-blue-500/40 shadow-sm'
                        : 'bg-[#131926] text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    📱 QR / Banco Empresa
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[#94A3B8] font-semibold">Descripción de la Pieza o Servicio *</label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ej. Pantalla OLED Original, Pin de Carga, M/O"
              className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] outline-none focus:border-[#00E5FF]"
            />
          </div>

          {/* Indicador de Presupuesto Aprobado */}
          {budgetCap > 0 && (
            <div className="p-3 bg-[#0D121F] rounded-xl border border-slate-800 text-[11px] flex items-center justify-between">
              <span className="text-slate-400">Presupuesto Aprobado: <strong className="text-white font-mono">Bs. {budgetCap}</strong></span>
              <span className="text-slate-400">Gasto Actual: <strong className={`font-mono ${currentCost > budgetCap ? 'text-red-400' : 'text-cyan-400'}`}>Bs. {currentCost}</strong></span>
            </div>
          )}

          {budgetCap > 0 && Number(cost || 0) + currentCost > (budgetCap + (addsToTotal ? Number(price || 0) : 0)) && (
            <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-[11px] font-bold flex items-center gap-1.5">
              <span>⚠️ Este gasto superará el total acordado con el cliente (Bs. {(budgetCap + (addsToTotal ? Number(price || 0) : 0)).toFixed(2)}).</span>
            </div>
          )}

          {/* Costo vs Precio */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[#94A3B8] font-semibold">Costo Real Caja Chica (Bs.)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={cost}
                onChange={e => setCost(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[#94A3B8] font-semibold">Precio al Cliente (Bs.)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={price}
                onChange={e => setPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-[#00E5FF] font-bold outline-none focus:border-[#00E5FF]"
                placeholder="0.00"
              />
            </div>
          </div>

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

          {/* Alerta si compra externa con caja cerrada */}
          {!isCajaOpen && (sourceType === 'EXTERNAL' || Number(cost) > 0) && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center gap-2 text-red-400 text-xs">
              <Lock size={16} className="shrink-0" />
              <span>Caja Cerrada: Para comprar repuestos o realizar salidas de dinero, debe abrir la caja primero.</span>
            </div>
          )}

          {/* Botón Submit */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading || (!isCajaOpen && (sourceType === 'EXTERNAL' || Number(cost) > 0))}
              className={`w-full py-3 font-extrabold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all text-xs ${
                !isCajaOpen && (sourceType === 'EXTERNAL' || Number(cost) > 0)
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30 cursor-not-allowed opacity-60'
                  : 'bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.99] text-[#080B11] shadow-[#00E5FF]/20 cursor-pointer disabled:opacity-50'
              }`}
            >
              {loading ? (
                <RefreshCw size={14} className="animate-spin" />
              ) : !isCajaOpen && (sourceType === 'EXTERNAL' || Number(cost) > 0) ? (
                <>
                  <Lock size={15} />
                  Caja Cerrada - Compra Bloqueada
                </>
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
