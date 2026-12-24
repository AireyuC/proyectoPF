// src/features/reception/pages/MobilePhotoCapturePage.tsx
import React, { useState, useRef, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation } from '@apollo/client/react';
import {
  GET_PHOTO_UPLOAD_SESSION,
  UPLOAD_SESSION_PHOTO,
  FINISH_PHOTO_UPLOAD_SESSION
} from '../../../api/graphql';
import { compressImageToWebP, isHeicDataUrl, isHeicFile } from '../../../utils/imageCompression';
import { normalizeMediaUrl } from '../../../utils/network';
import {
  Camera,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  ChevronRight,
  ChevronLeft,
  Upload,
  Sparkles,
  ShieldCheck,
  Eye,
  X,
  RefreshCw
} from 'lucide-react';

interface SideConfig {
  key: string;
  label: string;
  shortLabel: string;
  tip: string;
  iconName: string;
}

const DEVICE_SIDES: SideConfig[] = [
  {
    key: 'FRONTAL',
    label: 'Frontal',
    shortLabel: 'Frontal',
    tip: 'Enfoca la pantalla completa. Si enciende, mantenla encendida para verificar manchas o táctil.',
    iconName: 'front',
  },
  {
    key: 'TRASERA',
    label: 'Trasera',
    shortLabel: 'Trasera',
    tip: 'Enfoca la tapa posterior y los lentes de cámara para registrar rajaduras o desgaste.',
    iconName: 'back',
  },
  {
    key: 'SUPERIOR',
    label: 'Borde Superior',
    shortLabel: 'Superior',
    tip: 'Enfoca el canto superior: esquinas, micrófonos y marco.',
    iconName: 'top',
  },
  {
    key: 'INFERIOR',
    label: 'Borde Inferior',
    shortLabel: 'Inferior',
    tip: 'Enfoca el puerto de carga, tornillos inferiores y parlante para constatar óxido o suciedad.',
    iconName: 'bottom',
  },
  {
    key: 'IZQUIERDO',
    label: 'Borde Izquierdo',
    shortLabel: 'Izquierdo',
    tip: 'Enfoca los botones de volumen, bandeja SIM y el estado del bisel lateral.',
    iconName: 'left',
  },
  {
    key: 'DERECHO',
    label: 'Borde Derecho',
    shortLabel: 'Derecho',
    tip: 'Enfoca el botón Power, sensor de huella y posibles deformaciones del chasis.',
    iconName: 'right',
  },
];

export const MobilePhotoCapturePage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [activeSideIndex, setActiveSideIndex] = useState<number>(0);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [isSessionFinished, setIsSessionFinished] = useState<boolean>(false);
  const [isSessionRevoked, setIsSessionRevoked] = useState<boolean>(false);
  const [isTabVisible, setIsTabVisible] = useState<boolean>(() => {
    return typeof document === 'undefined' ? true : document.visibilityState === 'visible';
  });

  useEffect(() => {
    const onVisChange = () => setIsTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const { data, loading, error, refetch } = useQuery(GET_PHOTO_UPLOAD_SESSION, {
    variables: { token: token || '' },
    skip: !token || isSessionFinished || isSessionRevoked,
    pollInterval: (token && isTabVisible && !isSessionFinished && !isSessionRevoked) ? 5000 : 0,
    fetchPolicy: 'cache-and-network',
  });

  const [uploadSessionPhoto] = useMutation(UPLOAD_SESSION_PHOTO);
  const [finishSessionMutation, { loading: finishingSession }] = useMutation(FINISH_PHOTO_UPLOAD_SESSION);

  // Detectar revocación explícita desde la PC: el servidor respondió sin error de red pero photoUploadSession es null
  useEffect(() => {
    if (!loading && !error && data && (data as any).photoUploadSession === null) {
      setIsSessionRevoked(true);
    }
  }, [loading, error, data]);

  // Conservar última sesión válida en memoria para soportar micro-desconexiones de Wi-Fi/4G sin desmontar la cámara
  const lastValidSessionRef = useRef<any | null>(null);
  const liveSession = (data as any)?.photoUploadSession;
  if (liveSession) {
    lastValidSessionRef.current = liveSession;
  }
  const session = liveSession || lastValidSessionRef.current;
  const photos = session?.photos || [];

  const getPhotoForSide = (sideKey: string) => {
    return photos.find((p: any) => p.side === sideKey);
  };

  const capturedCount = DEVICE_SIDES.filter(s => getPhotoForSide(s.key)).length;
  const currentSide = DEVICE_SIDES[activeSideIndex];
  const currentPhoto = getPhotoForSide(currentSide.key);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);

    try {
      // Comprimir a WebP ~1600px (q=0.78) para carga veloz y ahorro de espacio en VPS
      // Si es HEIC/HEIF en Android/PC, se envía al backend para conversión con pillow-heif
      const compressedBase64 = await compressImageToWebP(file, 1600, 0.78);
      if (!isHeicFile(file) && !isHeicDataUrl(compressedBase64)) {
        setPreviewImage(compressedBase64);
      }

      try {
        await uploadSessionPhoto({
          variables: {
            sessionToken: token,
            side: currentSide.key,
            imageBase64: compressedBase64,
          },
        });
      } catch (firstErr: any) {
        const msg = (firstErr?.message || '').toLowerCase();
        if (msg.includes('no válida') || msg.includes('no encontrada') || msg.includes('completada') || msg.includes('expirado')) {
          setIsSessionRevoked(true);
          return;
        }
        // Reintento automático único ante micro-corte transitorio de red móvil
        await new Promise(r => setTimeout(r, 900));
        await uploadSessionPhoto({
          variables: {
            sessionToken: token,
            side: currentSide.key,
            imageBase64: compressedBase64,
          },
        });
      }

      const refetched = await refetch();
      const updatedPhotos = (refetched?.data as any)?.photoUploadSession?.photos || photos;
      setPreviewImage(null);

      // Si quedan lados pendientes, avanzar automáticamente al siguiente
      const hasPhotoInUpdated = (key: string) => updatedPhotos.some((p: any) => p.side === key);
      const nextPendingIndex = DEVICE_SIDES.findIndex(
        (s, idx) => idx > activeSideIndex && !hasPhotoInUpdated(s.key)
      );
      if (nextPendingIndex !== -1) {
        setActiveSideIndex(nextPendingIndex);
      } else {
        const anyPendingIndex = DEVICE_SIDES.findIndex(s => !hasPhotoInUpdated(s.key));
        if (anyPendingIndex !== -1) {
          setActiveSideIndex(anyPendingIndex);
        }
      }
    } catch (err: any) {
      console.error('Error al subir foto:', err);
      setUploadError('Hubo una breve interrupción de señal al subir esta foto. Toca "Tomar Foto" o "Galería" para reintentarla (tus fotos previas están a salvo).');
      setPreviewImage(null);
    } finally {
      setIsUploading(false);
      // Reset input value para permitir tomar otra foto si se desea
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleFinishSession = async () => {
    setUploadError(null);
    if (capturedCount === 0) {
      setUploadError('Toma al menos 1 fotografía antes de enviar a recepción.');
      return;
    }
    try {
      await finishSessionMutation({
        variables: { sessionToken: token }
      });
      setIsSessionFinished(true);
      try {
        window.close();
      } catch {}
    } catch (err: any) {
      const msg = (err?.message || '').toLowerCase();
      if (msg.includes('no válida') || msg.includes('no encontrada') || msg.includes('completada') || msg.includes('expirado')) {
        setIsSessionRevoked(true);
        return;
      }
      setUploadError('No se pudo confirmar el envío por una falla temporal de señal. Toca "Listo, Enviar Fotos" nuevamente.');
    }
  };

  if (isSessionRevoked) {
    return (
      <div className="min-h-screen bg-[#080B11] text-gray-100 flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-20 h-20 rounded-full bg-amber-500/15 border-2 border-amber-500/40 text-amber-400 flex items-center justify-center mx-auto shadow-2xl shadow-amber-500/15">
          <AlertTriangle size={40} />
        </div>
        <h2 className="text-2xl font-black text-white">Vínculo Cerrado desde la PC</h2>
        <p className="text-sm text-gray-300 max-w-xs leading-relaxed">
          La recepción cerró o rotó la vinculación QR para dar paso a otro dispositivo. Las fotos que alcanzaste a subir ya quedaron guardadas en el ticket.
        </p>
        <p className="text-xs text-amber-400 font-semibold pt-2">
          Ya puedes cerrar esta pestaña del navegador.
        </p>
      </div>
    );
  }

  if (isSessionFinished) {
    return (
      <div className="min-h-screen bg-[#080B11] text-gray-100 flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-20 h-20 rounded-full bg-emerald-500/15 border-2 border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-2xl shadow-emerald-500/20 animate-in zoom-in-95">
          <CheckCircle2 size={44} />
        </div>
        <h2 className="text-2xl font-black text-white">¡Inspección Finalizada!</h2>
        <p className="text-sm text-gray-300 max-w-xs leading-relaxed">
          Las fotografías han sido enviadas y sincronizadas con la recepción en la computadora.
        </p>
        <p className="text-xs text-emerald-400 font-semibold pt-2">
          Ya puedes cerrar esta pestaña del navegador.
        </p>
      </div>
    );
  }

  if (loading && !session) {
    return (
      <div className="min-h-screen bg-[#080B11] text-white flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 border-4 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin mb-4" />
        <p className="text-gray-400 font-medium text-sm">Conectando sesión de inspección...</p>
      </div>
    );
  }

  if (!session && error) {
    return (
      <div className="min-h-screen bg-[#080B11] text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold mb-2 text-white">Problema Temporal de Conexión</h2>
        <p className="text-gray-400 text-sm max-w-xs mb-6">
          No se pudo conectar con el servidor en este instante. Verifica tu señal Wi-Fi o datos móviles y vuelve a intentar.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-5 py-3 rounded-xl bg-cyan-500 text-black font-extrabold text-xs flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Reintentar Conexión</span>
        </button>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#080B11] text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold mb-2 text-white">Sesión No Encontrada</h2>
        <p className="text-gray-400 text-sm max-w-xs mb-6">
          El código QR no existe o la recepción fue cancelada desde el mostrador.
        </p>
      </div>
    );
  }

  if (session.isExpired || session.status === 'EXPIRADO' || session.status === 'COMPLETO') {
    return (
      <div className="min-h-screen bg-[#080B11] text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold mb-2 text-amber-400">
          {session.status === 'COMPLETO' ? 'Ticket Ya Emitido' : 'Sesión Finalizada o Expirada'}
        </h2>
        <p className="text-gray-400 text-sm max-w-xs mb-6">
          {session.status === 'COMPLETO'
            ? 'Este pedido ya fue confirmado y cerrado en recepción.'
            : 'Esta sesión de captura ya no está activa. Si necesitas tomar más fotos, abre nuevamente el QR desde recepción.'}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080B11] text-white flex flex-col max-w-md mx-auto shadow-2xl relative select-none pb-10">
      {/* Barra Superior Header */}
      <header className="p-4 bg-[#0D121F]/90 backdrop-blur border-b border-gray-800/80 sticky top-0 z-20 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 font-bold shadow-inner">
            PF
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
              PhoneFix <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">
                {session.reservedTicketNumber ? `#${session.reservedTicketNumber}` : 'Mobile'}
              </span>
            </h1>
            <p className="text-[11px] text-gray-400">Inspección Pericial de 6 Lados</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {error && (
            <button
              type="button"
              onClick={() => refetch()}
              className="px-2 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-semibold flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Reconectar
            </button>
          )}
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{capturedCount}/6</span>
          </div>
        </div>
      </header>

      {/* Barra de Progreso Superior */}
      <div className="w-full bg-gray-900 h-1.5 overflow-hidden">
        <div
          className="bg-gradient-to-r from-cyan-500 to-emerald-400 h-full transition-all duration-500 ease-out"
          style={{ width: `${(capturedCount / 6) * 100}%` }}
        />
      </div>

      {/* Notificación si ya están las 6 fotos */}
      {capturedCount === 6 && (
        <div className="m-4 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-3 animate-fade-in">
          <Sparkles className="w-5 h-5 text-emerald-400 shrink-0" />
          <div className="text-xs">
            <p className="font-semibold text-emerald-300">¡6 de 6 Fotos Completadas!</p>
            <p className="text-gray-300 text-[11px]">Las fotos ya se reflejan en tiempo real en la pantalla del mostrador.</p>
          </div>
        </div>
      )}

      {/* Selector Rápido de Lados (Tabs horizontales) */}
      <div className="px-3 pt-3 pb-1 overflow-x-auto no-scrollbar flex gap-2">
        {DEVICE_SIDES.map((side, index) => {
          const photo = getPhotoForSide(side.key);
          const isActive = index === activeSideIndex;

          return (
            <button
              key={side.key}
              onClick={() => setActiveSideIndex(index)}
              className={`flex-shrink-0 px-3 py-2 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 border ${
                isActive
                  ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200 shadow-lg shadow-cyan-950/40'
                  : photo
                  ? 'bg-[#0D121F] border-emerald-500/30 text-emerald-400'
                  : 'bg-[#0D121F]/60 border-gray-800 text-gray-400 hover:border-gray-700'
              }`}
            >
              {photo ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-gray-600" />
              )}
              <span>{side.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Contenido Principal de Captura */}
      <div className="flex-1 p-4 flex flex-col justify-between">
        {/* Tarjeta del Lado Activo */}
        <div className="bg-[#0D121F] border border-gray-800/90 rounded-2xl p-4 shadow-xl mb-4 relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-gray-800 text-gray-300 font-mono text-xs flex items-center justify-center">
                {activeSideIndex + 1}
              </span>
              <h2 className="font-bold text-base text-white">{currentSide.label}</h2>
            </div>
            {currentPhoto && (
              <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Capturado
              </span>
            )}
          </div>

          <p className="text-xs text-gray-400 mb-4 leading-relaxed">
            {currentSide.tip}
          </p>

          {/* Visor / Marco de la Foto */}
          <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-black/40 border border-dashed border-gray-700 flex flex-col items-center justify-center group">
            {isUploading ? (
              <div className="flex flex-col items-center justify-center gap-2 p-4 text-center">
                <div className="w-10 h-10 border-3 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin" />
                <p className="text-xs font-medium text-cyan-300">Optimizando y subiendo foto...</p>
                <p className="text-[10px] text-gray-400">Comprimiendo a WebP de alta fidelidad</p>
              </div>
            ) : previewImage ? (
              <img
                src={previewImage}
                alt="Vista previa"
                className="w-full h-full object-contain"
              />
            ) : currentPhoto ? (
              <div className="relative w-full h-full flex items-center justify-center bg-black/60">
                <img
                  src={normalizeMediaUrl(currentPhoto.publicUrl)}
                  alt={currentSide.label}
                  className="w-full h-full object-contain"
                />
                <button
                  type="button"
                  onClick={() => setLightboxUrl(normalizeMediaUrl(currentPhoto.publicUrl))}
                  className="absolute bottom-2 right-2 p-2 rounded-lg bg-black/70 hover:bg-black/90 text-white backdrop-blur border border-white/10 flex items-center gap-1 text-xs"
                >
                  <Eye className="w-3.5 h-3.5" /> Ampliar
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-6 text-gray-500">
                <div className="w-16 h-16 rounded-full bg-cyan-500/5 border border-cyan-500/15 flex items-center justify-center text-cyan-400/60 mb-2">
                  <Smartphone className="w-8 h-8 opacity-80" />
                </div>
                <p className="text-xs font-medium text-gray-300 mb-1">Cara pendiente de captura</p>
                <p className="text-[11px] text-gray-500 max-w-[200px]">
                  Toca el botón inferior para abrir la cámara o seleccionar de galería
                </p>
              </div>
            )}
          </div>

          {/* Metadata de archivo si ya existe foto */}
          {currentPhoto && (
            <div className="mt-3 p-2.5 rounded-xl bg-black/40 border border-gray-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 overflow-hidden">
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono font-bold text-[10px] uppercase border border-cyan-500/30 shrink-0">
                  {currentPhoto.format || 'WEBP'}
                </span>
                <span className="font-mono text-gray-300 text-[11px] truncate" title={currentPhoto.fileName || currentPhoto.s3Key?.split('/').pop()}>
                  {currentPhoto.fileName || currentPhoto.s3Key?.split('/').pop() || `${currentSide.key.toLowerCase()}.webp`}
                </span>
              </div>
              <span className="text-[10px] text-emerald-400 font-semibold shrink-0 flex items-center gap-1">
                <CheckCircle2 size={13} /> Sincronizada
              </span>
            </div>
          )}

          {/* Error Message */}
          {uploadError && (
            <div className="mt-3 p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        {/* Botones de Acción de Cámara */}
        <div className="space-y-3">
          {/* Inputs ocultos para cámara y galería */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*,.heic,.heif"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*,.heic,.heif"
            className="hidden"
            onChange={handleFileChange}
          />

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => cameraInputRef.current?.click()}
              className="col-span-3 py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-cyan-500 hover:from-cyan-500 hover:to-cyan-400 active:scale-[0.98] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-950/50 disabled:opacity-50 transition-all cursor-pointer"
            >
              <Camera className="w-5 h-5" />
              <span>{currentPhoto ? 'Tomar de Nuevo' : 'Tomar Foto con Cámara'}</span>
            </button>

            <button
              type="button"
              disabled={isUploading}
              onClick={() => galleryInputRef.current?.click()}
              className="col-span-1 py-3.5 px-2 rounded-xl bg-[#0D121F] hover:bg-gray-800/80 active:scale-[0.98] border border-gray-700/80 text-gray-300 text-xs font-semibold flex flex-col items-center justify-center gap-1 disabled:opacity-50 transition-all cursor-pointer"
              title="Cargar archivo existente"
            >
              <Upload className="w-4 h-4 text-cyan-400" />
              <span>Galería</span>
            </button>
          </div>

          {/* Navegación Anterior / Siguiente */}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={activeSideIndex === 0}
              onClick={() => setActiveSideIndex(prev => Math.max(0, prev - 1))}
              className="px-3 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-white flex items-center gap-1 disabled:opacity-30 disabled:pointer-events-none transition"
            >
              <ChevronLeft className="w-4 h-4" /> Anterior
            </button>

            <span className="text-xs text-gray-500">
              {activeSideIndex + 1} de {DEVICE_SIDES.length}
            </span>

            <button
              type="button"
              disabled={activeSideIndex === DEVICE_SIDES.length - 1}
              onClick={() => setActiveSideIndex(prev => Math.min(DEVICE_SIDES.length - 1, prev + 1))}
              className="px-3 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-white flex items-center gap-1 disabled:opacity-30 disabled:pointer-events-none transition"
            >
              Siguiente <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Botón de Finalizar Fotos y Destrabar Recepción en PC */}
          <div className="pt-2 border-t border-gray-800">
            <button
              type="button"
              disabled={finishingSession || isUploading || capturedCount === 0}
              onClick={handleFinishSession}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {finishingSession ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Confirmando en Recepción...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Listo, Enviar Fotos a Recepción ({capturedCount}/6)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox Modal para ver en grande */}
      {lightboxUrl && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-gray-800 text-white hover:bg-gray-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Detalle"
            className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl border border-gray-800"
          />
        </div>
      )}
    </div>
  );
};
