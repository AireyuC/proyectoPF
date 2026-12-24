import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Check, Plus, RefreshCw, Search, User, X } from 'lucide-react';

export interface SelectedClientInfo {
  id: number;
  fullName: string;
  phonePrimary: string;
  ci?: string | null;
  phoneReference?: string | null;
  address?: string | null;
  isRecurrent?: boolean;
  repairsCount?: number;
}

interface ClientSelectorSectionProps {
  clients: SelectedClientInfo[];
  selectedClient: SelectedClientInfo | null;
  onSelectClient: (client: SelectedClientInfo | null) => void;
  onCreateClient: (input: {
    fullName: string;
    phonePrimary: string;
    ci: string | null;
    phoneReference: string | null;
    address: string | null;
  }) => Promise<SelectedClientInfo | null>;
}

const toTitleCase = (val: string): string =>
  val.replace(/(?:^|\s)\S/g, (char) => char.toUpperCase());

export const ClientSelectorSection: React.FC<ClientSelectorSectionProps> = ({
  clients,
  selectedClient,
  onSelectClient,
  onCreateClient,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  // Campos de Nuevo Cliente (3 principales + 2 extras)
  const [newName, setNewName] = useState('');
  const [newCi, setNewCi] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRefPhone, setNewRefPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [savingNew, setSavingNew] = useState(false);
  const [formError, setFormError] = useState('');

  const comboboxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredClients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return clients.slice(0, 30);
    return clients
      .filter(
        (c) =>
          (c.fullName || '').toLowerCase().includes(q) ||
          (c.ci || '').toLowerCase().includes(q) ||
          (c.phonePrimary || '').toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [clients, searchTerm]);

  const handleOpenNewForm = () => {
    setIsDropdownOpen(false);
    setFormError('');
    setIsCreatingNew(true);
  };

  const handleCancelNewForm = () => {
    setIsCreatingNew(false);
    setFormError('');
  };

  const handleSaveNewClient = async () => {
    setFormError('');
    if (!newName.trim() || !newPhone.trim()) {
      setFormError('Nombre completo y Teléfono / WhatsApp son obligatorios.');
      return;
    }
    setSavingNew(true);
    try {
      const created = await onCreateClient({
        fullName: newName.trim(),
        phonePrimary: newPhone.trim(),
        ci: newCi.trim() || null,
        phoneReference: newRefPhone.trim() || null,
        address: newAddress.trim() || null,
      });
      if (created) {
        onSelectClient(created);
        setNewName('');
        setNewCi('');
        setNewPhone('');
        setNewRefPhone('');
        setNewAddress('');
        setSearchTerm('');
        setIsCreatingNew(false);
      }
    } catch (err: any) {
      setFormError(err.message || 'No se pudo registrar el cliente.');
    } finally {
      setSavingNew(false);
    }
  };

  return (
    <section className="pb-4 mb-4 border-b border-[#1E293B]/60 text-xs">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
          <User size={12} className="text-[#00E5FF]" />
          1. Cliente *
        </span>
        {!isCreatingNew ? (
          <button
            type="button"
            onClick={handleOpenNewForm}
            className="px-2.5 py-1 rounded-lg bg-[#080B11] hover:border-[#00E5FF] border border-[#1E293B] text-slate-200 hover:text-[#00E5FF] font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
          >
            <Plus size={12} /> Nuevo Cliente
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCancelNewForm}
            className="px-2.5 py-1 rounded-lg bg-[#080B11] border border-[#1E293B] text-slate-400 hover:text-white font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
          >
            <X size={12} /> Volver al Buscador
          </button>
        )}
      </div>

      {isCreatingNew ? (
        /* MODO NUEVO CLIENTE: el buscador desaparece por completo */
        <div className="space-y-2.5 pt-1">
          {formError && (
            <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-300 text-[11px]">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">
              Nombre Completo *
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(toTitleCase(e.target.value))}
              placeholder="Nombre y apellidos del cliente"
              className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">
                C.I. / NIT
              </label>
              <input
                type="text"
                value={newCi}
                onChange={(e) => setNewCi(e.target.value)}
                placeholder="Ej. 8923412 SC"
                className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono placeholder-[#64748B] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">
                Teléfono / WhatsApp *
              </label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Ej. 77012345"
                className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono placeholder-[#64748B] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">
                Telf. Referencia <span className="text-[#64748B] font-normal">(extra)</span>
              </label>
              <input
                type="text"
                value={newRefPhone}
                onChange={(e) => setNewRefPhone(e.target.value)}
                placeholder="Familiar / alterno"
                className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono placeholder-[#64748B] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">
                Dirección <span className="text-[#64748B] font-normal">(extra)</span>
              </label>
              <input
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Barrio / calle"
                className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleCancelNewForm}
              className="px-3 py-1.5 rounded-xl bg-[#080B11] border border-[#1E293B] text-slate-300 font-bold text-[11px] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={savingNew}
              onClick={handleSaveNewClient}
              className="px-3.5 py-1.5 rounded-xl bg-[#00E5FF] text-[#080B11] font-extrabold text-[11px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {savingNew ? <RefreshCw size={12} className="animate-spin" /> : <Check size={13} />}
              Guardar y Seleccionar
            </button>
          </div>
        </div>
      ) : (
        /* MODO BUSCADOR DE PRIMERA VISTA + DESPLEGABLE AL CLIC / ESCRIBIR */
        <div>
          <div className="relative" ref={comboboxRef}>
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={searchTerm}
              onFocus={() => setIsDropdownOpen(true)}
              onClick={() => setIsDropdownOpen(true)}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setIsDropdownOpen(true);
              }}
              placeholder="Clic o escribe nombre, CI o celular..."
              className="w-full pl-9 pr-8 py-2.5 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
              >
                <X size={13} />
              </button>
            )}

            {isDropdownOpen && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 bg-[#131926] border border-[#00E5FF]/50 rounded-xl shadow-2xl max-h-56 overflow-y-auto divide-y divide-[#1E293B]/70">
                {filteredClients.length === 0 ? (
                  <div className="p-3 text-[11px] text-[#94A3B8] flex items-center justify-between gap-2">
                    <span>No se encontró cliente.</span>
                    <button
                      type="button"
                      onClick={handleOpenNewForm}
                      className="text-[#00E5FF] font-bold hover:underline cursor-pointer"
                    >
                      + Crear nuevo
                    </button>
                  </div>
                ) : (
                  filteredClients.map((c) => {
                    const isSel = selectedClient?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onSelectClient(isSel ? null : c);
                          setIsDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 transition cursor-pointer ${
                          isSel ? 'bg-[#00E5FF]/15' : 'hover:bg-[#1E293B]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate flex items-center gap-1.5">
                            <span className="truncate">{c.fullName}</span>
                            {c.isRecurrent && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                Frecuente
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] font-mono truncate">
                            CI: {c.ci || 'S/N'} • Telf: {c.phonePrimary}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-bold shrink-0 ${
                            isSel ? 'text-rose-400' : 'text-[#00E5FF]'
                          }`}
                        >
                          {isSel ? 'Quitar' : 'Elegir'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Ficha compacta del cliente seleccionado (con botón Deseleccionar) */}
          {selectedClient && (
            <div className="mt-2.5 px-3 py-2.5 rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF]/35 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-white truncate flex items-center gap-1.5">
                  <span className="truncate">{selectedClient.fullName}</span>
                  {selectedClient.isRecurrent && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300">
                      {selectedClient.repairsCount || 0} órd.
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-300 font-mono truncate">
                  CI: {selectedClient.ci || 'S/N'} • {selectedClient.phonePrimary}
                  {selectedClient.phoneReference ? ` • Ref: ${selectedClient.phoneReference}` : ''}
                </div>
                {selectedClient.address && (
                  <div className="text-[10px] text-[#94A3B8] truncate">{selectedClient.address}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => onSelectClient(null)}
                className="px-2 py-1 rounded-lg border border-rose-500/35 text-rose-400 hover:bg-rose-500/15 font-bold text-[10px] shrink-0 cursor-pointer transition"
              >
                ✕ Quitar
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
