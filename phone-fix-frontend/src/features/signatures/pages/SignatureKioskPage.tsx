import React, { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import {
  CheckCircle2,
  PenTool,
  ShieldCheck,
  Wifi
} from 'lucide-react';
import {
  GET_ACTIVE_KIOSK_SIGNATURE_REQUEST,
  SUBMIT_REMOTE_CLIENT_SIGNATURE
} from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';
import { SignaturePadCanvas } from '../components/SignaturePadCanvas';
import logoPhoneFixIcon from '../../../assets/logo_phonefix_icon.png';

/**
 * Pantalla Dedicada de Firma en Mostrador (/firma-mostrador).
 * Ideal para dejar abierta permanentemente en una tablet con lápiz (S-Pen / Apple Pencil / capacitivo)
 * o segundo monitor táctil en el mostrador. No requiere escanear QR cada vez.
 */
export const SignatureKioskPage: React.FC = () => {
  const [justSignedTicket, setJustSignedTicket] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data, refetch } = useQuery<any>(GET_ACTIVE_KIOSK_SIGNATURE_REQUEST, {
    pollInterval: 3000,
    fetchPolicy: 'network-only',
  });

  const [submitSignature, { loading: submitting }] = useMutation<any>(SUBMIT_REMOTE_CLIENT_SIGNATURE);

  const activeReq = data?.activeKioskSignatureRequest;

  // Volver automáticamente a pantalla de espera 4 segundos después de firmar
  useEffect(() => {
    if (!justSignedTicket) return;
    const t = setTimeout(() => {
      setJustSignedTicket(null);
      refetch();
    }, 4000);
    return () => clearTimeout(t);
  }, [justSignedTicket, refetch]);

  const handleConfirm = async (dataUrl: string) => {
    if (!activeReq?.token) return;
    setErrorMsg(null);
    try {
      await submitSignature({
        variables: {
          token: activeReq.token,
          imageBase64: dataUrl,
        },
      });
      setJustSignedTicket(activeReq.ticketNumber);
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo guardar la firma. Intenta de nuevo.');
    }
  };

  return (
    <div className="min-h-dvh bg-[#080B11] text-white flex flex-col items-center justify-center p-4 sm:p-6 select-none">
      {justSignedTicket ? (
        <div className="w-full max-w-md bg-[#0D121F] border border-emerald-500/40 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 size={36} />
          </div>
          <h1 className="text-2xl font-extrabold text-white">¡Gracias por tu firma!</h1>
          <p className="text-sm text-[#94A3B8]">
            Orden <strong className="text-[#00E5FF] font-mono">#{justSignedTicket}</strong> firmada correctamente. Tu recibo ya está listo.
          </p>
        </div>
      ) : !activeReq ? (
        <div className="w-full max-w-md bg-[#0D121F] border border-[#1E293B] rounded-3xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-[#00E5FF]/15 to-[#00E5FF]/5 border border-[#00E5FF]/35 p-3 flex items-center justify-center mx-auto glow-cyan-subtle">
            <img src={logoPhoneFixIcon} alt="PhoneFix" className="w-full h-full object-contain" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold tracking-wider">
              PHONE<span className="text-[#00E5FF]">FIX</span>
            </h1>
            <p className="text-xs uppercase tracking-widest text-[#64748B] font-bold">
              Terminal de Firma Digital
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#131926] border border-[#1E293B] text-xs text-slate-300">
            <Wifi size={14} className="text-emerald-400 animate-pulse" />
            <span>Esperando orden desde mostrador...</span>
          </div>
          <p className="text-[11px] text-[#64748B]">
            En el sistema principal abre <strong>Entrega y Cobro</strong> y toca <strong>"Pantalla Mostrador"</strong>.
          </p>
        </div>
      ) : (
        <div className="w-full max-w-2xl bg-[#0D121F] border border-[#00E5FF]/35 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5">
          <div className="flex items-center justify-between pb-3.5 border-b border-[#1E293B]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF]/30 p-1.5 flex items-center justify-center">
                <img src={logoPhoneFixIcon} alt="PhoneFix" className="w-full h-full object-contain" />
              </div>
              <div>
                <h1 className="text-base font-extrabold text-white flex items-center gap-2">
                  <PenTool size={15} className="text-[#00E5FF]" />
                  Firma de Conformidad de Entrega
                </h1>
                <p className="text-xs text-[#94A3B8]">
                  Cliente: <strong className="text-white">{activeReq.clientName}</strong>
                </p>
              </div>
            </div>
            <span className="font-mono text-sm font-extrabold text-[#00E5FF] bg-[#00E5FF]/10 border border-[#00E5FF]/30 px-3 py-1.5 rounded-xl">
              #{activeReq.ticketNumber}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#080B11] border border-[#1E293B] text-xs">
            <div>
              <span className="block text-[10px] uppercase font-bold text-[#64748B]">Dispositivo</span>
              <strong className="text-white text-sm">{activeReq.deviceLabel}</strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase font-bold text-[#64748B]">Total Servicio</span>
              <strong className="font-mono text-base text-[#00E5FF]">{formatMoney(activeReq.estimatedTotal)}</strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase font-bold text-[#64748B]">Garantía</span>
              <strong className="text-emerald-400 flex items-center gap-1 text-sm">
                <ShieldCheck size={14} /> {activeReq.warrantyDisplay}
              </strong>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs">
              {errorMsg}
            </div>
          )}

          <SignaturePadCanvas
            height={240}
            saving={submitting}
            confirmLabel="Confirmar mi Firma"
            hint="Firma aquí con el lápiz o con tu dedo"
            onConfirm={handleConfirm}
          />
        </div>
      )}
    </div>
  );
};
