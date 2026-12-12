import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, MessageCircle, Phone } from 'lucide-react';
import { createWhatsAppLink } from '../../utils/format';

interface WhatsAppActionButtonProps {
  phonePrimary?: string | null;
  phoneReference?: string | null;
  message: string;
  label?: React.ReactNode;
  className?: string;
  iconSize?: number;
  title?: string;
  align?: 'left' | 'right';
}

export const WhatsAppActionButton: React.FC<WhatsAppActionButtonProps> = ({
  phonePrimary,
  phoneReference,
  message,
  label,
  className = '',
  iconSize = 15,
  title = 'Enviar mensaje por WhatsApp',
  align = 'right',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const primaryClean = (phonePrimary || '').trim();
  const refClean = (phoneReference || '').trim();
  const hasBoth = Boolean(primaryClean && refClean && primaryClean !== refClean);
  const singleNumber = primaryClean || refClean;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  if (!singleNumber) return null;

  // Si solo tiene un número, enlace directo de 1 clic
  if (!hasBoth) {
    return (
      <a
        href={createWhatsAppLink(singleNumber, message)}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        className={className}
        title={title}
      >
        <MessageCircle size={iconSize} />
        {label}
      </a>
    );
  }

  // Si tiene Principal y Referencia, desplegable compacto para elegir destinatario
  return (
    <div
      ref={containerRef}
      className="relative inline-flex"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={className}
        title={`${title} (Principal o Referencia)`}
      >
        <MessageCircle size={iconSize} />
        {label}
        <ChevronDown size={12} className={`opacity-80 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`absolute top-[calc(100%+6px)] ${
            align === 'left' ? 'left-0' : 'right-0'
          } z-[80] w-56 bg-[#131926] border border-emerald-500/40 rounded-xl shadow-2xl p-1.5 space-y-1 text-left`}
        >
          <span className="block px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Elegir WhatsApp
          </span>
          <a
            href={createWhatsAppLink(primaryClean, message)}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-emerald-500/15 text-xs transition"
          >
            <span className="flex items-center gap-1.5 text-emerald-300 font-bold">
              <MessageCircle size={13} /> Principal
            </span>
            <span className="font-mono text-white font-semibold">{primaryClean}</span>
          </a>
          <a
            href={createWhatsAppLink(refClean, message)}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-cyan-500/15 text-xs transition"
          >
            <span className="flex items-center gap-1.5 text-cyan-300 font-bold">
              <Phone size={13} /> Referencia
            </span>
            <span className="font-mono text-white font-semibold">{refClean}</span>
          </a>
        </div>
      )}
    </div>
  );
};
