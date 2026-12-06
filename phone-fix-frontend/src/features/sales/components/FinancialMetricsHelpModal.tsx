// src/features/sales/components/FinancialMetricsHelpModal.tsx
import React, { useState } from 'react';
import {
  X,
  Calculator,
  DollarSign,
  ArrowDownLeft,
  QrCode,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  Wallet
} from 'lucide-react';

export type MetricKey =
  | 'INGRESOS_TOTALES'
  | 'SALDO_FISICO_CAJA'
  | 'SALDO_BANCO_QR'
  | 'EGRESOS_TOTALES'
  | 'RENDIMIENTO_NETO'
  | 'ARQUEO_CUADRE';

interface MetricDetail {
  key: MetricKey;
  title: string;
  shortFormula: string;
  color: string;
  badge: string;
  icon: React.ReactNode;
  summaryText: string;
  formulaParts: {
    sign: '+' | '-' | '=';
    label: string;
    description: string;
    color: string;
  }[];
  notes: string[];
}

const METRICS_DICTIONARY: MetricDetail[] = [
  {
    key: 'INGRESOS_TOTALES',
    title: 'Dinero Cobrado (Ingresos Totales)',
    shortFormula: 'Cobrado en Efectivo + Cobrado en QR/Banco',
    color: '#00E5FF',
    badge: 'Cobro Total',
    icon: <DollarSign size={18} className="text-[#00E5FF]" />,
    summaryText:
      'Representa todo el dinero que cobró el negocio en el período por mostrador o taller, sin descontar aún gastos de repuestos.',
    formulaParts: [
      {
        sign: '+',
        label: 'Ventas en Mostrador (POS)',
        description: 'Ventas directas de cargadores, cables, vidrios templados, fundas y accesorios (en efectivo o QR).',
        color: 'text-emerald-400'
      },
      {
        sign: '+',
        label: 'Anticipos de Taller',
        description: 'Dinero adelantado dejado por clientes al ingresar sus dispositivos para diagnóstico o repuesto.',
        color: 'text-emerald-400'
      },
      {
        sign: '+',
        label: 'Saldos de Entrega de Taller',
        description: 'Monto final pagado por clientes al retirar sus equipos reparados y probados.',
        color: 'text-emerald-400'
      },
      {
        sign: '=',
        label: 'Total Dinero Cobrado',
        description: 'Suma de todos los cobros recibidos (Efectivo físico + Transferencias bancarias QR).',
        color: 'text-cyan-300 font-bold'
      }
    ],
    notes: [
      'No representa la ganancia limpia final porque aún no descuenta el costo de repuestos comprados a casetas.',
      'Sirve para medir el volumen total de dinero que movió el local.'
    ]
  },
  {
    key: 'SALDO_FISICO_CAJA',
    title: 'Efectivo en Caja (Saldo Físico)',
    shortFormula: 'Base Inicial + Efectivo Entrante - Efectivo Saliente',
    color: '#10B981',
    badge: 'Billetes y Monedas',
    icon: <ArrowDownLeft size={18} className="text-[#10B981]" />,
    summaryText:
      'Es la cantidad exacta de billetes y monedas que DEBE haber físicamente dentro de la caja en este instante. NO incluye cobros por QR porque ese dinero va directo al banco.',
    formulaParts: [
      {
        sign: '+',
        label: 'Monto Base Inicial de Apertura',
        description: 'El dinero de cambio (monedas y billetes) con el que se abrió la caja del día (ej. Bs. 200).',
        color: 'text-cyan-400'
      },
      {
        sign: '+',
        label: 'Cobros Recibidos en Efectivo',
        description: 'Ventas de mostrador + señas + saldos de taller cobrados exclusivamente en billetes/monedas.',
        color: 'text-emerald-400'
      },
      {
        sign: '-',
        label: 'Compras de Repuestos en Efectivo',
        description: 'Salidas de dinero de caja chica entregadas a técnicos para comprar pantallas o repuestos en casetas.',
        color: 'text-rose-400'
      },
      {
        sign: '-',
        label: 'Devoluciones de Seña en Efectivo',
        description: 'Anticipos devueltos al cliente cuando un equipo no tuvo solución o se rechazó el presupuesto.',
        color: 'text-rose-400'
      },
      {
        sign: '-',
        label: 'Gastos Menores / Salidas de Caja Chica',
        description: 'Cualquier salida menor justificada registrada durante la sesión de trabajo.',
        color: 'text-rose-400'
      },
      {
        sign: '=',
        label: 'Efectivo Real Esperado en Caja',
        description: 'El dinero en billetes y monedas que debe existir al momento de contar y cerrar la caja.',
        color: 'text-emerald-300 font-bold'
      }
    ],
    notes: [
      '⚠️ Si un cliente paga por QR, NO suma aquí porque ese dinero va directo al banco.',
      '💡 Si el cliente paga con billete mayor (ej. Bs. 100 por un saldo de Bs. 80) y le das Bs. 20 de cambio por QR, la caja física retiene los +Bs. 100 completos y el banco QR descuenta -Bs. 20.',
      'Este valor es el que se compara contra el "Efectivo Contado" para saber si hay sobrante o faltante.'
    ]
  },
  {
    key: 'SALDO_BANCO_QR',
    title: 'Dinero en Banco (Cobros QR)',
    shortFormula: 'Fondo Inicial QR + Cobros QR - Salidas y Cambios QR',
    color: '#3B82F6',
    badge: 'Cuenta Bancaria',
    icon: <QrCode size={18} className="text-[#3B82F6]" />,
    summaryText:
      'Muestra el dinero digital acumulado en tu cuenta bancaria o billetera móvil a partir del fondo inicial QR, los cobros digitales y las salidas/cambios por QR. Es independiente de la caja física.',
    formulaParts: [
      {
        sign: '+',
        label: 'Fondo / Saldo Inicial Banco QR',
        description: 'Saldo base en tu cuenta QR al momento de abrir el turno (para cambios o gastos digitales).',
        color: 'text-cyan-400'
      },
      {
        sign: '+',
        label: 'Ventas de Mostrador por QR',
        description: 'Cobros de accesorios y productos pagados con transferencia bancaria directa.',
        color: 'text-blue-400'
      },
      {
        sign: '+',
        label: 'Señas de Taller por QR',
        description: 'Anticipos recibidos de clientes pagados mediante código QR al ingresar el equipo.',
        color: 'text-blue-400'
      },
      {
        sign: '+',
        label: 'Liquidaciones de Entrega por QR',
        description: 'Saldos finales pagados por QR al retirar el teléfono reparado.',
        color: 'text-blue-400'
      },
      {
        sign: '-',
        label: 'Salidas Menores, Proveedores y Cambios por QR',
        description: 'Pagos a proveedores/casetas vía QR, devoluciones de seña por QR, cambios entregados por QR y salidas menores por QR registradas al cierre.',
        color: 'text-purple-400'
      },
      {
        sign: '=',
        label: 'Saldo Total en Banco (QR)',
        description: 'Fondo digital que debe verificarse contra el extracto o app de la cuenta bancaria.',
        color: 'text-blue-300 font-bold'
      }
    ],
    notes: [
      'Permite verificar en un solo vistazo que todas las transferencias de la sesión hayan ingresado efectivamente al banco.',
      'No genera sobrantes ni faltantes en la caja física de mostrador.'
    ]
  },
  {
    key: 'EGRESOS_TOTALES',
    title: 'Gastos en Repuestos (Egresos Totales)',
    shortFormula: 'Gastos Efectivo + Gastos Banco/QR',
    color: '#F43F5E',
    badge: 'Compras y Salidas',
    icon: <ArrowUpRight size={18} className="text-[#F43F5E]" />,
    summaryText:
      'Es la sumatoria de todas las compras de repuestos en casetas, insumos de reparación y devoluciones de seña.',
    formulaParts: [
      {
        sign: '+',
        label: 'Compras a Casetas / Proveedores Externos',
        description: 'Pago por pantallas, flex de carga, baterías, pegamentos o piezas compradas en Comercial Chiriguano, Montero, etc.',
        color: 'text-rose-400'
      },
      {
        sign: '+',
        label: 'Señas Devueltas a Clientes',
        description: 'Reintegro de dinero cuando una reparación resultó inviable o fue rechazada.',
        color: 'text-amber-400'
      },
      {
        sign: '+',
        label: 'Gastos Menores de Caja Chica',
        description: 'Salidas menores justificadas para insumos del taller.',
        color: 'text-rose-400'
      },
      {
        sign: '=',
        label: 'Total Gastado en Operación',
        description: 'Costo total de compras e insumos incurrido en el período.',
        color: 'text-rose-300 font-bold'
      }
    ],
    notes: [
      'Cada compra de repuesto queda asociada al ticket correspondiente para ver cuánto costó repararlo.',
      'Diferencia claramente las salidas en efectivo (caja chica) de pagos por banco.'
    ]
  },
  {
    key: 'RENDIMIENTO_NETO',
    title: 'Ganancia Limpia (Rendimiento Neto)',
    shortFormula: 'Dinero Cobrado - Gastos en Repuestos',
    color: '#00E5FF',
    badge: 'Ganancia del Negocio',
    icon: <TrendingUp size={18} className="text-[#00E5FF]" />,
    summaryText:
      'Es la ganancia real que le queda a PhoneFix tras descontar lo que costaron los repuestos de cada trabajo.',
    formulaParts: [
      {
        sign: '+',
        label: 'Dinero Cobrado (Efectivo + QR)',
        description: 'Todo el dinero generado por ventas y servicios de reparación.',
        color: 'text-cyan-400'
      },
      {
        sign: '-',
        label: 'Gastos en Repuestos (Efectivo + QR)',
        description: 'Costo de repuestos pagados a proveedores externos y devoluciones.',
        color: 'text-rose-400'
      },
      {
        sign: '=',
        label: 'Ganancia Limpia del Taller',
        description: 'Margen de ganancia neto real que ingresa al negocio.',
        color: 'text-emerald-300 font-black'
      }
    ],
    notes: [
      'Muestra la ganancia pura del negocio sin importar si el cliente pagó en efectivo o por QR.',
      'Si una reparación se cobró en Bs. 300 y el repuesto costó Bs. 120, la ganancia limpia es de Bs. 180.'
    ]
  },
  {
    key: 'ARQUEO_CUADRE',
    title: 'Conteo de Dinero & Cuadre (Arqueo de Caja)',
    shortFormula: 'Diferencia = Efectivo Contado - Efectivo Esperado',
    color: '#EAB308',
    badge: 'Control de Caja',
    icon: <Wallet size={18} className="text-[#EAB308]" />,
    summaryText:
      'Control que se hace al finalizar la jornada para asegurar que los billetes contados en mano coincidan con lo que registró el sistema.',
    formulaParts: [
      {
        sign: '+',
        label: 'Efectivo Físico Contado',
        description: 'El total de dinero en billetes y monedas que el encargado contó físicamente en la caja.',
        color: 'text-cyan-400'
      },
      {
        sign: '-',
        label: 'Efectivo Esperado por Sistema',
        description: 'Base inicial + cobros en efectivo - salidas de dinero registradas.',
        color: 'text-slate-400'
      },
      {
        sign: '=',
        label: 'Diferencia de Caja',
        description: 'Resultado del balance final del turno.',
        color: 'text-amber-300 font-bold'
      }
    ],
    notes: [
      '✅ Diferencia = Bs. 0.00: ¡Caja Cuadrada Perfectamente!',
      '🔵 Diferencia > 0 (Positiva): Sobrante en Caja (hay más dinero del registrado, posible cobro omitido).',
      '🔴 Diferencia < 0 (Negativa): Faltante en Caja (falta dinero respecto a los registros del sistema).'
    ]
  }
];

interface FinancialMetricsHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMetric?: MetricKey;
}

export const FinancialMetricsHelpModal: React.FC<FinancialMetricsHelpModalProps> = ({
  isOpen,
  onClose,
  initialMetric = 'SALDO_FISICO_CAJA'
}) => {
  const [selectedKey, setSelectedKey] = useState<MetricKey>(initialMetric);

  if (!isOpen) return null;

  const currentMetric = METRICS_DICTIONARY.find(m => m.key === selectedKey) || METRICS_DICTIONARY[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-[#0D121F] border border-[#1E293B] rounded-3xl max-w-2xl w-full p-6 shadow-2xl relative flex flex-col max-h-[90vh] overflow-hidden">
        {/* Cabecera */}
        <div className="flex items-center justify-between pb-4 border-b border-[#1E293B]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <Calculator size={20} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <span>Guía de Cálculos Financieros & Fórmulas</span>
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Explicación detallada de cómo se calcula cada valor en caja y el libro contable
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-gray-800/80 hover:bg-gray-700 text-gray-300 hover:text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Selector de Métricas (Tabs horizontales) */}
        <div className="py-3 overflow-x-auto no-scrollbar flex gap-1.5 border-b border-[#1E293B]/70 shrink-0">
          {METRICS_DICTIONARY.map(m => {
            const isSelected = m.key === selectedKey;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setSelectedKey(m.key)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 border cursor-pointer ${isSelected
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200 shadow-sm shadow-cyan-950/40'
                    : 'bg-[#131926]/60 border-[#1E293B] text-gray-400 hover:text-white hover:border-gray-700'
                  }`}
              >
                {m.icon}
                <span>{m.title.split('(')[0].trim()}</span>
              </button>
            );
          })}
        </div>

        {/* Contenido Scrollable */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1 text-xs">
          {/* Tarjeta Destacada de la Métrica */}
          <div className="p-4 rounded-2xl bg-[#131926] border border-[#1E293B] space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-black/40 border border-[#1E293B]">
                  {currentMetric.icon}
                </div>
                <h4 className="text-sm font-bold text-white">{currentMetric.title}</h4>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                {currentMetric.badge}
              </span>
            </div>
            <p className="text-[#94A3B8] leading-relaxed text-xs">
              {currentMetric.summaryText}
            </p>
          </div>

          {/* Bloque de Fórmula Matemática */}
          <div className="p-4 rounded-2xl bg-[#080B11] border border-cyan-500/30 space-y-2 shadow-inner">
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 block flex items-center gap-1">
              <Calculator size={12} /> Fórmula Oficial del Sistema:
            </span>
            <div className="p-3 bg-[#0D121F] rounded-xl border border-[#1E293B] font-mono text-xs font-bold text-cyan-200 overflow-x-auto">
              {currentMetric.shortFormula}
            </div>
          </div>

          {/* Desglose Paso a Paso de Componentes */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] block">
              Desglose de Componentes (Qué suma y qué resta):
            </span>
            <div className="space-y-1.5">
              {currentMetric.formulaParts.map((part, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#131926] border border-[#1E293B] flex items-start gap-3"
                >
                  <span
                    className={`w-6 h-6 rounded-lg font-mono font-black text-sm flex items-center justify-center shrink-0 ${part.sign === '+'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : part.sign === '-'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                          : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                      }`}
                  >
                    {part.sign}
                  </span>
                  <div className="space-y-0.5">
                    <span className={`font-semibold text-xs block ${part.color}`}>
                      {part.label}
                    </span>
                    <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                      {part.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Notas de Auditoría y Control */}
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-1.5">
            <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
              <AlertTriangle size={13} className="text-amber-400 shrink-0" />
              Aspectos Clave para el Operador y Administrador:
            </span>
            <ul className="space-y-1 text-[11px] text-amber-200/80 list-disc list-inside">
              {currentMetric.notes.map((note, idx) => (
                <li key={idx} className="leading-relaxed">
                  {note}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Pie del Modal */}
        <div className="pt-3 border-t border-[#1E293B] flex items-center justify-between">
          <span className="text-[10px] text-[#64748B]">
            Sistema Inmutable PhoneFix Montero
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-extrabold text-xs rounded-xl transition cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
