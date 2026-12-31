import React, { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import {
  Database,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  EXPORT_DATABASE_BACKUP,
  GET_CURRENT_CASH_SESSION,
} from '../../../api/graphql';
import { useNotification } from '../../../components/common/NotificationProvider';

interface LastBackupInfo {
  filename: string;
  sizeKb: string;
  generatedAt: string;
}

/**
 * Tarjeta exclusiva del panel Admin para descargar un respaldo lógico completo
 * de la base de datos (.json.gz) en cualquier momento, incluso con caja abierta.
 */
export const DatabaseBackupCard: React.FC = () => {
  const { notify } = useNotification();
  const [lastBackup, setLastBackup] = useState<LastBackupInfo | null>(null);

  const { data: sessionData } = useQuery<any>(GET_CURRENT_CASH_SESSION, {
    fetchPolicy: 'cache-and-network',
  });

  const [exportBackup, { loading: exporting }] = useMutation<any>(
    EXPORT_DATABASE_BACKUP
  );

  const isCashOpen = sessionData?.currentCashSession?.status === 'ABIERTA';

  const handleDownloadBackup = async () => {
    try {
      const { data } = await exportBackup();
      const payload = data?.exportDatabaseBackup;
      if (!payload?.contentBase64 || !payload?.filename) {
        throw new Error('No se recibió el archivo de respaldo desde el servidor.');
      }

      const binaryStr = window.atob(payload.contentBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i += 1) {
        bytes[i] = binaryStr.charCodeAt(i);
      }

      const blob = new Blob([bytes], { type: 'application/gzip' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = payload.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      const sizeKb = ((payload.sizeBytes || bytes.length) / 1024).toFixed(1);
      setLastBackup({
        filename: payload.filename,
        sizeKb,
        generatedAt: new Date().toLocaleTimeString('es-BO', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });

      notify(
        `Backup descargado: ${payload.filename} (${sizeKb} KB)`,
        'success'
      );
    } catch (err: any) {
      notify(
        err?.message || 'Error al generar el respaldo de la base de datos.',
        'error'
      );
    }
  };

  return (
    <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF]/25 flex items-center justify-center shrink-0">
          <Database className="text-[#00E5FF]" size={20} />
        </div>

        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-extrabold text-white tracking-tight">
              Respaldo Manual de Base de Datos
            </h3>
            {isCashOpen ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <AlertCircle size={12} />
                Caja abierta — respaldo seguro sin interrupción
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 size={12} />
                Caja cerrada — momento ideal
              </span>
            )}
          </div>

          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Descarga una copia comprimida (<code className="text-[#00E5FF]">.json.gz</code>) con clientes, órdenes, inventario, ventas, deudas y caja. Los respaldos automáticos diarios del servidor se sincronizan aparte.
          </p>

          {lastBackup && (
            <p className="text-[11px] text-emerald-400 font-medium">
              Última descarga ({lastBackup.generatedAt}): <span className="font-mono">{lastBackup.filename}</span> · {lastBackup.sizeKb} KB
            </p>
          )}
        </div>
      </div>

      <div className="shrink-0">
        <button
          type="button"
          onClick={handleDownloadBackup}
          disabled={exporting}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 bg-[#00E5FF]/10 hover:bg-[#00E5FF]/20 disabled:opacity-50 text-[#00E5FF] border border-[#00E5FF]/35 font-extrabold rounded-xl text-xs transition-all cursor-pointer"
        >
          {exporting ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              Generando respaldo...
            </>
          ) : (
            <>
              <Download size={15} />
              Descargar Backup Ahora (.json.gz)
            </>
          )}
        </button>
      </div>
    </div>
  );
};
