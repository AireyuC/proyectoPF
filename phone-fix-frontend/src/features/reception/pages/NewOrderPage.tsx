import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
  Calendar as CalendarIcon,
  AlertCircle,
  Wrench,
  X,
  Plus,
  Clock,
  ShieldAlert,
  Sparkles,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Printer,
  FileText
} from 'lucide-react';
import { PatternLock } from '../../../components/common/PatternLock';
import { DevicePhotoInspection } from '../components/DevicePhotoInspection';
import { DeviceColorSelector } from '../components/DeviceColorSelector';
import {
  CREATE_CLIENT,
  CREATE_REPAIR_ORDER,
  GET_CLIENTS,
  GET_CURRENT_CASH_SESSION,
  CREATE_PHOTO_UPLOAD_SESSION,
  GET_PHOTO_UPLOAD_SESSION,
  DISCARD_PHOTO_UPLOAD_SESSION,
  GENERATE_REPAIR_INVOICE
} from '../../../api/graphql';
import { formatMoney, createWhatsAppLink } from '../../../utils/format';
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

// ========================================================
// CATÁLOGO OFICIAL COMPLETO DE IPHONE (6 a 16 Pro Max)
// ========================================================
export const IPHONE_MODELS = [
  // Serie 16
  'iPhone 16 Pro Max',
  'iPhone 16 Pro',
  'iPhone 16 Plus',
  'iPhone 16',
  // Serie 15
  'iPhone 15 Pro Max',
  'iPhone 15 Pro',
  'iPhone 15 Plus',
  'iPhone 15',
  // Serie 14
  'iPhone 14 Pro Max',
  'iPhone 14 Pro',
  'iPhone 14 Plus',
  'iPhone 14',
  // Serie 13
  'iPhone 13 Pro Max',
  'iPhone 13 Pro',
  'iPhone 13',
  'iPhone 13 mini',
  // Serie 12
  'iPhone 12 Pro Max',
  'iPhone 12 Pro',
  'iPhone 12',
  'iPhone 12 mini',
  // Serie 11
  'iPhone 11 Pro Max',
  'iPhone 11 Pro',
  'iPhone 11',
  // Series X / SE
  'iPhone SE (3ra gen - 2022)',
  'iPhone SE (2da gen - 2020)',
  'iPhone XS Max',
  'iPhone XS',
  'iPhone XR',
  'iPhone X',
  // Serie 8
  'iPhone 8 Plus',
  'iPhone 8',
  // Serie 7
  'iPhone 7 Plus',
  'iPhone 7',
  // Serie 6
  'iPhone 6s Plus',
  'iPhone 6s',
  'iPhone 6 Plus',
  'iPhone 6'
];

// ========================================================
// CATÁLOGO GAMA ALTA Y POPULAR DE SAMSUNG GALAXY
// ========================================================
export const SAMSUNG_MODELS = [
  // Serie S24
  'Galaxy S24 Ultra',
  'Galaxy S24+',
  'Galaxy S24',
  // Serie S23
  'Galaxy S23 Ultra',
  'Galaxy S23+',
  'Galaxy S23',
  'Galaxy S23 FE',
  // Serie S22
  'Galaxy S22 Ultra',
  'Galaxy S22+',
  'Galaxy S22',
  // Serie S21
  'Galaxy S21 Ultra',
  'Galaxy S21+',
  'Galaxy S21',
  'Galaxy S21 FE',
  // Serie S20
  'Galaxy S20 Ultra',
  'Galaxy S20+',
  'Galaxy S20',
  'Galaxy S20 FE',
  // Plegables (Z Fold / Z Flip)
  'Galaxy Z Fold 6',
  'Galaxy Z Fold 5',
  'Galaxy Z Fold 4',
  'Galaxy Z Fold 3',
  'Galaxy Z Flip 6',
  'Galaxy Z Flip 5',
  'Galaxy Z Flip 4',
  'Galaxy Z Flip 3',
  // Serie Note
  'Galaxy Note 20 Ultra',
  'Galaxy Note 20',
  'Galaxy Note 10+',
  'Galaxy Note 10',
  // Serie A Populares
  'Galaxy A55 5G',
  'Galaxy A54 5G',
  'Galaxy A35 5G',
  'Galaxy A34 5G',
  'Galaxy A25 5G',
  'Galaxy A15',
  'Galaxy A14',
  'Galaxy A13',
  'Galaxy A12',
  'Galaxy A05s',
  'Galaxy A04e'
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
  'Cambio de Pantalla',
  'Cambio de Batería',
  'Pin de Carga',
  'Tapa Trasera',
  'Cambio de Glass',
  'Módulo Cámaras',
  'Altavoz / Parlante',
  'Micrófono',
  'Botones Power / Vol',
  'Señal / Antena',
  'Limpieza / Manto.',
  'Placa / No Enciende'
];

// Función para transformar automáticamente a mayúscula la primera letra de cada palabra
const toTitleCase = (val: string): string => {
  return val.replace(/(?:^|\s)\S/g, char => char.toUpperCase());
};

const COMMON_CONDITIONS = [
  'Pantalla rota / quebrada',
  'Tapa trasera rota',
  'Golpes / Abolladuras',
  'Equipo mojado / Humedad',
  'Cámara dañada',
  'No enciende',
  'Equipo en buen estado',
  'Táctil no responde',
  'Puerto de carga dañado',
  'Problema de batería',
  'Botones no responden',
  'Sin señal o Wi-Fi'
];

const SHIFT_TIME_PRESETS: Record<'MANANA' | 'TARDE', string[]> = {
  MANANA: ['08:30', '09:00', '10:00', '11:00', '11:30', '12:00'],
  TARDE: ['15:00', '16:00', '17:00', '18:00', '19:00', '19:30', '20:00']
};

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const WEEKDAY_NAMES = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];

export const NewOrderPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN' || (user as any)?.isSuperuser;

  // Estado del Formulario - Cliente
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientCi, setClientCi] = useState('');
  const [clientRefPhone, setClientRefPhone] = useState('');
  const [clientAddress, setClientAddress] = useState('');

  // Dispositivo
  const [deviceBrand, setDeviceBrand] = useState('');
  const [deviceModel, setDeviceModel] = useState('');
  const [deviceColor, setDeviceColor] = useState('');
  const [deviceImei, setDeviceImei] = useState('');
  const [devicePasscode, setDevicePasscode] = useState('');
  const [patternSequence, setPatternSequence] = useState<number[]>([]);

  // Diagnóstico Dividido: 1. Lo que el cliente quiere reparar (Burbujas dinámicas) vs 2. Estado físico al ingresar
  const [selectedRepairs, setSelectedRepairs] = useState<string[]>([]);
  const [customRepairInput, setCustomRepairInput] = useState('');

  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [customIssueInput, setCustomIssueInput] = useState('');
  const [extraNotes, setExtraNotes] = useState('');
  const [accessoriesNotes, setAccessoriesNotes] = useState('');

  // COTIZACIÓN y Anticipo
  const [isPendingQuote, setIsPendingQuote] = useState(false);
  const [estimatedTotal, setEstimatedTotal] = useState<number | ''>(0);
  const [hasDeposit, setHasDeposit] = useState(false);
  const [depositCash, setDepositCash] = useState<number | ''>(0);
  const [depositQr, setDepositQr] = useState<number | ''>(0);

  // Calendario Visual y Turnos de Entrega
  const [deliveryPromiseDate, setDeliveryPromiseDate] = useState('');
  const [calendarViewDate, setCalendarViewDate] = useState(() => new Date());
  const [deliveryShift, setDeliveryShift] = useState<'MANANA' | 'TARDE' | ''>('');
  const [deliveryTime, setDeliveryTime] = useState('');
  const timeInputRef = useRef<HTMLInputElement>(null);

  // Control de vista de Recepción (Pantalla inicial por botón vs Formulario activo con Ticket Reservado)
  const [isFormActive, setIsFormActive] = useState<boolean>(false);
  const [reservedTicketNumber, setReservedTicketNumber] = useState<string | null>(null);
  const [photoSessionToken, setPhotoSessionToken] = useState<string | null>(null);
  const [uploadedPhotosCount, setUploadedPhotosCount] = useState<number>(0);
  const [restoringToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem('phonefix_active_reception_session');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.token || null;
    } catch {
      return null;
    }
  });

  // Modo Solo Lectura para Administrador cuando Caja está Cerrada
  const [adminViewOnlyMode, setAdminViewOnlyMode] = useState(false);

  // Desplegables de Marca y Modelo (compatibles con iOS Safari y PC)
  const [isBrandDropdownOpen, setIsBrandDropdownOpen] = useState(false);
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const brandContainerRef = useRef<HTMLDivElement>(null);
  const modelContainerRef = useRef<HTMLDivElement>(null);

  // Cerrar desplegables al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (brandContainerRef.current && !brandContainerRef.current.contains(e.target as Node)) {
        setIsBrandDropdownOpen(false);
      }
      if (modelContainerRef.current && !modelContainerRef.current.contains(e.target as Node)) {
        setIsModelDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fecha de hoy en formato YYYY-MM-DD
  const todayStr = useMemo(() => {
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
  const { data: cashSessionData, loading: loadingCashSession } = useQuery<any>(GET_CURRENT_CASH_SESSION, {
    fetchPolicy: 'cache-and-network'
  });
  const isCajaOpen = cashSessionData?.currentCashSession && cashSessionData.currentCashSession.status === 'ABIERTA';

  const [createClientMutation] = useMutation<any>(CREATE_CLIENT);
  const [createOrderMutation, { loading: creatingOrder }] = useMutation<any>(CREATE_REPAIR_ORDER);
  const [createPhotoSessionMutation, { loading: startingSession }] = useMutation<any>(CREATE_PHOTO_UPLOAD_SESSION);
  const [discardPhotoSessionMutation, { loading: cancelingSession }] = useMutation<any>(DISCARD_PHOTO_UPLOAD_SESSION);
  const [generateReceiptMutation, { loading: generatingReceipt }] = useMutation<any>(GENERATE_REPAIR_INVOICE);

  // Si el recepcionista recargó la pestaña o navegó temporalmente a otro módulo, restaurar su reserva activa
  const { data: restoredSessionData } = useQuery<any>(GET_PHOTO_UPLOAD_SESSION, {
    variables: { token: restoringToken || '' },
    skip: !restoringToken || Boolean(photoSessionToken) || Boolean(createdOrder),
    fetchPolicy: 'network-only'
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

  // Persistir reserva activa de esta pestaña en sessionStorage mientras el formulario esté abierto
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

  // Iniciar Nueva Recepción y Reservar Ticket Exclusivo
  const handleStartNewReception = async () => {
    setErrorMessage('');
    if (!isCajaOpen && !adminViewOnlyMode) {
      return;
    }
    if (adminViewOnlyMode && !isCajaOpen) {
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
        setIsFormActive(true);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'No se pudo iniciar la reserva del ticket de recepción.');
    }
  };

  // Detección automática de cliente recurrente en base a CI o Celular
  const matchedClient = useMemo(() => {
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

  // Filtrado de Marcas para desplegable táctil / iOS
  const filteredBrands = useMemo(() => {
    if (!deviceBrand.trim()) return brandPresets;
    const term = deviceBrand.trim().toLowerCase();
    return brandPresets.filter((p: any) => p.brand.toLowerCase().includes(term));
  }, [brandPresets, deviceBrand]);

  // Filtrado de Modelos según búsqueda o marca seleccionada
  const filteredModels = useMemo<string[]>(() => {
    if (!deviceModel.trim()) return availableModels;
    const term = deviceModel.trim().toLowerCase();
    return availableModels.filter((m: string) => m.toLowerCase().includes(term));
  }, [availableModels, deviceModel]);

  // Selección de Marca: Al cambiar de marca, se limpia automáticamente el modelo y color
  const handleSelectBrand = (brandName: string) => {
    setDeviceBrand(brandName);
    setDeviceModel('');
    setDeviceColor('');
    setIsBrandDropdownOpen(false);
    setIsModelDropdownOpen(true);
  };

  const handleBrandChange = (val: string) => {
    setDeviceBrand(val);
    if (val.trim().toLowerCase() !== deviceBrand.trim().toLowerCase()) {
      setDeviceModel('');
      setDeviceColor('');
    }
    setIsBrandDropdownOpen(true);
  };

  const handleClearBrand = () => {
    setDeviceBrand('');
    setDeviceModel('');
    setDeviceColor('');
    setIsBrandDropdownOpen(true);
  };

  // Selección de Modelo
  const handleSelectModel = (modelName: string) => {
    setDeviceModel(modelName);
    setDeviceColor('');
    setIsModelDropdownOpen(false);
  };

  // Limpieza rápida del modelo en 1 solo clic
  const handleClearModel = () => {
    setDeviceModel('');
    setDeviceColor('');
    setIsModelDropdownOpen(true);
  };

  // ========================================================
  // LÓGICA DE REPARACIONES SOLICITADAS (SECCIÓN 1 - BURBUJAS)
  // ========================================================
  const isRepairSelected = (repair: string) => {
    return selectedRepairs.some(item => item.toLowerCase() === repair.toLowerCase());
  };

  const toggleRepair = (repair: string) => {
    setSelectedRepairs(prev => {
      const exists = prev.some(item => item.toLowerCase() === repair.toLowerCase());
      if (exists) {
        return prev.filter(item => item.toLowerCase() !== repair.toLowerCase());
      } else {
        return [...prev, repair];
      }
    });
  };

  const handleRemoveRepair = (indexToRemove: number) => {
    setSelectedRepairs(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleAddCustomRepair = () => {
    const raw = customRepairInput.trim();
    if (!raw) return;

    const itemsToAdd = raw
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    setSelectedRepairs(prev => {
      const updated = [...prev];
      for (const item of itemsToAdd) {
        if (!updated.some(u => u.toLowerCase() === item.toLowerCase())) {
          updated.push(item);
        }
      }
      return updated;
    });

    setCustomRepairInput('');
  };

  const handleCustomRepairKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddCustomRepair();
    } else if (e.key === 'Backspace' && !customRepairInput && selectedRepairs.length > 0) {
      handleRemoveRepair(selectedRepairs.length - 1);
    }
  };

  // ========================================================
  // LÓGICA DE CONDICIÓN FÍSICA DE ENTRADA (SECCIÓN 2 - BURBUJAS)
  // ========================================================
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
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddCustomIssue();
    } else if (e.key === 'Backspace' && !customIssueInput && selectedIssues.length > 0) {
      handleRemoveIssue(selectedIssues.length - 1);
    }
  };

  // ========================================================
  // CALENDARIO VISUAL INLINE
  // ========================================================
  const calendarDays = useMemo(() => {
    const year = calendarViewDate.getFullYear();
    const month = calendarViewDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Domingo
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days: Array<{ day: number; dateStr: string; isPast: boolean; isToday: boolean } | null> = [];

    // Celdas vacías antes del 1er día
    for (let i = 0; i < firstDayIndex; i++) {
      days.push(null);
    }

    // Celdas de los días del mes
    for (let day = 1; day <= totalDays; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isPast = dateStr < todayStr;
      const isToday = dateStr === todayStr;
      days.push({ day, dateStr, isPast, isToday });
    }

    return days;
  }, [calendarViewDate, todayStr]);

  const handlePrevMonth = () => {
    setCalendarViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const setPresetDay = (offsetDays: number) => {
    const target = new Date();
    target.setDate(target.getDate() + offsetDays);
    const year = target.getFullYear();
    const month = String(target.getMonth() + 1).padStart(2, '0');
    const day = String(target.getDate()).padStart(2, '0');
    const targetStr = `${year}-${month}-${day}`;
    setDeliveryPromiseDate(targetStr);
    setCalendarViewDate(new Date(target.getFullYear(), target.getMonth(), 1));
  };

  const calcRemaining = () => {
    const total = Number(estimatedTotal || 0);
    if (!hasDeposit) return total;
    const paid = Number(depositCash || 0) + Number(depositQr || 0);
    return Math.max(0, total - paid);
  };

  const clearFormFields = () => {
    setClientName('');
    setClientPhone('');
    setClientCi('');
    setClientRefPhone('');
    setClientAddress('');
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
    setExtraNotes('');
    setAccessoriesNotes('');
    setIsPendingQuote(false);
    setEstimatedTotal(0);
    setHasDeposit(false);
    setDepositCash(0);
    setDepositQr(0);
    setDeliveryPromiseDate('');
    setDeliveryShift('');
    setDeliveryTime('');
    setPhotoSessionToken(null);
    setReservedTicketNumber(null);
    setUploadedPhotosCount(0);
    setErrorMessage('');
  };

  const handleCancelReception = async () => {
    if (!window.confirm('¿Deseas cancelar esta recepción en curso? Se liberará el número de ticket reservado y se eliminarán las fotos temporales tomadas.')) {
      return;
    }
    if (photoSessionToken) {
      await discardPhotoSessionMutation({ variables: { sessionToken: photoSessionToken } }).catch(() => {});
    }
    sessionStorage.removeItem('phonefix_active_reception_session');
    clearFormFields();
    setCreatedOrder(null);
    setIsFormActive(false);
  };

  const handleResetForm = () => {
    sessionStorage.removeItem('phonefix_active_reception_session');
    clearFormFields();
    setCreatedOrder(null);
    setIsFormActive(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!isCajaOpen) {
      setErrorMessage('Operación bloqueada: La caja diaria se encuentra CERRADA. Debe realizar la Apertura de Caja antes de recibir órdenes.');
      return;
    }

    if (adminViewOnlyMode) {
      setErrorMessage('Operación no permitida: Se encuentra en Modo Consulta (Solo Lectura).');
      return;
    }

    if (!clientName.trim() || !clientPhone.trim()) {
      setErrorMessage('El nombre y celular del cliente son requeridos.');
      return;
    }
    if (!deviceBrand.trim() || !deviceModel.trim()) {
      setErrorMessage('La marca y modelo del dispositivo son obligatorios.');
      return;
    }

    // Validación de trabajo solicitado
    const allRepairs = [...selectedRepairs];
    if (customRepairInput.trim()) {
      const extraItems = customRepairInput.trim().split(',').map(s => s.trim()).filter(Boolean);
      for (const item of extraItems) {
        if (!allRepairs.some(u => u.toLowerCase() === item.toLowerCase())) {
          allRepairs.push(item);
        }
      }
    }

    if (allRepairs.length === 0) {
      setErrorMessage('Debe especificar al menos un trabajo solicitado o falla principal autorizada por el cliente.');
      return;
    }

    // Validación obligatoria de fotos de inspección
    if (uploadedPhotosCount === 0) {
      setErrorMessage('Se requiere registrar al menos una fotografía de inspección del equipo (o completar las fotos de los 6 lados) antes de emitir la orden.');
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
            phoneReference: clientRefPhone.trim() || null,
            address: clientAddress.trim() || null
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

      const shiftLabel = deliveryShift === 'MANANA' ? 'Mañana' : deliveryShift === 'TARDE' ? 'Tarde' : '';
      const scheduleInfo = deliveryPromiseDate
        ? `[Promesa: ${deliveryPromiseDate}${shiftLabel ? ` (${shiftLabel})` : ''}${deliveryTime ? ` ${deliveryTime}` : ''}]`
        : '';

      const workRequested = allRepairs.join(', ');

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
            accessoriesNotes: accessoriesNotes.trim() || null,
            estimatedTotal: Number(estimatedTotal || 0),
            depositCash: hasDeposit ? Number(depositCash || 0) : 0,
            depositQr: hasDeposit ? Number(depositQr || 0) : 0,
            deliveryPromiseDate: deliveryPromiseDate || null,
            photoSessionToken: photoSessionToken || null
          }
        }
      });

      setCreatedOrder({
        ...orderRes.data.createRepairOrder,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        device: `${deviceBrand.trim()} ${deviceModel.trim()}`
      });

      // La orden se emitió con éxito: limpiar tracking de sesión temporal para evitar descartes
      // Limpiar la reserva temporal tras emitir el pedido exitosamente y volver a cerrar formulario de fondo
      sessionStorage.removeItem('phonefix_active_reception_session');
      setIsFormActive(false);

      refetchClients();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al guardar la orden de trabajo.');
    }
  };

  const isLockedOverlay = !loadingCashSession && !isCajaOpen && !adminViewOnlyMode;

  return (
    <div className={`relative max-w-7xl mx-auto ${isLockedOverlay ? 'min-h-[75vh] overflow-hidden select-none' : 'space-y-6'}`}>

      {/* ======================================================== */}
      {/* CAPA DIFUMINADA DE CAJA CERRADA (DEBAJO DEL MENÚ z-40/50) */}
      {/* ======================================================== */}
      {isLockedOverlay && (
        <div className="absolute -inset-4 md:-inset-6 lg:-inset-8 z-30 flex items-center justify-center p-4 bg-[#080B11]/70 backdrop-blur-md animate-fade-in">
          <div className="bg-[#0D121F] border border-red-500/40 rounded-3xl p-6 md:p-8 max-w-lg w-full text-center space-y-6 shadow-2xl shadow-red-950/40">
            <div className="w-16 h-16 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/30 flex items-center justify-center mx-auto shadow-lg shadow-red-500/20">
              <Lock size={32} className="animate-pulse" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/20 text-red-300 border border-red-500/30 text-xs font-bold uppercase tracking-wider">
                <ShieldAlert size={14} />
                Acceso Restringido • Caja Cerrada
              </div>
              <h3 className="text-2xl font-extrabold text-white">Recepción Deshabilitada</h3>
              <p className="text-xs text-[#94A3B8] leading-relaxed max-w-md mx-auto">
                No es posible registrar nuevos ingresos de dispositivos ni recibir anticipos de dinero porque la caja diaria se encuentra <b>CERRADA</b>. Se requiere realizar la Apertura de Caja para habilitar operaciones.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 border-t border-[#1E293B]">
              <Link
                to="/caja"
                className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-500/25 transition-all cursor-pointer"
              >
                <KeyRound size={16} />
                Realizar Apertura de Caja
              </Link>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setAdminViewOnlyMode(true)}
                  className="w-full sm:w-auto px-5 py-3 bg-[#131926] hover:bg-[#1E293B] text-[#00E5FF] border border-[#00E5FF]/40 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
                >
                  <Eye size={16} />
                  Habilitar Modo Consulta (Solo Lectura)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Banner de Modo Consulta Activo para Administrador */}
      {adminViewOnlyMode && !isCajaOpen && (
        <div className="p-4 bg-gradient-to-r from-amber-500/15 via-[#131926] to-[#0D121F] border border-amber-500/40 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-200 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
              <Eye size={20} />
            </div>
            <div>
              <h5 className="text-xs font-bold text-white flex items-center gap-2">
                <span>Modo Consulta Activo (Administrador)</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold uppercase tracking-wider">
                  Solo Lectura
                </span>
              </h5>
              <p className="text-[11px] text-amber-300/80">
                La caja diaria está cerrada. Puede explorar formularios, clientes y catálogos, pero no podrá emitir órdenes ni registrar cobros.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAdminViewOnlyMode(false)}
              className="px-3.5 py-2 bg-[#131926] hover:bg-[#1E293B] text-amber-300 border border-amber-500/30 font-semibold rounded-xl text-xs cursor-pointer transition-all"
            >
              Salir de Modo Consulta
            </button>
            <Link
              to="/caja"
              className="px-4 py-2 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow-md"
            >
              <KeyRound size={14} />
              Abrir Caja
            </Link>
          </div>
        </div>
      )}

      {/* Título de Sección y Control de Reserva Activa */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-2xl font-extrabold text-white tracking-tight">
              Recepción de Equipos
            </h2>
            {isFormActive && reservedTicketNumber && (
              <span className="px-3 py-1 rounded-full bg-[#00E5FF]/15 border border-[#00E5FF]/40 text-[#00E5FF] font-mono text-xs font-extrabold tracking-wider shadow-sm glow-cyan-subtle">
                Ticket Reservado: #{reservedTicketNumber}
              </span>
            )}
          </div>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            {isFormActive
              ? 'Completa los datos del cliente, equipo e inspección fotográfica y confirma el pedido al final'
              : 'Inicia una recepción para reservar un número de ticket exclusivo sin colisiones paralelas'}
          </p>
        </div>

        {isFormActive && (
          <button
            type="button"
            disabled={cancelingSession || creatingOrder}
            onClick={handleCancelReception}
            className="px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 hover:text-red-300 text-xs font-bold flex items-center gap-2 transition cursor-pointer self-start sm:self-auto"
          >
            <X size={15} />
            <span>{cancelingSession ? 'Cancelando...' : 'Cancelar Recepción'}</span>
          </button>
        )}
      </div>

      {/* Alerta de Error */}
      {errorMessage && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3 text-red-400 text-sm">
          <AlertCircle size={20} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {!isFormActive ? (
        /* ======================================================== */
        /* VISTA INICIAL LIMPIA: BOTÓN PARA HABILITAR FORMULARIO    */
        /* ======================================================== */
        <div className="py-8 md:py-14 flex items-center justify-center">
          <div className="bg-[#0D121F] border border-[#1E293B] rounded-3xl p-8 md:p-12 max-w-2xl w-full text-center space-y-6 shadow-2xl relative overflow-hidden">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-[#00E5FF]/20 to-blue-600/10 border border-[#00E5FF]/40 text-[#00E5FF] flex items-center justify-center mx-auto glow-cyan-subtle">
              <Smartphone size={40} />
            </div>

            <div className="space-y-2 max-w-md mx-auto">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-[11px] font-bold uppercase tracking-wider">
                <Sparkles size={12} />
                Control de Recepción Paralela
              </span>
              <h3 className="text-2xl font-extrabold text-white">
                Registrar Ingreso de Dispositivo
              </h3>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Al presionar el botón se habilitará el formulario y se asignará automáticamente un <b>Nº de Ticket exclusivo</b> para este equipo, manteniendo aisladas sus fotografías y datos hasta confirmar el pedido.
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                disabled={startingSession || (!isCajaOpen && !adminViewOnlyMode)}
                onClick={handleStartNewReception}
                className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.98] text-[#080B11] font-extrabold rounded-2xl text-sm shadow-xl shadow-[#00E5FF]/25 inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50"
              >
                {startingSession ? (
                  <>
                    <RefreshCw size={18} className="animate-spin" />
                    <span>Reservando Ticket...</span>
                  </>
                ) : (
                  <>
                    <Plus size={20} strokeWidth={2.5} />
                    <span>Añadir Dispositivo / Iniciar Recepción</span>
                  </>
                )}
              </button>
            </div>

            <div className="pt-4 border-t border-[#1E293B]/70 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] text-[#94A3B8]">
              <div className="p-2.5 rounded-xl bg-[#131926]/80 border border-[#1E293B]">
                <strong className="text-white block">1. Reserva de Ticket</strong>
                <span>Sin choques entre usuarios</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#131926]/80 border border-[#1E293B]">
                <strong className="text-white block">2. Ficha & 6 Fotos</strong>
                <span>Cámara directa o QR externo</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#131926]/80 border border-[#1E293B]">
                <strong className="text-white block">3. Confirmar Pedido</strong>
                <span>Guardado único y WhatsApp</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Formulario Principal de 3 Columnas */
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
                        setClientName(toTitleCase(matchedClient.fullName));
                        if (matchedClient.phonePrimary) setClientPhone(matchedClient.phonePrimary);
                        if (matchedClient.phoneReference) setClientRefPhone(matchedClient.phoneReference);
                        if (matchedClient.ci) setClientCi(matchedClient.ci);
                        if (matchedClient.address) setClientAddress(matchedClient.address);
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
                  onChange={e => setClientName(toTitleCase(e.target.value))}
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

              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1.5">
                  Dirección <span className="text-[#64748B]">(Opcional)</span>
                </label>
                <input
                  type="text"
                  value={clientAddress}
                  onChange={e => setClientAddress(e.target.value)}
                  placeholder="Ej. Barrio Guabirá, C/ Bolívar #45"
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
                {/* SELECTOR DE MARCA (100% compatible con iOS y PC) */}
                <div ref={brandContainerRef} className="relative">
                  <label className="block text-[#94A3B8] font-semibold mb-1.5">Marca *</label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={deviceBrand}
                      onChange={e => handleBrandChange(e.target.value)}
                      onFocus={() => setIsBrandDropdownOpen(true)}
                      placeholder="Ej. Apple / Samsung"
                      className="w-full pl-3 pr-14 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none text-xs"
                    />
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center">
                      {deviceBrand && (
                        <button
                          type="button"
                          onClick={handleClearBrand}
                          className="p-1 rounded-md text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                          title="Borrar marca"
                        >
                          <X size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsBrandDropdownOpen(prev => !prev)}
                        className="p-1 rounded-md text-gray-400 hover:text-[#00E5FF] transition cursor-pointer"
                        title="Ver marcas"
                      >
                        <ChevronDown size={14} className={`transition-transform duration-200 ${isBrandDropdownOpen ? 'rotate-180 text-[#00E5FF]' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Menú desplegable táctil de Marcas */}
                  {isBrandDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-[#0D121F] border border-[#00E5FF]/40 rounded-xl shadow-2xl max-h-56 overflow-y-auto no-scrollbar p-1.5 space-y-0.5">
                      {filteredBrands.length > 0 ? (
                        filteredBrands.map((p: any) => {
                          const isSelected = deviceBrand.toLowerCase() === p.brand.toLowerCase();
                          return (
                            <button
                              key={p.brand}
                              type="button"
                              onClick={() => handleSelectBrand(p.brand)}
                              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${
                                isSelected
                                  ? 'bg-[#00E5FF]/20 text-[#00E5FF] font-bold'
                                  : 'text-gray-300 hover:bg-[#131926] hover:text-white'
                              }`}
                            >
                              <span>{p.brand}</span>
                              {isSelected && <Check size={13} className="text-[#00E5FF]" />}
                            </button>
                          );
                        })
                      ) : (
                        <div className="px-3 py-2 text-[11px] text-gray-400">
                          Usar "{deviceBrand}"
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* SELECTOR DE MODELO (Con borrado en 1 clic y desplegable) */}
                <div ref={modelContainerRef} className="relative">
                  <label className="block text-[#94A3B8] font-semibold mb-1.5">Modelo *</label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={deviceModel}
                      onChange={e => {
                        setDeviceModel(e.target.value);
                        setIsModelDropdownOpen(true);
                      }}
                      onFocus={() => setIsModelDropdownOpen(true)}
                      placeholder={availableModels.length > 0 ? "Seleccionar o escribir..." : "Ej. iPhone 15 Pro / S24 Ultra"}
                      className="w-full pl-3 pr-14 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none text-xs"
                    />
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center">
                      {deviceModel && (
                        <button
                          type="button"
                          onClick={handleClearModel}
                          className="p-1 rounded-md text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                          title="Borrar modelo completo"
                        >
                          <X size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsModelDropdownOpen(prev => !prev)}
                        className="p-1 rounded-md text-gray-400 hover:text-[#00E5FF] transition cursor-pointer"
                        title="Ver modelos"
                      >
                        <ChevronDown size={14} className={`transition-transform duration-200 ${isModelDropdownOpen ? 'rotate-180 text-[#00E5FF]' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Menú desplegable táctil de Modelos */}
                  {isModelDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-[#0D121F] border border-[#00E5FF]/40 rounded-xl shadow-2xl max-h-56 overflow-y-auto no-scrollbar p-1.5 space-y-0.5">
                      {filteredModels.length > 0 ? (
                        filteredModels.map((m: string) => {
                          const isSelected = deviceModel.toLowerCase() === m.toLowerCase();
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => handleSelectModel(m)}
                              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${
                                isSelected
                                  ? 'bg-[#00E5FF]/20 text-[#00E5FF] font-bold'
                                  : 'text-gray-300 hover:bg-[#131926] hover:text-white'
                              }`}
                            >
                              <span className="truncate">{m}</span>
                              {isSelected && <Check size={13} className="text-[#00E5FF] shrink-0" />}
                            </button>
                          );
                        })
                      ) : (
                        <div className="px-3 py-2 text-[11px] text-gray-400">
                          {availableModels.length === 0
                            ? 'Escribe el modelo o selecciona una marca'
                            : `Sin coincidencias para "${deviceModel}"`}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* SELECTOR DESPLEGABLE DE COLORES OFICIALES POR MODELO Y UNIVERSALES */}
              <DeviceColorSelector
                brand={deviceBrand}
                model={deviceModel}
                value={deviceColor}
                onChange={setDeviceColor}
              />

              {/* IMEI */}
              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1.5 flex items-center justify-between">
                  <span>IMEI del Equipo</span>
                  <span className="text-[10px] text-[#00E5FF] font-medium">Opcional (*#06#)</span>
                </label>
                <input
                  type="text"
                  value={deviceImei}
                  onChange={e => setDeviceImei(e.target.value)}
                  placeholder="15 dígitos (*#06#)"
                  className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none font-mono"
                />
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

            {/* SECCIÓN 1: LO QUE EL CLIENTE QUIERE REPARAR (BURBUJAS DINÁMICAS) */}
            <div className="p-4 bg-[#131926] border border-[#00E5FF]/30 rounded-2xl space-y-3.5 glow-cyan-subtle">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles size={14} className="text-[#00E5FF] shrink-0" />
                  <label className="text-xs font-bold text-[#00E5FF] uppercase tracking-wider">
                    1. Trabajo Solicitado por el Cliente *
                  </label>
                </div>
                <span className="text-[10px] text-[#00E5FF] font-medium">
                  {selectedRepairs.length} {selectedRepairs.length === 1 ? 'falla autorizada' : 'fallas autorizadas'}
                </span>
              </div>

              <p className="text-[11px] text-[#94A3B8] leading-tight">
                Reparaciones autorizadas para el presupuesto. Puedes seleccionar las sugerencias o escribir una personalizada.
              </p>

              {/* Contenedor Interactivo con Burbujas de Trabajo Solicitado */}
              <div className="bg-[#0D121F] border border-[#1E293B] rounded-xl p-2.5 min-h-[90px] focus-within:border-[#00E5FF] transition-all flex flex-col justify-between gap-2">
                {/* Zona de Burbujas */}
                <div className="flex flex-wrap gap-1.5 items-center">
                  {selectedRepairs.map((repair, idx) => {
                    const isCommon = COMMON_REPAIRS.some(r => r.toLowerCase() === repair.toLowerCase());
                    return (
                      <span
                        key={`${repair}-${idx}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                          isCommon
                            ? 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/40 shadow-sm shadow-[#00E5FF]/10'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm shadow-emerald-500/10'
                        }`}
                      >
                        <span>{repair}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveRepair(idx)}
                          className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-white/20 text-current transition-colors cursor-pointer"
                          title="Eliminar este trabajo"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    );
                  })}
                  {selectedRepairs.length === 0 && !customRepairInput && (
                    <span className="text-xs text-[#64748B] italic py-1">
                      Ningún trabajo agregado aún. Selecciona sugerencias abajo o escribe aquí...
                    </span>
                  )}
                </div>

                {/* Input Integrado para Escribir Trabajo Manual */}
                <div className="flex items-center gap-2 pt-2 border-t border-[#1E293B]">
                  <input
                    type="text"
                    value={customRepairInput}
                    onChange={e => setCustomRepairInput(e.target.value)}
                    onKeyDown={handleCustomRepairKeyDown}
                    placeholder="Escribir trabajo personalizado y presionar Enter..."
                    className="flex-1 bg-transparent text-white text-xs placeholder-[#64748B] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomRepair}
                    disabled={!customRepairInput.trim()}
                    className="px-2.5 py-1 rounded-lg bg-[#00E5FF]/20 text-[#00E5FF] hover:bg-[#00E5FF] hover:text-black font-bold text-xs transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    <Plus size={13} />
                    <span>Añadir</span>
                  </button>
                </div>
              </div>

              {/* Sugerencias Rápidas de Reparación (12 Chips en Pares - Réplica de Estado Físico) */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[#94A3B8] font-semibold text-[11px]">
                    Reparaciones Comunes (Atajos en Pares)
                  </label>
                  <span className="text-[10px] text-[#64748B]">Click para alternar</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {COMMON_REPAIRS.map(repair => {
                    const checked = isRepairSelected(repair);
                    return (
                      <button
                        type="button"
                        key={repair}
                        onClick={() => toggleRepair(repair)}
                        className={`px-2.5 py-1.5 rounded-lg text-left text-[11px] transition-all flex items-center justify-between cursor-pointer border ${
                          checked
                            ? 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/50 font-semibold shadow-sm shadow-[#00E5FF]/10'
                            : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white hover:border-[#334155]'
                        }`}
                      >
                        <span className="truncate pr-1">{repair}</span>
                        <span className={`w-3.5 h-3.5 shrink-0 rounded flex items-center justify-center border text-[9px] ${
                          checked ? 'bg-[#00E5FF] border-[#00E5FF] text-black font-bold' : 'border-[#475569]'
                        }`}>
                          {checked && '✓'}
                        </span>
                      </button>
                    );
                  })}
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
                <span className="text-[10px] text-[#00E5FF] font-medium">
                  {selectedIssues.length} {selectedIssues.length === 1 ? 'daño registrado' : 'daños registrados'}
                </span>
              </div>

              <p className="text-[11px] text-[#94A3B8] leading-tight">
                Registra detalles o daños preexistentes que el cliente <b>no</b> está pagando por reparar (protección del taller).
              </p>

              {/* Caja de Fallas con Burbujas / Tags Dinámicos */}
              <div className="bg-[#0D121F] border border-[#1E293B] rounded-xl p-2.5 min-h-[90px] focus-within:border-[#00E5FF] transition-all flex flex-col justify-between gap-2">
                {/* Zona de Burbujas */}
                <div className="flex flex-wrap gap-1.5 items-center">
                  {selectedIssues.map((issue, idx) => {
                    const isCommon = COMMON_CONDITIONS.some(c => c.toLowerCase() === issue.toLowerCase());
                    return (
                      <span
                        key={`${issue}-${idx}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                          isCommon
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

              {/* Checklist de Fallas Comunes (Grilla 2 Columnas Pares) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-[#94A3B8] font-semibold">
                    Daños Comunes de Entrada (Atajos Rápidos)
                  </label>
                  <span className="text-[10px] text-[#64748B]">Click para alternar</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {COMMON_CONDITIONS.map(cond => {
                    const checked = isChipSelected(cond);
                    return (
                      <button
                        type="button"
                        key={cond}
                        onClick={() => toggleCondition(cond)}
                        className={`px-2.5 py-1.5 rounded-lg text-left text-[11px] transition-all flex items-center justify-between cursor-pointer border ${
                          checked
                            ? 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/50 font-semibold shadow-sm shadow-[#00E5FF]/10'
                            : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white hover:border-[#334155]'
                        }`}
                      >
                        <span className="truncate pr-1">{cond}</span>
                        <span className={`w-3.5 h-3.5 shrink-0 rounded flex items-center justify-center border text-[9px] ${
                          checked ? 'bg-[#00E5FF] border-[#00E5FF] text-black font-bold' : 'border-[#475569]'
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

              {/* Accesorios Adquiridos / Incluidos en el Recibo */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[#94A3B8] font-semibold">
                    Accesorios Adquiridos / Dejados
                  </label>
                  <span className="text-[10px] text-[#64748B]">Opcional (Aparece en Recibo)</span>
                </div>
                <input
                  type="text"
                  value={accessoriesNotes}
                  onChange={e => setAccessoriesNotes(e.target.value)}
                  placeholder="Ej. Vidrio templado 9D, funda silicona, deja cargador..."
                  className="w-full px-3.5 py-2 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white placeholder-[#64748B] focus:border-[#00E5FF] outline-none text-xs"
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
                    className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer ${
                      !isPendingQuote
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
                    className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer ${
                      isPendingQuote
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
                    Presupuesto fijado en <b>Bs. 0.00</b>. El técnico revisará el teléfono, consultará repuestos y podrá ingresar el costo real en el Taller para avisar al cliente por WhatsApp.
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
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                      hasDeposit ? 'bg-[#10B981]' : 'bg-[#334155]'
                    }`}
                    title={hasDeposit ? 'Desactivar anticipo' : 'Activar registro de anticipo'}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-md ${
                        hasDeposit ? 'translate-x-6' : 'translate-x-1'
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

              {/* CALENDARIO VISUAL COMPLETO INLINE (SIN TENER QUE DAR CLIC EN UN INPUT) */}
              <div className="p-4 bg-[#131926] border border-[#1E293B] rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-[#94A3B8] font-semibold flex items-center gap-1.5">
                    <CalendarIcon size={14} className="text-[#00E5FF]" />
                    Fecha de Entrega Estimada
                  </label>
                  {deliveryPromiseDate && (
                    <button
                      type="button"
                      onClick={() => setDeliveryPromiseDate('')}
                      className="text-[10px] text-amber-400 hover:text-amber-300 font-semibold cursor-pointer underline"
                    >
                      Limpiar fecha
                    </button>
                  )}
                </div>

                {/* Atajos Rápidos de Días */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPresetDay(0)}
                    className="py-1 px-2 rounded-lg bg-[#0D121F] border border-[#1E293B] hover:border-[#00E5FF]/40 text-[#94A3B8] hover:text-white text-[10px] font-semibold transition-all text-center cursor-pointer"
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetDay(1)}
                    className="py-1 px-2 rounded-lg bg-[#0D121F] border border-[#1E293B] hover:border-[#00E5FF]/40 text-[#94A3B8] hover:text-white text-[10px] font-semibold transition-all text-center cursor-pointer"
                  >
                    Mañana
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetDay(2)}
                    className="py-1 px-2 rounded-lg bg-[#0D121F] border border-[#1E293B] hover:border-[#00E5FF]/40 text-[#94A3B8] hover:text-white text-[10px] font-semibold transition-all text-center cursor-pointer"
                  >
                    En 2 días
                  </button>
                </div>

                {/* Calendario Mensual Inline */}
                <div className="bg-[#0D121F] border border-[#1E293B] rounded-xl p-3 space-y-2">
                  {/* Cabecera del Mes */}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handlePrevMonth}
                      className="p-1 rounded-lg hover:bg-[#1E293B] text-[#94A3B8] hover:text-white transition cursor-pointer"
                      title="Mes anterior"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <span className="text-xs font-bold text-white tracking-wide">
                      {MONTH_NAMES[calendarViewDate.getMonth()]} {calendarViewDate.getFullYear()}
                    </span>
                    <button
                      type="button"
                      onClick={handleNextMonth}
                      className="p-1 rounded-lg hover:bg-[#1E293B] text-[#94A3B8] hover:text-white transition cursor-pointer"
                      title="Mes siguiente"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>

                  {/* Días de la semana */}
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#64748B]">
                    {WEEKDAY_NAMES.map(w => (
                      <div key={w} className="py-0.5">{w}</div>
                    ))}
                  </div>

                  {/* Celdas de Días */}
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {calendarDays.map((cell, idx) => {
                      if (!cell) {
                        return <div key={`empty-${idx}`} className="h-7" />;
                      }
                      const isSelected = deliveryPromiseDate === cell.dateStr;
                      return (
                        <button
                          type="button"
                          key={cell.dateStr}
                          disabled={cell.isPast}
                          onClick={() => setDeliveryPromiseDate(cell.dateStr)}
                          className={`h-7 rounded-lg text-xs font-semibold flex items-center justify-center transition-all cursor-pointer ${
                            cell.isPast
                              ? 'text-[#334155] cursor-not-allowed opacity-40'
                              : isSelected
                              ? 'bg-[#00E5FF] text-black font-extrabold shadow-md shadow-[#00E5FF]/30 scale-105 border border-[#00E5FF]'
                              : cell.isToday
                              ? 'border border-[#00E5FF]/50 text-[#00E5FF] hover:bg-[#00E5FF]/10'
                              : 'text-[#94A3B8] hover:text-white hover:bg-[#131926]'
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>

                  {/* Estado de Fecha Seleccionada */}
                  <div className="pt-2 border-t border-[#1E293B] flex items-center justify-between text-[11px]">
                    <span className="text-[#64748B]">Fecha elegida:</span>
                    <span className="font-bold text-[#00E5FF]">
                      {deliveryPromiseDate ? deliveryPromiseDate : 'Sin fecha (abierto)'}
                    </span>
                  </div>
                </div>

                {/* Selector de Horarios / Turnos */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#94A3B8]">Turno de Entrega</span>
                    <span className="text-[10px] text-[#64748B]">
                      {deliveryShift ? 'Clic para desmarcar' : 'Rango de retiro'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDeliveryShift(prev => prev === 'MANANA' ? '' : 'MANANA');
                      }}
                      className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer border text-[11px] flex flex-col items-center gap-0.5 ${
                        deliveryShift === 'MANANA'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-bold shadow-sm shadow-amber-500/10'
                          : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white'
                      }`}
                    >
                      <span>🌅 Mañana</span>
                      <span className="text-[9px] text-[#64748B]">08:00 - 12:00</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeliveryShift(prev => prev === 'TARDE' ? '' : 'TARDE');
                      }}
                      className={`py-2 px-1 rounded-lg text-center transition-all cursor-pointer border text-[11px] flex flex-col items-center gap-0.5 ${
                        deliveryShift === 'TARDE'
                          ? 'bg-[#00E5FF]/20 text-[#00E5FF] border-[#00E5FF]/50 font-bold shadow-sm shadow-[#00E5FF]/10'
                          : 'bg-[#0D121F] text-[#94A3B8] border-[#1E293B] hover:text-white'
                      }`}
                    >
                      <span>☀️ Tarde</span>
                      <span className="text-[9px] text-[#64748B]">14:00 - 20:00</span>
                    </button>
                  </div>
                </div>

                {/* Aviso de Rango Abierto */}
                {deliveryShift && !deliveryTime && (
                  <div className="p-2.5 rounded-lg bg-[#0D121F] border border-[#1E293B] text-[11px] text-[#94A3B8] flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#00E5FF] animate-pulse"></span>
                      <span className="font-medium text-white">
                        {deliveryShift === 'MANANA' && 'Turno Mañana: 08:00 - 12:00'}
                        {deliveryShift === 'TARDE' && 'Turno Tarde: 14:00 - 20:00'}
                      </span>
                    </span>
                    <span className="text-[10px] text-amber-400 font-semibold">Cualquier momento</span>
                  </div>
                )}

                {/* Hora Específica Opcional (Con apertura automática showPicker en clic) */}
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
                        Clic en la caja para seleccionar
                      </span>
                    )}
                  </div>
                  <input
                    ref={timeInputRef}
                    type="time"
                    value={deliveryTime}
                    onClick={() => {
                      try {
                        timeInputRef.current?.showPicker();
                      } catch (err) {}
                    }}
                    onFocus={() => {
                      if (!deliveryTime) {
                        if (deliveryShift === 'MANANA') setDeliveryTime('11:30');
                        else if (deliveryShift === 'TARDE') setDeliveryTime('18:00');
                        else setDeliveryTime('17:00');
                      }
                      try {
                        timeInputRef.current?.showPicker();
                      } catch (err) {}
                    }}
                    onChange={e => setDeliveryTime(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0D121F] border border-[#1E293B] rounded-lg text-white font-mono text-xs outline-none focus:border-[#00E5FF] cursor-pointer"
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
                            className={`px-2 py-0.5 rounded text-[10px] font-mono transition-all cursor-pointer border ${
                              deliveryTime === time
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

        </div>

        {/* ======================================================== */}
        {/* SECCIÓN COMPLETA: INSPECCIÓN FOTOGRÁFICA DE 6 LADOS      */}
        {/* ======================================================== */}
        <div className="col-span-1 lg:col-span-3 bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 md:p-6 shadow-xl">
          <DevicePhotoInspection
            sessionToken={photoSessionToken}
            reservedTicketNumber={reservedTicketNumber}
            onSessionTokenChange={setPhotoSessionToken}
            onPhotosCountChange={setUploadedPhotosCount}
            readOnly={adminViewOnlyMode && !isCajaOpen}
          />
        </div>

        {/* ======================================================== */}
        {/* BARRA FINAL DE CONFIRMACIÓN Y ENVÍO A BASE DE DATOS      */}
        {/* ======================================================== */}
        <div className="col-span-1 lg:col-span-3 bg-[#0D121F] border border-[#00E5FF]/30 rounded-2xl p-5 md:p-6 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4 glow-cyan-subtle">
          <div className="space-y-1 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <span className="text-xs font-extrabold text-white uppercase tracking-wider">
                Confirmación del Pedido
              </span>
              {reservedTicketNumber && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#00E5FF]/15 text-[#00E5FF] font-mono text-xs font-bold border border-[#00E5FF]/30">
                  #{reservedTicketNumber}
                </span>
              )}
            </div>
            {uploadedPhotosCount === 0 ? (
              <p className="text-xs text-amber-400 flex items-center justify-center sm:justify-start gap-1.5">
                <ShieldAlert size={14} />
                <span>Falta cargar al menos 1 fotografía de inspección antes de confirmar.</span>
              </p>
            ) : (
              <p className="text-xs text-emerald-400 flex items-center justify-center sm:justify-start gap-1.5">
                <CheckCircle2 size={14} />
                <span>{uploadedPhotosCount} de 6 fotos listas • Verifica los datos y presiona Aceptar para guardar la orden.</span>
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              disabled={cancelingSession || creatingOrder}
              onClick={handleCancelReception}
              className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-[#131926] hover:bg-red-500/15 border border-[#1E293B] hover:border-red-500/40 text-[#94A3B8] hover:text-red-300 font-bold text-xs transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={creatingOrder || !isCajaOpen || adminViewOnlyMode}
              className={`w-full sm:w-auto px-8 py-3.5 font-extrabold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all text-sm ${
                !isCajaOpen || adminViewOnlyMode
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30 cursor-not-allowed opacity-60'
                  : 'bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] hover:brightness-110 active:scale-[0.99] text-[#080B11] shadow-[#00E5FF]/20 cursor-pointer disabled:opacity-50'
              }`}
            >
              {creatingOrder ? (
                <span className="flex items-center gap-2">
                  <RefreshCw size={16} className="animate-spin" />
                  Guardando Pedido...
                </span>
              ) : adminViewOnlyMode ? (
                <span className="flex items-center gap-2">
                  <EyeOff size={16} />
                  Bloqueado en Modo Consulta
                </span>
              ) : !isCajaOpen ? (
                <span className="flex items-center gap-2">
                  <Lock size={16} />
                  Caja Cerrada
                </span>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  <span>Aceptar y Confirmar Recepción{reservedTicketNumber ? ` (#${reservedTicketNumber})` : ''}</span>
                </>
              )}
            </button>
          </div>
        </div>

      </form>
      )}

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
                    {deliveryShift && ` (${deliveryShift === 'MANANA' ? 'Mañana' : 'Tarde'})`}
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
              {createdOrder.invoicePdfUrl ? (
                <a
                  href={normalizeMediaUrl(createdOrder.invoicePdfUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-cyan-300 font-extrabold rounded-xl flex items-center justify-center gap-2 text-xs transition-all cursor-pointer"
                >
                  <Printer size={17} />
                  Ver / Imprimir Recibo PDF ({createdOrder.invoiceNumber || 'Eco-Tinta'})
                </a>
              ) : (
                <button
                  type="button"
                  disabled={generatingReceipt}
                  onClick={async () => {
                    try {
                      const res = await generateReceiptMutation({
                        variables: { ticketNumber: createdOrder.ticketNumber }
                      });
                      const updated = res.data?.generateRepairInvoice;
                      if (updated?.invoicePdfUrl) {
                        setCreatedOrder((prev: any) => ({
                          ...prev,
                          invoiceNumber: updated.invoiceNumber,
                          invoicePdfUrl: updated.invoicePdfUrl
                        }));
                        window.open(normalizeMediaUrl(updated.invoicePdfUrl), '_blank', 'noopener,noreferrer');
                      }
                    } catch (err: any) {
                      alert(err.message || 'No se pudo generar el recibo PDF.');
                    }
                  }}
                  className="w-full py-3 bg-[#131926] hover:bg-[#1E293B] border border-cyan-500/40 text-[#00E5FF] font-extrabold rounded-xl flex items-center justify-center gap-2 text-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  <FileText size={17} />
                  {generatingReceipt ? 'Generando Recibo PDF...' : 'Generar e Imprimir Recibo PDF'}
                </button>
              )}

              <a
                href={createWhatsAppLink(
                  createdOrder.clientPhone,
                  `Hola ${createdOrder.clientName}, tu dispositivo ${createdOrder.device} fue recibido en PhoneFix Montero. Tu Nº de Recibo/Orden es #${createdOrder.ticketNumber}. Cotización: Bs. ${createdOrder.estimatedTotal}. Anticipo: Bs. ${createdOrder.totalCollected}. Saldo por pagar al retirar: Bs. ${createdOrder.remainingBalance}.${deliveryPromiseDate ? ` Entrega estimada: ${deliveryPromiseDate}${deliveryShift ? ` (${deliveryShift === 'MANANA' ? 'Turno Mañana' : 'Turno Tarde'})` : ''}${deliveryTime ? ` a las ${deliveryTime}` : ''}.` : ''} Garantía: 3 semanas.`
                )}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 bg-[#10B981] hover:bg-[#059669] text-white font-bold rounded-xl flex items-center justify-center gap-2 text-xs transition-all shadow-lg shadow-[#10B981]/20 cursor-pointer"
              >
                <MessageCircle size={18} />
                Enviar Recibo por WhatsApp al Cliente
              </a>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="w-full py-3 bg-[#1E293B] hover:bg-[#334155] text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
                >
                  Volver a Recepción
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    handleResetForm();
                    await handleStartNewReception();
                  }}
                  className="w-full py-3 bg-[#00E5FF]/15 hover:bg-[#00E5FF]/25 border border-[#00E5FF]/40 text-[#00E5FF] font-extrabold rounded-xl text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus size={15} />
                  <span>Añadir Otro Dispositivo</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
