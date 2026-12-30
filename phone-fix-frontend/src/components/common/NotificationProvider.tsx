import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
}

interface NotificationContextValue {
  notify: (message: string, variant?: ToastVariant) => void;
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export const useNotification = (): NotificationContextValue => {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    return {
      notify: (msg) => window.alert(msg),
      confirm: async (opts) => window.confirm(typeof opts === 'string' ? opts : opts.message),
    };
  }
  return ctx;
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { open: boolean }) | null>(null);
  const confirmResolverRef = useRef<((value: boolean) => void) | null>(null);
  const nextIdRef = useRef(1);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const confirm = useCallback((options: ConfirmOptions | string): Promise<boolean> => {
    const normalized: ConfirmOptions =
      typeof options === 'string' ? { message: options } : options;
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState({ ...normalized, open: true });
    });
  }, []);

  const handleResolveConfirm = (result: boolean) => {
    setConfirmState(null);
    const fn = confirmResolverRef.current;
    confirmResolverRef.current = null;
    fn?.(result);
  };

  return (
    <NotificationContext.Provider value={{ notify, confirm }}>
      {children}

      {/* Contenedor Global de Toasts */}
      <div className="fixed top-4 right-3 sm:right-5 z-[100] flex flex-col gap-2 w-[calc(100vw-24px)] max-w-sm pointer-events-none">
        {toasts.map((t) => {
          const styles =
            t.variant === 'success'
              ? 'bg-[#0D121F]/95 border-emerald-500/45 text-emerald-200'
              : t.variant === 'error'
              ? 'bg-[#0D121F]/95 border-rose-500/45 text-rose-200'
              : t.variant === 'warning'
              ? 'bg-[#0D121F]/95 border-amber-500/45 text-amber-200'
              : 'bg-[#0D121F]/95 border-[#00E5FF]/45 text-cyan-100';

          const Icon =
            t.variant === 'success'
              ? CheckCircle2
              : t.variant === 'error'
              ? XCircle
              : t.variant === 'warning'
              ? AlertTriangle
              : Info;

          return (
            <div
              key={t.id}
              className={`pointer-events-auto px-3.5 py-3 rounded-xl border backdrop-blur-md shadow-2xl flex items-start gap-2.5 text-xs ${styles}`}
            >
              <Icon size={16} className="shrink-0 mt-0.5" />
              <p className="flex-1 leading-snug whitespace-pre-line font-medium">{t.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-white cursor-pointer shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Modal Global de Confirmación Cyber-Dark */}
      {confirmState?.open && (
        <div
          className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => handleResolveConfirm(false)}
        >
          <div
            className="w-full max-w-md bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 space-y-4 shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div
                className={`p-2 rounded-xl border shrink-0 ${
                  confirmState.variant === 'danger'
                    ? 'bg-rose-500/15 border-rose-500/35 text-rose-400'
                    : 'bg-[#00E5FF]/15 border-[#00E5FF]/35 text-[#00E5FF]'
                }`}
              >
                <AlertTriangle size={18} />
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="text-sm font-extrabold text-white">
                  {confirmState.title || 'Confirmar acción'}
                </h4>
                <p className="text-[#94A3B8] leading-relaxed whitespace-pre-line">
                  {confirmState.message}
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-[#1E293B]">
              <button
                type="button"
                onClick={() => handleResolveConfirm(false)}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#131926] border border-[#1E293B] text-slate-300 hover:text-white font-bold cursor-pointer"
              >
                {confirmState.cancelLabel || 'Cancelar'}
              </button>
              <button
                type="button"
                onClick={() => handleResolveConfirm(true)}
                className={`w-full sm:w-auto px-4 py-2 rounded-xl font-extrabold cursor-pointer transition ${
                  confirmState.variant === 'danger'
                    ? 'bg-rose-500 hover:brightness-110 text-white'
                    : 'bg-[#00E5FF] hover:brightness-110 text-[#080B11]'
                }`}
              >
                {confirmState.confirmLabel || 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
};
