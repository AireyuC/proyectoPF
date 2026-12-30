import React, { useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { Image as ImageIcon, Check, RefreshCw, MessageCircle, ChevronDown } from 'lucide-react';
import { RENDER_RECEIPT_IMAGE } from '../../../api/graphql';
import { useNotification } from '../../../components/common/NotificationProvider';

interface ReceiptImageActionsProps {
  order: any;
}

const cleanBoliviaPhone = (raw?: string | null): string => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('591') ? digits : `591${digits}`;
};

/**
 * Convierte el Recibo PDF en imagen PNG al vuelo (sin guardar nada extra en servidor)
 * y permite:
 *  - Copiar imagen al portapapeles + abrir WhatsApp con texto redactado (0 URLs expuestas)
 *  - En móvil (Android/iOS): compartir directamente la foto + texto vía Web Share API
 *  - Copiar solo la imagen (o descargarla si el navegador está en HTTP sin ClipboardItem)
 */
export const ReceiptImageActions: React.FC<ReceiptImageActionsProps> = ({ order }) => {
  const { notify } = useNotification();
  const [renderImage, { loading }] = useMutation<any>(RENDER_RECEIPT_IMAGE);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showPhonePicker, setShowPhonePicker] = useState(false);

  const hasTwoPhones =
    Boolean(order.clientPhone?.trim()) &&
    Boolean(order.clientPhoneReference?.trim()) &&
    order.clientPhone.replace(/\D/g, '') !== order.clientPhoneReference.replace(/\D/g, '');

  const buildConfidentialMessage = () => {
    const dev = `${order.device?.brand || ''} ${order.device?.model || ''}`.trim();
    return `Hola ${order.clientName || 'cliente'}, gracias por confiar en PhoneFix. Te enviamos el recibo digital de tu ${dev || 'dispositivo'} (Orden #${order.ticketNumber}).`;
  };

  const fetchReceiptPngBlob = async (): Promise<Blob> => {
    const res = await renderImage({
      variables: { ticketNumber: order.ticketNumber },
    });
    const dataUrl: string | undefined = res.data?.renderReceiptImage;
    if (!dataUrl) {
      throw new Error('No se pudo generar la imagen del recibo.');
    }
    const fetchRes = await fetch(dataUrl);
    return fetchRes.blob();
  };

  const downloadBlobFallback = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Recibo-${order.ticketNumber}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const copyPngToClipboard = async (blob: Blob): Promise<boolean> => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof window.ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
        return true;
      }
    } catch {
      // Fallback si el navegador está en HTTP sin HTTPS/localhost
    }
    return false;
  };

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 4500);
  };

  const handleSendPhotoWhatsApp = async (targetPhone?: string) => {
    setShowPhonePicker(false);
    const message = buildConfidentialMessage();
    try {
      const blob = await fetchReceiptPngBlob();
      const file = new File([blob], `Recibo-${order.ticketNumber}.png`, { type: 'image/png' });

      // En dispositivos móviles con soporte Web Share Files: compartir foto + texto directo a WhatsApp
      const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isMobile && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `Recibo PhoneFix #${order.ticketNumber}`,
            text: message,
          });
          flashStatus('✓ Recibo compartido como foto');
          return;
        } catch (shareErr: any) {
          if (shareErr?.name === 'AbortError') return;
        }
      }

      // En PC (o fallback): copiar imagen al portapapeles y abrir WhatsApp ya con el texto (0 URLs)
      const copied = await copyPngToClipboard(blob);
      if (!copied) {
        downloadBlobFallback(blob);
      }

      const phone = cleanBoliviaPhone(targetPhone || order.clientPhone || order.clientPhoneReference);
      const waUrl = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');

      flashStatus(
        copied
          ? '✓ Foto copiada + WhatsApp abierto con texto → solo presiona Ctrl+V y Enter'
          : '✓ Foto descargada + WhatsApp abierto → adjunta la imagen al chat'
      );
    } catch (err: any) {
      notify(err.message || 'No se pudo preparar la foto del recibo.', 'error');
    }
  };

  return (
    <div className="relative inline-flex items-center gap-1.5 flex-wrap">
      <div className="relative">
        <button
          type="button"
          disabled={loading}
          onClick={() => {
            if (hasTwoPhones) {
              setShowPhonePicker((prev) => !prev);
            } else {
              handleSendPhotoWhatsApp(order.clientPhone || order.clientPhoneReference);
            }
          }}
          className="px-3 py-1.5 rounded-xl bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/35 text-[#10B981] font-bold text-[11px] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          title="Copia la foto actualizada del recibo y abre WhatsApp con el texto (sin enviar URLs)"
        >
          {loading ? <RefreshCw size={12} className="animate-spin" /> : <ImageIcon size={13} />}
          <span>Enviar Recibo (WhatsApp)</span>
          {hasTwoPhones && <ChevronDown size={12} />}
        </button>

        {showPhonePicker && hasTwoPhones && (
          <div className="absolute right-0 top-[calc(100%+6px)] z-40 w-56 bg-[#0D121F] border border-[#1E293B] rounded-xl shadow-2xl p-1.5 space-y-1 text-xs">
            <button
              type="button"
              onClick={() => handleSendPhotoWhatsApp(order.clientPhone)}
              className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-emerald-500/15 text-slate-200 flex items-center gap-2 cursor-pointer"
            >
              <MessageCircle size={13} className="text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="font-bold text-[11px]">WhatsApp Principal</div>
                <div className="font-mono text-[10px] text-slate-400">{order.clientPhone}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleSendPhotoWhatsApp(order.clientPhoneReference)}
              className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-cyan-500/15 text-slate-200 flex items-center gap-2 cursor-pointer"
            >
              <MessageCircle size={13} className="text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <div className="font-bold text-[11px]">WhatsApp Referencia</div>
                <div className="font-mono text-[10px] text-slate-400">{order.clientPhoneReference}</div>
              </div>
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <span className="w-full sm:w-auto text-[10px] font-bold text-emerald-300 flex items-center gap-1">
          <Check size={11} className="shrink-0" /> {statusMsg}
        </span>
      )}
    </div>
  );
};
