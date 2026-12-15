import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Lock,
  Maximize2,
  X
} from 'lucide-react';
import { normalizeMediaUrl } from '../../../utils/network';

interface OrderReferenceSidebarProps {
  order: any;
  patternNumbers: number[];
}

const SIDE_LABELS: Record<string, string> = {
  FRONTAL: 'Frontal',
  TRASERA: 'Trasera',
  SUPERIOR: 'Sup.',
  INFERIOR: 'Inf.',
  IZQUIERDO: 'Izq.',
  DERECHO: 'Der.',
};

const SIDE_ORDER = ['FRONTAL', 'TRASERA', 'SUPERIOR', 'INFERIOR', 'IZQUIERDO', 'DERECHO'];

export const OrderReferenceSidebar: React.FC<OrderReferenceSidebarProps> = ({
  order,
  patternNumbers,
}) => {
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; label: string } | null>(null);

  const rawPhotos: any[] = order.photos || order.device?.photos || [];
  const photoBySide = React.useMemo(() => {
    const map: Record<string, any> = {};
    rawPhotos.forEach((p) => {
      if (p?.side) map[p.side] = p;
    });
    return map;
  }, [rawPhotos]);

  const physicalConditions: string[] = Array.isArray(order.device?.physicalCondition)
    ? order.device.physicalCondition
    : [];

  return (
    <aside className="bg-[#080B11] border-b lg:border-b-0 lg:border-r border-[#1E293B] flex flex-col lg:h-full lg:overflow-y-auto">
      {/* Acordeón compacto solo en pantallas pequeñas (< lg) */}
      <button
        type="button"
        onClick={() => setIsMobileExpanded((prev) => !prev)}
        className="lg:hidden flex items-center justify-between px-4 py-3 text-xs font-bold text-slate-300 hover:text-white border-b border-[#1E293B]/60 cursor-pointer"
      >
        <span>Ficha del equipo, clave y fotos ({rawPhotos.length}/6)</span>
        {isMobileExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      <div className={`${isMobileExpanded ? 'block' : 'hidden'} lg:block px-5 py-4 text-xs`}>
        {/* 1. Datos del Equipo y Cliente */}
        <section className="pb-3.5 border-b border-[#1E293B]/60 space-y-1.5">
          {order.isWarrantyClaim && (
            <div className="mb-2.5 p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/35 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300">
                  🛡️ Reingreso Garantía
                </span>
                {order.parentTicketNumber && (
                  <span className="font-mono text-[10px] font-bold text-purple-200">
                    De #{order.parentTicketNumber}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1 pt-0.5">
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                  order.warrantyCheckNoCrack
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                }`}>
                  {order.warrantyCheckNoCrack ? '✓' : '✕'} Sin fisura/rotura
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                  order.warrantyCheckNoImpact
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                }`}>
                  {order.warrantyCheckNoImpact ? '✓' : '✕'} Sin golpes
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                  order.warrantyCheckNoMoisture
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                }`}>
                  {order.warrantyCheckNoMoisture ? '✓' : '✕'} Sin humedad
                </span>
              </div>
            </div>
          )}

          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
            Datos del Equipo
          </span>
          <div className="flex justify-between gap-2">
            <span className="text-[#94A3B8]">Modelo</span>
            <strong className="text-white text-right">
              {order.device?.brand} {order.device?.model}
              {order.device?.color ? ` (${order.device.color})` : ''}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#94A3B8]">IMEI</span>
            <strong className="text-slate-200 font-mono text-right">
              {order.device?.imei || 'No registrado'}
            </strong>
          </div>
          <div className="flex justify-between gap-2 items-center">
            <span className="text-[#94A3B8] flex items-center gap-1">
              <Lock size={11} className="text-amber-400" /> Clave / Patrón
            </span>
            {patternNumbers.length > 0 ? (
              <span className="font-mono font-bold text-[#00E5FF] text-right">
                {patternNumbers.join('→')}
              </span>
            ) : (
              <strong className="text-[#00E5FF] font-mono text-right">
                {order.device?.passcode || 'Sin clave'}
              </strong>
            )}
          </div>

          {/* Mini matriz visual de patrón 3x3 si es patrón */}
          {patternNumbers.length > 0 && (
            <div className="pt-2 flex items-center justify-between gap-3">
              <span className="text-[10px] text-[#64748B]">
                Inicio: <strong className="text-emerald-400">{patternNumbers[0]}</strong> • Fin:{' '}
                <strong className="text-amber-400">{patternNumbers[patternNumbers.length - 1]}</strong>
              </span>
              <div className="grid grid-cols-3 gap-1">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((dot) => {
                  const idx = patternNumbers.indexOf(dot);
                  const active = idx !== -1;
                  return (
                    <span
                      key={dot}
                      className={`w-5 h-5 rounded-full text-[9px] font-mono font-bold flex items-center justify-center border ${
                        idx === 0
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                          : idx === patternNumbers.length - 1 && active
                          ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                          : active
                          ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-300'
                          : 'bg-[#131926] border-[#1E293B] text-[#64748B]'
                      }`}
                    >
                      {active ? idx + 1 : dot}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-between gap-2 pt-1">
            <span className="text-[#94A3B8]">Cliente</span>
            <strong className="text-white text-right">{order.clientName}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#94A3B8]">Celular</span>
            <strong className="text-slate-200 font-mono text-right">{order.clientPhone}</strong>
          </div>
          {order.clientPhoneReference && (
            <div className="flex justify-between gap-2">
              <span className="text-[#94A3B8]">Referencia</span>
              <strong className="text-cyan-300 font-mono text-right">{order.clientPhoneReference}</strong>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-[#94A3B8]">Ingreso</span>
            <span className="text-slate-300 font-mono text-[11px]">
              {order.createdAt
                ? new Date(order.createdAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })
                : '—'}
            </span>
          </div>
        </section>

        {/* 2. Recepción y Estado Físico */}
        <section className="py-3.5 border-b border-[#1E293B]/60 space-y-2">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Falla Declarada y Estado Físico
          </span>
          <p className="text-slate-100 leading-relaxed whitespace-pre-wrap">
            {order.issueDescription || 'Sin detalle de falla'}
          </p>
          {physicalConditions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {physicalConditions.map((cond) => (
                <span
                  key={cond}
                  className="px-2 py-0.5 rounded-md bg-[#131926] border border-[#1E293B] text-[10px] text-slate-300 font-medium"
                >
                  {cond}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* 3. Fotos de Ingreso (6 lados — MinIO reales) */}
        <section className="py-3.5 border-b border-[#1E293B]/60 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Fotos de Ingreso
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              {rawPhotos.length}/6
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {SIDE_ORDER.map((side) => {
              const photo = photoBySide[side];
              const url = photo?.publicUrl ? normalizeMediaUrl(photo.publicUrl) : null;
              return (
                <button
                  key={side}
                  type="button"
                  disabled={!url}
                  onClick={() => url && setLightboxPhoto({ url, label: SIDE_LABELS[side] || side })}
                  className={`relative aspect-[4/3] rounded-lg overflow-hidden border flex flex-col items-center justify-center transition ${
                    url
                      ? 'border-[#1E293B] hover:border-[#00E5FF] cursor-pointer group bg-black/40'
                      : 'border-[#1E293B]/60 bg-[#0D121F] text-[#64748B] cursor-default opacity-60'
                  }`}
                  title={url ? `Ver foto ${SIDE_LABELS[side]}` : `Sin foto ${SIDE_LABELS[side]}`}
                >
                  {url ? (
                    <>
                      <img src={url} alt={side} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                        <Maximize2 size={14} className="text-white" />
                      </div>
                      <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-slate-200 py-0.5 text-center font-semibold">
                        {SIDE_LABELS[side]}
                      </span>
                    </>
                  ) : (
                    <>
                      <Camera size={12} className="mb-0.5" />
                      <span className="text-[9px]">{SIDE_LABELS[side]}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Trazabilidad del Personal */}
        <section className="pt-3.5 space-y-1.5">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
            Trazabilidad
          </span>
          <div className="flex justify-between gap-2 text-[11px]">
            <span className="text-[#94A3B8]">Recibió</span>
            <strong className="text-cyan-300 font-mono">
              {order.receivedByName ? `@${order.receivedByName}` : '—'}
            </strong>
          </div>
          <div className="flex justify-between gap-2 text-[11px]">
            <span className="text-[#94A3B8]">Diagnosticó</span>
            <strong className="text-amber-300 font-mono">
              {order.diagnosedByName ? `@${order.diagnosedByName}` : '—'}
            </strong>
          </div>
          <div className="flex justify-between gap-2 text-[11px]">
            <span className="text-[#94A3B8]">Reparó</span>
            <strong className="text-blue-300 font-mono">
              {order.repairedByName ? `@${order.repairedByName}` : '—'}
            </strong>
          </div>
          <div className="flex justify-between gap-2 text-[11px]">
            <span className="text-[#94A3B8]">Entregó / Cobró</span>
            <strong className="text-emerald-300 font-mono">
              {order.deliveredByName ? `@${order.deliveredByName}` : '—'}
            </strong>
          </div>
        </section>
      </div>

      {/* Lightbox de Foto Ampliada */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[90] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setLightboxPhoto(null);
          }}
        >
          <div
            className="relative max-w-3xl w-full bg-[#0D121F] border border-[#1E293B] rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#1E293B] text-xs">
              <span className="font-bold text-white">
                #{order.ticketNumber} • Vista {lightboxPhoto.label}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={lightboxPhoto.url}
                  download={`Ticket_${order.ticketNumber}_${lightboxPhoto.label}.webp`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-[#131926] border border-[#1E293B] text-cyan-300 hover:border-cyan-400 flex items-center gap-1 font-semibold"
                >
                  <Download size={12} /> Descargar
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  className="p-1.5 rounded-lg bg-[#131926] text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[78vh]">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.label}
                className="max-h-[78vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
