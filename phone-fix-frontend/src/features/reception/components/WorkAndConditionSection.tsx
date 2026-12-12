import React from 'react';
import { Plus, Wrench, X } from 'lucide-react';

interface WorkAndConditionSectionProps {
  commonRepairs: string[];
  selectedRepairs: string[];
  customRepairInput: string;
  setCustomRepairInput: (v: string) => void;
  onToggleRepair: (repair: string) => void;
  onRemoveRepair: (idx: number) => void;
  onAddCustomRepair: () => void;
  onCustomRepairKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;

  commonConditions: string[];
  selectedIssues: string[];
  customIssueInput: string;
  setCustomIssueInput: (v: string) => void;
  onToggleCondition: (cond: string) => void;
  onRemoveIssue: (idx: number) => void;
  onAddCustomIssue: () => void;
  onCustomIssueKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}

export const WorkAndConditionSection: React.FC<WorkAndConditionSectionProps> = ({
  commonRepairs,
  selectedRepairs,
  customRepairInput,
  setCustomRepairInput,
  onToggleRepair,
  onRemoveRepair,
  onAddCustomRepair,
  onCustomRepairKeyDown,
  commonConditions,
  selectedIssues,
  customIssueInput,
  setCustomIssueInput,
  onToggleCondition,
  onRemoveIssue,
  onAddCustomIssue,
  onCustomIssueKeyDown,
}) => {
  const isRepairSelected = (r: string) =>
    selectedRepairs.some((x) => x.toLowerCase() === r.toLowerCase());
  const isIssueSelected = (c: string) =>
    selectedIssues.some((x) => x.toLowerCase() === c.toLowerCase());

  return (
    <section className="pb-4 mb-4 border-b border-[#1E293B]/60 text-xs space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
          <Wrench size={12} className="text-[#00E5FF]" />
          4. Trabajo Solicitado y Estado Físico
        </span>
      </div>

      {/* PRIMERO: Trabajo Solicitado / Diagnóstico Inicial */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-bold text-[#94A3B8]">
            Trabajo Solicitado / Diagnóstico Inicial *
          </label>
          <span className="text-[10px] text-[#64748B]">Lo que pide el cliente o diagnóstico rápido</span>
        </div>

        {/* Input con burbujas seleccionadas */}
        <div className="p-2 bg-[#080B11] border border-[#1E293B] focus-within:border-[#00E5FF] rounded-xl flex flex-wrap items-center gap-1.5">
          {selectedRepairs.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="px-2 py-0.5 rounded-lg bg-[#00E5FF]/15 border border-[#00E5FF]/40 text-[#00E5FF] font-bold text-[11px] inline-flex items-center gap-1"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => onRemoveRepair(idx)}
                className="hover:text-white cursor-pointer"
              >
                <X size={11} />
              </button>
            </span>
          ))}
          <div className="flex-1 min-w-[160px] flex items-center gap-1">
            <input
              type="text"
              value={customRepairInput}
              onChange={(e) => setCustomRepairInput(e.target.value)}
              onKeyDown={onCustomRepairKeyDown}
              placeholder={
                selectedRepairs.length === 0
                  ? 'Escribe o toca abajo (ej. Cambio de pantalla, revisar placa)...'
                  : 'Agregar otro trabajo (Enter)...'
              }
              className="w-full px-1.5 py-1 bg-transparent text-white placeholder-[#64748B] outline-none text-xs"
            />
            {customRepairInput.trim() && (
              <button
                type="button"
                onClick={onAddCustomRepair}
                className="p-1 rounded-lg bg-[#00E5FF]/20 text-[#00E5FF] hover:bg-[#00E5FF]/30 cursor-pointer shrink-0"
                title="Añadir"
              >
                <Plus size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Burbujas rápidas de trabajo */}
        <div className="flex flex-wrap gap-1.5">
          {commonRepairs.map((repair) => {
            const active = isRepairSelected(repair);
            return (
              <button
                key={repair}
                type="button"
                onClick={() => onToggleRepair(repair)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-[#00E5FF]/20 border-[#00E5FF]/50 text-[#00E5FF]'
                    : 'bg-[#080B11] border-[#1E293B] text-[#94A3B8] hover:text-white hover:border-slate-600'
                }`}
              >
                {active ? '✓ ' : ''}
                {repair}
              </button>
            );
          })}
        </div>
      </div>

      {/* SEGUNDO: Otras Fallas y Estado Físico al Ingresar */}
      <div className="pt-3 border-t border-[#1E293B]/50 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-bold text-[#94A3B8]">
            Otras Fallas y Estado Físico al Ingresar
          </label>
          <span className="text-[10px] text-[#64748B]">Opcional • Daños visibles al recibir</span>
        </div>

        <div className="p-2 bg-[#080B11] border border-[#1E293B] focus-within:border-amber-400/70 rounded-xl flex flex-wrap items-center gap-1.5">
          {selectedIssues.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold text-[11px] inline-flex items-center gap-1"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => onRemoveIssue(idx)}
                className="hover:text-white cursor-pointer"
              >
                <X size={11} />
              </button>
            </span>
          ))}
          <div className="flex-1 min-w-[160px] flex items-center gap-1">
            <input
              type="text"
              value={customIssueInput}
              onChange={(e) => setCustomIssueInput(e.target.value)}
              onKeyDown={onCustomIssueKeyDown}
              placeholder={
                selectedIssues.length === 0
                  ? 'Otras fallas o detalles físicos (Enter para añadir)...'
                  : 'Añadir otro detalle físico...'
              }
              className="w-full px-1.5 py-1 bg-transparent text-white placeholder-[#64748B] outline-none text-xs"
            />
            {customIssueInput.trim() && (
              <button
                type="button"
                onClick={onAddCustomIssue}
                className="p-1 rounded-lg bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 cursor-pointer shrink-0"
                title="Añadir"
              >
                <Plus size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {commonConditions.map((cond) => {
            const active = isIssueSelected(cond);
            return (
              <button
                key={cond}
                type="button"
                onClick={() => onToggleCondition(cond)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                    : 'bg-[#080B11] border-[#1E293B] text-[#94A3B8] hover:text-white hover:border-slate-600'
                }`}
              >
                {active ? '✓ ' : ''}
                {cond}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
