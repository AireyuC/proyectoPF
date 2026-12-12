import React from 'react';
import {
  Calendar,
  Check,
  Clock,
  Lock,
  Save,
  XCircle,
  Zap
} from 'lucide-react';
import { formatMoney } from '../../../utils/format';
import { WhatsAppActionButton } from '../../../components/common/WhatsAppActionButton';

interface DiagnosticStagePanelProps {
  order: any;
  isOrderClosed: boolean;
  techNotes: string;
  setTechNotes: (v: string) => void;
  authorizedWork: string;
  setAuthorizedWork: (v: string) => void;
  techObs: string;
  setTechObs: (v: string) => void;
  quoteAmount: number | '';
  setQuoteAmount: (v: number | '') => void;
  deliveryPromiseDate: string;
  setDeliveryPromiseDate: (v: string) => void;
  updatingQuote: boolean;
  onSaveProgress: () => void;
  onSendToWaitingAuth: () => void;
  onQuickStartRepair: () => void;
  onRejectQuote: () => void;
  onGoToParts: () => void;
}

export const DiagnosticStagePanel: React.FC<DiagnosticStagePanelProps> = ({
  order,
  isOrderClosed,
  techNotes,
  setTechNotes,
  authorizedWork,
  setAuthorizedWork,
  techObs,
  setTechObs,
  quoteAmount,
  setQuoteAmount,
  deliveryPromiseDate,
  setDeliveryPromiseDate,
  updatingQuote,
  onSaveProgress,
  onSendToWaitingAuth,
  onQuickStartRepair,
  onRejectQuote,
  onGoToParts,
}) => {
  const isWaitingAuth = order.status === 'ESPERA_CLIENTE';
  const isReviewStage = ['RECIBIDO', 'DIAGNOSTICO'].includes(order.status);
  const isEditableDiag = isReviewStage || isWaitingAuth;

  const baseEstimated = Number(order.estimatedTotal || 0);
  const currentEstimated = Number(quoteAmount || 0);
  const hasReceptionQuote = isReviewStage && baseEstimated > 0;
  const quoteDiff = currentEstimated - baseEstimated;

  const whatsappQuoteMessage = `Hola ${order.clientName}, te escribimos de PhoneFix Montero. Ya revisamos tu ${order.device?.brand} ${order.device?.model} (Ticket #${order.ticketNumber}). El presupuesto total es de Bs. ${currentEstimated} por ${authorizedWork || techNotes || order.issueDescription}${deliveryPromiseDate ? ` con entrega estimada para el ${deliveryPromiseDate}` : ''}. Por favor confírmanos si autorizas realizar el trabajo.`;

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Área scrollable plana con divisores finos */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-0 text-xs">
        {/* Banner contextual: En Espera de Autorización */}
        {isWaitingAuth && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-purple-500/12 border border-purple-500/35 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-purple-300 flex items-center gap-1.5">
                <Clock size={14} /> En Espera de Autorización del Cliente
              </p>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Cotización registrada: <strong className="font-mono text-white">{formatMoney(currentEstimated)}</strong>
                {deliveryPromiseDate ? ` • Promesa: ${deliveryPromiseDate}` : ''}
              </p>
            </div>
            <WhatsAppActionButton
              phonePrimary={order.clientPhone}
              phoneReference={order.clientPhoneReference}
              message={whatsappQuoteMessage}
              label={<span>Reenviar WhatsApp</span>}
              iconSize={13}
              className="px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200 font-bold text-[11px] flex items-center gap-1.5 transition cursor-pointer"
              title="Enviar cotización por WhatsApp"
            />
          </div>
        )}

        {/* Banner contextual: Ya vino cotizado desde Recepción */}
        {hasReceptionQuote && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
            <p className="font-bold text-emerald-300 text-xs">
              ✓ Ya cuenta con cotización previa de recepción: {formatMoney(baseEstimated)}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Si el diagnóstico confirma el trabajo sin costos extra, pulsa <strong>Diagnóstico Rápido → Reparar</strong>. Si cambió el precio, ajústalo abajo y envíalo a <strong>Espera Autorización</strong>.
            </p>
          </div>
        )}

        {/* 1. Hallazgo / Diagnóstico Técnico */}
        <div className="pb-4 mb-4 border-b border-[#1E293B]/60">
          <div className="flex items-center justify-between mb-1.5">
            <label className="font-bold text-[#94A3B8] text-[11px]">
              Hallazgo / Diagnóstico Técnico
            </label>
            <span className="text-[10px] text-[#64748B]">
              {isEditableDiag ? 'Opcional si es diagnóstico rápido' : 'Solo lectura'}
            </span>
          </div>
          <textarea
            rows={3}
            disabled={!isEditableDiag}
            value={techNotes}
            onChange={(e) => setTechNotes(e.target.value)}
            placeholder="Ej. Se revisó placa y consumo, requiere cambio de pantalla OLED y limpieza de pin..."
            className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none resize-y disabled:opacity-60"
          />
        </div>

        {/* 2. Trabajo a Realizar / Servicio Cotizado */}
        <div className="pb-4 mb-4 border-b border-[#1E293B]/60">
          <label className="block font-bold text-[#94A3B8] text-[11px] mb-1.5">
            Trabajo a Realizar / Servicio Cotizado
          </label>
          <input
            type="text"
            disabled={!isEditableDiag}
            value={authorizedWork}
            onChange={(e) => setAuthorizedWork(e.target.value)}
            placeholder="Ej. Cambio de pantalla + mantenimiento preventivo"
            className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none disabled:opacity-60"
          />
        </div>

        {/* 3. Presupuesto y Fecha Prometida (en una sola fila de 2 columnas) */}
        <div className="pb-4 mb-4 border-b border-[#1E293B]/60 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1.5 gap-2">
              <label className="font-bold text-[#94A3B8] text-[11px]">
                Presupuesto Total Acordado (Bs.)
              </label>
              {hasReceptionQuote && (
                <span
                  className={`text-[10px] font-mono font-bold ${
                    quoteDiff > 0
                      ? 'text-purple-300'
                      : quoteDiff < 0
                      ? 'text-emerald-400'
                      : 'text-emerald-400/80'
                  }`}
                >
                  {quoteDiff === 0
                    ? 'Igual a recepción'
                    : `${quoteDiff > 0 ? '+' : ''}${formatMoney(quoteDiff)} vs recepción`}
                </span>
              )}
            </div>
            <input
              type="number"
              min="0"
              step="0.5"
              disabled={!isEditableDiag}
              value={quoteAmount}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setQuoteAmount(e.target.value === '' ? '' : parseFloat(e.target.value))}
              className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono font-bold outline-none disabled:opacity-60"
              placeholder="0.00"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-[#94A3B8] text-[11px] flex items-center gap-1">
                <Calendar size={12} className="text-[#00E5FF]" /> Fecha Prometida de Entrega
              </label>
              {!isEditableDiag && !isOrderClosed && (
                <span className="text-[10px] text-cyan-400 font-semibold">Editable en taller</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                disabled={isOrderClosed}
                value={deliveryPromiseDate}
                onChange={(e) => setDeliveryPromiseDate(e.target.value)}
                className="flex-1 px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white font-mono font-bold outline-none disabled:opacity-60"
              />
              {!isEditableDiag && !isOrderClosed && deliveryPromiseDate !== (order.deliveryPromiseDate || '') && (
                <button
                  type="button"
                  disabled={updatingQuote}
                  onClick={onSaveProgress}
                  className="px-3 py-2 rounded-xl bg-[#00E5FF] text-[#080B11] font-extrabold text-[11px] hover:brightness-110 transition cursor-pointer disabled:opacity-50"
                >
                  {updatingQuote ? '...' : 'Guardar'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 4. Notas Internas Privadas */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="font-bold text-amber-300/90 text-[11px] flex items-center gap-1.5">
              <Lock size={11} /> Notas Internas del Taller
            </label>
            <span className="text-[10px] text-[#64748B]">Privado • No aparece en el recibo</span>
          </div>
          <textarea
            rows={2}
            disabled={isOrderClosed}
            value={techObs}
            onChange={(e) => setTechObs(e.target.value)}
            placeholder="Anotaciones internas del técnico: placa delicada, cliente dejó equipo sin cargador, detalles de caseta..."
            className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-amber-400/70 rounded-xl text-amber-100/90 placeholder-[#64748B] outline-none resize-none disabled:opacity-60"
          />
        </div>
      </div>

      {/* Barra inferior fija de Decisiones Rápidas */}
      <div className="px-5 py-3 bg-[#131926] border-t border-[#1E293B] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        {isReviewStage ? (
          <>
            <button
              type="button"
              disabled={updatingQuote}
              onClick={onRejectQuote}
              className="px-3 py-2 rounded-xl border border-rose-500/35 text-rose-400 hover:bg-rose-500/15 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <XCircle size={14} /> Sin Solución / Rechazado
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={updatingQuote}
                onClick={onSendToWaitingAuth}
                className="px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/45 text-purple-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                <Clock size={14} /> Cotizar y Esperar Autorización
              </button>
              <button
                type="button"
                disabled={updatingQuote}
                onClick={onQuickStartRepair}
                className="px-4 py-2 rounded-xl bg-[#00E5FF] hover:brightness-110 text-[#080B11] font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-lg shadow-[#00E5FF]/20 disabled:opacity-50"
              >
                <Zap size={14} /> Diagnóstico Rápido → Reparar
              </button>
            </div>
          </>
        ) : isWaitingAuth ? (
          <>
            <button
              type="button"
              disabled={updatingQuote}
              onClick={onRejectQuote}
              className="px-3 py-2 rounded-xl border border-rose-500/35 text-rose-400 hover:bg-rose-500/15 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <XCircle size={14} /> Cliente Rechazó → Retiro
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={updatingQuote}
                onClick={onSaveProgress}
                className="px-3 py-2 rounded-xl bg-[#0D121F] border border-[#1E293B] hover:border-slate-500 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                <Save size={13} /> Guardar Cambios
              </button>
              <button
                type="button"
                disabled={updatingQuote}
                onClick={onQuickStartRepair}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:brightness-110 text-[#04130D] font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                <Check size={15} /> Cliente Autorizó → Iniciar Reparación
              </button>
            </div>
          </>
        ) : (
          <>
            <span className="text-[11px] text-[#64748B]">
              {isOrderClosed
                ? 'Orden cerrada en modo solo lectura.'
                : 'Diagnóstico registrado. Puedes actualizar notas internas o fecha prometida.'}
            </span>
            <div className="flex items-center gap-2">
              {!isOrderClosed && (
                <>
                  <button
                    type="button"
                    disabled={updatingQuote}
                    onClick={onSaveProgress}
                    className="px-3 py-2 rounded-xl bg-[#0D121F] border border-[#1E293B] hover:border-slate-500 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <Save size={13} /> Guardar Notas
                  </button>
                  <button
                    type="button"
                    onClick={onGoToParts}
                    className="px-3.5 py-2 rounded-xl bg-[#00E5FF] text-[#080B11] font-extrabold text-xs hover:brightness-110 transition cursor-pointer"
                  >
                    Ir a Piezas y Gastos →
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
