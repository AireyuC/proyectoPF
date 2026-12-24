import React, { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import { gql } from '@apollo/client';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  X,
  Zap,
  Wrench,
  ShieldCheck
} from 'lucide-react';
import { WhatsAppActionButton } from '../../../components/common/WhatsAppActionButton';
import { DevicePhotoInspection } from '../components/DevicePhotoInspection';
import { ClientSelectorSection, type SelectedClientInfo } from '../components/ClientSelectorSection';
import { DeviceAndSecuritySection } from '../components/DeviceAndSecuritySection';
import { WorkAndConditionSection } from '../components/WorkAndConditionSection';
import { QuoteAndScheduleSection } from '../components/QuoteAndScheduleSection';
import { QuickServicePanel } from '../components/QuickServicePanel';
import { ActiveQuickServicesList, type ActiveQuickOrder } from '../components/ActiveQuickServicesList';
import { WarrantyClaimPanel } from '../components/WarrantyClaimPanel';
import {
  CREATE_CLIENT,
  CREATE_REPAIR_ORDER,
  CONVERT_QUICK_SERVICE_TO_NORMAL,
  GET_CLIENTS,
  GET_CURRENT_CASH_SESSION,
  GET_REPAIR_ORDERS,
  CREATE_PHOTO_UPLOAD_SESSION,
  GET_PHOTO_UPLOAD_SESSION,
  DISCARD_PHOTO_UPLOAD_SESSION,
  GENERATE_REPAIR_INVOICE
} from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';
import { useAuth } from '../../../context/AuthContext';
import { normalizeMediaUrl } from '../../../utils/network';

const GET_DEVICE_BRAND_PRESETS = gql`
  query GetDeviceBrandPresets {
    deviceBrandPresets {
      brand
      models
    }
  }
`;

export const IPHONE_MODELS = [
  'iPhone 18 Pro Max', 'iPhone 18 Pro', 'iPhone 18 Air', 'iPhone 18',
  'iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone 17 Air', 'iPhone 17',
  'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16 Plus', 'iPhone 16', 'iPhone 16e',
  'iPhone 15 Pro Max', 'iPhone 15 Pro', 'iPhone 15 Plus', 'iPhone 15',
  'iPhone 14 Pro Max', 'iPhone 14 Pro', 'iPhone 14 Plus', 'iPhone 14',
  'iPhone 13 Pro Max', 'iPhone 13 Pro', 'iPhone 13', 'iPhone 13 mini',
  'iPhone 12 Pro Max', 'iPhone 12 Pro', 'iPhone 12', 'iPhone 12 mini',
  'iPhone 11 Pro Max', 'iPhone 11 Pro', 'iPhone 11',
  'iPhone SE (3ra gen - 2022)', 'iPhone SE (2da gen - 2020)',
  'iPhone XS Max', 'iPhone XS', 'iPhone XR', 'iPhone X',
  'iPhone 8 Plus', 'iPhone 8', 'iPhone 7 Plus', 'iPhone 7',
  'iPhone 6s Plus', 'iPhone 6s', 'iPhone 6 Plus', 'iPhone 6'
];

export const SAMSUNG_MODELS = [
  'Galaxy S26 Ultra', 'Galaxy S26+', 'Galaxy S26',
  'Galaxy S25 Ultra', 'Galaxy S25+', 'Galaxy S25', 'Galaxy S25 Edge', 'Galaxy S25 FE',
  'Galaxy S24 Ultra', 'Galaxy S24+', 'Galaxy S24', 'Galaxy S24 FE',
  'Galaxy S23 Ultra', 'Galaxy S23+', 'Galaxy S23', 'Galaxy S23 FE',
  'Galaxy S22 Ultra', 'Galaxy S22+', 'Galaxy S22',
  'Galaxy S21 Ultra', 'Galaxy S21+', 'Galaxy S21', 'Galaxy S21 FE',
  'Galaxy S20 Ultra', 'Galaxy S20+', 'Galaxy S20', 'Galaxy S20 FE',
  'Galaxy S10+', 'Galaxy S10', 'Galaxy S10e',
  'Galaxy Z Fold 7', 'Galaxy Z Fold 6', 'Galaxy Z Fold 5', 'Galaxy Z Fold 4', 'Galaxy Z Fold 3',
  'Galaxy Z Flip 7', 'Galaxy Z Flip 6', 'Galaxy Z Flip 5', 'Galaxy Z Flip 4', 'Galaxy Z Flip 3',
  'Galaxy Note 20 Ultra', 'Galaxy Note 20', 'Galaxy Note 10+', 'Galaxy Note 10',
  'Galaxy A56 5G', 'Galaxy A55 5G', 'Galaxy A54 5G', 'Galaxy A36 5G', 'Galaxy A35 5G', 'Galaxy A34 5G',
  'Galaxy A25 5G', 'Galaxy A16', 'Galaxy A15', 'Galaxy A14', 'Galaxy A13', 'Galaxy A12', 'Galaxy A06', 'Galaxy A05s', 'Galaxy A04e'
];

const DEFAULT_PRESETS = [
  { brand: 'Apple', models: IPHONE_MODELS },
  { brand: 'Samsung', models: SAMSUNG_MODELS },
  { brand: 'Xiaomi', models: ['Redmi Note 13 Pro+', 'Redmi Note 13 Pro', 'Redmi Note 13', 'Redmi 13C', 'Redmi Note 12', 'Redmi 12', 'Poco X6 Pro', 'Poco F5', 'Poco X5 Pro', 'Redmi 10', 'Redmi 9'] },
  { brand: 'Motorola', models: ['Edge 50 Ultra', 'Edge 40 Pro', 'Edge 40', 'Moto G84', 'Moto G54', 'Moto G52', 'Moto G31', 'Moto G22', 'Moto E22', 'Moto E20'] },
  { brand: 'Infinix', models: ['Zero 30', 'GT 10 Pro', 'Note 40 Pro', 'Note 30 Pro', 'Hot 40 Pro', 'Hot 30', 'Hot 20', 'Hot 12', 'Smart 8', 'Smart 7'] },
  { brand: 'Tecno Mobile', models: ['Camon 30 Premier', 'Camon 20', 'Spark 20 Pro+', 'Spark 20', 'Spark 10 Pro', 'Pova 5 Pro', 'Pova Neo 3'] },
  { brand: 'Honor', models: ['Magic 6 Pro', 'Magic 5 Pro', 'Honor 90', 'Honor 70', 'Honor X8b', 'Honor X7b', 'Honor X6a'] },
  { brand: 'Huawei', models: ['P60 Pro', 'Mate 50 Pro', 'Nova 11', 'Nova 10', 'Nova 9', 'P30 Lite', 'Y9 Prime', 'Y7a'] },
  { brand: 'Realme', models: ['Realme 12 Pro+', 'Realme 11 Pro', 'Realme C55', 'Realme C53', 'Realme C35', 'Realme GT Neo 3'] },
];

const COMMON_REPAIRS = [
  'Cambio de Pantalla', 'Cambio de Batería', 'Pin de Carga', 'Tapa Trasera',
  'Cambio de Glass', 'Módulo Cámaras', 'Altavoz / Parlante', 'Micrófono',
  'Botones Power / Vol', 'Señal / Antena', 'Limpieza / Manto.', 'Placa / No Enciende'
];

const COMMON_CONDITIONS = [
  'Pantalla rota / quebrada', 'Tapa trasera rota', 'Golpes / Abolladuras',
  'Equipo mojado / Humedad', 'Cámara dañada', 'No enciende',
  'Equipo en buen estado', 'Táctil no responde', 'Puerto de carga dañado',
  'Problema de batería', 'Botones no responden', 'Sin señal o Wi-Fi'
];

export const NewOrderPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN' || (user as any)?.isSuperuser;

  // Cliente seleccionado (NUNCA preseleccionado)
  const [selectedClient, setSelectedClient] = useState<SelectedClientInfo | null>(null);

  // Dispositivo y Seguridad
  const [deviceBrand, setDeviceBrand] = useState('');
  const [deviceModel, setDeviceModel] = useState('');
  const [deviceColor, setDeviceColor] = useState('');
  const [deviceImei, setDeviceImei] = useState('');
  const [devicePasscode, setDevicePasscode] = useState('');
  const [patternSequence, setPatternSequence] = useState<number[]>([]);

  // Trabajo solicitado (primero) y Estado físico (segundo)
  const [selectedRepairs, setSelectedRepairs] = useState<string[]>([]);
  const [customRepairInput, setCustomRepairInput] = useState('');
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [customIssueInput, setCustomIssueInput] = useState('');

  // Cotización, Adelanto y Calendario
  const [isPendingQuote, setIsPendingQuote] = useState(false);
  const [estimatedTotal, setEstimatedTotal] = useState<number | ''>('');
  const [hasDeposit, setHasDeposit] = useState(false);
  const [depositCash, setDepositCash] = useState<number | ''>('');
  const [depositQr, setDepositQr] = useState<number | ''>('');
  const [deliveryPromiseDate, setDeliveryPromiseDate] = useState('');
  const [calendarViewDate, setCalendarViewDate] = useState(() => new Date());
  const [deliveryShift, setDeliveryShift] = useState<'MANANA' | 'TARDE' | ''>('');
  const [deliveryTime, setDeliveryTime] = useState('');

  // Control de Reserva de Ticket y Sesión de Fotos
  const [isFormActive, setIsFormActive] = useState<boolean>(false);
  const [reservedTicketNumber, setReservedTicketNumber] = useState<string | null>(null);
  const [photoSessionToken, setPhotoSessionToken] = useState<string | null>(null);
  const [uploadedPhotosCount, setUploadedPhotosCount] = useState<number>(0);
  const [restoringToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem('phonefix_active_reception_session');
      return raw ? JSON.parse(raw)?.token || null : null;
    } catch {
      return null;
    }
  });

  const [adminViewOnlyMode, setAdminViewOnlyMode] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Queries y Mutaciones
  const { data: clientsData, refetch: refetchClients } = useQuery<any>(GET_CLIENTS, {
    variables: { search: '' },
    fetchPolicy: 'cache-and-network',
  });
  const { data: presetsData } = useQuery<any>(GET_DEVICE_BRAND_PRESETS);
  const { data: cashSessionData, loading: loadingCashSession } = useQuery<any>(GET_CURRENT_CASH_SESSION, {
    fetchPolicy: 'cache-and-network',
  });
  const isCajaOpen = cashSessionData?.currentCashSession?.status === 'ABIERTA';

  const [createClientMutation] = useMutation<any>(CREATE_CLIENT);
  const [createOrderMutation, { loading: creatingOrder }] = useMutation<any>(CREATE_REPAIR_ORDER);
  const [convertQuickMutation, { loading: convertingOrder }] = useMutation<any>(CONVERT_QUICK_SERVICE_TO_NORMAL, {
    refetchQueries: [{ query: GET_REPAIR_ORDERS, variables: { status: 'EN_PROCESO' } }],
  });
  const [createPhotoSessionMutation, { loading: startingSession }] = useMutation<any>(CREATE_PHOTO_UPLOAD_SESSION);
  const [discardPhotoSessionMutation, { loading: cancelingSession }] = useMutation<any>(DISCARD_PHOTO_UPLOAD_SESSION);
  const [generateReceiptMutation, { loading: generatingReceipt }] = useMutation<any>(GENERATE_REPAIR_INVOICE);

  // Modo Servicio Rápido, Garantía y Conversión a Diagnóstico
  const [searchParams, setSearchParams] = useSearchParams();
  const [isQuickMode, setIsQuickMode] = useState(false);
  const [isWarrantyMode, setIsWarrantyMode] = useState(false);
  const [warrantyFromTicket, setWarrantyFromTicket] = useState<string | null>(null);
  const [convertingQuickOrder, setConvertingQuickOrder] = useState<ActiveQuickOrder | null>(null);
  const [convertClientPhone, setConvertClientPhone] = useState('');
  const [convertClientPhoneRef, setConvertClientPhoneRef] = useState('');
  const [convertClientAddress, setConvertClientAddress] = useState('');
  const [quickToastMsg, setQuickToastMsg] = useState('');

  // Restaurar sesión activa si se recargó la pestaña
  const { data: restoredSessionData } = useQuery<any>(GET_PHOTO_UPLOAD_SESSION, {
    variables: { token: restoringToken || '' },
    skip: !restoringToken || Boolean(photoSessionToken) || Boolean(createdOrder),
    fetchPolicy: 'network-only',
  });

  useEffect(() => {
    if (!restoredSessionData) return;
    const s = restoredSessionData.photoUploadSession;
    if (s && !s.isExpired && s.status !== 'COMPLETO' && s.status !== 'EXPIRADO') {
      setPhotoSessionToken(s.token);
      setReservedTicketNumber(s.reservedTicketNumber || null);
      setUploadedPhotosCount(Array.isArray(s.photos) ? s.photos.length : 0);
      setIsFormActive(true);
    } else {
      sessionStorage.removeItem('phonefix_active_reception_session');
    }
  }, [restoredSessionData]);

  useEffect(() => {
    if (isFormActive && photoSessionToken && !createdOrder) {
      sessionStorage.setItem(
        'phonefix_active_reception_session',
        JSON.stringify({ token: photoSessionToken, reservedTicket: reservedTicketNumber })
      );
    } else if (!isFormActive || createdOrder) {
      sessionStorage.removeItem('phonefix_active_reception_session');
    }
  }, [isFormActive, photoSessionToken, reservedTicketNumber, createdOrder]);

  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const calendarDays = useMemo(() => {
    const year = calendarViewDate.getFullYear();
    const month = calendarViewDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const days: Array<{ day: number; dateStr: string; isPast: boolean; isToday: boolean } | null> = [];
    for (let i = 0; i < firstDayIndex; i++) days.push(null);
    for (let day = 1; day <= totalDays; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      days.push({ day, dateStr, isPast: dateStr < todayStr, isToday: dateStr === todayStr });
    }
    return days;
  }, [calendarViewDate, todayStr]);

  const setPresetDay = (offsetDays: number) => {
    const target = new Date();
    target.setDate(target.getDate() + offsetDays);
    const targetStr = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`;
    setDeliveryPromiseDate(targetStr);
    setCalendarViewDate(new Date(target.getFullYear(), target.getMonth(), 1));
  };

  // Totales para la cinta inferior (COTIZADO · ADELANTO · DEBE)
  const quotedNumeric = isPendingQuote ? 0 : Number(estimatedTotal || 0);
  const advanceNumeric = hasDeposit ? Number(depositCash || 0) + Number(depositQr || 0) : 0;
  const dueNumeric = Math.max(0, quotedNumeric - advanceNumeric);

  const brandPresets = presetsData?.deviceBrandPresets || DEFAULT_PRESETS;
  const clientsList: SelectedClientInfo[] = clientsData?.clients || [];

  const handleStartNewReception = async () => {
    setErrorMessage('');
    setQuickToastMsg('');
    if (!isCajaOpen && !adminViewOnlyMode) return;
    if (adminViewOnlyMode && !isCajaOpen) {
      setIsQuickMode(false);
      setConvertingQuickOrder(null);
      setIsFormActive(true);
      setReservedTicketNumber('MODO-CONSULTA');
      return;
    }
    try {
      const res = await createPhotoSessionMutation();
      const session = res.data?.createPhotoUploadSession;
      if (session?.token) {
        setPhotoSessionToken(session.token);
        setReservedTicketNumber(session.reservedTicketNumber || null);
        setUploadedPhotosCount(0);
        setIsQuickMode(false);
        setConvertingQuickOrder(null);
        setIsFormActive(true);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'No se pudo iniciar la reserva del ticket de recepción.');
    }
  };

  const handleStartQuickService = async () => {
    setErrorMessage('');
    setQuickToastMsg('');
    if (!isCajaOpen) {
      setErrorMessage('Caja Cerrada: Abre la caja diaria antes de registrar servicios rápidos.');
      return;
    }
    try {
      const res = await createPhotoSessionMutation();
      const session = res.data?.createPhotoUploadSession;
      if (session?.token) {
        setPhotoSessionToken(session.token);
        setReservedTicketNumber(session.reservedTicketNumber || null);
        setConvertingQuickOrder(null);
        setIsQuickMode(true);
        setIsFormActive(true);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'No se pudo reservar el ticket para el servicio rápido.');
    }
  };

  const handleStartWarrantyClaim = async (fromTicket?: string | null) => {
    setErrorMessage('');
    setQuickToastMsg('');
    if (!isCajaOpen) {
      setErrorMessage('Caja Cerrada: Abre la caja diaria antes de registrar un reingreso por garantía.');
      return;
    }
    try {
      const res = await createPhotoSessionMutation();
      const session = res.data?.createPhotoUploadSession;
      if (session?.token) {
        setPhotoSessionToken(session.token);
        setReservedTicketNumber(session.reservedTicketNumber || null);
        setConvertingQuickOrder(null);
        setIsQuickMode(false);
        setWarrantyFromTicket(fromTicket || null);
        setIsWarrantyMode(true);
        setIsFormActive(true);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'No se pudo reservar el ticket para el reingreso por garantía.');
    }
  };

  // Si llega con ?warrantyFrom=PF-XXXX desde Historial de Clientes, abrir directo el panel de Garantía
  useEffect(() => {
    const fromTk = searchParams.get('warrantyFrom');
    if (fromTk && isCajaOpen && !isFormActive) {
      setSearchParams({}, { replace: true });
      handleStartWarrantyClaim(fromTk);
    }
  }, [searchParams, isCajaOpen, isFormActive]);

  const handleEscalateQuickToNormal = async (order: ActiveQuickOrder) => {
    setErrorMessage('');
    setQuickToastMsg('');
    if (!isCajaOpen) {
      setErrorMessage('Caja Cerrada: Abre la caja diaria antes de pasar el equipo a Diagnóstico.');
      return;
    }
    try {
      // Crear una sesión de fotos limpia para capturar las 6 fotos del equipo manteniendo el ticket #PF existente
      const res = await createPhotoSessionMutation();
      const session = res.data?.createPhotoUploadSession;
      setPhotoSessionToken(session?.token || null);
      setReservedTicketNumber(order.ticketNumber);
      setUploadedPhotosCount(0);
      setConvertingQuickOrder(order);
      setSelectedClient({
        id: order.clientId,
        fullName: order.clientName,
        phonePrimary: order.clientPhone || '',
        ci: order.clientCi || null,
      });
      setConvertClientPhone(order.clientPhone || '');
      setConvertClientPhoneRef('');
      setConvertClientAddress('');
      setDeviceBrand(order.device.brand || '');
      setDeviceModel(order.device.model || '');
      setDeviceColor('');
      setDeviceImei('');
      setDevicePasscode('');
      setPatternSequence([]);
      setSelectedRepairs([]);
      setCustomRepairInput(`Revisión tras intento rápido (${order.issueDescription})`);
      setSelectedIssues([]);
      setCustomIssueInput('');
      setIsQuickMode(false);
      setIsFormActive(true);
    } catch (err: any) {
      setErrorMessage(err.message || 'No se pudo iniciar el formulario de conversión a Diagnóstico.');
    }
  };

  const clearFormFields = () => {
    setSelectedClient(null);
    setDeviceBrand('');
    setDeviceModel('');
    setDeviceColor('');
    setDeviceImei('');
    setDevicePasscode('');
    setPatternSequence([]);
    setSelectedRepairs([]);
    setCustomRepairInput('');
    setSelectedIssues([]);
    setCustomIssueInput('');
    setIsPendingQuote(false);
    setEstimatedTotal('');
    setHasDeposit(false);
    setDepositCash('');
    setDepositQr('');
    setDeliveryPromiseDate('');
    setDeliveryShift('');
    setDeliveryTime('');
    setPhotoSessionToken(null);
    setReservedTicketNumber(null);
    setUploadedPhotosCount(0);
    setErrorMessage('');
  };

  const handleCancelReception = async () => {
    if (!window.confirm('¿Descartar esta recepción en curso? Se liberará el ticket reservado y se eliminarán las fotos temporales.')) {
      return;
    }
    if (photoSessionToken) {
      await discardPhotoSessionMutation({ variables: { sessionToken: photoSessionToken } }).catch(() => {});
    }
    sessionStorage.removeItem('phonefix_active_reception_session');
    clearFormFields();
    setCreatedOrder(null);
    setIsQuickMode(false);
    setIsWarrantyMode(false);
    setWarrantyFromTicket(null);
    setConvertingQuickOrder(null);
    setIsFormActive(false);
  };

  const handleResetForm = () => {
    sessionStorage.removeItem('phonefix_active_reception_session');
    clearFormFields();
    setCreatedOrder(null);
    setIsQuickMode(false);
    setIsWarrantyMode(false);
    setWarrantyFromTicket(null);
    setConvertingQuickOrder(null);
    setIsFormActive(false);
  };

  const handleCreateClientInline = async (input: {
    fullName: string;
    phonePrimary: string;
    ci: string | null;
    phoneReference: string | null;
    address: string | null;
  }): Promise<SelectedClientInfo | null> => {
    const res = await createClientMutation({ variables: { input } });
    const created = res.data?.createClient;
    await refetchClients();
    return created || null;
  };

  // Helpers burbujas
  const toggleRepair = (repair: string) => {
    setSelectedRepairs((prev) =>
      prev.some((x) => x.toLowerCase() === repair.toLowerCase())
        ? prev.filter((x) => x.toLowerCase() !== repair.toLowerCase())
        : [...prev, repair]
    );
  };

  const addCustomRepair = () => {
    const items = customRepairInput.trim().split(',').map((s) => s.trim()).filter(Boolean);
    if (items.length === 0) return;
    setSelectedRepairs((prev) => {
      const next = [...prev];
      items.forEach((i) => {
        if (!next.some((u) => u.toLowerCase() === i.toLowerCase())) next.push(i);
      });
      return next;
    });
    setCustomRepairInput('');
  };

  const toggleCondition = (cond: string) => {
    setSelectedIssues((prev) =>
      prev.some((x) => x.toLowerCase() === cond.toLowerCase())
        ? prev.filter((x) => x.toLowerCase() !== cond.toLowerCase())
        : [...prev, cond]
    );
  };

  const addCustomIssue = () => {
    const items = customIssueInput.trim().split(',').map((s) => s.trim()).filter(Boolean);
    if (items.length === 0) return;
    setSelectedIssues((prev) => {
      const next = [...prev];
      items.forEach((i) => {
        if (!next.some((u) => u.toLowerCase() === i.toLowerCase())) next.push(i);
      });
      return next;
    });
    setCustomIssueInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!isCajaOpen) {
      setErrorMessage('Caja Cerrada: Abre la caja diaria antes de recibir órdenes.');
      return;
    }
    if (adminViewOnlyMode) {
      setErrorMessage('Operación bloqueada en Modo Consulta.');
      return;
    }
    if (!selectedClient) {
      setErrorMessage('Selecciona un cliente o registra uno nuevo con "+ Nuevo Cliente".');
      return;
    }
    if (!deviceBrand.trim() || !deviceModel.trim()) {
      setErrorMessage('La marca y el modelo del dispositivo son obligatorios.');
      return;
    }

    // Validación mínima de PIN (al menos 4 dígitos/caracteres) y Patrón (al menos 4 puntos conectados)
    if (patternSequence.length > 0 && patternSequence.length < 4) {
      setErrorMessage('El patrón de desbloqueo debe conectar al menos 4 puntos (o límpialo si el equipo no tiene patrón).');
      return;
    }
    if (patternSequence.length === 0 && devicePasscode.trim().length > 0 && devicePasscode.trim().length < 4) {
      setErrorMessage('El PIN o contraseña debe tener al menos 4 dígitos/caracteres (o déjalo vacío si el equipo no tiene clave).');
      return;
    }

    const allRepairs = [...selectedRepairs];
    if (customRepairInput.trim()) {
      customRepairInput.trim().split(',').map((s) => s.trim()).filter(Boolean).forEach((item) => {
        if (!allRepairs.some((u) => u.toLowerCase() === item.toLowerCase())) allRepairs.push(item);
      });
    }
    if (allRepairs.length === 0) {
      setErrorMessage('Indica al menos un Trabajo Solicitado o diagnóstico inicial.');
      return;
    }
    if (uploadedPhotosCount === 0) {
      setErrorMessage('Debes subir al menos 1 fotografía de inspección del equipo antes de confirmar.');
      return;
    }

    try {
      // Formato exacto de contraseñas preservado
      const passcodeFinal =
        patternSequence.length > 0
          ? `PATRÓN: ${patternSequence.join('-')}`
          : devicePasscode.trim() || null;

      const allIssues = [...selectedIssues];
      if (customIssueInput.trim()) {
        customIssueInput.trim().split(',').map((s) => s.trim()).filter(Boolean).forEach((item) => {
          if (!allIssues.some((u) => u.toLowerCase() === item.toLowerCase())) allIssues.push(item);
        });
      }

      const workRequested = allRepairs.join(', ');
      const physicalDesc = allIssues.join(', ');
      const shiftLabel = deliveryShift === 'MANANA' ? 'Mañana' : deliveryShift === 'TARDE' ? 'Tarde' : '';
      const scheduleInfo = deliveryPromiseDate
        ? `[Promesa: ${deliveryPromiseDate}${shiftLabel ? ` (${shiftLabel})` : ''}${deliveryTime ? ` ${deliveryTime}` : ''}]`
        : '';

      let finalIssueDescription = `SOLICITUD: ${workRequested}`;
      if (physicalDesc) finalIssueDescription += ` | INGRESO: ${physicalDesc}`;
      if (scheduleInfo) finalIssueDescription += ` | ${scheduleInfo}`;

      let orderRes;
      if (convertingQuickOrder) {
        if (!convertClientPhone.trim()) {
          setErrorMessage('Ingresa el número de Teléfono / WhatsApp del cliente para completar el ingreso a taller.');
          return;
        }
        orderRes = await convertQuickMutation({
          variables: {
            input: {
              ticketNumber: convertingQuickOrder.ticketNumber,
              clientPhone: convertClientPhone.trim(),
              clientPhoneReference: convertClientPhoneRef.trim() || null,
              clientAddress: convertClientAddress.trim() || null,
              brand: deviceBrand.trim(),
              model: deviceModel.trim(),
              color: deviceColor.trim() || null,
              imei: deviceImei.trim() || null,
              passcode: passcodeFinal,
              physicalCondition: allIssues,
              issueDescription: finalIssueDescription,
              authorizedWork: workRequested,
              estimatedTotal: quotedNumeric,
              depositCash: hasDeposit ? Number(depositCash || 0) : 0,
              depositQr: hasDeposit ? Number(depositQr || 0) : 0,
              deliveryPromiseDate: deliveryPromiseDate || null,
              photoSessionToken: photoSessionToken || null,
            },
          },
        });
        const converted = orderRes.data?.convertQuickServiceToNormal;
        if (converted) {
          sessionStorage.removeItem('phonefix_active_reception_session');
          setConvertingQuickOrder(null);
          setCreatedOrder({
            ...converted,
            device: `${deviceBrand.trim()} ${deviceModel.trim()}`,
            clientName: convertingQuickOrder.clientName,
            clientPhone: convertClientPhone.trim(),
            clientPhoneReference: convertClientPhoneRef.trim() || null,
          });
        }
        return;
      }

      orderRes = await createOrderMutation({
        variables: {
          input: {
            clientId: Number(selectedClient.id),
            brand: deviceBrand.trim(),
            model: deviceModel.trim(),
            color: deviceColor.trim() || null,
            imei: deviceImei.trim() || null,
            passcode: passcodeFinal,
            physicalCondition: allIssues,
            issueDescription: finalIssueDescription,
            authorizedWork: workRequested,
            accessoriesNotes: null,
            estimatedTotal: quotedNumeric,
            depositCash: hasDeposit ? Number(depositCash || 0) : 0,
            depositQr: hasDeposit ? Number(depositQr || 0) : 0,
            deliveryPromiseDate: deliveryPromiseDate || null,
            photoSessionToken: photoSessionToken || null,
          },
        },
      });

      const created = orderRes.data?.createRepairOrder;
      if (created) {
        sessionStorage.removeItem('phonefix_active_reception_session');
        setCreatedOrder({
          ...created,
          device: `${deviceBrand.trim()} ${deviceModel.trim()}`,
          clientName: selectedClient.fullName,
          clientPhone: selectedClient.phonePrimary,
          clientPhoneReference: selectedClient.phoneReference || null,
        });
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'No se pudo registrar la orden de recepción.');
    }
  };

  return (
    <div className="relative w-full max-w-[1440px] mx-auto pb-6 sm:pb-8">
      {/* CAPA DE BLOQUEO DE CAJA CERRADA (por debajo del menú desplegable lateral z-40) */}
      {!loadingCashSession && !isCajaOpen && !adminViewOnlyMode && (
        <div className="fixed inset-0 z-30 bg-[#080B11]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0D121F] border border-red-500/35 rounded-3xl p-7 max-w-md w-full text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
              <Lock size={28} />
            </div>
            <h3 className="text-xl font-extrabold text-white">Caja Diaria Cerrada</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Para recibir equipos, reservar tickets y cobrar adelantos debes abrir primero la sesión de caja diaria.
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <Link
                to="/caja"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#10B981] to-emerald-600 text-[#080B11] font-extrabold text-xs text-center"
              >
                Ir a Abrir Caja Diaria
              </Link>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setAdminViewOnlyMode(true)}
                  className="w-full py-2.5 rounded-xl bg-[#131926] border border-[#1E293B] text-slate-300 hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye size={14} /> Entrar en Modo Consulta (Solo Admin)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PANTALLA INICIAL DE RECEPCIÓN (2 TARJETAS + COLA VIVA DE TRABAJOS RÁPIDOS ABIERTOS) */}
      {!isFormActive ? (
        <div className="max-w-4xl mx-auto my-6 space-y-5">
          {quickToastMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold flex items-center justify-between gap-2">
              <span>{quickToastMsg}</span>
              <button type="button" onClick={() => setQuickToastMsg('')} className="text-emerald-200 hover:text-white cursor-pointer">
                <X size={14} />
              </button>
            </div>
          )}

          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Tarjeta 1: Ingreso Normal (flujo actual directo) */}
            <button
              type="button"
              disabled={startingSession || (!isCajaOpen && !adminViewOnlyMode)}
              onClick={handleStartNewReception}
              className="bg-[#0D121F] border border-[#1E293B] hover:border-[#00E5FF]/60 rounded-2xl p-5 text-left transition group cursor-pointer shadow-xl flex flex-col justify-between gap-3.5 disabled:opacity-50"
            >
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-2xl bg-[#00E5FF]/12 border border-[#00E5FF]/35 text-[#00E5FF] flex items-center justify-center">
                  {startingSession && !isQuickMode && !isWarrantyMode ? <RefreshCw size={20} className="animate-spin" /> : <Smartphone size={22} />}
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30">
                  Flujo Normal
                </span>
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white group-hover:text-[#00E5FF] transition flex items-center gap-1.5">
                  <Plus size={16} />
                  <span>Nuevo Ingreso</span>
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Formulario completo: 6 fotos, PIN/Patrón, estado físico, cotización y adelanto.
                </p>
              </div>
            </button>

            {/* Tarjeta 2: Servicio Rápido / Limpieza / Accesorio */}
            <button
              type="button"
              disabled={startingSession || !isCajaOpen}
              onClick={handleStartQuickService}
              className="bg-[#0D121F] border border-[#1E293B] hover:border-amber-400/60 rounded-2xl p-5 text-left transition group cursor-pointer shadow-xl flex flex-col justify-between gap-3.5 disabled:opacity-50"
            >
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-amber-400 flex items-center justify-center">
                  {startingSession && isQuickMode ? <RefreshCw size={20} className="animate-spin" /> : <Zap size={22} />}
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  En Curso
                </span>
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white group-hover:text-amber-300 transition">
                  ⚡ Servicio Rápido
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Limpiezas, registro de chip o accesorios sin bloquear Recepción.
                </p>
              </div>
            </button>

            {/* Tarjeta 3: Garantía / Reingreso */}
            <button
              type="button"
              disabled={startingSession || !isCajaOpen}
              onClick={() => handleStartWarrantyClaim(null)}
              className="bg-[#0D121F] border border-[#1E293B] hover:border-purple-400/60 rounded-2xl p-5 text-left transition group cursor-pointer shadow-xl flex flex-col justify-between gap-3.5 disabled:opacity-50"
            >
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-2xl bg-purple-500/15 border border-purple-400/35 text-purple-300 flex items-center justify-center">
                  {startingSession && isWarrantyMode ? <RefreshCw size={20} className="animate-spin" /> : <ShieldCheck size={22} />}
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30">
                  Reingreso
                </span>
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white group-hover:text-purple-300 transition">
                  🛡️ Garantía / Reingreso
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Busca el trabajo anterior, verifica vigencia y crea un reingreso vinculado.
                </p>
              </div>
            </button>
          </div>

          {/* Cola exclusiva de Trabajos Rápidos Abiertos */}
          <ActiveQuickServicesList
            onEscalateToNormal={handleEscalateQuickToNormal}
            onNotify={(msg) => setQuickToastMsg(msg)}
          />
        </div>
      ) : isWarrantyMode ? (
        <WarrantyClaimPanel
          reservedTicketNumber={reservedTicketNumber}
          photoSessionToken={photoSessionToken}
          onSessionTokenChange={setPhotoSessionToken}
          initialParentTicket={warrantyFromTicket}
          onCancel={handleCancelReception}
          onCreated={(tk, parentTk) => {
            sessionStorage.removeItem('phonefix_active_reception_session');
            setPhotoSessionToken(null);
            setReservedTicketNumber(null);
            setIsWarrantyMode(false);
            setWarrantyFromTicket(null);
            setIsFormActive(false);
            setQuickToastMsg(`🛡️ Reingreso por Garantía #${tk} (vinculado a #${parentTk}) enviado a Diagnóstico en Órdenes.`);
          }}
        />
      ) : isQuickMode ? (
        <QuickServicePanel
          reservedTicketNumber={reservedTicketNumber}
          photoSessionToken={photoSessionToken}
          brandPresets={brandPresets}
          clients={clientsList}
          onCancel={handleCancelReception}
          onRegistered={(tk) => {
            sessionStorage.removeItem('phonefix_active_reception_session');
            setPhotoSessionToken(null);
            setReservedTicketNumber(null);
            setIsQuickMode(false);
            setIsFormActive(false);
            setQuickToastMsg(`⚡ Ticket #${tk} registrado en Trabajos Rápidos Abiertos. Recepción libre.`);
          }}
        />
      ) : (
        /* FORMULARIO LIMPIO EN 2 COLUMNAS CON DIVISORES FINOS */
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Cabecera 1 sola línea */}
          <div className="pb-3.5 border-b border-[#1E293B] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-xl font-extrabold text-white tracking-tight">
                {convertingQuickOrder ? 'Completar Ingreso a Diagnóstico' : 'Nueva Recepción'}
              </h2>
              {reservedTicketNumber && (
                <span className="px-2.5 py-1 rounded-lg bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/35 font-mono font-extrabold text-xs">
                  #{reservedTicketNumber}
                </span>
              )}
              {convertingQuickOrder && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/35 text-[11px] font-bold flex items-center gap-1">
                  <Wrench size={12} /> Escalado desde Servicio Rápido
                </span>
              )}
              {adminViewOnlyMode && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/35 text-[11px] font-bold flex items-center gap-1">
                  <EyeOff size={12} /> Modo Consulta
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={cancelingSession || creatingOrder || convertingOrder}
              onClick={handleCancelReception}
              className="px-3 py-1.5 rounded-xl border border-rose-500/35 text-rose-400 hover:bg-rose-500/15 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              <X size={14} /> {convertingQuickOrder ? 'Volver (Mantener en Rápidos)' : 'Descartar y Liberar Ticket'}
            </button>
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Grid Principal 2 Columnas */}
          <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-6 items-start">
            {/* COLUMNA IZQUIERDA: 1. CLIENTE + 2. FOTOS */}
            <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5">
              {convertingQuickOrder ? (
                <section className="pb-4 mb-4 border-b border-[#1E293B]/60 text-xs space-y-2.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] block">
                    1. Completar Datos del Cliente
                  </span>
                  <div className="p-3 rounded-xl bg-[#131926] border border-[#1E293B] space-y-1">
                    <div className="font-bold text-white text-sm">{convertingQuickOrder.clientName}</div>
                    {convertingQuickOrder.clientCi && (
                      <div className="text-[11px] text-[#94A3B8]">CI: {convertingQuickOrder.clientCi}</div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-amber-300 mb-1">Teléfono / WhatsApp *</label>
                      <input
                        type="text"
                        required
                        value={convertClientPhone}
                        onChange={(e) => setConvertClientPhone(e.target.value)}
                        placeholder="Ej. 76543210"
                        className="w-full px-3 py-2 bg-[#080B11] border border-amber-400/50 focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Tel. Referencia (Opcional)</label>
                      <input
                        type="text"
                        value={convertClientPhoneRef}
                        onChange={(e) => setConvertClientPhoneRef(e.target.value)}
                        placeholder="Opcional"
                        className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Dirección (Opcional)</label>
                    <input
                      type="text"
                      value={convertClientAddress}
                      onChange={(e) => setConvertClientAddress(e.target.value)}
                      placeholder="Barrio / Calle..."
                      className="w-full px-3 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
                    />
                  </div>
                </section>
              ) : (
                <ClientSelectorSection
                  clients={clientsList}
                  selectedClient={selectedClient}
                  onSelectClient={setSelectedClient}
                  onCreateClient={handleCreateClientInline}
                />
              )}

              <section className="text-xs">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                    2. Inspección Fotográfica
                  </span>
                  <span className={`font-mono text-[11px] font-bold ${uploadedPhotosCount > 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {uploadedPhotosCount}/6
                  </span>
                </div>
                <DevicePhotoInspection
                  sessionToken={photoSessionToken}
                  reservedTicketNumber={reservedTicketNumber}
                  onSessionTokenChange={setPhotoSessionToken}
                  onPhotosCountChange={setUploadedPhotosCount}
                />
              </section>
            </div>

            {/* COLUMNA DERECHA: 3. EQUIPO/SEGURIDAD + 4. TRABAJO/ESTADO + 5. COTIZACIÓN */}
            <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5">
              <DeviceAndSecuritySection
                brandPresets={brandPresets}
                deviceBrand={deviceBrand}
                setDeviceBrand={setDeviceBrand}
                deviceModel={deviceModel}
                setDeviceModel={setDeviceModel}
                deviceColor={deviceColor}
                setDeviceColor={setDeviceColor}
                deviceImei={deviceImei}
                setDeviceImei={setDeviceImei}
                devicePasscode={devicePasscode}
                setDevicePasscode={setDevicePasscode}
                patternSequence={patternSequence}
                setPatternSequence={setPatternSequence}
              />

              <WorkAndConditionSection
                commonRepairs={COMMON_REPAIRS}
                selectedRepairs={selectedRepairs}
                customRepairInput={customRepairInput}
                setCustomRepairInput={setCustomRepairInput}
                onToggleRepair={toggleRepair}
                onRemoveRepair={(idx) => setSelectedRepairs((prev) => prev.filter((_, i) => i !== idx))}
                onAddCustomRepair={addCustomRepair}
                onCustomRepairKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addCustomRepair();
                  } else if (e.key === 'Backspace' && !customRepairInput && selectedRepairs.length > 0) {
                    setSelectedRepairs((prev) => prev.slice(0, -1));
                  }
                }}
                commonConditions={COMMON_CONDITIONS}
                selectedIssues={selectedIssues}
                customIssueInput={customIssueInput}
                setCustomIssueInput={setCustomIssueInput}
                onToggleCondition={toggleCondition}
                onRemoveIssue={(idx) => setSelectedIssues((prev) => prev.filter((_, i) => i !== idx))}
                onAddCustomIssue={addCustomIssue}
                onCustomIssueKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addCustomIssue();
                  } else if (e.key === 'Backspace' && !customIssueInput && selectedIssues.length > 0) {
                    setSelectedIssues((prev) => prev.slice(0, -1));
                  }
                }}
              />

              <QuoteAndScheduleSection
                isPendingQuote={isPendingQuote}
                setIsPendingQuote={setIsPendingQuote}
                estimatedTotal={estimatedTotal}
                setEstimatedTotal={setEstimatedTotal}
                hasDeposit={hasDeposit}
                setHasDeposit={setHasDeposit}
                depositCash={depositCash}
                setDepositCash={setDepositCash}
                depositQr={depositQr}
                setDepositQr={setDepositQr}
                deliveryPromiseDate={deliveryPromiseDate}
                setDeliveryPromiseDate={setDeliveryPromiseDate}
                calendarViewDate={calendarViewDate}
                calendarDays={calendarDays}
                onPrevMonth={() =>
                  setCalendarViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                }
                onNextMonth={() =>
                  setCalendarViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                }
                onPresetDay={setPresetDay}
                deliveryShift={deliveryShift}
                setDeliveryShift={setDeliveryShift}
                deliveryTime={deliveryTime}
                setDeliveryTime={setDeliveryTime}
              />
            </div>
          </div>

          {/* CINTA INFERIOR FIJA: SOLO COTIZADO · ADELANTO · DEBE + BOTÓN CONFIRMAR */}
          <div className="sticky bottom-0 -mx-3 sm:-mx-4 md:-mx-6 lg:-mx-8 mt-6 z-20 bg-[#131926]/95 backdrop-blur-md border-t border-[#1E293B] px-3 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-2xl">
            <div className="grid grid-cols-3 gap-2 w-full sm:w-auto sm:flex sm:items-center sm:gap-6">
              <div>
                <span className="block text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                  COTIZADO
                </span>
                <strong className="font-mono text-sm sm:text-base text-white">
                  {formatMoney(quotedNumeric)}
                </strong>
              </div>
              <div>
                <span className="block text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                  ADELANTO
                </span>
                <strong className="font-mono text-sm sm:text-base text-emerald-400">
                  {formatMoney(advanceNumeric)}
                </strong>
              </div>
              <div>
                <span className="block text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                  DEBE
                </span>
                <strong className="font-mono text-sm sm:text-base text-amber-400">
                  {formatMoney(dueNumeric)}
                </strong>
              </div>
              {uploadedPhotosCount === 0 && (
                <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-amber-300 font-semibold">
                  <ShieldAlert size={14} /> Falta al menos 1 foto
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={creatingOrder || !isCajaOpen || adminViewOnlyMode}
              className={`w-full sm:w-auto justify-center px-5 sm:px-6 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm flex items-center gap-2 transition cursor-pointer shadow-lg ${
                !isCajaOpen || adminViewOnlyMode
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/35 cursor-not-allowed'
                  : 'bg-emerald-500 hover:brightness-110 active:scale-[0.99] text-[#04130D] shadow-emerald-500/20 disabled:opacity-50'
              }`}
            >
              {creatingOrder ? (
                <>
                  <RefreshCw size={15} className="animate-spin" />
                  <span>Emitiendo Ticket...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  <span>
                    Confirmar y Emitir Ticket{reservedTicketNumber ? ` #${reservedTicketNumber}` : ''}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* MODAL DE ÉXITO CON RECIBO PDF Y WHATSAPP */}
      {createdOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#0D121F] border border-[#00E5FF]/40 rounded-3xl p-6 md:p-8 max-w-lg w-full space-y-5 shadow-2xl">
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 rounded-full bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/35 flex items-center justify-center mx-auto">
                <CheckCircle2 size={28} />
              </div>
              <h3 className="text-xl font-extrabold text-white">¡Orden Recibida con Éxito!</h3>
              <p className="text-xs text-[#94A3B8]">El equipo ya ingresó a Taller Activo.</p>
            </div>

            <div className="bg-[#131926] border border-[#1E293B] rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex justify-between items-center pb-2 border-b border-[#1E293B]">
                <span className="text-[#94A3B8]">Nº de Ticket:</span>
                <span className="text-base font-extrabold text-[#00E5FF] font-mono">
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
                <span className="text-[#94A3B8]">Cotizado:</span>
                <span className="font-mono font-bold text-white">{formatMoney(createdOrder.estimatedTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Adelanto:</span>
                <span className="font-mono font-bold text-emerald-400">{formatMoney(createdOrder.totalCollected)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#1E293B]">
                <span className="text-[#94A3B8] font-bold">Debe al Retirar:</span>
                <span className="font-mono font-extrabold text-[#00E5FF] text-sm">
                  {formatMoney(createdOrder.remainingBalance)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              {createdOrder.invoicePdfUrl ? (
                <a
                  href={normalizeMediaUrl(createdOrder.invoicePdfUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-cyan-300 font-extrabold rounded-xl flex items-center justify-center gap-2 text-xs transition"
                >
                  <Printer size={16} /> Ver / Imprimir Recibo PDF ({createdOrder.invoiceNumber || 'Eco-Tinta'})
                </a>
              ) : (
                <button
                  type="button"
                  disabled={generatingReceipt}
                  onClick={async () => {
                    try {
                      const res = await generateReceiptMutation({
                        variables: { ticketNumber: createdOrder.ticketNumber },
                      });
                      const updated = res.data?.generateRepairInvoice;
                      if (updated?.invoicePdfUrl) {
                        setCreatedOrder((prev: any) => ({
                          ...prev,
                          invoiceNumber: updated.invoiceNumber,
                          invoicePdfUrl: updated.invoicePdfUrl,
                        }));
                        window.open(normalizeMediaUrl(updated.invoicePdfUrl), '_blank', 'noopener,noreferrer');
                      }
                    } catch (err: any) {
                      alert(err.message || 'No se pudo generar el recibo PDF.');
                    }
                  }}
                  className="w-full py-2.5 bg-[#131926] hover:bg-[#1E293B] border border-cyan-500/40 text-[#00E5FF] font-extrabold rounded-xl flex items-center justify-center gap-2 text-xs transition cursor-pointer disabled:opacity-50"
                >
                  <FileText size={16} />
                  {generatingReceipt ? 'Generando Recibo PDF...' : 'Generar e Imprimir Recibo PDF'}
                </button>
              )}

              <div className="w-full flex justify-center">
                <WhatsAppActionButton
                  phonePrimary={createdOrder.clientPhone}
                  phoneReference={createdOrder.clientPhoneReference}
                  message={`Hola ${createdOrder.clientName}, tu dispositivo ${createdOrder.device} fue recibido en PhoneFix Montero. Tu Nº de Recibo/Orden es #${createdOrder.ticketNumber}. Cotizado: Bs. ${createdOrder.estimatedTotal}. Adelanto: Bs. ${createdOrder.totalCollected}. Saldo por pagar al retirar: Bs. ${createdOrder.remainingBalance}.${deliveryPromiseDate ? ` Entrega estimada: ${deliveryPromiseDate}${deliveryShift ? ` (${deliveryShift === 'MANANA' ? 'Turno Mañana' : 'Turno Tarde'})` : ''}${deliveryTime ? ` a las ${deliveryTime}` : ''}.` : ''} Garantía: 3 semanas.`}
                  label={<span>Enviar Recibo por WhatsApp</span>}
                  iconSize={16}
                  className="w-full py-2.5 px-4 bg-[#10B981] hover:bg-[#059669] text-white font-bold rounded-xl flex items-center justify-center gap-2 text-xs transition cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="w-full py-2.5 bg-[#1E293B] hover:bg-[#334155] text-white font-bold rounded-xl text-xs cursor-pointer"
                >
                  Volver a Recepción
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    handleResetForm();
                    await handleStartNewReception();
                  }}
                  className="w-full py-2.5 bg-[#00E5FF]/15 hover:bg-[#00E5FF]/25 border border-[#00E5FF]/40 text-[#00E5FF] font-extrabold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus size={14} /> Añadir Otro Dispositivo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
