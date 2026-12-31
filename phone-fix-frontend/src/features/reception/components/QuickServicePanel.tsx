import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import {
  Zap,
  ArrowLeft,
  Search,
  ChevronDown,
  X,
  Check,
  Plus,
  Clock,
  CheckCircle2,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import {
  CREATE_QUICK_SERVICE_ORDER,
  GET_PRODUCTS,
  GET_SUPPLIERS,
  GET_REPAIR_ORDERS,
  GET_SUPPLIER_PARTS_LEDGER,
} from '../../../api/graphql';
import { SupplierModal } from '../../workshop/components/SupplierModal';

interface BrandPreset {
  brand: string;
  models: string[];
}

interface ClientSummary {
  id: number | string;
  fullName: string;
  ci?: string | null;
  phonePrimary?: string | null;
}

interface QuickServicePanelProps {
  reservedTicketNumber: string | null;
  photoSessionToken: string | null;
  brandPresets: BrandPreset[];
  clients: ClientSummary[];
  onCancel: () => void;
  onRegistered: (ticketNumber: string) => void;
}

const QUICK_CHIPS = [
  { label: 'Limpieza Puerto de Carga', price: 30 },
  { label: 'Limpieza Altavoz', price: 30 },
  { label: 'Limpieza Auricular', price: 30 },
  { label: 'Limpieza General', price: 40 },
  { label: 'Registro de Chip', price: 20 },
];

type QuickKind = 'SERVICE' | 'ACC_INTERNAL' | 'ACC_EXTERNAL';

export const QuickServicePanel: React.FC<QuickServicePanelProps> = ({
  reservedTicketNumber,
  photoSessionToken,
  brandPresets,
  clients,
  onCancel,
  onRegistered,
}) => {
  const [clientName, setClientName] = useState('');
  const [clientCi, setClientCi] = useState('');
  const [matchedExistingClient, setMatchedExistingClient] = useState<ClientSummary | null>(null);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [isBrandOpen, setIsBrandOpen] = useState(false);
  const [isModelOpen, setIsModelOpen] = useState(false);

  const [quickKind, setQuickKind] = useState<QuickKind>('SERVICE');

  // Modo Limpieza / Chip (ninguno preseleccionado)
  const [selectedChips, setSelectedChips] = useState<string[]>([]);
  const [manualService, setManualService] = useState('');
  const [servicePrice, setServicePrice] = useState<string>('');
  const [notes, setNotes] = useState('');

  // Modo Propia Caseta (Inventario)
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryCat, setInventoryCat] = useState<'ACCESORIO' | 'REPUESTO' | 'SERVICIO' | null>(null);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [accManualDesc, setAccManualDesc] = useState('');
  const [accIntCost, setAccIntCost] = useState<string>('');
  const [accIntPrice, setAccIntPrice] = useState<string>('');

  // Modo Otra Caseta (Compra Externa)
  const [supplierSearch, setSupplierSearch] = useState('');
  const [isSupplierOpen, setIsSupplierOpen] = useState(false);
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [extDesc, setExtDesc] = useState('');
  const [accExtCost, setAccExtCost] = useState<string>('');
  const [accExtPrice, setAccExtPrice] = useState<string>('');
  const [extIsPaid, setExtIsPaid] = useState<boolean>(false);
  const [extPaymentMethod, setExtPaymentMethod] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');

  const brandRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<HTMLDivElement>(null);
  const invRef = useRef<HTMLDivElement>(null);
  const supRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (brandRef.current && !brandRef.current.contains(target)) setIsBrandOpen(false);
      if (modelRef.current && !modelRef.current.contains(target)) setIsModelOpen(false);
      if (invRef.current && !invRef.current.contains(target)) setIsInventoryOpen(false);
      if (supRef.current && !supRef.current.contains(target)) setIsSupplierOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const { data: productsData } = useQuery<any>(GET_PRODUCTS);
  const { data: suppliersData, refetch: refetchSuppliers } = useQuery<any>(GET_SUPPLIERS);

  const [createQuickOrder, { loading }] = useMutation<any>(CREATE_QUICK_SERVICE_ORDER, {
    refetchQueries: [
      { query: GET_REPAIR_ORDERS, variables: { status: 'EN_PROCESO' } },
      { query: GET_SUPPLIER_PARTS_LEDGER },
    ],
    onCompleted: (res) => {
      const tk = res?.createQuickServiceOrder?.ticketNumber || reservedTicketNumber || '';
      onRegistered(tk);
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'No se pudo registrar el servicio rápido.');
    },
  });

  // Detección automática de clientes existentes por CI o Nombre
  const exactClientMatch = useMemo(() => {
    const cleanCi = clientCi.trim().toLowerCase();
    const cleanName = clientName.trim().toLowerCase();
    if (cleanCi.length >= 4) {
      const byCi = clients.find((c) => (c.ci || '').trim().toLowerCase() === cleanCi);
      if (byCi) return byCi;
    }
    if (cleanName.length >= 4) {
      const byName = clients.find((c) => c.fullName.trim().toLowerCase() === cleanName);
      if (byName) return byName;
    }
    return null;
  }, [clients, clientCi, clientName]);

  const suggestedClients = useMemo(() => {
    if (matchedExistingClient) return [];
    const qName = clientName.trim().toLowerCase();
    const qCi = clientCi.trim().toLowerCase();
    if (qName.length < 2 && qCi.length < 2) return [];
    return clients
      .filter((c) => {
        const matchN = qName.length >= 2 && c.fullName.toLowerCase().includes(qName);
        const matchC = qCi.length >= 2 && (c.ci || '').toLowerCase().includes(qCi);
        return matchN || matchC;
      })
      .slice(0, 4);
  }, [clients, clientName, clientCi, matchedExistingClient]);

  // Si coincide exactamente por CI y el nombre aún está vacío (o por Nombre y el CI está vacío), autocompletar directo
  useEffect(() => {
    if (!exactClientMatch) return;
    const cleanName = clientName.trim();
    const cleanCi = clientCi.trim();
    if (exactClientMatch.ci && cleanCi.toLowerCase() === exactClientMatch.ci.trim().toLowerCase() && !cleanName) {
      setClientName(exactClientMatch.fullName);
      setMatchedExistingClient(exactClientMatch);
    } else if (cleanName.toLowerCase() === exactClientMatch.fullName.trim().toLowerCase() && !cleanCi && exactClientMatch.ci) {
      setClientCi(exactClientMatch.ci);
      setMatchedExistingClient(exactClientMatch);
    }
  }, [exactClientMatch, clientName, clientCi]);

  const handleAutofillClient = (c: ClientSummary) => {
    setClientName(c.fullName);
    setClientCi(c.ci || '');
    setMatchedExistingClient(c);
  };

  const filteredBrands = useMemo(() => {
    const q = brand.trim().toLowerCase();
    if (!q) return brandPresets;
    return brandPresets.filter((b) => b.brand.toLowerCase().includes(q));
  }, [brandPresets, brand]);

  const availableModels = useMemo(() => {
    const found = brandPresets.find((b) => b.brand.toLowerCase() === brand.trim().toLowerCase());
    return found?.models || [];
  }, [brandPresets, brand]);

  const filteredModels = useMemo(() => {
    const q = model.trim().toLowerCase();
    if (!q) return availableModels;
    return availableModels.filter((m) => m.toLowerCase().includes(q));
  }, [availableModels, model]);

  const filteredProducts = useMemo(() => {
    const all: any[] = productsData?.products || [];
    const q = inventorySearch.trim().toLowerCase();
    return all.filter((p) => {
      if (inventoryCat && p.category !== inventoryCat) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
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
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.marketPlace || '').toLowerCase().includes(q) ||
        (s.boothNumber || '').toLowerCase().includes(q)
    );
  }, [suppliersData, supplierSearch]);

  const selectedSupplier = useMemo(() => {
    if (!supplierId) return null;
    return (suppliersData?.suppliers || []).find((s: any) => s.id === supplierId) || null;
  }, [suppliersData, supplierId]);

  const handleSwitchKind = (next: QuickKind) => {
    if (next === quickKind) return;
    setQuickKind(next);
    setErrorMsg('');
    setSelectedProductId(null);
    setInventorySearch('');
    setInventoryCat(null);
    setIsInventoryOpen(false);
    setAccManualDesc('');
    setAccIntCost('');
    setAccIntPrice('');
    setSupplierId(null);
    setSupplierSearch('');
    setIsSupplierOpen(false);
    setExtDesc('');
    setAccExtCost('');
    setAccExtPrice('');
    setExtIsPaid(false);
  };

  const handleToggleChip = (label: string) => {
    setSelectedChips((prev) => {
      const next = prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label];
      const suggested = next.reduce(
        (acc, lbl) => acc + (QUICK_CHIPS.find((c) => c.label === lbl)?.price || 0),
        0
      );
      setServicePrice(suggested > 0 ? String(suggested) : '');
      return next;
    });
  };

  const handleSelectProduct = (p: any) => {
    setSelectedProductId(p.id);
    setAccIntCost(p.costPrice ? String(p.costPrice) : '');
    setAccIntPrice(p.salePrice ? String(p.salePrice) : '');
    setInventorySearch('');
    setIsInventoryOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!clientName.trim() || !clientCi.trim()) {
      setErrorMsg('Debes ingresar el Nombre del Cliente y su Carnet de Identidad (CI).');
      return;
    }
    if (!brand.trim() || !model.trim()) {
      setErrorMsg('Debes ingresar la Marca y el Modelo del dispositivo.');
      return;
    }

    if (quickKind === 'SERVICE') {
      const parts = [...selectedChips, ...(manualService.trim() ? [manualService.trim()] : [])];
      if (parts.length === 0) {
        setErrorMsg('Selecciona al menos un servicio rápido o escríbelo manualmente.');
        return;
      }
      createQuickOrder({
        variables: {
          input: {
            clientName: clientName.trim(),
            clientCi: clientCi.trim(),
            brand: brand.trim(),
            model: model.trim(),
            serviceDescription: parts.join(' + '),
            notes: notes.trim() || null,
            estimatedTotal: Number(servicePrice || 0),
            photoSessionToken,
          },
        },
      });
      return;
    }

    if (quickKind === 'ACC_INTERNAL') {
      const itemLabel = selectedProduct ? selectedProduct.name : accManualDesc.trim();
      if (!itemLabel) {
        setErrorMsg('Selecciona un accesorio del inventario o escribe su descripción manual.');
        return;
      }
      const priceNum = Number(accIntPrice || 0);
      createQuickOrder({
        variables: {
          input: {
            clientName: clientName.trim(),
            clientCi: clientCi.trim(),
            brand: brand.trim(),
            model: model.trim(),
            serviceDescription: itemLabel,
            notes: notes.trim() || null,
            estimatedTotal: priceNum,
            photoSessionToken,
            itemSourceType: 'INTERNAL',
            productId: selectedProductId,
            itemName: itemLabel,
            itemCost: Number(accIntCost || 0),
            itemPrice: priceNum,
          },
        },
      });
      return;
    }

    // ACC_EXTERNAL
    if (!extDesc.trim()) {
      setErrorMsg('Escribe la descripción del accesorio o componente comprado en la caseta.');
      return;
    }
    const extCostNum = Number(accExtCost || 0);
    if (extCostNum <= 0) {
      setErrorMsg('Ingresa el Costo de Compra en Caseta (Bs.) mayor a 0 para registrarlo en Deudas & Casetas.');
      return;
    }
    const extPriceNum = Number(accExtPrice || 0);
    createQuickOrder({
      variables: {
        input: {
          clientName: clientName.trim(),
          clientCi: clientCi.trim(),
          brand: brand.trim(),
          model: model.trim(),
          serviceDescription: extDesc.trim(),
          notes: notes.trim() || null,
          estimatedTotal: extPriceNum,
          photoSessionToken,
          itemSourceType: 'EXTERNAL',
          supplierId,
          itemName: extDesc.trim(),
          itemCost: extCostNum,
          itemPrice: extPriceNum,
          itemIsPaid: extIsPaid,
          itemPaymentMethod: extPaymentMethod,
        },
      },
    });
  };

  return (
    <>
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Cabecera con ticket reservado y botón Volver */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-400">
              <Zap size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold text-white">Registrar Servicio Rápido</h2>
                {reservedTicketNumber && (
                  <span className="px-2 py-0.5 rounded-md bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30 font-mono font-bold text-[11px]">
                    #{reservedTicketNumber}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Registra en curso sin bloquear Recepción. Si vuelves atrás, la reserva del ticket se cancela.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-bold text-rose-300 hover:bg-rose-500/20 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Volver (Cancelar Ticket)</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 font-semibold">
              {errorMsg}
            </div>
          )}

          {/* 1. Datos manuales del cliente (Nombre + CI obligatorios, con detección y autocompletado si ya existe) */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Nombre del Cliente *</label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => {
                    setClientName(e.target.value);
                    setMatchedExistingClient(null);
                  }}
                  placeholder="Nombre y apellidos del cliente"
                  className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-amber-400 rounded-xl text-white placeholder-[#64748B] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Carnet de Identidad (CI) *</label>
                <input
                  type="text"
                  required
                  value={clientCi}
                  onChange={(e) => {
                    setClientCi(e.target.value);
                    setMatchedExistingClient(null);
                  }}
                  placeholder="Ej. 8945123 SC"
                  className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-amber-400 rounded-xl text-white placeholder-[#64748B] outline-none"
                />
              </div>
            </div>

            {/* Aviso si el cliente ya existe y fue autocompletado o coincide */}
            {(matchedExistingClient || exactClientMatch) && (
              <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-300 text-[11px] flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold">
                  <UserCheck size={14} className="shrink-0" />
                  <span>
                    Cliente ya registrado:{' '}
                    <strong className="text-white">{(matchedExistingClient || exactClientMatch)!.fullName}</strong>
                    {(matchedExistingClient || exactClientMatch)!.ci
                      ? ` (CI: ${(matchedExistingClient || exactClientMatch)!.ci})`
                      : ''}
                  </span>
                </span>
                {!matchedExistingClient && exactClientMatch && (
                  <button
                    type="button"
                    onClick={() => handleAutofillClient(exactClientMatch)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-bold text-[10px] cursor-pointer"
                  >
                    Autocompletar
                  </button>
                )}
              </div>
            )}

            {/* Sugerencias rápidas si coincide parcialmente con clientes existentes */}
            {!exactClientMatch && suggestedClients.length > 0 && (
              <div className="p-2 rounded-xl bg-[#131926] border border-cyan-500/30 space-y-1">
                <div className="text-[10px] font-bold text-cyan-300 px-1">
                  ¿Cliente ya registrado? Clic para autocompletar:
                </div>
                <div className="space-y-1">
                  {suggestedClients.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleAutofillClient(c)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#0D121F] hover:bg-cyan-500/15 border border-[#1E293B] flex items-center justify-between gap-2 text-[11px] text-slate-200 cursor-pointer"
                    >
                      <span className="font-bold truncate">{c.fullName}</span>
                      <span className="font-mono text-[10px] text-cyan-300 shrink-0">
                        {c.ci ? `CI: ${c.ci}` : 'Sin CI'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2. Marca y Modelo con desplegable y flecha de colapsar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div ref={brandRef} className="relative">
              <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Marca *</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={brand}
                  onFocus={() => setIsBrandOpen(true)}
                  onChange={(e) => {
                    setBrand(e.target.value);
                    setModel('');
                    setIsBrandOpen(true);
                  }}
                  placeholder="Apple, Samsung, Xiaomi..."
                  className="w-full pl-3 pr-9 py-2 bg-[#080B11] border border-[#1E293B] focus:border-amber-400 rounded-xl text-white placeholder-[#64748B] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsBrandOpen((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-400 cursor-pointer"
                >
                  <ChevronDown size={14} className={`transition-transform ${isBrandOpen ? 'rotate-180 text-amber-400' : ''}`} />
                </button>
              </div>
              {isBrandOpen && filteredBrands.length > 0 && (
                <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-[#131926] border border-[#1E293B] rounded-xl shadow-2xl max-h-44 overflow-y-auto p-1">
                  {filteredBrands.map((b) => (
                    <button
                      key={b.brand}
                      type="button"
                      onClick={() => {
                        setBrand(b.brand);
                        setModel('');
                        setIsBrandOpen(false);
                        setIsModelOpen(true);
                      }}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-amber-500/15 text-slate-200 hover:text-white cursor-pointer"
                    >
                      {b.brand}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div ref={modelRef} className="relative">
              <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Modelo *</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={model}
                  onFocus={() => setIsModelOpen(true)}
                  onChange={(e) => {
                    setModel(e.target.value);
                    setIsModelOpen(true);
                  }}
                  placeholder="iPhone 16 Pro, Galaxy S25..."
                  className="w-full pl-3 pr-9 py-2 bg-[#080B11] border border-[#1E293B] focus:border-amber-400 rounded-xl text-white placeholder-[#64748B] outline-none"
                />
                {availableModels.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsModelOpen((p) => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-400 cursor-pointer"
                  >
                    <ChevronDown size={14} className={`transition-transform ${isModelOpen ? 'rotate-180 text-amber-400' : ''}`} />
                  </button>
                )}
              </div>
              {isModelOpen && filteredModels.length > 0 && (
                <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-[#131926] border border-[#1E293B] rounded-xl shadow-2xl max-h-44 overflow-y-auto p-1">
                  {filteredModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setModel(m);
                        setIsModelOpen(false);
                      }}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-amber-500/15 text-slate-200 hover:text-white cursor-pointer"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 3. Tipo de Servicio Rápido / Propia Caseta / Otra Caseta */}
          <div className="p-3.5 rounded-xl bg-[#131926] border border-[#1E293B] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-[11px] font-bold text-slate-200">Tipo de Servicio Rápido / Accesorio *</label>
              <div className="inline-flex bg-[#080B11] border border-[#1E293B] rounded-lg p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => handleSwitchKind('SERVICE')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                    quickKind === 'SERVICE' ? 'bg-amber-500/20 text-amber-300 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Limpieza / Chip
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchKind('ACC_INTERNAL')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                    quickKind === 'ACC_INTERNAL' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Propia Caseta
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchKind('ACC_EXTERNAL')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                    quickKind === 'ACC_EXTERNAL' ? 'bg-amber-500/20 text-amber-300 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Otra Caseta
                </button>
              </div>
            </div>

            {quickKind === 'SERVICE' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CHIPS.map((c) => {
                    const active = selectedChips.includes(c.label);
                    return (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() => handleToggleChip(c.label)}
                        className={`px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 text-amber-300 border-amber-400/50 font-bold'
                            : 'bg-[#0D121F] text-slate-300 border-[#1E293B] hover:border-amber-400/40'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {c.label}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={manualService}
                  onChange={(e) => setManualService(e.target.value)}
                  placeholder="O escribe manualmente otro servicio rápido..."
                  className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-amber-400 rounded-xl text-white placeholder-[#64748B] outline-none"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Precio al Cliente (Bs.) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={servicePrice}
                      onChange={(e) => setServicePrice(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-[#00E5FF] font-mono font-extrabold placeholder-[#64748B] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Nota breve (opcional)</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ej. Cable no entra bien"
                      className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {quickKind === 'ACC_INTERNAL' && (
              <div ref={invRef} className="space-y-2.5">
                {!selectedProduct && (
                  <div className="flex items-center gap-1">
                    {([
                      ['ACCESORIO', 'Accesorio'],
                      ['REPUESTO', 'Repuesto'],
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
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition ${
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

                {selectedProduct ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/50 text-white">
                    <div className="min-w-0">
                      <div className="font-bold truncate flex items-center gap-1.5">
                        <Check size={13} className="text-cyan-400 shrink-0" />
                        <span className="truncate">{selectedProduct.name}</span>
                      </div>
                      <div className="text-[10px] text-cyan-200/80">
                        {selectedProduct.category} {selectedProduct.isStockManaged ? `• Stock: ${selectedProduct.stock}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProductId(null);
                        setAccIntCost('');
                        setAccIntPrice('');
                      }}
                      className="p-1 rounded-lg hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <Search size={13} className="absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="text"
                      value={inventorySearch}
                      onFocus={() => setIsInventoryOpen(true)}
                      onChange={(e) => {
                        setInventorySearch(e.target.value);
                        setIsInventoryOpen(true);
                      }}
                      placeholder="Buscar accesorio/repuesto en inventario..."
                      className="w-full pl-8 pr-10 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {inventorySearch && (
                        <button type="button" onClick={() => setInventorySearch('')} className="text-slate-400 hover:text-white cursor-pointer">
                          <X size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsInventoryOpen((p) => !p)}
                        className="text-slate-400 hover:text-[#00E5FF] cursor-pointer"
                      >
                        <ChevronDown size={14} className={`transition-transform ${isInventoryOpen ? 'rotate-180 text-[#00E5FF]' : ''}`} />
                      </button>
                    </div>

                    {isInventoryOpen && (
                      <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-[#0D121F] border border-[#1E293B] rounded-xl shadow-2xl max-h-40 overflow-y-auto p-1 space-y-1">
                        {filteredProducts.length === 0 ? (
                          <p className="text-center text-[11px] text-slate-500 py-2">Sin coincidencias. Puedes escribirlo abajo.</p>
                        ) : (
                          filteredProducts.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => handleSelectProduct(p)}
                              className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-cyan-500/15 flex items-center justify-between gap-2 text-slate-200 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="font-bold truncate">{p.name}</div>
                                <div className="text-[10px] text-slate-400">
                                  {p.categoryName || p.category}
                                  {p.subcategoryName ? ` › ${p.subcategoryName}` : ''}
                                  {p.isStockManaged ? ` • Stock: ${p.stock}` : ''}
                                </div>
                              </div>
                              <span className="font-mono font-bold text-[#00E5FF] shrink-0">Bs. {Number(p.salePrice).toFixed(0)}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                {!selectedProduct && (
                  <input
                    type="text"
                    value={accManualDesc}
                    onChange={(e) => setAccManualDesc(e.target.value)}
                    placeholder="Descripción manual (si no está en inventario)..."
                    className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] outline-none"
                  />
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Costo Compra (Bs.)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={accIntCost}
                      onChange={(e) => setAccIntCost(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] rounded-xl text-white font-mono placeholder-[#64748B] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Precio al Cliente (Bs.) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={accIntPrice}
                      onChange={(e) => setAccIntPrice(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-[#00E5FF] font-mono font-extrabold placeholder-[#64748B] outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {quickKind === 'ACC_EXTERNAL' && (
              <div ref={supRef} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-[#94A3B8]">Caseta / Proveedor Externo</label>
                  <button
                    type="button"
                    onClick={() => setIsSupplierModalOpen(true)}
                    className="text-[10px] text-amber-400 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={11} /> Nueva Caseta
                  </button>
                </div>

                {selectedSupplier ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/50 text-white">
                    <span className="font-bold truncate">{selectedSupplier.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSupplierId(null);
                        setSupplierSearch('');
                      }}
                      className="text-slate-300 hover:text-rose-300 cursor-pointer"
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
                      onChange={(e) => {
                        setSupplierSearch(e.target.value);
                        setIsSupplierOpen(true);
                      }}
                      placeholder="Clic para buscar caseta externa..."
                      className="w-full pl-8 pr-10 py-2 bg-[#080B11] border border-[#1E293B] focus:border-amber-400 rounded-xl text-white placeholder-[#64748B] outline-none"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {supplierSearch && (
                        <button type="button" onClick={() => setSupplierSearch('')} className="text-slate-400 hover:text-white cursor-pointer">
                          <X size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsSupplierOpen((p) => !p)}
                        className="text-slate-400 hover:text-amber-400 cursor-pointer"
                      >
                        <ChevronDown size={14} className={`transition-transform ${isSupplierOpen ? 'rotate-180 text-amber-400' : ''}`} />
                      </button>
                    </div>

                    {isSupplierOpen && (
                      <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-[#0D121F] border border-[#1E293B] rounded-xl shadow-2xl max-h-36 overflow-y-auto p-1 space-y-1">
                        {externalSuppliers.length === 0 ? (
                          <p className="text-center text-[11px] text-slate-500 py-2">Sin casetas registradas.</p>
                        ) : (
                          externalSuppliers.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setSupplierId(s.id);
                                setSupplierSearch('');
                                setIsSupplierOpen(false);
                              }}
                              className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-amber-500/15 text-slate-200 cursor-pointer"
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

                <input
                  type="text"
                  value={extDesc}
                  onChange={(e) => setExtDesc(e.target.value)}
                  placeholder="Descripción del accesorio / componente comprado *"
                  className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] outline-none"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-amber-300 mb-1">Costo Compra / Caseta (Bs.) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={accExtCost}
                      onChange={(e) => setAccExtCost(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 bg-[#080B11] border border-amber-500/40 rounded-xl text-white font-mono font-bold placeholder-[#64748B] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Precio al Cliente (Bs.) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={accExtPrice}
                      onChange={(e) => setAccExtPrice(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-[#00E5FF] font-mono font-extrabold placeholder-[#64748B] outline-none"
                    />
                  </div>
                </div>

                {/* Estado de pago a caseta externa (Deuda Pendiente por defecto -> Deudas Casetas) */}
                <div
                  className={`p-2.5 rounded-xl border space-y-2 ${
                    extIsPaid ? 'bg-emerald-500/10 border-emerald-500/35' : 'bg-amber-500/10 border-amber-500/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white flex items-center gap-1.5 text-[11px]">
                      {extIsPaid ? (
                        <>
                          <CheckCircle2 size={13} className="text-emerald-400" /> Pagado al Contado
                        </>
                      ) : (
                        <>
                          <Clock size={13} className="text-amber-400" /> Deuda Pendiente (a Deudas Casetas)
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExtIsPaid((p) => !p)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                        extIsPaid
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                      }`}
                    >
                      {extIsPaid ? 'Cambiar a Deuda' : 'Marcar Pagado'}
                    </button>
                  </div>

                  {extIsPaid && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExtPaymentMethod('EFECTIVO')}
                        className={`py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
                          extPaymentMethod === 'EFECTIVO'
                            ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                            : 'bg-[#080B11] text-slate-400 border border-[#1E293B]'
                        }`}
                      >
                        💵 Efectivo
                      </button>
                      <button
                        type="button"
                        onClick={() => setExtPaymentMethod('QR')}
                        className={`py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
                          extPaymentMethod === 'QR'
                            ? 'bg-blue-500/25 text-blue-300 border border-blue-400/50'
                            : 'bg-[#080B11] text-slate-400 border border-[#1E293B]'
                        }`}
                      >
                        📱 QR / Banco
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? <RefreshCw size={15} className="animate-spin" /> : <Zap size={15} />}
            <span>{loading ? 'Registrando...' : 'Registrar en Curso y Liberar Recepción'}</span>
          </button>
        </form>
      </div>

      <SupplierModal
        isOpen={isSupplierModalOpen}
        onClose={() => setIsSupplierModalOpen(false)}
        onSaved={(newSup) => {
          refetchSuppliers();
          if (newSup?.id) setSupplierId(newSup.id);
        }}
      />
    </>
  );
};
