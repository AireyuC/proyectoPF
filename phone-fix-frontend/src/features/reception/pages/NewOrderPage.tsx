import React, { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { gql } from '@apollo/client';
import {
  User,
  Smartphone,
  DollarSign,
  CheckCircle2,
  MessageCircle,
  RefreshCw,
  QrCode,
  Calendar,
  AlertCircle,
  Wrench,
  X,
  Plus,
  Clock,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { PatternLock } from '../../../components/common/PatternLock';
import { CREATE_CLIENT, CREATE_REPAIR_ORDER, GET_CLIENTS } from '../../../api/graphql';
import { formatMoney, createWhatsAppLink } from '../../../utils/format';

const GET_DEVICE_BRAND_PRESETS = gql`
  query GetDeviceBrandPresets {
    deviceBrandPresets {
      brand
      models
    }
  }
`;

const DEFAULT_PRESETS = [
  { brand: 'Samsung', models: ['Galaxy A12', 'Galaxy A13', 'Galaxy A14', 'Galaxy A03 Core', 'Galaxy A54', 'Galaxy S23'] },
  { brand: 'Apple', models: ['iPhone 7', 'iPhone 8', 'iPhone X', 'iPhone 11', 'iPhone 12', 'iPhone 13', 'iPhone 14', 'iPhone 15'] },
  { brand: 'Xiaomi', models: ['Redmi 9', 'Redmi 10', 'Redmi 12', 'Redmi Note 10', 'Redmi Note 11', 'Redmi Note 12', 'Poco X3'] },
  { brand: 'Motorola', models: ['Moto E20', 'Moto E22', 'Moto G22', 'Moto G31', 'Moto G52', 'Moto G84'] },
  { brand: 'Infinix', models: ['Hot 10', 'Hot 11', 'Hot 12', 'Hot 20', 'Hot 30', 'Smart 7', 'Note 30'] },
  { brand: 'Tecno Mobile', models: ['Spark 7', 'Spark 8', 'Spark 9', 'Spark 10', 'Spark 20', 'Pova 5'] },
  { brand: 'Honor', models: ['Honor X6', 'Honor X7', 'Honor X8', 'Honor 50', 'Honor 70', 'Honor 90'] },
  { brand: 'Huawei', models: ['Y6', 'Y7', 'Y9', 'P30 Lite', 'Nova 9'] },
  { brand: 'Realme', models: ['Realme C11', 'Realme C21', 'Realme C35', 'Realme C53', 'Realme C55'] },
];

const COMMON_REPAIRS = [
  'Cambio de Pantalla Completa',
  'Cambio de Batería',
  'Cambio de Pin / Puerto de Carga',
  'Mantenimiento / Limpieza',
  'Revisión (No Enciende / Apagado)',
  'Cambio de Tapa Trasera / Chasis',
  'Reparación de Micrófono o Altavoz',
  'Falla en Cámaras'
];

const COMMON_CONDITIONS = [
  'Pantalla rota',
  'Táctil no responde',
  'Problema de batería',
  'Puerto de carga dañado',
  'No enciende',
  'Equipo mojado',
  'Falla en cámaras',
  'Tapa trasera rota',
  'Chasis golpeado',
  'Botones no responden',
  'Audio o micrófono',
  'Sin señal o Wi-Fi'
];

const SHIFT_TIME_PRESETS: Record<'MANANA' | 'TARDE' | 'NOCHE', string[]> = {
  MANANA: ['10:00', '11:00', '11:30', '12:00', '12:30'],
  TARDE: ['15:00', '16:00', '17:00', '18:00', '18:30'],
  NOCHE: ['19:30', '20:00', '20:30', '21:00']
};

export const NewOrderPage: React.FC = () => {
  // Estado del Formulario - Cliente
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientCi, setClientCi] = useState('');
  const [clientRefPhone, setClientRefPhone] = useState('');

  // Dispositivo
  const [deviceBrand, setDeviceBrand] = useState('');
  const [deviceModel, setDeviceModel] = useState('');
  const [deviceColor, setDeviceColor] = useState('');
  const [deviceImei, setDeviceImei] = useState('');
  const [devicePasscode, setDevicePasscode] = useState('');
  const [patternSequence, setPatternSequence] = useState<number[]>([]);

  // Diagnóstico Dividido: 1. Lo que el cliente quiere reparar vs 2. Estado físico al ingresar
  const [requestedRepair, setRequestedRepair] = useState('');
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [customIssueInput, setCustomIssueInput] = useState('');
  const [extraNotes, setExtraNotes] = useState('');

  // COTIZACIÓN y Anticipo
  const [isPendingQuote, setIsPendingQuote] = useState(false);
  const [estimatedTotal, setEstimatedTotal] = useState<number | ''>(0);
  const [hasDeposit, setHasDeposit] = useState(false);
  const [depositCash, setDepositCash] = useState<number | ''>(0);
  const [depositQr, setDepositQr] = useState<number | ''>(0);

  // Calendario y Turnos de Entrega
  const [deliveryPromiseDate, setDeliveryPromiseDate] = useState('');
  const [deliveryShift, setDeliveryShift] = useState<'MANANA' | 'TARDE' | 'NOCHE' | ''>('');
  const [deliveryTime, setDeliveryTime] = useState('');

  // Fecha de hoy en formato YYYY-MM-DD para bloquear fechas pasadas en el calendario
  const todayStr = React.useMemo(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  // Ticket creado
  const [createdOrder, setCreatedOrder] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Queries & Mutations
  const { data: clientsData, refetch: refetchClients } = useQuery<any>(GET_CLIENTS, { variables: { search: '' } });
  const { data: presetsData } = useQuery<any>(GET_DEVICE_BRAND_PRESETS);
  const [createClientMutation] = useMutation<any>(CREATE_CLIENT);
  const [createOrderMutation, { loading: creatingOrder }] = useMutation<any>(CREATE_REPAIR_ORDER);

  // Detección automática de cliente recurrente en base a CI o Celular
  const matchedClient = React.useMemo(() => {
    if (!clientsData?.clients) return null;
    const cleanCi = clientCi.trim().toLowerCase();
    const cleanPhone = clientPhone.trim();
    if (cleanCi && cleanCi.length >= 4) {
      const found = clientsData.clients.find((c: any) => c.ci && c.ci.trim().toLowerCase() === cleanCi);
      if (found) return found;
    }
    if (cleanPhone && cleanPhone.length >= 7) {
      const found = clientsData.clients.find((c: any) => c.phonePrimary && c.phonePrimary.trim() === cleanPhone);
      if (found) return found;
    }
    return null;
  }, [clientCi, clientPhone, clientsData]);

  const brandPresets = presetsData?.deviceBrandPresets || DEFAULT_PRESETS;
  const currentBrandPreset = brandPresets.find(
    (p: any) => p.brand.toLowerCase() === deviceBrand.trim().toLowerCase()
  );
  const availableModels = currentBrandPreset?.models || [];

  const isChipSelected = (cond: string) => {
    return selectedIssues.some(item => item.toLowerCase() === cond.toLowerCase());
  };

  const toggleCondition = (cond: string) => {
    setSelectedIssues(prev => {
      const exists = prev.some(item => item.toLowerCase() === cond.toLowerCase());
      if (exists) {
        return prev.filter(item => item.toLowerCase() !== cond.toLowerCase());
      } else {
        return [...prev, cond];
      }
    });
  };

  const handleRemoveIssue = (indexToRemove: number) => {
    setSelectedIssues(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleAddCustomIssue = () => {
    const raw = customIssueInput.trim();
    if (!raw) return;

    const itemsToAdd = raw
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    setSelectedIssues(prev => {
      const updated = [...prev];
      for (const item of itemsToAdd) {
        if (!updated.some(u => u.toLowerCase() === item.toLowerCase())) {
          updated.push(item);
        }
      }
      return updated;
    });

    setCustomIssueInput('');
  };

  const handleCustomInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddCustomIssue();
    } else if (e.key === ',') {
      e.preventDefault();
      handleAddCustomIssue();
    } else if (e.key === 'Backspace' && !customIssueInput && selectedIssues.length > 0) {
      handleRemoveIssue(selectedIssues.length - 1);
    }
  };

  const calcRemaining = () => {
    const total = Number(estimatedTotal || 0);
    if (!hasDeposit) return total;
    const paid = Number(depositCash || 0) + Number(depositQr || 0);
    return Math.max(0, total - paid);
  };

  const handleResetForm = () => {
    setClientName('');
    setClientPhone('');
    setClientCi('');
    setClientRefPhone('');
    setDeviceBrand('');
    setDeviceModel('');
    setDeviceColor('');
    setDeviceImei('');
    setDevicePasscode('');
    setPatternSequence([]);
    setRequestedRepair('');
    setSelectedIssues([]);
    setCustomIssueInput('');
    setExtraNotes('');
    setIsPendingQuote(false);
    setEstimatedTotal(0);
    setHasDeposit(false);
    setDepositCash(0);
    setDepositQr(0);
    setDeliveryPromiseDate('');
    setDeliveryShift('');
    setDeliveryTime('');
    setCreatedOrder(null);
    setErrorMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!clientName.trim() || !clientPhone.trim()) {
      setErrorMessage('El nombre y celular del cliente son requeridos.');
      return;
    }
    if (!deviceBrand.trim() || !deviceModel.trim()) {
      setErrorMessage('La marca y modelo del dispositivo son obligatorios.');
      return;
    }

    try {
      // 1. Crear o Registrar Cliente
      const clientRes = await createClientMutation({
        variables: {
          input: {
            fullName: clientName.trim(),
            phonePrimary: clientPhone.trim(),
            ci: clientCi.trim() || null,
            phoneReference: clientRefPhone.trim() || null
          }
        }
      });
      const clientId = clientRes.data.createClient.id;

      // 2. Resolver código o patrón
      const passcodeFinal = patternSequence.length > 0
        ? `PATRÓN: ${patternSequence.join('-')}`
        : devicePasscode.trim() || null;

      // 3. Preparar lista de fallas físicas y descripción final
      const allIssues = [...selectedIssues];
      if (customIssueInput.trim()) {
        const extraItems = customIssueInput.trim().split(',').map(s => s.trim()).filter(Boolean);
        for (const item of extraItems) {
          if (!allIssues.some(u => u.toLowerCase() === item.toLowerCase())) {
            allIssues.push(item);
          }
        }
      }

      let finalPhysicalDesc = allIssues.join(', ');
      if (extraNotes.trim()) {
        finalPhysicalDesc = finalPhysicalDesc
          ? `${finalPhysicalDesc} | Obs: ${extraNotes.trim()}`
          : extraNotes.trim();
      }

      const shiftLabel = deliveryShift === 'MANANA' ? 'Mañana' : deliveryShift === 'TARDE' ? 'Tarde' : deliveryShift === 'NOCHE' ? 'Noche' : '';
      const scheduleInfo = deliveryPromiseDate
        ? `[Promesa: ${deliveryPromiseDate}${shiftLabel ? ` (${shiftLabel})` : ''}${deliveryTime ? ` ${deliveryTime}` : ''}]`
        : '';

      const workRequested = requestedRepair.trim() || 'Revisión técnica general';

      let finalIssueDescription = `SOLICITUD: ${workRequested}`;
      if (finalPhysicalDesc) {
        finalIssueDescription += ` | INGRESO: ${finalPhysicalDesc}`;
      }
      if (scheduleInfo) {
        finalIssueDescription += ` | ${scheduleInfo}`;
      }

      // 4. Crear Orden de Reparación
      const orderRes = await createOrderMutation({
        variables: {
          input: {
            clientId: clientId,
            brand: deviceBrand.trim(),
            model: deviceModel.trim(),
            color: deviceColor.trim() || null,
            imei: deviceImei.trim() || null,
            passcode: passcodeFinal,
            physicalCondition: allIssues,
            issueDescription: finalIssueDescription,
            authorizedWork: workRequested,
            estimatedTotal: Number(estimatedTotal || 0),
            depositCash: hasDeposit ? Number(depositCash || 0) : 0,
            depositQr: hasDeposit ? Number(depositQr || 0) : 0,
            deliveryPromiseDate: deliveryPromiseDate || null
          }
        }
      });

      setCreatedOrder({
        ...orderRes.data.createRepairOrder,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        device: `${deviceBrand.trim()} ${deviceModel.trim()}`
      });

      refetchClients();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al guardar la orden de trabajo.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">

      {/* Título de Sección */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            Nueva Recepción de Equipo
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Ingreso y emisión de ticket para servicio técnico y cambio de piezas
          </p>
        </div>
      </div>

      {/* Alerta de Error */}
      {errorMessage && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3 text-red-400 text-sm">
          <AlertCircle size={20} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Formulario Principal de 3 Columnas */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ======================================================== */}
        {/* COLUMNA 1: DATOS DEL CLIENTE Y DISPOSITIVO DEL CLIENTE  */}
        {/* ======================================================== */}
        <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 md:p-6 space-y-6">
          {/* SECCIÓN 1: DATOS DEL CLIENTE */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#1E293B]">
              <div className="p-2 rounded-xl bg-[#00E5FF]/10 text-[#00E5FF]">
                <User size={18} />
              </div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Datos del Cliente
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              {/* Banner de Cliente Recurrente Detectado */}
              {matchedClient && (
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-950/40 to-[#0D121F] border border-emerald-500/40 text-emerald-300 flex items-center justify-between gap-3 shadow-lg">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-extrabold text-white text-xs">{matchedClient.fullName}</span>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        {matchedClient.isRecurrent ? '⭐ Cliente Recurrente' : 'Cliente Registrado'}
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-400/80 font-mono">
                      CI: {matchedClient.ci || 'Sin CI'} • {matchedClient.repairsCount || 0} {(matchedClient.repairsCount === 1) ? 'orden previa' : 'órdenes previas'} en PhoneFix
                    </p>
                  </div>
                  {(!clientName || clientName !== matchedClient.fullName) && (
                    <button
                      type="button"
                      onClick={() => {
                        setClientName(matchedClient.fullName);
                        if (matchedClient.phonePrimary) setClientPhone(matchedClient.phonePrimary);
                        if (matchedClient.phoneReference) setClientRefPhone(matchedClient.phoneReference);
                        if (matchedClient.ci) setClientCi(matchedClient.ci);
                      }}
                      className="px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-[11px] rounded-lg transition active:scale-95 cursor-pointer whitespace-nowrap shadow-md"
                    >
                      Cargar Datos
                    </button>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1.5">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={e => setClientName(e.target.value)}
                  placeholder="Ej. Ronald Aguilera"
                  className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none"
                />
              </div>

              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1.5">
                  C.I. / NIT <span className="text-[#64748B]">(Opcional)</span>
                </label>
                <input
                  type="text"
                  value={clientCi}
                  onChange={e => setClientCi(e.target.value)}
                  placeholder="Ej. 8923412 SC"
                  className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none"
                />
              </div>

              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1.5">
                  Celular Principal (WhatsApp) *
                </label>
                <input
                  type="text"
                  required
                  value={clientPhone}
                  onChange={e => setClientPhone(e.target.value)}
                  placeholder="Ej. 77012345"
                  className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none"
                />
              </div>



              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1.5">
                  Teléfono de Referencia <span className="text-[#64748B]">(Familiar/Trabajo)</span>
                </label>
                <input
                  type="text"
                  value={clientRefPhone}
                  onChange={e => setClientRefPhone(e.target.value)}
                  placeholder="Ej. 39221144"
                  className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none"
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 2: DISPOSITIVO DEL CLIENTE */}
          <div className="pt-4 border-t border-[#1E293B] space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#1E293B]">
              <div className="p-2 rounded-xl bg-[#00E5FF]/10 text-[#00E5FF]">
                <Smartphone size={18} />
              </div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Dispositivo del cliente
              </h3>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1.5">Marca *</label>
                  <input
                    type="text"
                    required
                    list="brands-list"
                    value={deviceBrand}
                    onChange={e => setDeviceBrand(e.target.value)}
                    placeholder="Ej. Samsung / iPhone"
                    className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none"
                  />
                  <datalist id="brands-list">
                    {brandPresets.map((p: any) => (
                      <option key={p.brand} value={p.brand} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1.5">Modelo *</label>
                  <input
                    type="text"
                    required
                    list="models-list"
                    value={deviceModel}
                    onChange={e => setDeviceModel(e.target.value)}
                    placeholder="Ej. Galaxy A54"
                    className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none"
                  />
                  <datalist id="models-list">
                    {availableModels.map((m: string) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1.5">Color</label>
                  <input
                    type="text"
                    value={deviceColor}
                    onChange={e => setDeviceColor(e.target.value)}
                    placeholder="Ej. Negro / Azul"
                    className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1.5 flex items-center justify-between">
                    <span>IMEI</span>
                    <span className="text-[10px] text-[#00E5FF] font-medium">Opcional</span>
                  </label>
                  <input
                    type="text"
                    value={deviceImei}
                    onChange={e => setDeviceImei(e.target.value)}
                    placeholder="15 dígitos (*#06#)"
                    className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none font-mono"
                  />
                </div>
              </div>

              {/* Desbloqueo: Contraseña o Patrón */}
              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1.5">
                  Contraseña o Patrón de Desbloqueo
                </label>
                <div className="p-3 bg-[#131926] border border-[#1E293B] rounded-xl space-y-2.5">
                  <input
                    type="text"
                    value={devicePasscode}
                    onChange={e => setDevicePasscode(e.target.value)}
                    placeholder="PIN numérico o contraseña (ej: 1234)"
                    className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-lg text-white placeholder-[#64748B] text-xs outline-none focus:border-[#00E5FF]"
                  />
                  <div className="pt-2 border-t border-[#1E293B] flex justify-center">
                    <PatternLock onChange={seq => setPatternSequence(seq)} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* COLUMNA 2: DIAGNÓSTICO Y FALLAS DETECTADAS              */}
        {/* (Dividido: Lo que quiere reparar vs Estado al ingresar) */}
        {/* ======================================================== */}
        <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 md:p-6 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#1E293B]">
            <div className="p-2 rounded-xl bg-[#00E5FF]/10 text-[#00E5FF]">
              <Wrench size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Diagnóstico & Fallas Detectadas
              </h3>
              <p className="text-[11px] text-[#64748B]">
                Separación: trabajo solicitado vs condición física de entrada
              </p>
            </div>
          </div>

          <div className="space-y-4 text-xs">

            {/* SECCIÓN 1: LO QUE EL CLIENTE QUIERE REPARAR */}
            <div className="p-4 bg-[#131926] border border-[#00E5FF]/30 rounded-2xl space-y-3 glow-cyan-subtle">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles size={14} className="text-[#00E5FF] shrink-0" />
                  <label className="text-xs font-bold text-[#00E5FF] uppercase tracking-wider">
                    1. Trabajo Solicitado por el Cliente *
                  </label>
                </div>
                <span className="text-[10px] text-[#64748B]">Falla a solucionar</span>
              </div>

              <p className="text-[11px] text-[#94A3B8] leading-tight">
                Indica la reparación principal autorizada por el cliente para el presupuesto.
              </p>

              {/* Input Principal de Trabajo Solicitado */}
              <input
                type="text"
                value={requestedRepair}
                onChange={e => setRequestedRepair(e.target.value)}
                placeholder="Ej. Cambio de pantalla completa, cambio de pin de carga, no enciende..."
                className="w-full px-3.5 py-2.5 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white font-medium placeholder-[#64748B] focus:border-[#00E5FF] outline-none text-xs"
              />

              {/* Sugerencias Rápidas de Reparación */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] text-[#64748B] font-semibold block">Sugerencias rápidas:</span>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_REPAIRS.map(repair => (
                    <button
                      type="button"
                      key={repair}
                      onClick={() => setRequestedRepair(repair)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-all cursor-pointer border ${requestedRepair === repair
                        ? 'bg-[#00E5FF] text-black border-[#00E5FF] shadow-sm shadow-[#00E5FF]/20 font-bold'
                        : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white hover:border-[#334155]'
                        }`}
                    >
                      {repair}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* SECCIÓN 2: ESTADO DE CÓMO ESTÁ ENTRANDO EL DISPOSITIVO */}
            <div className="p-4 bg-[#131926] border border-[#1E293B] rounded-2xl space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert size={14} className="text-amber-400 shrink-0" />
                  <label className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                    2. Estado Físico & Daños al Ingresar
                  </label>
                </div>
                <span className="text-[10px] text-[#64748B]">Protección del taller</span>
              </div>

              <p className="text-[11px] text-[#94A3B8] leading-tight">
                Registra detalles o daños preexistentes que el cliente <b>no</b> está pagando por reparar (evita reclamos).
              </p>

              {/* Caja de Fallas con Burbujas / Tags Dinámicos */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] text-[#94A3B8] font-semibold">
                    Daños detectados al recibir:
                  </span>
                  <span className="text-[10px] text-[#00E5FF] font-medium">
                    {selectedIssues.length} {selectedIssues.length === 1 ? 'daño registrado' : 'daños registrados'}
                  </span>
                </div>

                {/* Contenedor Interactivo con Burbujas */}
                <div className="bg-[#0D121F] border border-[#1E293B] rounded-xl p-2.5 min-h-[95px] focus-within:border-[#00E5FF] transition-all flex flex-col justify-between gap-2">
                  {/* Zona de Burbujas */}
                  <div className="flex flex-wrap gap-1.5 items-center">
                    {selectedIssues.map((issue, idx) => {
                      const isCommon = COMMON_CONDITIONS.some(c => c.toLowerCase() === issue.toLowerCase());
                      return (
                        <span
                          key={`${issue}-${idx}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${isCommon
                            ? 'bg-[#00E5FF]/10 text-[#00E5FF] border-[#00E5FF]/30 shadow-sm shadow-[#00E5FF]/5'
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 shadow-sm shadow-emerald-500/5'
                            }`}
                        >
                          <span>{issue}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveIssue(idx)}
                            className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-white/20 text-current transition-colors cursor-pointer"
                            title="Eliminar este daño"
                          >
                            <X size={11} />
                          </button>
                        </span>
                      );
                    })}
                    {selectedIssues.length === 0 && !customIssueInput && (
                      <span className="text-xs text-[#64748B] italic py-1">
                        Ningún daño preexistente agregado. Selecciona abajo o escribe aquí...
                      </span>
                    )}
                  </div>

                  {/* Input Integrado para Escribir Falla Manual */}
                  <div className="flex items-center gap-2 pt-2 border-t border-[#1E293B]">
                    <input
                      type="text"
                      value={customIssueInput}
                      onChange={e => setCustomIssueInput(e.target.value)}
                      onKeyDown={handleCustomInputKeyDown}
                      placeholder="Escribir otro daño o detalle manual y presionar Enter..."
                      className="flex-1 bg-transparent text-white text-xs placeholder-[#64748B] outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomIssue}
                      disabled={!customIssueInput.trim()}
                      className="px-2.5 py-1 rounded-lg bg-[#00E5FF]/20 text-[#00E5FF] hover:bg-[#00E5FF] hover:text-black font-bold text-xs transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
                    >
                      <Plus size={13} />
                      <span>Añadir</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Checklist de Fallas Comunes (Grilla 2 Columnas Pares) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-[#94A3B8] font-semibold">
                    Daños Comunes de Entrada (Atajos Rápidos)
                  </label>
                  <span className="text-[10px] text-[#64748B]">Click para agregar / quitar</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {COMMON_CONDITIONS.map(cond => {
                    const checked = isChipSelected(cond);
                    return (
                      <button
                        type="button"
                        key={cond}
                        onClick={() => toggleCondition(cond)}
                        className={`px-2.5 py-1.5 rounded-lg text-left text-[11px] transition-all flex items-center justify-between cursor-pointer border ${checked
                          ? 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/50 font-semibold shadow-sm shadow-[#00E5FF]/10'
                          : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white hover:border-[#334155]'
                          }`}
                      >
                        <span className="truncate pr-1">{cond}</span>
                        <span className={`w-3.5 h-3.5 shrink-0 rounded flex items-center justify-center border text-[9px] ${checked ? 'bg-[#00E5FF] border-[#00E5FF] text-black font-bold' : 'border-[#475569]'
                          }`}>
                          {checked && '✓'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Observaciones o Síntomas Adicionales */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[#94A3B8] font-semibold">
                    Observaciones Adicionales de Entrada
                  </label>
                  <span className="text-[10px] text-[#64748B]">Opcional</span>
                </div>
                <textarea
                  rows={2}
                  value={extraNotes}
                  onChange={e => setExtraNotes(e.target.value)}
                  placeholder="Detalles extra: ej. cliente indica que se cayó al agua, viene con protector, no trae chip..."
                  className="w-full px-3.5 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none text-xs resize-none"
                />
              </div>
            </div>

          </div>
        </div>

        {/* ======================================================== */}
        {/* COLUMNA 3: COTIZACIÓN, ANTICIPO Y EMISIÓN               */}
        {/* ======================================================== */}
        <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 md:p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#1E293B]">
              <div className="p-2 rounded-xl bg-[#00E5FF]/10 text-[#00E5FF]">
                <DollarSign size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  COTIZACIÓN
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Presupuesto acordado, anticipo y programación de entrega
                </p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              {/* Modalidad de Cotización: Acordada vs Pendiente Diagnóstico */}
              <div className="space-y-2">
                <label className="block text-[#94A3B8] font-semibold">
                  Modalidad de Cotización
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#131926] border border-[#1E293B] rounded-xl text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPendingQuote(false);
                      if (estimatedTotal === 0) setEstimatedTotal('');
                    }}
                    className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer ${!isPendingQuote
                      ? 'bg-[#00E5FF] text-black shadow-md shadow-[#00E5FF]/20 font-extrabold'
                      : 'text-[#94A3B8] hover:text-white'
                      }`}
                  >
                    Cotización Acordada
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPendingQuote(true);
                      setEstimatedTotal(0);
                    }}
                    className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer ${isPendingQuote
                      ? 'bg-[#F59E0B] text-black shadow-md shadow-[#F59E0B]/20 font-extrabold'
                      : 'text-[#94A3B8] hover:text-white'
                      }`}
                  >
                    Pendiente Diagnóstico (Bs. 0)
                  </button>
                </div>
              </div>

              {isPendingQuote ? (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-300 font-bold text-xs">
                    <Wrench size={13} />
                    <span>Equipo Ingresa en Diagnóstico</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Presupuesto fijado en <b>Bs. 0.00</b>. El técnico revisará el teléfono, consultará precios a las casetas y podrá ingresar el costo real en el Taller para avisar al cliente por WhatsApp.
                  </p>
                </div>
              ) : (
                /* Presupuesto Total Editable con auto-borrado del 0 al hacer foco */
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1.5">
                    Presupuesto Total Cotizado (Bs.) *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={estimatedTotal}
                      onFocus={e => {
                        if (e.target.value === '0') setEstimatedTotal('');
                        else e.target.select();
                      }}
                      onBlur={e => {
                        if (e.target.value === '' || isNaN(Number(e.target.value))) setEstimatedTotal(0);
                      }}
                      onChange={e => setEstimatedTotal(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full px-3.5 py-3 bg-[#131926] border border-[#1E293B] rounded-xl text-white text-lg font-bold placeholder-[#64748B] focus:border-[#00E5FF] outline-none"
                      placeholder="0.00"
                    />
                    <span className="absolute right-3.5 top-3.5 text-[#64748B] font-bold">Bs.</span>
                  </div>
                </div>
              )}

              {/* Anticipo al Ingresar con Switch Condicional */}
              <div className="p-4 bg-[#131926] border border-[#1E293B] rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-white uppercase tracking-wider">
                      Anticipo al Ingresar
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {hasDeposit ? 'El cliente entrega dinero adelantado' : 'Sin anticipo (cancela al retirar)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !hasDeposit;
                      setHasDeposit(next);
                      if (!next) {
                        setDepositCash(0);
                        setDepositQr(0);
                      }
                    }}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${hasDeposit ? 'bg-[#10B981]' : 'bg-[#334155]'
                      }`}
                    title={hasDeposit ? 'Desactivar anticipo' : 'Activar registro de anticipo'}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-md ${hasDeposit ? 'translate-x-6' : 'translate-x-1'
                        }`}
                    />
                  </button>
                </div>

                {/* Campos de Anticipo condicionados al switch */}
                {hasDeposit ? (
                  <div className="pt-2 border-t border-[#1E293B] space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#94A3B8] text-[11px] font-medium mb-1 flex items-center gap-1">
                          <DollarSign size={12} className="text-[#10B981]" />
                          Efectivo (Bs.)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={depositCash}
                          onFocus={e => {
                            if (e.target.value === '0') setDepositCash('');
                            else e.target.select();
                          }}
                          onBlur={e => {
                            if (e.target.value === '' || isNaN(Number(e.target.value))) setDepositCash(0);
                          }}
                          onChange={e => setDepositCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                          className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-lg text-white font-semibold outline-none focus:border-[#00E5FF]"
                          placeholder="0.00"
                        />
                      </div>
                      <div>
                        <label className="block text-[#94A3B8] text-[11px] font-medium mb-1 flex items-center gap-1">
                          <QrCode size={12} className="text-[#00E5FF]" />
                          QR / Banco (Bs.)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={depositQr}
                          onFocus={e => {
                            if (e.target.value === '0') setDepositQr('');
                            else e.target.select();
                          }}
                          onBlur={e => {
                            if (e.target.value === '' || isNaN(Number(e.target.value))) setDepositQr(0);
                          }}
                          onChange={e => setDepositQr(e.target.value === '' ? '' : parseFloat(e.target.value))}
                          className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-lg text-white font-semibold outline-none focus:border-[#00E5FF]"
                          placeholder="0.00"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 bg-[#0D121F] rounded-lg text-[11px] text-[#64748B] flex items-center gap-2 border border-[#1E293B]/50">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#64748B]"></span>
                    <span>No se registra dinero inicial. Se cobrará el 100% al momento del retiro.</span>
                  </div>
                )}

                <div className="pt-2 border-t border-[#1E293B] flex justify-between items-center text-xs">
                  <span className="text-[#94A3B8]">Saldo por Cobrar al Retirar:</span>
                  <span className="font-bold text-[#00E5FF] text-sm font-mono">
                    {formatMoney(calcRemaining())}
                  </span>
                </div>
              </div>

              {/* Fecha Promesa de Entrega con Horarios (Mañana, Tarde, Noche) y Hora */}
              <div className="p-4 bg-[#131926] border border-[#1E293B] rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-[#94A3B8] font-semibold flex items-center gap-1.5">
                    <Calendar size={14} className="text-[#00E5FF]" />
                    Fecha de Entrega Estimada
                  </label>
                  <span className="text-[10px] text-[#64748B]">Mínimo hoy</span>
                </div>

                <input
                  type="date"
                  min={todayStr}
                  value={deliveryPromiseDate}
                  onChange={e => setDeliveryPromiseDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF] font-semibold text-xs"
                />

                {/* Selector de Horarios / Turnos */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#94A3B8]">Turno de Entrega</span>
                    <span className="text-[10px] text-[#64748B]">
                      {deliveryShift ? 'Clic para desmarcar' : 'Rango de retiro'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDeliveryShift(prev => prev === 'MANANA' ? '' : 'MANANA');
                      }}
                      className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer border text-[11px] flex flex-col items-center gap-0.5 ${deliveryShift === 'MANANA'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-bold shadow-sm shadow-amber-500/10'
                        : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white'
                        }`}
                    >
                      <span>🌅 Mañana</span>
                      <span className="text-[9px] text-[#64748B]">09:00 - 12:30</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeliveryShift(prev => prev === 'TARDE' ? '' : 'TARDE');
                      }}
                      className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer border text-[11px] flex flex-col items-center gap-0.5 ${deliveryShift === 'TARDE'
                        ? 'bg-[#00E5FF]/20 text-[#00E5FF] border-[#00E5FF]/50 font-bold shadow-sm shadow-[#00E5FF]/10'
                        : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white'
                        }`}
                    >
                      <span>☀️ Tarde</span>
                      <span className="text-[9px] text-[#64748B]">14:30 - 18:30</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeliveryShift(prev => prev === 'NOCHE' ? '' : 'NOCHE');
                      }}
                      className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer border text-[11px] flex flex-col items-center gap-0.5 ${deliveryShift === 'NOCHE'
                        ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/50 font-bold shadow-sm shadow-indigo-500/10'
                        : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white'
                        }`}
                    >
                      <span>🌙 Noche</span>
                      <span className="text-[9px] text-[#64748B]">19:00 - 21:30</span>
                    </button>
                  </div>
                </div>

                {/* Aviso de Rango Abierto (Cuando el cliente vendrá en cualquier momento del turno) */}
                {deliveryShift && !deliveryTime && (
                  <div className="p-2.5 rounded-lg bg-[#0D121F] border border-[#1E293B] text-[11px] text-[#94A3B8] flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#00E5FF] animate-pulse"></span>
                      <span className="font-medium text-white">
                        {deliveryShift === 'MANANA' && 'Turno Mañana: 09:00 - 12:30'}
                        {deliveryShift === 'TARDE' && 'Turno Tarde: 14:30 - 18:30'}
                        {deliveryShift === 'NOCHE' && 'Turno Noche: 19:00 - 21:30'}
                      </span>
                    </span>
                    <span className="text-[10px] text-amber-400 font-semibold">Cualquier momento</span>
                  </div>
                )}

                {/* Hora Específica Opcional (Con auto-llenado en onFocus) */}
                <div className="pt-1">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-[#94A3B8] font-medium flex items-center gap-1">
                      <Clock size={12} className="text-[#00E5FF]" />
                      Hora Específica Estimada
                    </label>
                    {deliveryTime ? (
                      <button
                        type="button"
                        onClick={() => setDeliveryTime('')}
                        className="text-[10px] text-amber-400 hover:text-amber-300 font-semibold cursor-pointer underline"
                      >
                        Limpiar hora (Dejar en cualquier momento)
                      </button>
                    ) : (
                      <span className="text-[10px] text-[#64748B] italic">
                        Clic en la caja para sugerir hora
                      </span>
                    )}
                  </div>
                  <input
                    type="time"
                    value={deliveryTime}
                    onFocus={() => {
                      // Si no tiene hora colocada, auto-rellena con la hora sugerida del turno seleccionado
                      if (!deliveryTime) {
                        if (deliveryShift === 'MANANA') setDeliveryTime('12:00');
                        else if (deliveryShift === 'TARDE') setDeliveryTime('17:00');
                        else if (deliveryShift === 'NOCHE') setDeliveryTime('20:00');
                        else setDeliveryTime('17:00');
                      }
                    }}
                    onChange={e => setDeliveryTime(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-lg text-white font-mono text-xs outline-none focus:border-[#00E5FF]"
                  />

                  {/* Atajos Rápidos de Hora según el Turno (1 Clic) */}
                  {deliveryShift && (
                    <div className="pt-2 space-y-1">
                      <span className="text-[10px] text-[#64748B] block font-medium">
                        Atajos de hora para este turno (1 clic):
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {SHIFT_TIME_PRESETS[deliveryShift].map(time => (
                          <button
                            type="button"
                            key={time}
                            onClick={() => setDeliveryTime(time)}
                            className={`px-2 py-0.5 rounded text-[10px] font-mono transition-all cursor-pointer border ${deliveryTime === time
                              ? 'bg-[#00E5FF] text-black border-[#00E5FF] font-bold shadow-sm shadow-[#00E5FF]/20'
                              : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white hover:border-[#334155]'
                              }`}
                          >
                            {time}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Botón de Emisión */}
          <div className="pt-4 border-t border-[#1E293B]">
            <button
              type="submit"
              disabled={creatingOrder}
              className="w-full py-4 bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.99] text-[#080B11] font-extrabold rounded-xl shadow-lg shadow-[#00E5FF]/20 flex items-center justify-center gap-2 cursor-pointer transition-all text-sm disabled:opacity-50"
            >
              {creatingOrder ? (
                <span className="flex items-center gap-2">
                  <RefreshCw size={16} className="animate-spin" />
                  Emitiendo Ticket...
                </span>
              ) : (
                <span>Emitir Orden & Imprimir Ticket</span>
              )}
            </button>
          </div>

        </div>

      </form>

      {/* ======================================================== */}
      {/* MODAL DE ÉXITO CON TICKET Y BOTÓN WHATSAPP */}
      {/* ======================================================== */}
      {createdOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#0D121F] border border-[#00E5FF]/40 rounded-3xl p-6 md:p-8 max-w-lg w-full space-y-6 glow-cyan shadow-2xl">

            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-full bg-[#00E5FF]/10 text-[#00E5FF] border border-[#00E5FF]/30 flex items-center justify-center mx-auto glow-cyan-subtle">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-2xl font-extrabold text-white">¡Orden Recibida con Éxito!</h3>
              <p className="text-xs text-[#94A3B8]">
                El equipo ha sido registrado en el sistema PhoneFix
              </p>
            </div>

            {/* Ficha Resumen del Ticket */}
            <div className="bg-[#131926] border border-[#1E293B] rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex justify-between items-center pb-2 border-b border-[#1E293B]">
                <span className="text-[#94A3B8]">Número de Ticket:</span>
                <span className="text-base font-extrabold text-[#00E5FF] font-mono tracking-wider">
                  #{createdOrder.ticketNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Cliente:</span>
                <span className="font-semibold text-white">{createdOrder.clientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Dispositivo:</span>
                <span className="font-semibold text-white">{createdOrder.device}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Total Cotizado:</span>
                <span className="font-semibold text-white">{formatMoney(createdOrder.estimatedTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Anticipo Recibido:</span>
                <span className="font-semibold text-[#10B981]">{formatMoney(createdOrder.totalCollected)}</span>
              </div>
              {deliveryPromiseDate && (
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Promesa de Entrega:</span>
                  <span className="font-semibold text-amber-300">
                    {deliveryPromiseDate}
                    {deliveryShift && ` (${deliveryShift === 'MANANA' ? 'Mañana' : deliveryShift === 'TARDE' ? 'Tarde' : 'Noche'})`}
                    {deliveryTime ? ` a las ${deliveryTime}` : (deliveryShift ? ' - Rango abierto' : '')}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#1E293B]">
                <span className="text-[#94A3B8] font-bold">Saldo Pendiente:</span>
                <span className="font-bold text-[#00E5FF] text-sm">{formatMoney(createdOrder.remainingBalance)}</span>
              </div>
            </div>

            {/* Acciones */}
            <div className="space-y-3">
              <a
                href={createWhatsAppLink(
                  createdOrder.clientPhone,
                  `Hola ${createdOrder.clientName}, tu dispositivo ${createdOrder.device} fue recibido en PhoneFix Montero. Tu Ticket es #${createdOrder.ticketNumber}. Cotización: Bs. ${createdOrder.estimatedTotal}. Anticipo: Bs. ${createdOrder.totalCollected}. Saldo por pagar al retirar: Bs. ${createdOrder.remainingBalance}.${deliveryPromiseDate ? ` Entrega estimada: ${deliveryPromiseDate}${deliveryShift ? ` (${deliveryShift === 'MANANA' ? 'Turno Mañana' : deliveryShift === 'TARDE' ? 'Turno Tarde' : 'Turno Noche'})` : ''}${deliveryTime ? ` a las ${deliveryTime}` : ''}.` : ''} Garantía: 3 semanas.`
                )}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 bg-[#10B981] hover:bg-[#059669] text-white font-bold rounded-xl flex items-center justify-center gap-2 text-xs transition-all shadow-lg shadow-[#10B981]/20 cursor-pointer"
              >
                <MessageCircle size={18} />
                Enviar Comprobante por WhatsApp al Cliente
              </a>

              <button
                type="button"
                onClick={handleResetForm}
                className="w-full py-3 bg-[#1E293B] hover:bg-[#334155] text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
              >
                Registrar Otra Orden
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};