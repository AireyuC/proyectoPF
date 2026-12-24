// src/features/reception/components/DevicePhotoInspection.tsx
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  Smartphone,
  CheckCircle2,
  QrCode,
  Upload,
  X,
  Copy,
  Check,
  RefreshCw,
  Maximize2,
  Download,
  Wifi,
  Edit3,
  RotateCcw,
  CameraOff,
  ChevronLeft,
  ChevronRight,
  Lock
} from 'lucide-react';
import {
  GET_PHOTO_UPLOAD_SESSION,
  CREATE_PHOTO_UPLOAD_SESSION,
  REOPEN_PHOTO_UPLOAD_SESSION,
  ROTATE_PHOTO_SESSION_TOKEN,
  UPLOAD_SESSION_PHOTO,
  UPLOAD_DEVICE_PHOTO
} from '../../../api/graphql';
import { compressImageToWebP, exportCanvasToCompressedDataUrl } from '../../../utils/imageCompression';
import { normalizeMediaUrl } from '../../../utils/network';

export interface DevicePhotoItem {
  id?: number | string;
  side: string;
  s3Key: string;
  publicUrl: string;
  createdAt?: string;
  fileName?: string;
  format?: string;
}

interface SideDef {
  key: string;
  label: string;
  shortLabel: string;
  description: string;
}

export const INSPECTION_SIDES: SideDef[] = [
  {
    key: 'FRONTAL',
    label: 'Frontal',
    shortLabel: 'Frontal',
    description: 'Pantalla encendida/apagada, cristal y bordes',
  },
  {
    key: 'TRASERA',
    label: 'Trasera',
    shortLabel: 'Trasera',
    description: 'Tapa posterior, módulo de lentes y logos',
  },
  {
    key: 'SUPERIOR',
    label: 'Borde Superior',
    shortLabel: 'Superior',
    description: 'Canto superior, marco y micrófono secundario',
  },
  {
    key: 'INFERIOR',
    label: 'Borde Inferior',
    shortLabel: 'Inferior',
    description: 'Puerto USB/Lightning, altavoz y tornillos',
  },
  {
    key: 'IZQUIERDO',
    label: 'Borde Izquierdo',
    shortLabel: 'Izquierdo',
    description: 'Bisel, bandeja SIM y botones de volumen',
  },
  {
    key: 'DERECHO',
    label: 'Borde Derecho',
    shortLabel: 'Derecho',
    description: 'Bisel, botón Power y huella dactilar',
  },
];

interface DevicePhotoInspectionProps {
  sessionToken?: string | null;
  reservedTicketNumber?: string | null;
  onSessionTokenChange?: (token: string | null) => void;
  ticketNumber?: string;
  existingPhotos?: DevicePhotoItem[];
  readOnly?: boolean;
  onPhotoUploaded?: () => void;
  onPhotosCountChange?: (count: number) => void;
}

export const DevicePhotoInspection: React.FC<DevicePhotoInspectionProps> = ({
  sessionToken,
  reservedTicketNumber,
  onSessionTokenChange,
  ticketNumber,
  existingPhotos = [],
  readOnly = false,
  onPhotoUploaded,
  onPhotosCountChange
}) => {
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ 
    url: string; 
    sideLabel: string;
    fileName?: string;
    format?: string;
  } | null>(null);
  const [uploadingSide, setUploadingSide] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Cámara Web de la PC
  const [isWebcamOpen, setIsWebcamOpen] = useState(false);
  const [webcamSide, setWebcamSide] = useState<string>('FRONTAL');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCapturingWebcam, setIsCapturingWebcam] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Cache buster para forzar actualización de fotos al ser reemplazadas
  const [photoVersion, setPhotoVersion] = useState<number>(Date.now());

  // Gestión dinámica de IP para conexión móvil
  const [detectedLanIp, setDetectedLanIp] = useState<string>('');
  const [customLanIp, setCustomLanIp] = useState<string>(() => {
    return typeof window !== 'undefined' ? (localStorage.getItem('phonefix_mobile_lan_ip') || '') : '';
  });
  const [availableIps, setAvailableIps] = useState<Array<{ name: string; ip: string; isWifi?: boolean }>>([]);
  const [isEditingIp, setIsEditingIp] = useState(false);
  const [ipInputVal, setIpInputVal] = useState('');

  // Detección de dispositivo Móvil vs Computadora (PC)
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
      (window.innerWidth <= 768 && navigator.maxTouchPoints > 0);
  });

  useEffect(() => {
    const handleResize = () => {
      const mobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
        (window.innerWidth <= 768 && navigator.maxTouchPoints > 0);
      setIsMobile(mobile);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Modal de captura guiada en móvil y referencias a cámara / galería
  const [isMobileGuidedModalOpen, setIsMobileGuidedModalOpen] = useState(false);
  const [mobileActiveSideIndex, setMobileActiveSideIndex] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement>(null);
  const mobileGalleryInputRef = useRef<HTMLInputElement>(null);
  const selectedSideRef = useRef<string>('FRONTAL');

  // GraphQL
  const [createSessionMutation, { loading: creatingSession }] = useMutation<any>(CREATE_PHOTO_UPLOAD_SESSION);
  const [reopenSessionMutation, { loading: reopeningSession }] = useMutation<any>(REOPEN_PHOTO_UPLOAD_SESSION);
  const [rotateSessionMutation, { loading: rotatingSession }] = useMutation<any>(ROTATE_PHOTO_SESSION_TOKEN);
  const [uploadSessionPhoto] = useMutation<any>(UPLOAD_SESSION_PHOTO);
  const [uploadDevicePhoto] = useMutation<any>(UPLOAD_DEVICE_PHOTO);

  // Polling inteligente: solo consulta cada 2.5s mientras el modal de QR está esperando al celular externo
  // En carga individual directa (móvil o PC), pollInterval es 0.
  const { data: sessionData, refetch: refetchSession } = useQuery<any>(GET_PHOTO_UPLOAD_SESSION, {
    variables: { token: sessionToken || '' },
    skip: !sessionToken,
    pollInterval: (sessionToken && isQrModalOpen) ? 2500 : 0,
    fetchPolicy: 'cache-and-network'
  });

  const sessionStatus = sessionData?.photoUploadSession?.status;
  const effectiveReservedTicket = reservedTicketNumber || sessionData?.photoUploadSession?.reservedTicketNumber;

  // Cerrar automáticamente el Modal QR en la PC y apagar el polling apenas el celular externo pulse "Listo"
  useEffect(() => {
    if (isQrModalOpen && sessionStatus === 'LISTO_RECEPCION') {
      setIsQrModalOpen(false);
      setPhotoVersion(Date.now());
    }
  }, [isQrModalOpen, sessionStatus]);

  // Detectar IP de red local automáticamente
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      if (hostname && hostname !== 'localhost' && hostname !== '127.0.0.1') {
        setDetectedLanIp(hostname);
      }
    }

    fetch('/network-config.json')
      .then(res => res.json())
      .then(cfg => {
        if (cfg.lanIp) {
          setDetectedLanIp(prev => prev || cfg.lanIp);
        }
        if (Array.isArray(cfg.availableIps)) {
          setAvailableIps(cfg.availableIps);
        }
      })
      .catch(() => {
        setDetectedLanIp(prev => prev || '192.168.0.117');
      });
  }, []);

  const handleSaveCustomIp = () => {
    const val = ipInputVal.trim();
    if (val) {
      setCustomLanIp(val);
      localStorage.setItem('phonefix_mobile_lan_ip', val);
    }
    setIsEditingIp(false);
  };

  const handleResetIp = () => {
    setCustomLanIp('');
    localStorage.removeItem('phonefix_mobile_lan_ip');
    setIsEditingIp(false);
  };

  // Obtener la lista combinada de fotos
  const sessionPhotos: DevicePhotoItem[] = sessionData?.photoUploadSession?.photos || [];
  const currentPhotos: DevicePhotoItem[] = ticketNumber ? existingPhotos : sessionPhotos;

  const getPhotoForSide = useCallback((sideKey: string): DevicePhotoItem | undefined => {
    return currentPhotos.find(p => p.side === sideKey);
  }, [currentPhotos]);

  const capturedCount = INSPECTION_SIDES.filter(s => Boolean(getPhotoForSide(s.key))).length;

  // Firma de fotos para detectar reemplazo de cualquier imagen en tiempo real
  const photosSignature = useMemo(() => {
    return currentPhotos.map(p => `${p.side}:${p.s3Key}:${p.publicUrl}:${p.createdAt || ''}`).join('|');
  }, [currentPhotos]);

  // Notificar al componente padre cuántas fotos están cargadas para validación y refrescar versión de imágenes
  useEffect(() => {
    if (onPhotosCountChange) {
      onPhotosCountChange(capturedCount);
    }
    // Cada vez que cambie o se reemplace cualquier foto, refrescar versión para evitar imágenes cacheadas
    setPhotoVersion(Date.now());
  }, [capturedCount, photosSignature, onPhotosCountChange]);

  // Detener la cámara web al desmontar
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Iniciar o Reabrir Sesión de QR Móvil Bloqueante
  const handleOpenQrModal = async () => {
    try {
      if (sessionToken) {
        await reopenSessionMutation({ variables: { sessionToken } });
        await refetchSession({ token: sessionToken });
      } else if (onSessionTokenChange) {
        const res = await createSessionMutation();
        const newToken = res.data?.createPhotoUploadSession?.token;
        if (newToken) {
          onSessionTokenChange(newToken);
        }
      }
      setIsQrModalOpen(true);
    } catch (err) {
      console.error('Error al preparar sesión QR:', err);
      alert('No se pudo activar el código QR para cámara externa. Verifica tu conexión.');
    }
  };

  // Revocar sesión del celular anterior manteniendo el ticket reservado y las fotos ya subidas
  const handleRotateQrForNewDevice = async () => {
    if (!sessionToken) return;
    try {
      const res = await rotateSessionMutation({ variables: { sessionToken } });
      const rotated = res.data?.rotatePhotoSessionToken;
      if (rotated?.token && onSessionTokenChange) {
        onSessionTokenChange(rotated.token);
      }
    } catch (err) {
      console.error('Error al rotar token QR:', err);
      alert('No se pudo generar un nuevo vínculo QR. Verifica tu conexión.');
    }
  };

  // Cerrar vinculación QR desde la PC: invalida el enlace del celular anterior inmediatamente y conserva fotos + ticket
  const handleEmergencyCancelQrWait = async () => {
    if (!window.confirm('¿Cerrar la vinculación con el celular externo? El enlace anterior quedará bloqueado para dar paso a otro dispositivo, manteniendo tu ticket y las fotos ya subidas.')) {
      return;
    }
    if (sessionToken) {
      try {
        const res = await rotateSessionMutation({ variables: { sessionToken } });
        const rotated = res.data?.rotatePhotoSessionToken;
        if (rotated?.token && onSessionTokenChange) {
          onSessionTokenChange(rotated.token);
        }
      } catch (err) {
        console.error('Error al revocar vínculo QR al cerrar:', err);
      }
    }
    setIsQrModalOpen(false);
  };

  // Abrir Cámara Web de la PC
  const handleOpenWebcam = async (targetSide?: string) => {
    const side = targetSide || INSPECTION_SIDES.find(s => !getPhotoForSide(s.key))?.key || 'FRONTAL';
    setWebcamSide(side);
    setCameraError(null);
    setIsWebcamOpen(true);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Cámara no encontrada. Este navegador o computadora no dispone de acceso a cámaras web.');
      return;
    }

    try {
      // Detener cualquier stream anterior
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      });
      streamRef.current = stream;

      // Asignar al elemento de video tras el re-render
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(e => console.error('Error reproduciendo video:', e));
        }
      }, 100);
    } catch (err: any) {
      console.warn('Error al acceder a la cámara:', err);
      setCameraError('Cámara no encontrada o sin permisos. Conecta una cámara web a esta computadora o utiliza la captura móvil con el código QR.');
    }
  };

  const handleCloseWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setIsWebcamOpen(false);
    setCameraError(null);
  };

  // Capturar foto desde la cámara web
  const handleCaptureWebcam = async () => {
    if (!videoRef.current || isCapturingWebcam) return;
    setIsCapturingWebcam(true);

    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      const rawW = video.videoWidth || 1280;
      const rawH = video.videoHeight || 720;
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
      canvas.width = Math.round(rawW * scale);
      canvas.height = Math.round(rawH * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No se pudo obtener el contexto 2D');

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const base64Data = exportCanvasToCompressedDataUrl(canvas, 0.78);

      if (sessionToken) {
        await uploadSessionPhoto({
          variables: {
            sessionToken,
            side: webcamSide,
            imageBase64: base64Data
          }
        });
        await refetchSession({ token: sessionToken });
      } else if (ticketNumber) {
        await uploadDevicePhoto({
          variables: {
            ticketNumber,
            side: webcamSide,
            imageBase64: base64Data
          }
        });
        if (onPhotoUploaded) onPhotoUploaded();
      } else if (onSessionTokenChange) {
        const res = await createSessionMutation();
        const newToken = (res.data as any)?.createPhotoUploadSession?.token;
        if (newToken) {
          onSessionTokenChange(newToken);
          await uploadSessionPhoto({
            variables: {
              sessionToken: newToken,
              side: webcamSide,
              imageBase64: base64Data
            }
          });
          await refetchSession({ token: newToken });
        }
      }

      setPhotoVersion(Date.now());
      handleCloseWebcam();
    } catch (err: any) {
      console.error('Error capturando desde webcam:', err);
      alert('Error al procesar la foto de la cámara: ' + (err.message || 'Desconocido'));
    } finally {
      setIsCapturingWebcam(false);
    }
  };

  // Carga manual desde PC (Selector de archivo)
  const handleOpenFileInput = (sideKey: string) => {
    selectedSideRef.current = sideKey;
    fileInputRef.current?.click();
  };

  // Clic en la ranura
  const handleSlotClick = (sideKey: string) => {
    const photo = getPhotoForSide(sideKey);
    const sideDef = INSPECTION_SIDES.find(s => s.key === sideKey);

    if (photo) {
      const metaName = photo.fileName || (photo.s3Key ? photo.s3Key.split('/').pop() : `${sideKey.toLowerCase()}.webp`);
      const metaFormat = photo.format || (metaName && metaName.includes('.') ? metaName.split('.').pop()?.toUpperCase() : 'WEBP');
      // Si la foto YA existe -> Abrir Lightbox en grande (NUNCA descargar por defecto)
      setLightboxPhoto({ 
        url: `${normalizeMediaUrl(photo.publicUrl)}?v=${photoVersion}`, 
        sideLabel: sideDef?.label || sideKey,
        fileName: metaName,
        format: metaFormat
      });
    } else {
      // Si NO existe -> Iniciar carga o cámara
      if (readOnly) return;
      selectedSideRef.current = sideKey;
      if (isMobile) {
        // En dispositivo móvil: abre directamente la cámara del teléfono
        mobileCameraInputRef.current?.click();
      } else {
        // En PC: abre selector de archivos
        handleOpenFileInput(sideKey);
      }
    }
  };

  const handleDesktopFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const sideKey = selectedSideRef.current;
    setUploadingSide(sideKey);

    try {
      const compressedBase64 = await compressImageToWebP(file, 1600, 0.78);

      if (sessionToken) {
        await uploadSessionPhoto({
          variables: {
            sessionToken,
            side: sideKey,
            imageBase64: compressedBase64
          }
        });
        await refetchSession({ token: sessionToken });
      } else if (ticketNumber) {
        await uploadDevicePhoto({
          variables: {
            ticketNumber,
            side: sideKey,
            imageBase64: compressedBase64
          }
        });
        if (onPhotoUploaded) onPhotoUploaded();
      } else if (onSessionTokenChange) {
        const res = await createSessionMutation();
        const newToken = (res.data as any)?.createPhotoUploadSession?.token;
        if (newToken) {
          onSessionTokenChange(newToken);
          await uploadSessionPhoto({
            variables: {
              sessionToken: newToken,
              side: sideKey,
              imageBase64: compressedBase64
            }
          });
          await refetchSession({ token: newToken });
        }
      }

      setPhotoVersion(Date.now());

      // Si la captura guiada en móvil está abierta, avanzar automáticamente al siguiente ángulo
      const nextPendingIdx = INSPECTION_SIDES.findIndex(
        (s, idx) => idx > mobileActiveSideIndex && !getPhotoForSide(s.key)
      );
      if (nextPendingIdx !== -1) {
        setMobileActiveSideIndex(nextPendingIdx);
      } else {
        const anyPendingIdx = INSPECTION_SIDES.findIndex(s => !getPhotoForSide(s.key));
        if (anyPendingIdx !== -1) {
          setMobileActiveSideIndex(anyPendingIdx);
        }
      }
    } catch (err: any) {
      console.error('Error al subir imagen:', err);
      alert('Error al subir la imagen: ' + (err.message || 'Error desconocido'));
    } finally {
      setUploadingSide(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (mobileCameraInputRef.current) mobileCameraInputRef.current.value = '';
      if (mobileGalleryInputRef.current) mobileGalleryInputRef.current.value = '';
    }
  };

  // Descarga manual de una foto
  const handleDownloadPhoto = (e: React.MouseEvent, url: string, sideKey: string, fileName?: string) => {
    e.stopPropagation();
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || `PhoneFix_${ticketNumber || 'Recepcion'}_${sideKey}.webp`;
    link.target = '_blank';
    link.rel = 'noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Detección de dominio de producción vs desarrollo local
  const isLocalhost = typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.startsWith('192.168.') ||
    window.location.hostname.startsWith('10.') ||
    window.location.hostname.startsWith('172.')
  );

  const effectiveIp = customLanIp || detectedLanIp || '192.168.0.117';
  const effectivePort = typeof window !== 'undefined' && window.location.port ? `:${window.location.port}` : ':5173';
  const effectiveProtocol = typeof window !== 'undefined' && window.location.protocol ? window.location.protocol : 'http:';

  // Si estamos en un dominio público o VPS con SSL (ej: phonefix-montero.duckdns.org), usar window.location.origin
  const baseUrl = typeof window !== 'undefined'
    ? (!isLocalhost
        ? window.location.origin
        : `${effectiveProtocol}//${effectiveIp}${effectivePort}`)
    : '';

  const mobileCaptureUrl = sessionToken
    ? `${baseUrl}/captura-movil/${sessionToken}`
    : '';

  const handleCopyLink = () => {
    if (mobileCaptureUrl) {
      navigator.clipboard.writeText(mobileCaptureUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <div className="space-y-4">
      {/* Input oculto para carga de archivos desde la PC */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="hidden"
        onChange={handleDesktopFileSelected}
      />

      {/* Input oculto para cámara directa en dispositivos móviles */}
      <input
        ref={mobileCameraInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        capture="environment"
        className="hidden"
        onChange={handleDesktopFileSelected}
      />

      {/* Input oculto para galería en dispositivos móviles */}
      <input
        ref={mobileGalleryInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="hidden"
        onChange={handleDesktopFileSelected}
      />

      {/* Barra Superior de Estado y Botones de Acción */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-[#0D121F] border border-[#1E293B] rounded-2xl">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400">
            <Camera size={18} />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <span>Inspección Fotográfica</span>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                capturedCount === 6 
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                  : capturedCount > 0 
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' 
                  : 'bg-red-500/20 text-red-300 border border-red-500/30'
              }`}>
                {capturedCount} de 6 fotos
              </span>
            </h4>
            <p className="text-[11px] text-[#94A3B8]">
              {isMobile 
                ? 'Toca cualquier recuadro para tomar la foto con la cámara de tu celular.' 
                : 'Haz clic en cualquier foto para ampliarla. Puedes tomar fotos con el celular o la cámara web.'}
            </p>
          </div>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-2 flex-wrap">
            {isMobile ? (
              /* En Celular / Móvil: Botón de Inspección Guiada con Cámara */
              <button
                type="button"
                onClick={() => setIsMobileGuidedModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-cyan-950/40 transition active:scale-95 cursor-pointer"
                title="Tomar fotos de los 6 lados usando la cámara de este dispositivo"
              >
                <Camera size={14} />
                <span>Tomar Fotos con Cámara</span>
              </button>
            ) : (
              /* En PC de escritorio: Cámara Web y Código QR para enlazar celular */
              <>
                <button
                  type="button"
                  onClick={() => handleOpenWebcam()}
                  className="px-3 py-2 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-cyan-500/30 text-cyan-300 hover:text-cyan-200 text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-sm"
                  title="Tomar fotografía directamente usando la cámara web de esta computadora"
                >
                  <Camera size={14} className="text-cyan-400" />
                  <span>Usar Cámara de PC</span>
                </button>

                {/* Solo mostrar QR cuando estamos en Recepción con sesión (no en órdenes antiguas de Taller) */}
                {!ticketNumber && (
                  <button
                    type="button"
                    onClick={handleOpenQrModal}
                    disabled={creatingSession || reopeningSession}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-cyan-950/40 transition active:scale-95 cursor-pointer disabled:opacity-50"
                    title="Vincular con cámara externa mediante código QR"
                  >
                    <QrCode size={14} />
                    <span>{creatingSession || reopeningSession ? 'Activando...' : 'Cámara Externa QR'}</span>
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Grid 3x2 de las 6 Caras / Ángulos (compacto en móvil, proporciones amplias en PC) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {INSPECTION_SIDES.map((side, idx) => {
          const photo = getPhotoForSide(side.key);
          const isUploadingThis = uploadingSide === side.key;

          return (
            <div
              key={side.key}
              className={`group relative rounded-xl border transition-all overflow-hidden flex flex-col ${
                photo
                  ? 'bg-[#0D121F] border-emerald-500/40 hover:border-emerald-400'
                  : 'bg-[#131926]/70 border-dashed border-[#1E293B] hover:border-cyan-500/50'
              }`}
            >
              {/* Encabezado de la ranura */}
              <div className="px-1.5 py-1 sm:px-2 sm:py-1.5 border-b border-[#1E293B]/70 flex items-center justify-between gap-1 bg-black/20 text-[10px] sm:text-[11px]">
                <span className="font-semibold text-gray-200 flex items-center gap-1 truncate" title={side.description}>
                  <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded bg-gray-800 text-gray-400 font-mono text-[8px] sm:text-[9px] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="truncate sm:hidden">{side.shortLabel}</span>
                  <span className="truncate hidden sm:inline">{side.label}</span>
                </span>
                {photo ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono font-bold text-[8px] uppercase border border-emerald-500/30">
                      {photo.format || 'WEBP'}
                    </span>
                    <CheckCircle2 size={12} className="text-emerald-400 shrink-0" />
                  </div>
                ) : (
                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-gray-600 shrink-0" />
                )}
              </div>

              {/* Área del Visor / Miniatura */}
              <div
                onClick={() => handleSlotClick(side.key)}
                className="relative aspect-square sm:aspect-[4/4.3] flex items-center justify-center cursor-pointer bg-black/30 overflow-hidden"
                title={photo ? `Clic para ampliar foto de ${side.label}` : `Clic para subir foto de ${side.label}`}
              >
                {isUploadingThis ? (
                  <div className="flex flex-col items-center justify-center gap-1.5 p-2 text-center">
                    <RefreshCw size={16} className="text-cyan-400 animate-spin" />
                    <span className="text-[10px] text-cyan-300">Subiendo...</span>
                  </div>
                ) : photo ? (
                  <>
                    <img
                      src={`${normalizeMediaUrl(photo.publicUrl)}?v=${photoVersion}`}
                      alt={side.label}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />

                    {/* Overlay de Acciones (Ampliar al centro, descargar y reemplazar) */}
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 p-1">
                      {/* Botón Ampliar (Principal) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const metaName = photo.fileName || (photo.s3Key ? photo.s3Key.split('/').pop() : `${side.key.toLowerCase()}.webp`);
                          const metaFormat = photo.format || (metaName && metaName.includes('.') ? metaName.split('.').pop()?.toUpperCase() : 'WEBP');
                          setLightboxPhoto({ 
                            url: `${normalizeMediaUrl(photo.publicUrl)}?v=${photoVersion}`, 
                            sideLabel: side.label,
                            fileName: metaName,
                            format: metaFormat
                          });
                        }}
                        className="p-1.5 rounded-lg bg-black/80 hover:bg-black text-white border border-white/20 transition cursor-pointer"
                        title="Ampliar imagen"
                      >
                        <Maximize2 size={13} />
                      </button>

                      {/* Botón Descargar (Secundario pequeño) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          const metaName = photo.fileName || (photo.s3Key ? photo.s3Key.split('/').pop() : `${side.key.toLowerCase()}.webp`);
                          handleDownloadPhoto(e, `${normalizeMediaUrl(photo.publicUrl)}?v=${photoVersion}`, side.key, metaName);
                        }}
                        className="p-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-600 text-white border border-emerald-400/30 transition cursor-pointer"
                        title="Descargar foto"
                      >
                        <Download size={13} />
                      </button>

                      {!readOnly && (
                        <>
                          {isMobile ? (
                            <>
                              {/* Botón Reemplazar por Cámara de Teléfono */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  selectedSideRef.current = side.key;
                                  mobileCameraInputRef.current?.click();
                                }}
                                className="p-1.5 rounded-lg bg-cyan-600/80 hover:bg-cyan-600 text-white border border-cyan-400/30 transition cursor-pointer"
                                title="Tomar nueva foto con la cámara"
                              >
                                <Camera size={13} />
                              </button>

                              {/* Botón Reemplazar por Galería */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  selectedSideRef.current = side.key;
                                  mobileGalleryInputRef.current?.click();
                                }}
                                className="p-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-600 text-white border border-emerald-400/30 transition cursor-pointer"
                                title="Subir desde galería"
                              >
                                <Upload size={13} />
                              </button>
                            </>
                          ) : (
                            <>
                              {/* Botón Reemplazar por archivo */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenFileInput(side.key);
                                }}
                                className="p-1.5 rounded-lg bg-cyan-600/80 hover:bg-cyan-600 text-white border border-cyan-400/30 transition cursor-pointer"
                                title="Reemplazar por archivo"
                              >
                                <Upload size={13} />
                              </button>

                              {/* Botón Reemplazar por Webcam */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenWebcam(side.key);
                                }}
                                className="p-1.5 rounded-lg bg-purple-600/80 hover:bg-purple-600 text-white border border-purple-400/30 transition cursor-pointer"
                                title="Tomar con cámara web"
                              >
                                <Camera size={13} />
                              </button>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center p-1.5 sm:p-2 text-center text-gray-500 group-hover:text-cyan-400 transition-colors">
                    <Smartphone size={20} className="sm:w-6 sm:h-6 opacity-40 group-hover:opacity-80 transition mb-0.5 sm:mb-1" />
                    <span className="text-[9px] sm:text-[11px] font-medium text-gray-400 group-hover:text-cyan-300">
                      {readOnly ? 'Sin foto' : '+ Foto'}
                    </span>
                  </div>
                )}
              </div>

              {/* Pie compacto: archivo en PC o estado */}
              <div className="px-1.5 py-1 sm:px-2 sm:py-1.5 bg-[#0D121F] border-t border-[#1E293B]/40">
                {photo ? (
                  <span 
                    className="text-[8px] sm:text-[9px] font-mono text-cyan-300/90 truncate block" 
                    title={photo.fileName || (photo.s3Key ? photo.s3Key.split('/').pop() : `${side.key.toLowerCase()}.webp`)}
                  >
                    {photo.fileName || (photo.s3Key ? photo.s3Key.split('/').pop() : `${side.key.toLowerCase()}.webp`)}
                  </span>
                ) : (
                  <span className="text-[8px] sm:text-[9px] text-gray-500 block truncate italic">
                    Pendiente
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ======================================================== */}
      {/* MODAL CÁMARA WEB DIRECTA DE PC                           */}
      {/* ======================================================== */}
      {isWebcamOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-[#0D121F] border border-[#00E5FF]/40 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative space-y-4 glow-cyan-subtle">
            
            {/* Header del Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
              <div className="flex items-center gap-2">
                <Camera size={18} className="text-cyan-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Cámara Web: {INSPECTION_SIDES.find(s => s.key === webcamSide)?.label || webcamSide}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseWebcam}
                className="p-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Caso 1: Error de Cámara (No encontrada o denegada) */}
            {cameraError ? (
              <div className="py-6 px-4 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/10">
                  <CameraOff size={32} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-extrabold text-white">Cámara No Encontrada</h4>
                  <p className="text-xs text-amber-200/90 leading-relaxed max-w-sm mx-auto">
                    {cameraError}
                  </p>
                </div>
                <div className="pt-2 flex items-center justify-center gap-2 flex-wrap">
                  {!ticketNumber && !isMobile && (
                    <button
                      type="button"
                      onClick={() => {
                        handleCloseWebcam();
                        handleOpenQrModal();
                      }}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-extrabold text-xs flex items-center gap-2 transition cursor-pointer"
                    >
                      <QrCode size={14} />
                      <span>Usar Código QR Móvil</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCloseWebcam}
                    className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold text-xs transition cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            ) : (
              /* Caso 2: Cámara Activa con Video en Vivo */
              <div className="space-y-4">
                {/* Selector de ángulo a capturar */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                  <span className="text-[#64748B] text-[10px] font-semibold">Ángulo:</span>
                  {INSPECTION_SIDES.map(s => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setWebcamSide(s.key)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${
                        webcamSide === s.key
                          ? 'bg-cyan-500 text-black'
                          : 'bg-[#131926] text-gray-400 hover:text-white'
                      }`}
                    >
                      {s.shortLabel}
                    </button>
                  ))}
                </div>

                {/* Visor de Video */}
                <div className="relative aspect-video bg-black rounded-2xl overflow-hidden border border-[#1E293B] shadow-inner flex items-center justify-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {/* Guía visual de encuadre */}
                  <div className="absolute inset-4 border-2 border-dashed border-cyan-400/40 rounded-xl pointer-events-none" />
                </div>

                {/* Botón de Captura */}
                <button
                  type="button"
                  disabled={isCapturingWebcam}
                  onClick={handleCaptureWebcam}
                  className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 active:scale-[0.99] text-black font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition cursor-pointer disabled:opacity-50"
                >
                  {isCapturingWebcam ? (
                    <RefreshCw size={16} className="animate-spin text-black" />
                  ) : (
                    <Camera size={16} className="text-black" />
                  )}
                  <span>Capturar y Guardar Foto</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL QR BLOQUEANTE PARA CÁMARA EXTERNA                  */}
      {/* (No se cierra hasta que el celular externo pulse Listo)  */}
      {/* ======================================================== */}
      {isQrModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0D121F] border border-[#00E5FF]/40 rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-in fade-in zoom-in-95 glow-cyan-subtle">
            <div className="text-center space-y-1.5 mb-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 text-[11px] font-bold">
                <Lock size={12} />
                <span>Sincronización Activa{effectiveReservedTicket ? ` • #${effectiveReservedTicket}` : ''}</span>
              </div>
              <h3 className="text-base font-extrabold text-white pt-1">Captura con Cámara Externa</h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                Escanea el código QR con el celular auxiliar, toma las fotografías y presiona <b>"Listo, Enviar Fotos"</b> en el teléfono para cerrar esta ventana automáticamente.
              </p>
            </div>

            {/* Ajuste Dinámico de IP de Red (Solo en red local) */}
            {isLocalhost ? (
              <div className="mb-4 p-3 bg-[#131926] border border-[#1E293B] rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400 flex items-center gap-1.5 font-medium">
                    <Wifi size={13} className="text-cyan-400" />
                    <span>IP del Servidor en Red Local:</span>
                  </span>
                  {!isEditingIp && (
                    <button
                      type="button"
                      onClick={() => {
                        setIpInputVal(effectiveIp);
                        setIsEditingIp(true);
                      }}
                      className="text-cyan-400 hover:text-cyan-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 size={11} />
                      <span>Cambiar IP</span>
                    </button>
                  )}
                </div>

                {!isEditingIp ? (
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-emerald-400 bg-black/40 px-2 py-1 rounded border border-emerald-500/20">
                      {effectiveIp}
                    </span>
                    {customLanIp && (
                      <button
                        type="button"
                        onClick={handleResetIp}
                        className="text-[10px] text-gray-400 hover:text-white flex items-center gap-1 cursor-pointer"
                        title="Restablecer a IP detectada automáticamente"
                      >
                        <RotateCcw size={10} />
                        <span>Auto</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={ipInputVal}
                        onChange={e => setIpInputVal(e.target.value)}
                        placeholder="Ej: 192.168.0.117"
                        className="flex-1 px-2.5 py-1.5 bg-[#080B11] border border-cyan-500/40 rounded-lg text-white font-mono text-xs outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleSaveCustomIp}
                        className="px-2.5 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs rounded-lg cursor-pointer"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingIp(false)}
                        className="px-2 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs rounded-lg cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                    {availableIps.length > 0 && (
                      <div className="pt-1 border-t border-gray-800">
                        <span className="text-[10px] text-gray-400 block mb-1">IPs detectadas en esta máquina:</span>
                        <div className="flex flex-wrap gap-1">
                          {availableIps.map(item => (
                            <button
                              key={item.ip}
                              type="button"
                              onClick={() => {
                                setIpInputVal(item.ip);
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer border ${
                                item.isWifi 
                                  ? 'bg-cyan-950/40 text-cyan-300 border-cyan-500/30' 
                                  : 'bg-gray-800 text-gray-300 border-gray-700'
                              }`}
                            >
                              {item.ip} ({item.name})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="mb-4 p-2.5 bg-[#131926] border border-emerald-500/30 rounded-xl flex items-center justify-between text-xs">
                <span className="text-gray-300 flex items-center gap-1.5 font-medium">
                  <CheckCircle2 size={14} className="text-emerald-400" />
                  <span>Servidor en la Nube con SSL:</span>
                </span>
                <span className="font-mono text-xs font-bold text-cyan-300 bg-black/40 px-2 py-0.5 rounded border border-cyan-500/20">
                  {typeof window !== 'undefined' ? window.location.hostname : 'phonefix-montero.duckdns.org'}
                </span>
              </div>
            )}

            {/* Código QR */}
            <div className="flex justify-center p-4 bg-white rounded-2xl shadow-xl w-fit mx-auto border-4 border-cyan-500/20">
              {mobileCaptureUrl ? (
                <QRCodeSVG
                  value={mobileCaptureUrl}
                  size={200}
                  bgColor="#ffffff"
                  fgColor="#080B11"
                  level="M"
                />
              ) : (
                <div className="w-[200px] h-[200px] flex items-center justify-center text-gray-500 text-xs">
                  Generando QR...
                </div>
              )}
            </div>

            {/* Mensaje de ayuda Wi-Fi / Internet */}
            <p className="text-[11px] text-gray-400 text-center mt-2.5">
              {isLocalhost 
                ? '💡 Tu celular debe estar conectado a la misma red Wi-Fi que esta computadora.' 
                : '💡 Puedes escanear este código QR con cualquier celular con acceso a internet.'}
            </p>

            {/* Estado de sincronización en tiempo real de las 6 caras */}
            <div className="mt-4 p-3 rounded-xl bg-[#131926] border border-[#1E293B] space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                  <span className="text-gray-200 font-semibold">Esperando al celular externo...</span>
                </div>
                <span className="font-bold text-emerald-400 font-mono">
                  {capturedCount} de 6 fotos
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 pt-1">
                {INSPECTION_SIDES.map(side => {
                  const hasSide = Boolean(getPhotoForSide(side.key));
                  return (
                    <span
                      key={side.key}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center justify-between border ${
                        hasSide
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-[#0D121F] text-gray-500 border-gray-800'
                      }`}
                    >
                      <span className="truncate">{side.shortLabel}</span>
                      <span>{hasSide ? '✓' : '•'}</span>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Copiar Enlace Directo */}
            <div className="mt-3 flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={mobileCaptureUrl}
                className="flex-1 px-3 py-2 bg-[#080B11] border border-gray-800 rounded-xl text-gray-400 text-xs font-mono outline-none truncate"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
              >
                {copiedLink ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                <span>{copiedLink ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>

            <div className="mt-4 pt-3 border-t border-[#1E293B] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-amber-300/90 font-medium">
                Se cerrará solo al pulsar "Listo" en el celular
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  disabled={rotatingSession}
                  onClick={handleRotateQrForNewDevice}
                  className="text-cyan-400 hover:text-cyan-300 underline font-semibold transition cursor-pointer disabled:opacity-50"
                  title="Invalida el celular anterior y genera un QR nuevo para otro dispositivo sin perder ticket ni fotos"
                >
                  {rotatingSession ? 'Rotando...' : 'Cambiar celular'}
                </button>
                <button
                  type="button"
                  disabled={rotatingSession}
                  onClick={handleEmergencyCancelQrWait}
                  className="text-gray-400 hover:text-red-400 underline font-semibold transition cursor-pointer disabled:opacity-50"
                  title="Cierra la espera e invalida el vínculo del celular anterior conservando las fotos subidas"
                >
                  Cerrar vínculo QR
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL DE INSPECCIÓN GUIADA PARA CELULAR / MÓVIL          */}
      {/* ======================================================== */}
      {isMobileGuidedModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#080B11]/98 backdrop-blur-md flex flex-col justify-between overflow-y-auto p-4 animate-in fade-in">
          {/* Encabezado */}
          <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 font-bold">
                <Camera size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  Inspección Fotográfica
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">Móvil</span>
                </h3>
                <p className="text-[10px] text-gray-400">Captura de los 6 lados del equipo</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                capturedCount === 6 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-cyan-500/20 text-cyan-300'
              }`}>
                {capturedCount}/6
              </span>
              <button
                type="button"
                onClick={() => setIsMobileGuidedModalOpen(false)}
                className="p-1.5 rounded-xl bg-gray-800 text-gray-300 hover:text-white transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Barra de progreso */}
          <div className="w-full bg-gray-900 h-1.5 rounded-full overflow-hidden my-3">
            <div
              className="bg-gradient-to-r from-cyan-500 to-emerald-400 h-full transition-all duration-300"
              style={{ width: `${(capturedCount / 6) * 100}%` }}
            />
          </div>

          {/* Tabs horizontales para los 6 lados */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-3">
            {INSPECTION_SIDES.map((side, idx) => {
              const photo = getPhotoForSide(side.key);
              const isActive = idx === mobileActiveSideIndex;
              return (
                <button
                  key={side.key}
                  type="button"
                  onClick={() => setMobileActiveSideIndex(idx)}
                  className={`shrink-0 px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-200'
                      : photo
                      ? 'bg-[#0D121F] border-emerald-500/40 text-emerald-400'
                      : 'bg-[#131926] border-gray-800 text-gray-400'
                  }`}
                >
                  {photo ? <CheckCircle2 size={12} className="text-emerald-400" /> : <span className="w-1.5 h-1.5 rounded-full bg-gray-600" />}
                  <span>{side.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Tarjeta del Lado Activo */}
          {(() => {
            const activeSide = INSPECTION_SIDES[mobileActiveSideIndex];
            const activePhoto = getPhotoForSide(activeSide.key);
            const isUploadingThis = uploadingSide === activeSide.key;

            return (
              <div className="flex-1 flex flex-col justify-between bg-[#0D121F] border border-[#1E293B] rounded-2xl p-4 shadow-xl mb-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md bg-gray-800 text-gray-300 font-mono text-[10px] flex items-center justify-center">
                        {mobileActiveSideIndex + 1}
                      </span>
                      <h4 className="font-bold text-sm text-white">{activeSide.label}</h4>
                    </div>
                    {activePhoto && (
                      <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                        <CheckCircle2 size={11} /> Capturado
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed mb-3">
                    {activeSide.description}
                  </p>
                </div>

                {/* Visor o Placeholder de la Foto */}
                <div className="relative aspect-video max-h-56 bg-black/40 rounded-xl overflow-hidden border border-gray-800 flex items-center justify-center mb-4">
                  {isUploadingThis ? (
                    <div className="flex flex-col items-center gap-2 text-cyan-400">
                      <RefreshCw size={24} className="animate-spin" />
                      <span className="text-xs font-semibold">Subiendo foto...</span>
                    </div>
                  ) : activePhoto ? (
                    <img
                      src={`${normalizeMediaUrl(activePhoto.publicUrl)}?v=${photoVersion}`}
                      alt={activeSide.label}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-gray-500">
                      <Smartphone size={32} className="opacity-40" />
                      <span className="text-xs">Foto aún no capturada</span>
                    </div>
                  )}
                </div>

                {/* Botones de Acción de Cámara Móvil */}
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={isUploadingThis}
                    onClick={() => {
                      selectedSideRef.current = activeSide.key;
                      mobileCameraInputRef.current?.click();
                    }}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 active:scale-[0.99] text-black font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition cursor-pointer"
                  >
                    <Camera size={16} />
                    <span>{activePhoto ? 'Tomar Nueva Foto (Cámara)' : 'Tomar Foto con Cámara'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isUploadingThis}
                    onClick={() => {
                      selectedSideRef.current = activeSide.key;
                      mobileGalleryInputRef.current?.click();
                    }}
                    className="w-full py-2 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-gray-700 text-gray-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Upload size={14} />
                    <span>Subir desde Galería de Fotos</span>
                  </button>
                </div>

                {/* Navegación Anterior / Siguiente */}
                <div className="flex items-center justify-between pt-3 mt-3 border-t border-gray-800 text-xs">
                  <button
                    type="button"
                    disabled={mobileActiveSideIndex === 0}
                    onClick={() => setMobileActiveSideIndex(prev => Math.max(0, prev - 1))}
                    className="px-3 py-1.5 rounded-lg bg-gray-800 text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    <ChevronLeft size={14} />
                    <span>Anterior</span>
                  </button>

                  <button
                    type="button"
                    disabled={mobileActiveSideIndex === INSPECTION_SIDES.length - 1}
                    onClick={() => setMobileActiveSideIndex(prev => Math.min(INSPECTION_SIDES.length - 1, prev + 1))}
                    className="px-3 py-1.5 rounded-lg bg-gray-800 text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    <span>Siguiente</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Botón de Cierre / Finalizar */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setIsMobileGuidedModalOpen(false)}
              className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs transition cursor-pointer"
            >
              Listo, Continuar Recepción ({capturedCount}/6 fotos)
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* LIGHTBOX MODAL: AMPLIAR IMAGEN EN PANTALLA COMPLETA      */}
      {/* ======================================================== */}
      {lightboxPhoto && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-in fade-in">
          <div className="relative max-w-4xl w-full flex flex-col items-center space-y-3">
            <div className="w-full flex items-center justify-between text-white pb-3 border-b border-gray-800">
              <div className="flex items-center gap-2 overflow-hidden">
                <Camera size={16} className="text-cyan-400 shrink-0" />
                <span className="font-bold text-sm truncate">{lightboxPhoto.sideLabel}</span>
                {lightboxPhoto.format && (
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono text-[10px] font-bold uppercase border border-cyan-500/30 shrink-0">
                    {lightboxPhoto.format}
                  </span>
                )}
                {lightboxPhoto.fileName && (
                  <span className="text-xs text-gray-400 font-mono hidden sm:inline truncate max-w-xs" title={lightboxPhoto.fileName}>
                    ({lightboxPhoto.fileName})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {/* Botón de Descarga directa en el Lightbox */}
                <a
                  href={lightboxPhoto.url}
                  download={lightboxPhoto.fileName || `PhoneFix_${lightboxPhoto.sideLabel.replace(/\s+/g, '_')}.webp`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 hover:text-white transition flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                  title="Descargar imagen"
                >
                  <Download size={14} />
                  <span>Descargar</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  className="p-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white transition cursor-pointer"
                  title="Cerrar vista ampliada"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <img
              src={lightboxPhoto.url}
              alt={lightboxPhoto.sideLabel}
              className="max-h-[80vh] w-auto max-w-full object-contain rounded-2xl shadow-2xl border border-gray-800"
            />
          </div>
        </div>
      )}
    </div>
  );
};
