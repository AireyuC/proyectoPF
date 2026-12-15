import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import {
  ShieldCheck,
  ArrowLeft,
  Search,
  ChevronDown,
  X,
  RefreshCw,
  AlertTriangle,
  Gift,
} from 'lucide-react';
import {
  GET_REPAIR_ORDERS,
  CREATE_WARRANTY_CLAIM_ORDER,
} from '../../../api/graphql';
import { DevicePhotoInspection } from './DevicePhotoInspection';
import { formatMoney } from '../../../utils/format';

interface WarrantyClaimPanelProps {
  reservedTicketNumber: string | null;
  photoSessionToken: string | null;
  onSessionTokenChange: (token: string | null) => void;
  initialParentTicket?: string | null;
  onCancel: () => void;
  onCreated: (ticketNumber: string, parentTicket: string) => void;
}

const computeDaysLeft = (expiresAt?: string | null): number | null => {
  if (!expiresAt) return null;
  const exp = new Date(`${expiresAt}T23:59:59`);
  const now = new Date();
  const diffMs = exp.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
};

export const WarrantyClaimPanel: React.FC<WarrantyClaimPanelProps> = ({
  reservedTicketNumber,
  photoSessionToken,
  onSessionTokenChange,
  initialParentTicket,
  onCancel,
  onCreated,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  const [checkNoCrack, setCheckNoCrack] = useState(true);
  const [checkNoImpact, setCheckNoImpact] = useState(true);
  const [checkNoMoisture, setCheckNoMoisture] = useState(true);
  const [issueDescription, setIssueDescription] = useState('');
  const [passcode, setPasscode] = useState('');
  const [photosCount, setPhotosCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const { data: ordersData, loading: loadingOrders } = useQuery<any>(GET_REPAIR_ORDERS, {
    variables: { status: 'ENTREGADO_REPARADO' },
    fetchPolicy: 'cache-and-network',
  });

  const deliveredOrders: any[] = ordersData?.repairOrders || [];

  // Preseleccionar si se abrió desde Historial de Clientes (?warrantyFrom=PF-...)
  useEffect(() => {
    if (!initialParentTicket || selectedOrder || deliveredOrders.length === 0) return;
    const match = deliveredOrders.find(
      (o) => o.ticketNumber.toLowerCase() === initialParentTicket.toLowerCase()
    );
    if (match) {
      setSelectedOrder(match);
      setSearchTerm(`${match.clientName} — #${match.ticketNumber}`);
    }
  }, [initialParentTicket, deliveredOrders, selectedOrder]);

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return deliveredOrders.slice(0, 15);
    return deliveredOrders
      .filter((o) => {
        const tk = (o.ticketNumber || '').toLowerCase();
        const name = (o.clientName || '').toLowerCase();
        const ci = (o.clientCi || '').toLowerCase();
        const dev = `${o.device?.brand || ''} ${o.device?.model || ''}`.toLowerCase();
        const imei = (o.device?.imei || '').toLowerCase();
        return tk.includes(q) || name.includes(q) || ci.includes(q) || dev.includes(q) || imei.includes(q);
      })
      .slice(0, 20);
  }, [deliveredOrders, searchTerm]);

  const [createWarrantyMutation, { loading: submitting }] = useMutation<any>(CREATE_WARRANTY_CLAIM_ORDER, {
    refetchQueries: [{ query: GET_REPAIR_ORDERS }],
    onCompleted: (res) => {
      const created = res?.createWarrantyClaimOrder;
      onCreated(
        created?.ticketNumber || reservedTicketNumber || '',
        created?.parentTicketNumber || selectedOrder?.ticketNumber || ''
      );
    },
    onError: (err: any) => setErrorMsg(err.message || 'No se pudo registrar el reingreso por garantía.'),
  });

  const daysLeft = selectedOrder ? computeDaysLeft(selectedOrder.warrantyExpiresAt) : null;
  const isWarrantyOfWarranty = Boolean(
    selectedOrder &&
      (selectedOrder.isWarrantyClaim ||
        selectedOrder.parentTicketNumber ||
        (selectedOrder.warrantyClaimsCount || 0) > 0)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!selectedOrder) {
      setErrorMsg('Busca y selecciona la orden entregada anterior para vincular la garantía.');
      return;
    }
    if (!issueDescription.trim()) {
      setErrorMsg('Describe el problema reportado por el cliente.');
      return;
    }
    createWarrantyMutation({
      variables: {
        input: {
          parentTicketNumber: selectedOrder.ticketNumber,
          issueDescription: issueDescription.trim(),
          checkNoCrack,
          checkNoImpact,
          checkNoMoisture,
          passcode: passcode.trim() || null,
          photoSessionToken: photoSessionToken || null,
        },
      },
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300">
            <ShieldCheck size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-white">Ingreso por Garantía / Reingreso</h2>
              {reservedTicketNumber && (
                <span className="px-2 py-0.5 rounded-md bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30 font-mono font-bold text-[11px]">
                  #{reservedTicketNumber}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              Busca por ticket (#PF), CI o nombre para elegir el dispositivo del cliente sin alterar la orden original.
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
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 font-semibold flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* 1. Buscador desplegable compacto */}
        <div ref={dropdownRef} className="relative space-y-1.5">
          <label className="block text-[11px] font-bold text-slate-300">
            1. Buscar Orden Entregada (Ticket #PF, CI o Nombre del Cliente) *
          </label>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              value={searchTerm}
              onFocus={() => setIsDropdownOpen(true)}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setIsDropdownOpen(true);
              }}
              placeholder="Escribe nombre, CI, modelo o #PF-XXXX..."
              className="w-full pl-9 pr-12 py-2.5 bg-[#080B11] border border-[#1E293B] focus:border-purple-400 rounded-xl text-white placeholder-[#64748B] outline-none"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedOrder(null);
                    setIsDropdownOpen(true);
                  }}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsDropdownOpen((p) => !p)}
                className="text-slate-400 hover:text-purple-300 cursor-pointer"
              >
                <ChevronDown size={14} className={`transition-transform ${isDropdownOpen ? 'rotate-180 text-purple-300' : ''}`} />
              </button>
            </div>
          </div>

          {isDropdownOpen && (
            <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-[#0D121F] border border-purple-500/40 rounded-xl shadow-2xl max-h-64 overflow-y-auto p-1.5 space-y-1">
              {loadingOrders ? (
                <div className="py-4 text-center text-slate-400">Cargando órdenes entregadas...</div>
              ) : filteredOrders.length === 0 ? (
                <div className="py-4 text-center text-slate-500 italic">
                  No se encontraron órdenes entregadas con "{searchTerm}".
                </div>
              ) : (
                filteredOrders.map((o) => {
                  const dLeft = computeDaysLeft(o.warrantyExpiresAt);
                  const noW = o.warranty === 'SIN_GARANTIA' || dLeft === null;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        setSelectedOrder(o);
                        setSearchTerm(`${o.clientName} — #${o.ticketNumber} (${o.device?.brand} ${o.device?.model})`);
                        setIsDropdownOpen(false);
                      }}
                      className="w-full text-left p-2.5 rounded-lg hover:bg-purple-500/15 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-extrabold text-[#00E5FF]">
                          #{o.ticketNumber}{' '}
                          <span className="font-sans text-white ml-1">
                            {o.device?.brand} {o.device?.model}
                          </span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            noW
                              ? 'bg-slate-500/15 text-slate-300'
                              : dLeft! >= 0
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {noW ? '⚪ Sin Garantía' : dLeft! >= 0 ? `🟢 Vigente (${dLeft}d)` : `🔴 Vencida (${Math.abs(dLeft!)}d)`}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5 truncate">
                        {o.clientName} {o.clientCi ? `(CI: ${o.clientCi})` : ''} · {o.authorizedWork || o.issueDescription} ·{' '}
                        {formatMoney(o.totalCollected || 0)}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Ficha de orden seleccionada */}
        {selectedOrder && (
          <div className="space-y-4 pt-1">
            {/* Semáforo de Vigencia */}
            {selectedOrder.warranty === 'SIN_GARANTIA' || daysLeft === null ? (
              <div className="p-3 rounded-xl border bg-slate-500/10 border-slate-500/35 text-slate-200">
                <div className="font-extrabold">⚪ ORDEN SIN GARANTÍA</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Fue entregada sin garantía. Puedes reingresarla vinculada para evaluar una nueva cotización.
                </div>
              </div>
            ) : daysLeft >= 0 ? (
              <div className="p-3 rounded-xl border bg-emerald-500/10 border-emerald-500/40 text-emerald-200">
                <div className="font-extrabold">🟢 GARANTÍA VIGENTE — Quedan {daysLeft} días</div>
                <div className="text-[11px] text-emerald-300/80 mt-0.5">
                  Vence el {selectedOrder.warrantyExpiresAt} ({selectedOrder.warrantyDisplay}).
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl border bg-rose-500/10 border-rose-500/40 text-rose-200">
                <div className="font-extrabold">🔴 GARANTÍA VENCIDA hace {Math.abs(daysLeft)} días</div>
                <div className="text-[11px] text-rose-300/80 mt-0.5">
                  Venció el {selectedOrder.warrantyExpiresAt}. Puedes reingresarla para cotizar un nuevo trabajo.
                </div>
              </div>
            )}

            {/* Aviso especial: Garantía de Garantía (50% de descuento sugerido) */}
            {isWarrantyOfWarranty && (
              <div className="p-3 rounded-xl border bg-amber-500/15 border-amber-400/45 text-amber-200 flex items-start gap-2.5">
                <Gift size={16} className="text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold text-amber-300">
                    🎁 Garantía de Garantía Detectada (Política 50% de Descuento)
                  </div>
                  <div className="text-[11px] text-amber-100/85 mt-0.5">
                    Este equipo ya consumió una garantía previa. En <strong>Diagnóstico y Garantía</strong> tendrás el botón rápido de <strong>50% de descuento</strong> si el administrador decide aplicarlo.
                  </div>
                </div>
              </div>
            )}

            {/* Resumen de la orden original */}
            <div className="bg-[#131926] border border-[#1E293B] rounded-xl p-3 space-y-1 text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8]">Trabajo original:</span>
                <strong className="text-white text-right">{selectedOrder.authorizedWork || selectedOrder.issueDescription}</strong>
              </div>
              {selectedOrder.technicianNotes && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#94A3B8]">Diagnóstico previo:</span>
                  <strong className="text-slate-200 text-right">{selectedOrder.technicianNotes}</strong>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8]">Cobrado original:</span>
                <strong className="text-emerald-400 font-mono">{formatMoney(selectedOrder.totalCollected || 0)}</strong>
              </div>
            </div>

            {/* 2. Checklist físico real (sin sellos) */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-300">2. Inspección Física al Reingresar</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className="bg-[#131926] border border-[#1E293B] rounded-xl p-2.5 flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checkNoCrack}
                    onChange={(e) => setCheckNoCrack(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Sin fisura / rotura</span>
                </label>
                <label className="bg-[#131926] border border-[#1E293B] rounded-xl p-2.5 flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checkNoImpact}
                    onChange={(e) => setCheckNoImpact(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Sin golpes</span>
                </label>
                <label className="bg-[#131926] border border-[#1E293B] rounded-xl p-2.5 flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checkNoMoisture}
                    onChange={(e) => setCheckNoMoisture(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Sin humedad</span>
                </label>
              </div>
            </div>

            {/* 3. Fotos de evidencia al reingresar (reutilizando DevicePhotoInspection) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-300">
                  3. Fotos de Evidencia al Reingresar (Opcional / Recomendado)
                </label>
                <span className="text-[10px] font-mono text-cyan-300">{photosCount}/6 fotos</span>
              </div>
              <DevicePhotoInspection
                sessionToken={photoSessionToken}
                reservedTicketNumber={reservedTicketNumber}
                onSessionTokenChange={onSessionTokenChange}
                onPhotosCountChange={setPhotosCount}
              />
            </div>

            {/* 4. Problema reportado + Clave si cambió */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  4. Problema reportado por el cliente *
                </label>
                <textarea
                  rows={2}
                  required
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  placeholder="Ej. El táctil falla en la parte superior tras unos días..."
                  className="w-full p-2.5 bg-[#080B11] border border-[#1E293B] focus:border-purple-400 rounded-xl text-white placeholder-[#64748B] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">PIN / Clave (si cambió)</label>
                <input
                  type="text"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Dejar vacío = igual"
                  className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-400 hover:to-indigo-400 text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {submitting ? <RefreshCw size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
              <span>{submitting ? 'Registrando Reingreso...' : 'Confirmar Reingreso por Garantía (Entra a Diagnóstico)'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
