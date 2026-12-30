import React, { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { 
  Search, 
  UserPlus, 
  Star, 
  User, 
  RefreshCw,
  Phone,
  Edit3,
  Eye,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { GET_CLIENTS_PAGINATED, CREATE_CLIENT, UPDATE_CLIENT } from '../../../api/graphql';
import { Modal } from '../../../components/common/Modal';
import { WhatsAppActionButton } from '../../../components/common/WhatsAppActionButton';
import { ClientHistoryModal } from '../components/ClientHistoryModal';

type ClientSegment = 'ALL' | 'RECURRENT' | 'VIP' | 'RECENT';

export const ClientsPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [segment, setSegment] = useState<ClientSegment>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClientId, setEditingClientId] = useState<number | null>(null);
  const [historyClient, setHistoryClient] = useState<any | null>(null);
  const [fullName, setFullName] = useState('');
  const [phonePrimary, setPhonePrimary] = useState('');
  const [ci, setCi] = useState('');
  const [phoneReference, setPhoneReference] = useState('');
  const [address, setAddress] = useState('');
  const [isVip, setIsVip] = useState(false);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const resetForm = () => {
    setEditingClientId(null);
    setFullName('');
    setPhonePrimary('');
    setCi('');
    setPhoneReference('');
    setAddress('');
    setIsVip(false);
    setNotes('');
    setErrorMsg('');
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (c: any) => {
    setEditingClientId(Number(c.id));
    setFullName(c.fullName || '');
    setPhonePrimary(c.phonePrimary || '');
    setCi(c.ci || '');
    setPhoneReference(c.phoneReference || '');
    setAddress(c.address || '');
    setIsVip(Boolean(c.isVip));
    setNotes(c.notes || '');
    setErrorMsg('');
    setIsModalOpen(true);
  };

  // Debounce 250ms y retorno automático a página 1 al cambiar búsqueda
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const { data, loading, refetch } = useQuery<any>(GET_CLIENTS_PAGINATED, {
    variables: {
      search: debouncedSearch || null,
      segment,
      page,
      pageSize,
    },
    fetchPolicy: 'network-only'
  });

  const [createClientMutation, { loading: creating }] = useMutation<any>(CREATE_CLIENT, {
    onCompleted: () => {
      setIsModalOpen(false);
      resetForm();
      refetch();
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Error al guardar cliente.');
    }
  });

  const [updateClientMutation, { loading: updating }] = useMutation<any>(UPDATE_CLIENT, {
    onCompleted: () => {
      setIsModalOpen(false);
      resetForm();
      refetch();
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Error al actualizar cliente.');
    }
  });

  const saving = creating || updating;
  const pageData = data?.clientsPaginated;
  const clients = pageData?.items || [];
  const totalCount: number = pageData?.totalCount || 0;
  const totalPages: number = pageData?.totalPages || 1;
  const currentPage: number = pageData?.page || page;
  const startIdx = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIdx = Math.min(totalCount, currentPage * pageSize);

  const segmentTabs: Array<{ key: ClientSegment; label: string; count: number }> = [
    { key: 'ALL', label: 'Todos', count: pageData?.countsAll ?? 0 },
    { key: 'RECURRENT', label: 'Recurrentes (2+)', count: pageData?.countsRecurrent ?? 0 },
    { key: 'VIP', label: 'VIP ⭐', count: pageData?.countsVip ?? 0 },
    { key: 'RECENT', label: 'Nuevos (30d)', count: pageData?.countsRecent ?? 0 },
  ];

  const handleSegmentChange = (next: ClientSegment) => {
    setSegment(next);
    setPage(1);
  };

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setPage(1);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!fullName.trim() || !phonePrimary.trim()) {
      setErrorMsg('Nombre y Celular WhatsApp son obligatorios.');
      return;
    }

    const input = {
      fullName: fullName.trim(),
      phonePrimary: phonePrimary.trim(),
      ci: ci.trim() || null,
      phoneReference: phoneReference.trim() || null,
      address: address.trim() || null,
      isVip,
      notes: notes.trim() || null
    };

    if (editingClientId !== null) {
      updateClientMutation({ variables: { id: editingClientId, input } });
    } else {
      createClientMutation({ variables: { input } });
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            Directorio de Clientes
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Historial de fidelización, clientes VIP y contactos de referencia
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.99] text-[#080B11] font-extrabold rounded-xl text-xs transition-all cursor-pointer shadow-lg shadow-[#00E5FF]/20"
        >
          <UserPlus size={16} />
          Nuevo Cliente
        </button>
      </div>

      {/* Secciones + Buscador */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex max-w-full overflow-x-auto no-scrollbar bg-[#0D121F] border border-[#1E293B] rounded-xl p-1 gap-1 whitespace-nowrap">
          {segmentTabs.map((tab) => {
            const active = segment === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleSegmentChange(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/35'
                    : 'text-[#94A3B8] hover:text-white border border-transparent'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                  active ? 'bg-[#00E5FF]/20 text-[#00E5FF]' : 'bg-[#131926] text-[#64748B]'
                }`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre, celular o CI..."
            className="w-full pl-10 pr-4 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white text-xs placeholder-[#64748B] outline-none focus:border-[#00E5FF]"
          />
        </div>
      </div>

      {/* Grid de Clientes */}
      {loading && (
        <div className="py-20 text-center text-xs text-[#94A3B8] flex items-center justify-center gap-2">
          <RefreshCw size={16} className="animate-spin text-[#00E5FF]" />
          <span>Cargando clientes...</span>
        </div>
      )}

      {!loading && clients.length === 0 && (
        <div className="py-20 text-center bg-[#0D121F] rounded-3xl border border-[#1E293B] p-8 space-y-3">
          <User className="mx-auto text-[#64748B]" size={36} />
          <h3 className="font-bold text-white text-sm">No se encontraron clientes</h3>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {clients.map((c: any) => (
          <div
            key={c.id}
            className="bg-[#0D121F] border border-[#1E293B] hover:border-[#00E5FF]/40 rounded-2xl p-5 space-y-3 transition-all hover:glow-cyan-subtle"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#00E5FF]/20 to-[#3B82F6]/20 border border-[#00E5FF]/30 flex items-center justify-center font-bold text-[#00E5FF]">
                  {c.fullName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-bold text-white text-sm flex items-center gap-1.5 flex-wrap">
                    {c.fullName}
                    {c.isVip && (
                      <span className="p-0.5 rounded bg-[#F59E0B]/20 text-[#F59E0B]" title="Cliente VIP">
                        <Star size={12} fill="#F59E0B" />
                      </span>
                    )}
                    {c.isRecurrent && (
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1" title="Cliente recurrente en el taller">
                        <RefreshCw size={9} /> Recurrente
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] text-[#94A3B8]">CI: <strong className="text-white font-mono">{c.ci || 'Sin registrar'}</strong></p>
                  {c.address && (
                    <p className="text-[11px] text-[#64748B] truncate max-w-[220px]">{c.address}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHistoryClient(c)}
                  className="p-2 rounded-xl bg-cyan-500/10 text-[#00E5FF] hover:bg-cyan-500/20 border border-[#00E5FF]/30 transition-colors cursor-pointer"
                  title="Ver historial de trabajos realizados"
                >
                  <Eye size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(c)}
                  className="p-2 rounded-xl bg-[#131926] text-[#94A3B8] hover:text-[#00E5FF] border border-[#1E293B] hover:border-[#00E5FF]/40 transition-colors cursor-pointer"
                  title="Editar datos y notas del cliente"
                >
                  <Edit3 size={15} />
                </button>
                <WhatsAppActionButton
                  phonePrimary={c.phonePrimary}
                  phoneReference={c.phoneReference}
                  message={`Hola ${c.fullName}, te saludamos de PhoneFix.`}
                  className="p-2 rounded-xl bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/25 transition-colors cursor-pointer inline-flex items-center gap-1"
                  iconSize={16}
                  title="Mensaje WhatsApp"
                />
              </div>
            </div>

            {/* Badges de Actividad y Contador */}
            <div className="flex items-center justify-between text-xs pt-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold font-mono border flex items-center gap-1 ${
                  c.repairsCount > 0 
                    ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30' 
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}>
                  <RefreshCw size={11} className={c.repairsCount > 1 ? 'text-cyan-400' : 'text-slate-400'} />
                  <span>{c.repairsCount || 0} {(c.repairsCount === 1) ? 'orden' : 'órdenes'}</span>
                </span>
                {c.isRecurrent && (
                  <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    ⭐ Frecuente
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-500">
                {c.createdAt ? new Date(c.createdAt).toLocaleDateString('es-BO') : ''}
              </span>
            </div>

            {c.notes && (
              <p className="text-[11px] text-amber-200/85 bg-amber-500/5 border border-amber-500/20 rounded-xl px-2.5 py-1.5 line-clamp-2" title={c.notes}>
                📝 {c.notes}
              </p>
            )}

            <div className="pt-2 border-t border-[#1E293B] flex items-center justify-between text-xs text-[#94A3B8]">
              <span className="flex items-center gap-1 font-mono">
                <Phone size={12} className="text-[#00E5FF]" /> {c.phonePrimary}
              </span>
              {c.phoneReference && (
                <span className="text-[11px] text-[#64748B]">Ref: {c.phoneReference}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Barra de Paginación por Secciones */}
      {totalCount > 0 && (
        <div className="p-3.5 rounded-2xl bg-[#0D121F] border border-[#1E293B] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start">
            <span className="text-[#94A3B8]">
              Mostrando <strong className="text-white font-mono">{startIdx}–{endIdx}</strong> de{' '}
              <strong className="text-[#00E5FF] font-mono">{totalCount}</strong> cliente{totalCount === 1 ? '' : 's'}
            </span>
            <select
              value={pageSize}
              onChange={(e) => handlePageSizeChange(Number(e.target.value))}
              className="px-2.5 py-1 bg-[#131926] border border-[#1E293B] rounded-lg text-slate-200 text-[11px] font-bold outline-none focus:border-[#00E5FF] cursor-pointer"
              title="Clientes por página"
            >
              <option value={12}>12 / pág</option>
              <option value={24}>24 / pág</option>
              <option value={48}>48 / pág</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-slate-200 font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <ChevronLeft size={14} /> Anterior
            </button>
            <span className="px-3 py-1.5 rounded-xl bg-[#080B11] border border-[#1E293B] font-mono text-[11px] text-slate-300">
              Pág. <strong className="text-white">{currentPage}</strong> / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-slate-200 font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Siguiente <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Modal Flotante: Historial de Trabajos del Cliente */}
      <ClientHistoryModal
        client={historyClient}
        onClose={() => setHistoryClient(null)}
      />

      {/* Modal Crear / Editar Cliente */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); resetForm(); }}
        title={editingClientId !== null ? 'Editar Cliente' : 'Nuevo Cliente'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-[#94A3B8] font-semibold mb-1">Nombres y Apellidos *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="Nombre y apellidos del cliente"
              className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#94A3B8] font-semibold mb-1">WhatsApp Principal *</label>
              <input
                type="text"
                required
                value={phonePrimary}
                onChange={e => setPhonePrimary(e.target.value)}
                placeholder="77012345"
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
              />
            </div>
            <div>
              <label className="block text-[#94A3B8] font-semibold mb-1">C.I. / NIT</label>
              <input
                type="text"
                value={ci}
                onChange={e => setCi(e.target.value)}
                placeholder="8923412 SC"
                className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#94A3B8] font-semibold mb-1">Teléfono de Referencia</label>
            <input
              type="text"
              value={phoneReference}
              onChange={e => setPhoneReference(e.target.value)}
              placeholder="Telf. de casa o familiar"
              className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
            />
          </div>

          <div>
            <label className="block text-[#94A3B8] font-semibold mb-1">Dirección (Opcional)</label>
            <input
              type="text"
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="Ej. Barrio Guabirá, C/ Bolívar #45"
              className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
            />
          </div>

          <div>
            <label className="block text-[#94A3B8] font-semibold mb-1">Notas / Observaciones (Opcional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Ej. Cliente frecuente, prefiere aviso por WhatsApp, descuento acordado..."
              className="w-full px-3 py-2 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF] resize-none"
            />
          </div>

          <label className="flex items-center gap-2 p-3 bg-[#131926] border border-[#1E293B] rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={isVip}
              onChange={e => setIsVip(e.target.checked)}
              className="accent-[#00E5FF]"
            />
            <span className="text-[#94A3B8]">Marcar como Cliente VIP / Revendedor</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.99] text-[#080B11] font-extrabold rounded-xl transition-all cursor-pointer shadow-lg shadow-[#00E5FF]/20 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : editingClientId !== null ? 'Actualizar Cliente' : 'Guardar Cliente'}
          </button>
        </form>
      </Modal>

    </div>
  );
};
