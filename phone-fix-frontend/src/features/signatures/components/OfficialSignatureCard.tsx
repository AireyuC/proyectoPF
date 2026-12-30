import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import {
  PenTool,
  Upload,
  CheckCircle2,
  Edit3,
  Trash2
} from 'lucide-react';
import {
  GET_OFFICIAL_WORKSHOP_SIGNATURE,
  SAVE_OFFICIAL_WORKSHOP_SIGNATURE,
  DELETE_OFFICIAL_WORKSHOP_SIGNATURE
} from '../../../api/graphql';
import { normalizeMediaUrl } from '../../../utils/network';
import { SignaturePadCanvas } from './SignaturePadCanvas';
import { useNotification } from '../../../components/common/NotificationProvider';

/**
 * Tarjeta de configuración de la Firma Oficial Única del Taller (Admin/Técnico).
 * Se estampa automáticamente en todos los Recibos PDF generados.
 */
export const OfficialSignatureCard: React.FC = () => {
  const { confirm } = useNotification();
  const { data, refetch } = useQuery<any>(GET_OFFICIAL_WORKSHOP_SIGNATURE, {
    fetchPolicy: 'cache-and-network',
  });
  const [saveSignature, { loading: saving }] = useMutation<any>(SAVE_OFFICIAL_WORKSHOP_SIGNATURE);
  const [deleteSignature, { loading: deleting }] = useMutation<any>(DELETE_OFFICIAL_WORKSHOP_SIGNATURE);

  const official = data?.officialWorkshopSignature;
  const [isEditing, setIsEditing] = useState(false);
  const [signerName, setSignerName] = useState('Firma del Técnico');
  const [imgVersion, setImgVersion] = useState(Date.now());
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (official?.signerName) {
      setSignerName(official.signerName);
    }
  }, [official?.signerName]);

  const handleSaveDataUrl = async (dataUrl: string) => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await saveSignature({
        variables: {
          imageBase64: dataUrl,
          signerName: signerName.trim() || 'Firma del Técnico',
        },
      });
      await refetch();
      setImgVersion(Date.now());
      setIsEditing(false);
      setFeedback('Firma oficial guardada. Se aplicará automáticamente a todos los recibos PDF.');
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo guardar la firma oficial.');
    }
  };

  const handleDeleteOfficial = async () => {
    const ok = await confirm({
      title: 'Quitar firma oficial',
      message: '¿Quitar la firma oficial guardada? Los nuevos recibos saldrán con línea en blanco para firmar en papel.',
      confirmLabel: 'Sí, quitar firma',
      variant: 'danger',
    });
    if (!ok) return;
    setErrorMsg(null);
    setFeedback(null);
    try {
      await deleteSignature();
      await refetch();
      setImgVersion(Date.now());
      setFeedback('Firma oficial eliminada.');
      setTimeout(() => setFeedback(null), 3500);
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo eliminar la firma oficial.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleSaveDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const previewUrl = official?.signatureUrl
    ? `${normalizeMediaUrl(official.signatureUrl)}?v=${imgVersion}`
    : null;

  return (
    <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#1E293B]">
        <div>
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <PenTool size={16} className="text-[#00E5FF]" />
            <span>Firma Oficial del Taller (Recibos PDF)</span>
            {official?.hasSignature && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Activa
              </span>
            )}
          </h3>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">
            Una sola firma oficial que se estampa automáticamente en todos los recibos digitales e impresos.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={14} className="shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="hidden"
        onChange={handleFileUpload}
      />

      {!isEditing ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-44 h-16 rounded-xl bg-white border border-[#334155] flex items-center justify-center p-2 shrink-0 overflow-hidden">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Firma Oficial PhoneFix"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <span className="text-[11px] text-slate-400 font-medium text-center">
                  Sin firma configurada
                </span>
              )}
            </div>
            <div className="text-xs space-y-0.5">
              <div className="text-[#94A3B8] text-[10px] uppercase font-bold">Etiqueta bajo la firma</div>
              <div className="text-white font-bold">{official?.signerName || 'Firma del Técnico'}</div>
              {official?.updatedAt && (
                <div className="text-[10px] text-[#64748B] font-mono">
                  Actualizada: {new Date(official.updatedAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="px-3.5 py-2 rounded-xl bg-[#00E5FF] hover:brightness-110 text-[#080B11] font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 size={13} />
              {official?.hasSignature ? 'Cambiar / Dibujar Firma' : 'Dibujar Firma Oficial'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Upload size={13} className="text-[#00E5FF]" />
              Subir Imagen
            </button>
            {official?.hasSignature && (
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteOfficial}
                className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/35 text-rose-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={13} />
                {deleting ? 'Quitando...' : 'Quitar'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[#94A3B8] font-semibold mb-1">
                Texto debajo de la firma en el recibo
              </label>
              <input
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Ej. Firma del Técnico / PhoneFix"
                className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white outline-none"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => fileInputRef.current?.click()}
                className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload size={13} className="text-[#00E5FF]" />
                O subir foto de firma en papel blanco
              </button>
            </div>
          </div>

          <SignaturePadCanvas
            height={160}
            saving={saving}
            confirmLabel="Guardar Firma Oficial"
            hint="Dibuja aquí la firma oficial del taller (se convertirá a negro nítido para el PDF)"
            onConfirm={handleSaveDataUrl}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      )}
    </div>
  );
};
