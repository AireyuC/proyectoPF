import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLazyQuery } from '@apollo/client/react';
import { Search, X, Smartphone, RefreshCw } from 'lucide-react';
import { QUICK_SEARCH_REPAIR_ORDERS } from '../../api/graphql';
import { formatMoney } from '../../utils/format';

/**
 * Buscador global rápido de dispositivos y tickets (Ctrl+K o clic en lupa).
 * Usa debounce (220ms) + query ligera top-8 con búsqueda multi-palabra en backend.
 */
export const GlobalOrderSearch: React.FC = () => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [term, setTerm] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const [runSearch, { data, loading }] = useLazyQuery<any>(QUICK_SEARCH_REPAIR_ORDERS, {
    fetchPolicy: 'network-only',
  });

  // Atajo Ctrl+K / Cmd+K para abrir desde cualquier módulo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setTerm('');
    }
  }, [isOpen]);

  // Debounce 220ms para no saturar el backend mientras se escribe
  useEffect(() => {
    const q = term.trim();
    if (!isOpen || q.length < 2) return;
    const t = setTimeout(() => {
      runSearch({ variables: { search: q, limit: 8 } });
    }, 220);
    return () => clearTimeout(t);
  }, [term, isOpen, runSearch]);

  const results: any[] = term.trim().length >= 2 ? data?.repairOrders || [] : [];

  const handleSelectOrder = (ticketNumber: string) => {
    setIsOpen(false);
    navigate(`/taller?ticket=${encodeURIComponent(ticketNumber)}`);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] hover:border-[#00E5FF]/40 text-xs text-[#94A3B8] hover:text-white transition cursor-pointer"
        title="Buscar equipo, ticket, cliente o IMEI (Ctrl + K)"
      >
        <Search size={14} className="text-[#00E5FF] shrink-0" />
        <span className="hidden lg:inline">Buscar equipo...</span>
        <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#080B11] border border-[#1E293B] text-[#64748B]">
          Ctrl K
        </kbd>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 pt-14 sm:pt-20"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[#0D121F] border border-[#00E5FF]/35 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3.5 py-3 border-b border-[#1E293B] flex items-center gap-2.5 bg-[#080B11]">
              <Search size={16} className="text-[#00E5FF] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Ticket, cliente, CI, marca/modelo (ej. iphone 13 juan) o IMEI..."
                className="flex-1 bg-transparent text-white text-xs sm:text-sm placeholder-[#64748B] outline-none"
              />
              {loading && <RefreshCw size={14} className="animate-spin text-[#00E5FF] shrink-0" />}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="max-h-[60dvh] overflow-y-auto divide-y divide-[#1E293B]/60">
              {term.trim().length < 2 ? (
                <div className="py-8 px-4 text-center text-xs text-[#64748B]">
                  Escribe al menos 2 caracteres para buscar dispositivos en todo el taller.
                </div>
              ) : !loading && results.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-[#94A3B8]">
                  No se encontraron equipos para &ldquo;{term}&rdquo;.
                </div>
              ) : (
                results.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => handleSelectOrder(o.ticketNumber)}
                    className="w-full text-left px-4 py-3 hover:bg-[#131926] transition flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Smartphone size={16} className="text-[#00E5FF] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-extrabold text-[#00E5FF] text-xs">
                            #{o.ticketNumber}
                          </span>
                          <span className="font-bold text-white text-xs truncate">
                            {o.device?.brand} {o.device?.model}
                          </span>
                          {o.isWarrantyClaim && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/35 text-[9px] font-bold">
                              🛡️ Garantía
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] truncate">
                          {o.clientName} · <span className="font-mono">{o.clientPhone}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#131926] border border-[#1E293B] text-slate-200">
                        {o.statusDisplay}
                      </span>
                      <div className="text-[10px] font-mono">
                        {o.estimatedTotal === 0 ? (
                          <span className="text-amber-300">Por cotizar</span>
                        ) : o.remainingBalance > 0 ? (
                          <span className="text-[#00E5FF]">Saldo: {formatMoney(o.remainingBalance)}</span>
                        ) : (
                          <span className="text-emerald-400">Pagado</span>
                        )}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
