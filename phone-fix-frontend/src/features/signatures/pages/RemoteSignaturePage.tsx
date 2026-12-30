import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation } from '@apollo/client/react';
import {
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  FileText,
  ShieldCheck,
  Clock,
  X
} from 'lucide-react';
import {
  GET_SIGNATURE_REQUEST_BY_TOKEN,
  SUBMIT_REMOTE_CLIENT_SIGNATURE
} from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';
import { normalizeMediaUrl } from '../../../utils/network';
import { SignaturePadCanvas } from '../components/SignaturePadCanvas';
import logoPhoneFixIcon from '../../../assets/logo_phonefix_icon.png';

/**
 * Pantalla pública (sin login) de Firma Digital Remota vía QR (/firma/:token).
 * Diseñada para celular/tablet del cliente o del mostrador.
 */
export const RemoteSignaturePage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [signedResult, setSignedResult] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(10);
  const [countdownPaused, setCountdownPaused] = useState<boolean>(false);
  const [closeAttempted, setCloseAttempted] = useState<boolean>(false);

  const attemptCloseTab = useCallback(() => {
    setCloseAttempted(true);
    try {
      window.close();
    } catch {
      // ignorar
    }
    try {
      window.open('', '_self');
      window.close();
    } catch {
      // ignorar
    }
  }, []);

  // Cuenta regresiva de 10 segundos tras confirmar firma para dar tiempo a ver/descargar el recibo
  useEffect(() => {
    if (!signedResult?.isSigned || countdownPaused || closeAttempted) return;
    if (countdown <= 0) {
      attemptCloseTab();
      return;
    }
    const timer = setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [signedResult?.isSigned, countdown, countdownPaused, closeAttempted, attemptCloseTab]);

  const { data, loading, error } = useQuery<any>(GET_SIGNATURE_REQUEST_BY_TOKEN, {
    variables: { token: token || '' },
    skip: !token,
    fetchPolicy: 'network-only',
  });

  const [submitSignature, { loading: submitting }] = useMutation<any>(SUBMIT_REMOTE_CLIENT_SIGNATURE);

  const req = signedResult || data?.signatureRequestByToken;

  const handleConfirm = async (dataUrl: string) => {
    if (!token) return;
    setErrorMsg(null);
    try {
      const res = await submitSignature({
        variables: { token, imageBase64: dataUrl },
      });
      setSignedResult({
        ...(data?.signatureRequestByToken || {}),
        ...(res.data?.submitRemoteClientSignature || {}),
        isSigned: true,
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo registrar la firma. Intenta nuevamente.');
    }
  };

  return (
    <div className="min-h-dvh bg-[#080B11] text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#0D121F] border border-[#1E293B] rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5">
        {/* Cabecera PhoneFix */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#1E293B]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF]/30 p-1.5 flex items-center justify-center">
              <img src={logoPhoneFixIcon} alt="PhoneFix" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-wider">
                PHONE<span className="text-[#00E5FF]">FIX</span>
              </h1>
              <p className="text-[10px] text-[#94A3B8]">Conformidad y Firma Digital</p>
            </div>
          </div>
          {req?.ticketNumber && (
            <span className="font-mono text-xs font-extrabold text-[#00E5FF] bg-[#00E5FF]/10 border border-[#00E5FF]/25 px-2.5 py-1 rounded-lg">
              #{req.ticketNumber}
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-[#94A3B8] flex flex-col items-center gap-2">
            <RefreshCw size={22} className="animate-spin text-[#00E5FF]" />
            <span>Cargando datos de tu orden...</span>
          </div>
        ) : error || !req ? (
          <div className="py-10 text-center space-y-2">
            <AlertTriangle size={30} className="text-amber-400 mx-auto" />
            <h2 className="font-bold text-white text-sm">Enlace de firma no disponible</h2>
            <p className="text-xs text-[#94A3B8]">
              El enlace expiró o no corresponde a una orden activa. Solicita un nuevo código QR en mostrador.
            </p>
          </div>
        ) : signedResult?.isSigned ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 size={32} />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-white">¡Firma Registrada con Éxito!</h2>
              <p className="text-xs text-[#94A3B8]">
                Tu firma quedó incrustada en el Recibo de la Orden <strong className="text-[#00E5FF]">#{req.ticketNumber}</strong>.
              </p>
            </div>

            {req.invoicePdfUrl && (
              <a
                href={normalizeMediaUrl(req.invoicePdfUrl)}
                target="_blank"
                rel="noreferrer"
                onClick={() => setCountdownPaused(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00E5FF] text-[#080B11] font-extrabold text-xs shadow-lg"
              >
                <FileText size={15} /> Ver / Descargar mi Recibo PDF
              </a>
            )}

            <div className="pt-3 border-t border-[#1E293B] space-y-2">
              {closeAttempted ? (
                <p className="text-xs text-emerald-300 font-semibold">
                  Sesión de firma finalizada. Ya puedes cerrar esta pestaña.
                </p>
              ) : countdownPaused ? (
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <span className="text-[11px] text-[#94A3B8]">Cierre automático pausado.</span>
                  <button
                    type="button"
                    onClick={attemptCloseTab}
                    className="px-3 py-1.5 rounded-lg bg-[#131926] border border-[#1E293B] text-slate-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X size={12} /> Cerrar pestaña
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-[#94A3B8] flex items-center justify-center gap-1.5">
                    <Clock size={12} className="text-[#00E5FF]" />
                    <span>
                      Cerrando esta pestaña automáticamente en <strong className="text-white font-mono">{countdown}s</strong>...
                    </span>
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCountdownPaused(true)}
                      className="px-3 py-1 rounded-lg bg-[#131926] border border-[#1E293B] text-slate-300 hover:text-white font-bold text-[11px] cursor-pointer"
                    >
                      Quedarme aquí
                    </button>
                    <button
                      type="button"
                      onClick={attemptCloseTab}
                      className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold text-[11px] cursor-pointer"
                    >
                      Cerrar ahora
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Resumen de conformidad */}
            <div className="p-3.5 rounded-2xl bg-[#080B11] border border-[#1E293B] space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8]">Cliente:</span>
                <strong className="text-white text-right">{req.clientName}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8]">Equipo:</span>
                <strong className="text-white text-right">{req.deviceLabel}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8]">Servicio:</span>
                <span className="text-slate-200 text-right line-clamp-2">{req.workSummary}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#1E293B]">
                <div>
                  <span className="block text-[10px] text-[#64748B] uppercase font-bold">Total Servicio</span>
                  <strong className="font-mono text-sm text-[#00E5FF]">{formatMoney(req.estimatedTotal)}</strong>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] text-[#64748B] uppercase font-bold">Garantía</span>
                  <strong className="text-emerald-400 flex items-center justify-end gap-1">
                    <ShieldCheck size={12} /> {req.warrantyDisplay}
                  </strong>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[#94A3B8] leading-relaxed">
              Declaro recibir mi dispositivo conforme y en óptimas condiciones, aceptando las condiciones de garantía detalladas en el recibo.
            </p>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs">
                {errorMsg}
              </div>
            )}

            <SignaturePadCanvas
              height={210}
              saving={submitting}
              confirmLabel="Confirmar mi Firma"
              hint="Firma aquí con tu dedo o lápiz"
              onConfirm={handleConfirm}
            />
          </div>
        )}
      </div>
    </div>
  );
};
