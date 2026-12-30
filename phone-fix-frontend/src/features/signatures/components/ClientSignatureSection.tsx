import React, { useState, useEffect, useRef } from 'react';
import { useMutation } from '@apollo/client/react';
import { QRCodeSVG } from 'qrcode.react';
import {
  PenTool,
  QrCode,
  CheckCircle2,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  X,
  Wifi,
  Edit3
} from 'lucide-react';
import {
  CREATE_ORDER_SIGNATURE_TOKEN,
  SAVE_ORDER_CLIENT_SIGNATURE,
  CLEAR_ORDER_CLIENT_SIGNATURE
} from '../../../api/graphql';
import {
  normalizeMediaUrl,
  isLocalNetworkHost,
  buildMobileReachableUrl
} from '../../../utils/network';
import { SignaturePadCanvas } from './SignaturePadCanvas';
import { useNotification } from '../../../components/common/NotificationProvider';

interface ClientSignatureSectionProps {
  order: any;
  onSigned?: () => void;
}

/**
 * Módulo de Firma Digital del Cliente para la etapa "3. Entrega y Cobro".
 * Enfocado en 2 modalidades limpias:
 *  1) Firmar aquí (mouse / dedo / lápiz)
 *  2) Otro dispositivo (QR alcanzable tanto en producción HTTPS como en Wi-Fi local LAN)
 * Incluye eliminación física de la firma anterior y rotación de QR para cambiar de dispositivo.
 */
export const ClientSignatureSection: React.FC<ClientSignatureSectionProps> = ({
  order,
  onSigned,
}) => {
  const { confirm, notify } = useNotification();
  const [mode, setMode] = useState<'IDLE' | 'LOCAL' | 'QR'>('IDLE');
  const [token, setToken] = useState<string>(order.signatureToken || '');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgVersion, setImgVersion] = useState(Date.now());

  // Gestión de IP LAN en modo local (comparte clave con el QR de fotos de recepción)
  const [detectedLanIp, setDetectedLanIp] = useState<string>('');
  const [customLanIp, setCustomLanIp] = useState<string>(() =>
    typeof window !== 'undefined' ? localStorage.getItem('phonefix_mobile_lan_ip') || '' : ''
  );
  const [isEditingIp, setIsEditingIp] = useState(false);
  const [ipInputVal, setIpInputVal] = useState('');

  // Guardamos el timestamp previo al abrir QR para detectar solo una firma NUEVA
  const signedAtBeforeQrRef = useRef<string | null>(null);

  const [createTokenMutation, { loading: creatingToken }] = useMutation<any>(CREATE_ORDER_SIGNATURE_TOKEN);
  const [saveClientSigMutation, { loading: savingLocal }] = useMutation<any>(SAVE_ORDER_CLIENT_SIGNATURE);
  const [clearClientSigMutation, { loading: clearingSig }] = useMutation<any>(CLEAR_ORDER_CLIENT_SIGNATURE);

  const isSigned = Boolean(order.clientSignatureUrl);
  const isLocal = isLocalNetworkHost();

  useEffect(() => {
    if (!isLocal) return;
    const hostname = window.location.hostname;
    if (hostname && hostname !== 'localhost' && hostname !== '127.0.0.1') {
      setDetectedLanIp(hostname);
    }
    fetch('/network-config.json')
      .then((res) => res.json())
      .then((cfg) => {
        if (cfg?.lanIp) {
          setDetectedLanIp((prev) => prev || cfg.lanIp);
        }
      })
      .catch(() => {
        setDetectedLanIp((prev) => prev || '192.168.0.117');
      });
  }, [isLocal]);

  // Polling suave cada 3s mientras espera firma desde otro dispositivo (QR)
  useEffect(() => {
    if (mode !== 'QR') return;
    const interval = setInterval(() => {
      onSigned?.();
    }, 3000);
    return () => clearInterval(interval);
  }, [mode, onSigned]);

  // Al detectar una firma nueva desde otro dispositivo, cerrar QR automáticamente
  useEffect(() => {
    if (
      mode === 'QR' &&
      order.clientSignatureUrl &&
      order.clientSignedAt &&
      order.clientSignedAt !== signedAtBeforeQrRef.current
    ) {
      setImgVersion(Date.now());
      setMode('IDLE');
    }
  }, [order.clientSignatureUrl, order.clientSignedAt, mode]);

  const effectiveLanIp = customLanIp || detectedLanIp || '192.168.0.117';
  const remoteUrl = token ? buildMobileReachableUrl(`/firma/${token}`, effectiveLanIp) : '';

  const handleOpenQr = async (forceNew: boolean = false) => {
    setErrorMsg(null);
    signedAtBeforeQrRef.current = order.clientSignedAt || null;
    try {
      const res = await createTokenMutation({
        variables: { ticketNumber: order.ticketNumber, forceNew },
      });
      const nextToken = res.data?.createOrderSignatureToken?.token;
      if (nextToken) {
        setToken(nextToken);
        setMode('QR');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo generar el enlace QR de firma.');
    }
  };

  const handleSaveLocal = async (dataUrl: string) => {
    setErrorMsg(null);
    try {
      await saveClientSigMutation({
        variables: {
          ticketNumber: order.ticketNumber,
          imageBase64: dataUrl,
        },
      });
      setImgVersion(Date.now());
      setMode('IDLE');
      onSigned?.();
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo guardar la firma del cliente.');
    }
  };

  const handleClearSignature = async () => {
    const ok = await confirm({
      title: 'Quitar firma del cliente',
      message: '¿Quitar la firma actual del cliente para volver a firmar? Se eliminará del Recibo PDF y se invalidará el QR anterior.',
      confirmLabel: 'Sí, quitar firma',
      variant: 'danger',
    });
    if (!ok) return;
    setErrorMsg(null);
    try {
      const res = await clearClientSigMutation({
        variables: { ticketNumber: order.ticketNumber },
      });
      const rotatedToken = res.data?.clearOrderClientSignature?.signatureToken;
      if (rotatedToken) setToken(rotatedToken);
      setMode('IDLE');
      setImgVersion(Date.now());
      notify('Firma del cliente eliminada. Ya puedes firmar nuevamente.', 'info');
      onSigned?.();
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo quitar la firma del cliente.');
    }
  };

  const handleSaveCustomIp = () => {
    const val = ipInputVal.trim();
    if (val) {
      setCustomLanIp(val);
      localStorage.setItem('phonefix_mobile_lan_ip', val);
    } else {
      setCustomLanIp('');
      localStorage.removeItem('phonefix_mobile_lan_ip');
    }
    setIsEditingIp(false);
  };

  const handleCopyLink = () => {
    if (!remoteUrl) return;
    navigator.clipboard?.writeText(remoteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-3.5 rounded-xl bg-[#080B11] border border-[#1E293B] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PenTool size={14} className={isSigned ? 'text-emerald-400' : 'text-[#00E5FF]'} />
          <span className="font-bold text-white text-xs">
            Firma Digital del Cliente (Recibo PDF)
          </span>
          {isSigned ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 flex items-center gap-1">
              <CheckCircle2 size={11} /> Firmado
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
              Pendiente
            </span>
          )}
        </div>

        {mode === 'IDLE' && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {!isSigned ? (
              <>
                <button
                  type="button"
                  onClick={() => setMode('LOCAL')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#00E5FF]/15 hover:bg-[#00E5FF]/25 border border-[#00E5FF]/35 text-[#00E5FF] font-bold text-[11px] flex items-center gap-1 cursor-pointer transition"
                >
                  <PenTool size={12} /> Firmar aquí
                </button>
                <button
                  type="button"
                  disabled={creatingToken}
                  onClick={() => handleOpenQr(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-slate-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
                >
                  <QrCode size={12} className="text-purple-400" /> Otro dispositivo (QR)
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={clearingSig}
                onClick={handleClearSignature}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/35 text-rose-300 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
                title="Elimina la firma actual para volver a firmar aquí o en otro dispositivo"
              >
                <Trash2 size={12} /> {clearingSig ? 'Quitando...' : 'Quitar firma'}
              </button>
            )}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[11px]">
          {errorMsg}
        </div>
      )}

      {/* Vista previa cuando ya está firmado */}
      {isSigned && mode === 'IDLE' && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-xl bg-[#0D121F] border border-emerald-500/25">
          <div className="flex items-center gap-3">
            <div className="w-32 h-11 rounded-lg bg-white p-1 flex items-center justify-center shrink-0">
              <img
                src={`${normalizeMediaUrl(order.clientSignatureUrl)}?v=${imgVersion}`}
                alt="Firma del Cliente"
                className="max-w-full max-h-full object-contain"
              />
            </div>
            <div className="text-[11px]">
              <div className="text-emerald-300 font-bold">Firma incrustada en el Recibo PDF</div>
              {order.clientSignedAt && (
                <div className="text-[#64748B] font-mono text-[10px]">
                  {new Date(order.clientSignedAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                </div>
              )}
            </div>
          </div>
          <span className="text-[10px] text-[#64748B]">
            Para cambiar de dispositivo o repetir, usa <strong>Quitar firma</strong>.
          </span>
        </div>
      )}

      {/* Modo 1: Firma directa en esta pantalla */}
      {mode === 'LOCAL' && (
        <SignaturePadCanvas
          height={165}
          saving={savingLocal}
          confirmLabel="Confirmar Firma y Actualizar PDF"
          hint={`Firma de conformidad de ${order.clientName || 'cliente'}`}
          onConfirm={handleSaveLocal}
          onCancel={() => setMode('IDLE')}
        />
      )}

      {/* Modo 2: QR para firmar en otro celular / tablet */}
      {mode === 'QR' && remoteUrl && (
        <div className="p-3.5 rounded-xl bg-[#0D121F] border border-purple-500/35 flex flex-col sm:flex-row items-center gap-4">
          <div className="p-2.5 bg-white rounded-xl shrink-0">
            <QRCodeSVG value={remoteUrl} size={136} level="M" />
          </div>
          <div className="flex-1 space-y-2 text-center sm:text-left min-w-0 w-full">
            <div className="text-xs font-extrabold text-purple-300 flex items-center justify-center sm:justify-start gap-1.5">
              <RefreshCw size={13} className="animate-spin" />
              Esperando firma del cliente desde el otro dispositivo...
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              Escanea el QR con el teléfono/tablet (no pide login). En cuanto firme, el Recibo PDF se actualizará automáticamente.
            </p>

            {/* Indicador de URL / Red LAN (local) o Dominio Seguro (producción) */}
            <div className="px-2.5 py-1.5 rounded-lg bg-[#080B11] border border-[#1E293B] text-[10px] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                <Wifi size={11} className="text-[#00E5FF] shrink-0" />
                <span className="font-mono text-cyan-300 truncate" title={remoteUrl}>
                  {remoteUrl}
                </span>
              </div>
              {isLocal && !isEditingIp && (
                <button
                  type="button"
                  onClick={() => {
                    setIpInputVal(effectiveLanIp);
                    setIsEditingIp(true);
                  }}
                  className="text-amber-300 hover:underline font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Edit3 size={10} /> Cambiar IP
                </button>
              )}
            </div>

            {isLocal && isEditingIp && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={ipInputVal}
                  onChange={(e) => setIpInputVal(e.target.value)}
                  placeholder="Ej. 192.168.0.117"
                  className="flex-1 px-2.5 py-1.5 bg-[#080B11] border border-[#00E5FF]/50 rounded-lg text-white font-mono text-[11px] outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomIp}
                  className="px-2.5 py-1.5 rounded-lg bg-[#00E5FF] text-[#080B11] font-extrabold text-[11px] cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            )}

            <div className="flex items-center justify-center sm:justify-start gap-2 pt-1 flex-wrap">
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-1.5 rounded-lg bg-[#131926] border border-[#1E293B] text-slate-200 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                {copied ? 'Enlace copiado' : 'Copiar enlace'}
              </button>
              <button
                type="button"
                disabled={creatingToken}
                onClick={() => handleOpenQr(true)}
                className="px-3 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/35 text-purple-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                title="Invalida el enlace del teléfono anterior y genera un QR nuevo"
              >
                <RefreshCw size={11} /> Nuevo QR (otro tel.)
              </button>
              <button
                type="button"
                onClick={() => setMode('IDLE')}
                className="px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <X size={12} /> Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
