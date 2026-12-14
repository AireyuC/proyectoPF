import React, { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { 
  Wallet, 
  DollarSign, 
  QrCode, 
  TrendingUp, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw,
  History,
  Lock,
  Unlock,
  KeyRound,
  ArrowDownLeft,
  ArrowLeftRight,
  Plus,
  Trash2,
  X,
  ShieldAlert,
  Info
} from 'lucide-react';
import { 
  GET_DRAWER_SUMMARY, 
  GET_CURRENT_CASH_SESSION, 
  OPEN_CASH_SESSION, 
  CLOSE_CASH_SESSION, 
  GET_CASH_SESSIONS,
  GET_CASH_MOVEMENTS,
  CREATE_CASH_MOVEMENT,
  DELETE_CASH_MOVEMENT
} from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';
import { FinancialMetricsHelpModal, type MetricKey } from '../components/FinancialMetricsHelpModal';

export const CashClosePage: React.FC = () => {
  // Estado apertura (Efectivo + Fondo QR)
  const [openInitialCash, setOpenInitialCash] = useState<number | ''>(200);
  const [openInitialQr, setOpenInitialQr] = useState<number | ''>('');
  const [openNotes, setOpenNotes] = useState('');

  // Estado cierre (Efectivo + Banco QR)
  const [actualCash, setActualCash] = useState<number | ''>('');
  const [expensesCash, setExpensesCash] = useState<number | ''>('');
  const [actualQr, setActualQr] = useState<number | ''>('');
  const [expensesQr, setExpensesQr] = useState<number | ''>('');
  const [closeNotes, setCloseNotes] = useState('');
  const [closeSuccess, setCloseSuccess] = useState<any | null>(null);
  const [openSuccess, setOpenSuccess] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [helpMetricKey, setHelpMetricKey] = useState<MetricKey | null>(null);
  const [selectedHistorySession, setSelectedHistorySession] = useState<any | null>(null);

  // Estado Movimientos de Caja Chica (Gasto del Día y Traspaso QR <-> Efectivo)
  const [movementModalMode, setMovementModalMode] = useState<'GASTO' | 'TRASPASO' | null>(null);
  const [movAmount, setMovAmount] = useState<number | ''>('');
  const [movDescription, setMovDescription] = useState('');
  const [movChannel, setMovChannel] = useState<'EFECTIVO' | 'QR'>('EFECTIVO');
  const [transferDirection, setTransferDirection] = useState<'TRASPASO_QR_A_EFECTIVO' | 'TRASPASO_EFECTIVO_A_QR'>('TRASPASO_QR_A_EFECTIVO');
  const [movError, setMovError] = useState('');

  // GraphQL: Sesión de Caja Activa
  const { 
    data: sessionData, 
    loading: loadingSession, 
    refetch: refetchSession 
  } = useQuery<any>(GET_CURRENT_CASH_SESSION, {
    fetchPolicy: 'network-only'
  });

  const currentSession = sessionData?.currentCashSession;
  const isCajaOpen = currentSession && currentSession.status === 'ABIERTA';

  // GraphQL: Arqueo en vivo (usa la base Efectivo + QR de la sesión si está abierta)
  const initialCashForSummary = isCajaOpen ? currentSession.initialCash : Number(openInitialCash || 0);
  const initialQrForSummary = isCajaOpen ? (currentSession.initialQr || 0) : Number(openInitialQr || 0);
  const { 
    data: drawerData, 
    loading: loadingDrawer, 
    refetch: refetchDrawer 
  } = useQuery<any>(GET_DRAWER_SUMMARY, {
    variables: { initialCash: initialCashForSummary, initialQr: initialQrForSummary },
    fetchPolicy: 'network-only'
  });

  // GraphQL: Historial de sesiones
  const { data: historyData, refetch: refetchHistory } = useQuery<any>(GET_CASH_SESSIONS, {
    variables: { limit: 15 },
    fetchPolicy: 'network-only'
  });

  // GraphQL: Movimientos de caja chica de la sesión activa
  const { data: movementsData, refetch: refetchMovements } = useQuery<any>(GET_CASH_MOVEMENTS, {
    skip: !isCajaOpen,
    fetchPolicy: 'network-only'
  });

  // Mutaciones
  const [openSessionMutation, { loading: openingSession }] = useMutation<any>(OPEN_CASH_SESSION);
  const [closeSessionMutation, { loading: closingSession }] = useMutation<any>(CLOSE_CASH_SESSION);
  const [createMovementMutation, { loading: creatingMovement }] = useMutation<any>(CREATE_CASH_MOVEMENT);
  const [deleteMovementMutation, { loading: deletingMovement }] = useMutation<any>(DELETE_CASH_MOVEMENT);

  const sessionMovements: any[] = movementsData?.cashMovements || [];

  const summary = drawerData?.activeDrawerSummary;
  const manualExtraExpenses = Number(expensesCash || 0);
  const manualExtraExpensesQr = Number(expensesQr || 0);
  const expectedCash = (summary ? summary.expectedDrawerCash : 0) - manualExtraExpenses;
  const expectedQr = (summary ? summary.expectedBankQr : 0) - manualExtraExpensesQr;
  const totalQrOutflows = (summary?.todayExpensesQr || 0) + (summary?.todayMovementsExpensesQr || 0) + (summary?.todayRefundsQr || 0) + (summary?.todayChangeQr || 0) + (summary?.todayTransferQrToCash || 0) + manualExtraExpensesQr;
  const netWorkshopCollected = ((summary?.todayRepairsCash || 0) + (summary?.todayRepairsQr || 0)) - (summary?.todayChangeQr || 0);
  const totalDayExpenses = (summary?.todayMovementsExpensesCash || 0) + (summary?.todayMovementsExpensesQr || 0);
  const totalSessionOutflows = (summary?.todayExpensesCash || 0) + (summary?.todayExpensesQr || 0) + totalDayExpenses + (summary?.todayRefundsCash || 0) + (summary?.todayRefundsQr || 0) + manualExtraExpenses + manualExtraExpensesQr;
  const counted = Number(actualCash || 0);
  const difference = actualCash !== '' ? counted - expectedCash : 0;
  const countedQr = Number(actualQr || 0);
  const differenceQr = actualQr !== '' ? countedQr - expectedQr : 0;

  // Manejar Apertura de Caja
  const handleOpenSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (openInitialCash === '' || Number(openInitialCash) < 0) {
      setErrorMsg('Ingresa un monto válido de efectivo base inicial para abrir la caja.');
      return;
    }
    if (openInitialQr !== '' && Number(openInitialQr) < 0) {
      setErrorMsg('El fondo inicial en Banco / QR no puede ser negativo.');
      return;
    }

    try {
      const res = await openSessionMutation({
        variables: {
          initialCash: Number(openInitialCash),
          initialQr: Number(openInitialQr || 0),
          notes: openNotes.trim() || undefined
        }
      });
      setOpenSuccess(res.data.openCashSession);
      setOpenNotes('');
      await refetchSession();
      await refetchDrawer();
      await refetchHistory();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al abrir la sesión de caja.');
    }
  };

  // Manejar Cierre de Caja
  const handleCloseSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (actualCash === '' || Number(actualCash) < 0) {
      setErrorMsg('Ingresa el monto de efectivo físico contado en caja.');
      return;
    }
    if (actualQr === '' || Number(actualQr) < 0) {
      setErrorMsg('Ingresa el monto real verificado en tu cuenta Banco / QR.');
      return;
    }

    try {
      const res = await closeSessionMutation({
        variables: {
          actualCash: Number(actualCash),
          expensesCash: Number(expensesCash || 0),
          actualQr: Number(actualQr),
          expensesQr: Number(expensesQr || 0),
          closeNotes: closeNotes.trim() || undefined
        }
      });
      setCloseSuccess(res.data.closeCashSession);
      setActualCash('');
      setExpensesCash(0);
      setActualQr('');
      setExpensesQr(0);
      setCloseNotes('');
      await refetchSession();
      await refetchDrawer();
      await refetchHistory();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar el cierre de caja.');
    }
  };

  const handleRefreshAll = () => {
    refetchSession();
    refetchDrawer();
    refetchHistory();
    if (isCajaOpen) refetchMovements();
  };

  const handleOpenMovementModal = (mode: 'GASTO' | 'TRASPASO') => {
    setMovError('');
    setMovAmount('');
    setMovDescription('');
    setMovChannel('EFECTIVO');
    setTransferDirection('TRASPASO_QR_A_EFECTIVO');
    setMovementModalMode(mode);
  };

  const handleSubmitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setMovError('');
    if (!movAmount || Number(movAmount) <= 0) {
      setMovError('Ingresa un monto mayor a Bs. 0.00.');
      return;
    }
    if (!movDescription.trim()) {
      setMovError('Ingresa una descripción o motivo para este movimiento.');
      return;
    }
    try {
      await createMovementMutation({
        variables: {
          movementType: movementModalMode === 'GASTO' ? 'GASTO' : transferDirection,
          amount: Number(movAmount),
          description: movDescription.trim(),
          paymentMethod: movementModalMode === 'GASTO' ? movChannel : undefined
        }
      });
      setMovementModalMode(null);
      await refetchMovements();
      await refetchDrawer();
    } catch (err: any) {
      setMovError(err.message || 'No se pudo registrar el movimiento.');
    }
  };

  const handleDeleteMovement = async (mov: any) => {
    if (!window.confirm(`¿Eliminar "${mov.description}" (${formatMoney(mov.amount)}) de esta sesión?`)) {
      return;
    }
    try {
      await deleteMovementMutation({ variables: { movementId: Number(mov.id) } });
      await refetchMovements();
      await refetchDrawer();
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo eliminar el movimiento.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      
      {/* Header Superior */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <span>Control & Cierre de Caja</span>
            {isCajaOpen ? (
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
                Caja Abierta (Sesión #{currentSession.id})
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-red-500/15 text-red-400 border border-red-500/30 flex items-center gap-1.5">
                <Lock size={12} />
                Caja Cerrada
              </span>
            )}
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {isCajaOpen
              ? `Abierta por ${currentSession.openedByName} el ${new Date(currentSession.openedAt).toLocaleDateString()} a las ${new Date(currentSession.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • Base Ef: ${formatMoney(currentSession.initialCash)} • Fondo QR: ${formatMoney(currentSession.initialQr || 0)}`
              : 'La caja se encuentra cerrada. Las operaciones de venta, compra y recepción están bloqueadas.'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setHelpMetricKey('SALDO_FISICO_CAJA')}
            className="px-3 py-1.5 bg-[#131926] hover:bg-[#1E293B] text-cyan-300 hover:text-cyan-200 border border-cyan-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
            title="Explicación detallada de cómo se calcula cada valor financiero y arqueo"
          >
            <Info size={14} className="text-cyan-400" />
            <span>¿Cómo se calculan?</span>
          </button>
          <button
            onClick={handleRefreshAll}
            className="p-2 bg-[#131926] hover:bg-[#1E293B] text-[#94A3B8] hover:text-white rounded-xl border border-[#1E293B] transition-all cursor-pointer"
            title="Recalcular arqueo"
          >
            <RefreshCw size={16} className={loadingDrawer || loadingSession ? 'animate-spin' : ''} />
          </button>
          <span className="px-3 py-1.5 bg-[#00E5FF]/10 text-[#00E5FF] border border-[#00E5FF]/20 rounded-xl text-xs font-bold">
            {summary?.date || new Date().toISOString().split('T')[0]}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3 text-red-400 text-sm">
          <AlertCircle size={20} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ======================================================== */}
      {/* VISTA SEGÚN ESTADO DE LA CAJA */}
      {/* ======================================================== */}
      {!isCajaOpen ? (
        /* ========================================== */
        /* CASO 1: CAJA CERRADA -> APERTURA DE CAJA   */
        /* ========================================== */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          <div className="lg:col-span-2 space-y-6">
            
            {/* Banner Informativo de Bloqueo Activo */}
            <div className="p-6 bg-gradient-to-r from-red-500/10 via-amber-500/5 to-transparent border border-red-500/30 rounded-3xl space-y-3">
              <div className="flex items-center gap-3 text-red-400">
                <div className="p-2.5 bg-red-500/20 rounded-xl border border-red-500/30">
                  <ShieldAlert size={24} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Bloqueo Operativo Activo
                  </h3>
                  <p className="text-xs text-red-300/80">
                    Por seguridad y control contable, no se permite ingresar recepciones de taller, cobros en mostrador ni pagos de repuestos con caja cerrada.
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#94A3B8] pl-12">
                El Administrador puede consultar el Libro Contable normalmente. Para habilitar las operaciones de mostrador y taller, realiza la apertura con el efectivo inicial en caja.
              </p>
            </div>

            {/* Formulario de Apertura */}
            <form onSubmit={handleOpenSession} className="bg-[#0D121F] border border-[#1E293B] rounded-3xl p-6 md:p-8 space-y-6">
              <div className="flex items-center gap-2 pb-3 border-b border-[#1E293B]">
                <KeyRound size={20} className="text-[#00E5FF]" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Apertura de Caja Diaria
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-2">
                    Efectivo Inicial en Caja (Bs.) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#10B981] font-bold text-sm">Bs.</span>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      required
                      value={openInitialCash}
                      onFocus={e => e.target.select()}
                      onChange={e => setOpenInitialCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full pl-11 pr-4 py-3 bg-[#131926] border border-[#10B981]/40 rounded-xl text-white font-extrabold text-base outline-none focus:border-[#10B981]"
                      placeholder="200.00"
                    />
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-1.5">
                    Monto base de caja chica en monedas y billetes físicos al iniciar el turno.
                  </p>
                </div>

                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-2">
                    Fondo de Caja Chica por QR / Banco (Bs.)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#00E5FF] font-bold text-sm">Bs.</span>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={openInitialQr}
                      onFocus={e => e.target.select()}
                      onChange={e => setOpenInitialQr(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full pl-11 pr-4 py-3 bg-[#131926] border border-[#00E5FF]/40 rounded-xl text-white font-extrabold text-base outline-none focus:border-[#00E5FF] glow-cyan-subtle"
                      placeholder="0.00"
                    />
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-1.5">
                    Saldo base disponible en cuenta bancaria/QR al iniciar el turno (para cambios o gastos QR).
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[#94A3B8] font-semibold mb-2">
                    Notas u Observaciones de Apertura (Opcional)
                  </label>
                  <input
                    type="text"
                    value={openNotes}
                    onChange={e => setOpenNotes(e.target.value)}
                    className="w-full px-4 py-3 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
                    placeholder="Ej: Turno mañana, billetes de 10 y 20 Bs., saldo inicial verificado en app banco"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={openingSession}
                className="w-full py-4 bg-gradient-to-r from-[#10B981] to-emerald-600 hover:brightness-110 active:scale-[0.99] text-[#080B11] font-extrabold rounded-xl shadow-lg shadow-[#10B981]/20 flex items-center justify-center gap-2 cursor-pointer transition-all text-xs disabled:opacity-50"
              >
                {openingSession ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <Unlock size={16} />
                )}
                Abrir Caja Diaria e Iniciar Operaciones
              </button>
            </form>

          </div>

          {/* Panel Lateral: Historial de Sesiones Anteriores */}
          <div className="bg-[#0D121F] border border-[#1E293B] rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#1E293B]">
              <History size={16} className="text-[#00E5FF]" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Sesiones Anteriores
              </h4>
            </div>

            <div className="space-y-3 overflow-y-auto max-h-[480px] pr-1 text-xs">
              {historyData?.cashSessions?.map((s: any) => (
                <div
                  key={s.id}
                  onClick={() => setSelectedHistorySession(s)}
                  className="p-3.5 bg-[#131926] border border-[#1E293B] hover:border-[#00E5FF]/50 rounded-xl space-y-1.5 cursor-pointer transition"
                  title="Haz clic para ver el desglose completo de esta sesión"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white">Sesión #{s.id}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      s.status === 'ABIERTA' 
                        ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30' 
                        : 'bg-[#1E293B] text-[#94A3B8]'
                    }`}>
                      {s.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    Apertura: {new Date(s.openedAt).toLocaleDateString()} {new Date(s.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  <div className="flex justify-between text-[11px] text-[#94A3B8] pt-1 border-t border-[#1E293B]/60">
                    <span>Base Ef: {formatMoney(s.initialCash)} • QR: {formatMoney(s.initialQr || 0)}</span>
                    {s.status === 'CERRADA' && (
                      <span className={s.difference >= 0 ? 'text-[#10B981] font-bold' : 'text-red-400 font-bold'}>
                        Dif: {formatMoney(s.difference)}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-[#64748B]">Por: {s.openedByName} • <span className="text-cyan-400/80">Ver detalle →</span></p>
                </div>
              ))}
              {(!historyData?.cashSessions || historyData.cashSessions.length === 0) && (
                <p className="text-center text-xs text-[#64748B] py-8">
                  No hay sesiones de caja registradas aún.
                </p>
              )}
            </div>
          </div>

        </div>
      ) : (
        /* ======================================================== */
        /* CASO 2: CAJA ABIERTA -> RESUMEN EN VIVO Y ARQUEO/CIERRE */
        /* ======================================================== */
        <div className="space-y-6">
          
          {/* Grid de Métricas del Arqueo en Vivo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            
            {/* Efectivo Esperado en Mano */}
            <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <div>
                  <span className="font-bold uppercase tracking-wider text-[10px] text-white">Efectivo en Caja</span>
                  <p className="text-[10px] text-[#64748B]">Billetes y monedas en mano</p>
                </div>
                <div className="p-1.5 rounded-lg bg-[#10B981]/15 text-[#10B981]">
                  <DollarSign size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-[#10B981]">
                {formatMoney(expectedCash)}
              </p>
              <p className="text-[11px] text-[#64748B]">
                Base ({formatMoney(currentSession.initialCash)}){manualExtraExpenses > 0 ? ` • Salidas men: -${formatMoney(manualExtraExpenses)}` : ' + Entradas - Salidas'}
              </p>
            </div>

            {/* QR Bancario Esperado */}
            <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <div>
                  <span className="font-bold uppercase tracking-wider text-[10px] text-white">Dinero en Banco (QR)</span>
                  <p className="text-[10px] text-[#64748B]">Fondo QR + cobros - salidas</p>
                </div>
                <div className="p-1.5 rounded-lg bg-[#00E5FF]/15 text-[#00E5FF]">
                  <QrCode size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-[#00E5FF]">
                {formatMoney(expectedQr)}
              </p>
              <p className="text-[11px] text-[#64748B]">
                Fondo ({formatMoney(currentSession.initialQr || 0)})
                {totalQrOutflows > 0 ? ` • Salidas QR: -${formatMoney(totalQrOutflows)}` : ' • Verificar en banco'}
              </p>
            </div>

            {/* Ventas Mostrador Hoy */}
            <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <div>
                  <span className="font-bold uppercase tracking-wider text-[10px] text-white">Ventas Mostrador</span>
                  <p className="text-[10px] text-[#64748B]">Accesorios y productos</p>
                </div>
                <div className="p-1.5 rounded-lg bg-blue-500/15 text-blue-400">
                  <TrendingUp size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-white">
                {formatMoney((summary?.todaySalesCash || 0) + (summary?.todaySalesQr || 0))}
              </p>
              <p className="text-[11px] text-[#64748B]">
                Ef: {formatMoney(summary?.todaySalesCash || 0)} • QR: {formatMoney(summary?.todaySalesQr || 0)}
              </p>
            </div>

            {/* Cobros de Taller */}
            <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <div>
                  <span className="font-bold uppercase tracking-wider text-[10px] text-white">Cobros de Taller</span>
                  <p className="text-[10px] text-[#64748B]">Señas y entregas</p>
                </div>
                <div className="p-1.5 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B]">
                  <Wallet size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-white">
                {formatMoney(netWorkshopCollected)}
              </p>
              <div className="text-[11px] text-[#94A3B8] flex items-center justify-between font-mono">
                <span className="text-emerald-400">💵 Ef: {formatMoney(summary?.todayRepairsCash || 0)}</span>
                <span className="text-[#00E5FF]">📱 QR: {formatMoney((summary?.todayRepairsQr || 0) - (summary?.todayChangeQr || 0))}</span>
              </div>
            </div>

            {/* Egresos Repuestos Caseta y Gastos */}
            <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <div>
                  <span className="font-bold uppercase tracking-wider text-[10px] text-white">Gastos / Salidas</span>
                  <p className="text-[10px] text-[#64748B]">Casetas y caja chica</p>
                </div>
                <div className="p-1.5 rounded-lg bg-red-500/15 text-red-400">
                  <ArrowDownLeft size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-red-400">
                {formatMoney(totalSessionOutflows)}
              </p>
              <div className="text-[11px] text-[#94A3B8] flex items-center justify-between font-mono">
                <span className="text-rose-400">
                  💵 Ef: {formatMoney((summary?.todayExpensesCash || 0) + (summary?.todayCashMovementsExpensesCash || 0) + manualExtraExpenses)}
                </span>
                <span className="text-purple-400">
                  📱 QR: {formatMoney((summary?.todayExpensesQr || 0) + (summary?.todayCashMovementsExpensesQr || 0) + manualExtraExpensesQr)}
                </span>
              </div>
            </div>

          </div>

          {/* ======================================================== */}
          {/* MOVIMIENTOS DE CAJA CHICA: GASTOS DEL DÍA Y TRASPASOS    */}
          {/* ======================================================== */}
          <div className="bg-[#0D121F] border border-[#1E293B] rounded-3xl p-5 md:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1E293B]">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <ArrowLeftRight size={16} className="text-[#00E5FF]" />
                  <span>Gastos del Día & Traspasos Internos (QR ↔ Efectivo)</span>
                </h3>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  Registra pagos de caja chica (personal, insumos, servicios) con su propia descripción o traspasa saldo entre Banco QR y Efectivo sin afectar tu ganancia.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenMovementModal('GASTO')}
                  className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Plus size={14} />
                  Registrar Gasto del Día
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenMovementModal('TRASPASO')}
                  className="px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeftRight size={14} />
                  Traspaso QR ↔ Efectivo
                </button>
              </div>
            </div>

            {sessionMovements.length === 0 ? (
              <div className="py-5 text-center text-xs text-[#64748B] bg-[#131926]/40 rounded-2xl border border-dashed border-[#1E293B]">
                No hay gastos del día ni traspasos registrados en esta sesión todavía.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {sessionMovements.map((m: any) => {
                  const isExpense = m.movementType === 'GASTO';
                  const isQrToCash = m.movementType === 'TRASPASO_QR_A_EFECTIVO';
                  return (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-[#131926] border border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-start sm:items-center gap-2.5 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          isExpense
                            ? m.paymentMethod === 'QR'
                              ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                        }`}>
                          {isExpense
                            ? `Gasto ${m.paymentMethod === 'QR' ? 'QR' : 'Efectivo'}`
                            : isQrToCash
                            ? 'Traspaso QR → Ef'
                            : 'Traspaso Ef → QR'}
                        </span>
                        <span className="font-semibold text-white">{m.description}</span>
                        <span className="text-[10px] text-[#64748B] font-mono">
                          • {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({m.createdByName})
                        </span>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-auto">
                        <span className={`font-mono font-extrabold ${
                          isExpense ? 'text-rose-400' : 'text-cyan-300'
                        }`}>
                          {isExpense
                            ? `-${formatMoney(m.amount)}`
                            : isQrToCash
                            ? `QR -${m.amount.toFixed(0)} / Ef +${m.amount.toFixed(0)}`
                            : `Ef -${m.amount.toFixed(0)} / QR +${m.amount.toFixed(0)}`}
                        </span>
                        <button
                          type="button"
                          disabled={deletingMovement}
                          onClick={() => handleDeleteMovement(m)}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 transition cursor-pointer disabled:opacity-40"
                          title="Eliminar movimiento"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Formulario de Arqueo y Cierre */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            <form onSubmit={handleCloseSession} className="lg:col-span-2 bg-[#0D121F] border border-[#1E293B] rounded-3xl p-6 md:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1E293B]">
                <div className="flex items-center gap-2">
                  <Lock size={18} className="text-[#00E5FF]" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    Conteo de Dinero & Cierre de Caja (Efectivo + QR)
                  </h3>
                </div>
                <span className="text-xs text-[#94A3B8]">
                  Base Ef: <strong className="text-emerald-400">{formatMoney(currentSession.initialCash)}</strong> • Fondo QR: <strong className="text-[#00E5FF]">{formatMoney(currentSession.initialQr || 0)}</strong>
                </span>
              </div>

              {/* BLOQUE 1: ARQUEO DE EFECTIVO (GAVETA FÍSICA) */}
              <div className="p-4 rounded-2xl bg-[#131926]/50 border border-emerald-500/20 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                    <DollarSign size={14} /> 1. Arqueo de Efectivo (Caja Física)
                  </span>
                  <span className="text-[11px] text-[#94A3B8]">
                    Esperado en mano: <strong className="text-emerald-400 font-mono">{formatMoney(expectedCash)}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block text-[#94A3B8] font-semibold mb-1.5">
                      Base Inicial Efectivo (Bs.)
                    </label>
                    <input
                      type="text"
                      disabled
                      value={formatMoney(currentSession.initialCash)}
                      className="w-full px-3.5 py-2.5 bg-[#0D121F]/70 border border-[#1E293B] rounded-xl text-[#94A3B8] font-bold outline-none cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-[#94A3B8] font-semibold mb-1.5">
                      Salidas Menores Efectivo (Bs.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={expensesCash}
                      onFocus={e => e.target.select()}
                      onChange={e => setExpensesCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white outline-none focus:border-emerald-400"
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label className="block text-[#94A3B8] font-semibold mb-1.5">
                      Efectivo Contado en Caja (Bs.) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      required
                      value={actualCash}
                      onFocus={e => e.target.select()}
                      onChange={e => setActualCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-[#0D121F] border border-emerald-500/40 rounded-xl text-emerald-400 font-extrabold text-sm outline-none focus:border-emerald-400"
                      placeholder="0.00"
                    />
                  </div>
                </div>

                {/* Resultado del Cuadre Efectivo */}
                {actualCash !== '' && (
                  <div className={`p-3.5 rounded-xl border flex items-center justify-between text-xs ${
                    Math.abs(difference) < 0.01
                      ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]'
                      : difference > 0
                      ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                      : 'bg-red-500/10 border-red-500/30 text-red-400'
                  }`}>
                    <div>
                      <span className="font-bold">
                        {Math.abs(difference) < 0.01 
                          ? '¡Efectivo Cuadrado Perfectamente!' 
                          : difference > 0 
                          ? 'Sobrante en Efectivo:' 
                          : 'Faltante en Efectivo:'}
                      </span>
                      <p className="text-[11px] opacity-80 mt-0.5">
                        Esperado: {formatMoney(expectedCash)} • Contado: {formatMoney(counted)}
                      </p>
                    </div>
                    <span className="text-base font-extrabold font-mono">
                      {difference > 0 ? `+${formatMoney(difference)}` : formatMoney(difference)}
                    </span>
                  </div>
                )}
              </div>

              {/* BLOQUE 2: ARQUEO DE BANCO / QR (CUENTA DIGITAL) */}
              <div className="p-4 rounded-2xl bg-[#131926]/50 border border-cyan-500/25 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-[#00E5FF] uppercase tracking-wider flex items-center gap-1.5">
                    <QrCode size={14} /> 2. Arqueo de Banco / QR (Cuenta Digital)
                  </span>
                  <span className="text-[11px] text-[#94A3B8]">
                    Esperado en banco: <strong className="text-[#00E5FF] font-mono">{formatMoney(expectedQr)}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block text-[#94A3B8] font-semibold mb-1.5">
                      Fondo Inicial QR (Bs.)
                    </label>
                    <input
                      type="text"
                      disabled
                      value={formatMoney(currentSession.initialQr || 0)}
                      className="w-full px-3.5 py-2.5 bg-[#0D121F]/70 border border-[#1E293B] rounded-xl text-[#94A3B8] font-bold outline-none cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-[#94A3B8] font-semibold mb-1.5">
                      Salidas Menores por QR (Bs.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={expensesQr}
                      onFocus={e => e.target.select()}
                      onChange={e => setExpensesQr(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-[#0D121F] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label className="block text-[#94A3B8] font-semibold mb-1.5">
                      Monto Real en Banco / QR (Bs.) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      required
                      value={actualQr}
                      onFocus={e => e.target.select()}
                      onChange={e => setActualQr(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-[#0D121F] border border-[#00E5FF]/40 rounded-xl text-[#00E5FF] font-extrabold text-sm outline-none glow-cyan-subtle"
                      placeholder="0.00"
                    />
                  </div>
                </div>

                {/* Resultado del Cuadre QR / Banco */}
                {actualQr !== '' && (
                  <div className={`p-3.5 rounded-xl border flex items-center justify-between text-xs ${
                    Math.abs(differenceQr) < 0.01
                      ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]'
                      : differenceQr > 0
                      ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                      : 'bg-red-500/10 border-red-500/30 text-red-400'
                  }`}>
                    <div>
                      <span className="font-bold">
                        {Math.abs(differenceQr) < 0.01 
                          ? '¡Banco / QR Cuadrado Perfectamente!' 
                          : differenceQr > 0 
                          ? 'Sobrante en Banco / QR:' 
                          : 'Faltante en Banco / QR:'}
                      </span>
                      <p className="text-[11px] opacity-80 mt-0.5">
                        Esperado QR: {formatMoney(expectedQr)} • En Banco: {formatMoney(countedQr)}
                      </p>
                    </div>
                    <span className="text-base font-extrabold font-mono">
                      {differenceQr > 0 ? `+${formatMoney(differenceQr)}` : formatMoney(differenceQr)}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1.5 text-xs">
                  Observaciones o Justificación del Cierre (Opcional)
                </label>
                <input
                  type="text"
                  value={closeNotes}
                  onChange={e => setCloseNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white text-xs outline-none focus:border-[#00E5FF]"
                  placeholder="Ej: Justificación de salidas menores, diferencias o motivo de cierre"
                />
              </div>

              <button
                type="submit"
                disabled={closingSession}
                className="w-full py-4 bg-gradient-to-r from-red-500 to-rose-600 hover:brightness-110 active:scale-[0.99] text-white font-extrabold rounded-xl shadow-lg shadow-red-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all text-xs disabled:opacity-50"
              >
                {closingSession ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <Lock size={16} />
                )}
                Realizar Arqueo y Cerrar Caja Diaria
              </button>
            </form>

            {/* Historial de Sesiones */}
            <div className="bg-[#0D121F] border border-[#1E293B] rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#1E293B]">
                <History size={16} className="text-[#00E5FF]" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Historial de Sesiones
                </h4>
              </div>

              <div className="space-y-3 overflow-y-auto max-h-[380px] pr-1 text-xs">
                {historyData?.cashSessions?.map((s: any) => (
                  <div
                    key={s.id}
                    onClick={() => setSelectedHistorySession(s)}
                    className="p-3 bg-[#131926] border border-[#1E293B] hover:border-[#00E5FF]/50 rounded-xl space-y-1.5 cursor-pointer transition"
                    title="Haz clic para ver el desglose completo de esta sesión"
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-white">Sesión #{s.id}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        s.status === 'ABIERTA' 
                          ? 'bg-[#10B981]/15 text-[#10B981]' 
                          : s.difference >= 0 ? 'bg-[#10B981]/15 text-[#10B981]' : 'bg-red-500/15 text-red-400'
                      }`}>
                        {s.status === 'ABIERTA' ? 'ACTIVA' : `Dif: ${formatMoney(s.difference)}`}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px] text-[#94A3B8]">
                      <span>Físico: {formatMoney(s.actualCash || s.initialCash)}</span>
                      <span>Banco QR: {formatMoney(s.status === 'CERRADA' ? (s.actualQr ?? s.expectedQrTotal ?? 0) : (s.initialQr || 0))}</span>
                    </div>
                    {s.status === 'CERRADA' && (
                      <div className="flex justify-between text-[10px] text-[#64748B]">
                        <span>Dif Ef: <strong className={s.difference >= 0 ? 'text-[#10B981]' : 'text-red-400'}>{formatMoney(s.difference)}</strong></span>
                        <span>Dif QR: <strong className={(s.differenceQr || 0) >= 0 ? 'text-[#00E5FF]' : 'text-red-400'}>{formatMoney(s.differenceQr || 0)}</strong></span>
                      </div>
                    )}
                    <p className="text-[10px] text-[#64748B]">Por: {s.openedByName} • <span className="text-cyan-400/80">Ver detalle →</span></p>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>
      )}

      {/* Modal Éxito Apertura */}
      {openSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#0D121F] border border-[#10B981]/40 rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-[#10B981]/15 text-[#10B981] flex items-center justify-center mx-auto">
              <Unlock size={28} />
            </div>
            <h3 className="text-xl font-extrabold text-white">¡Caja Diaria Abierta!</h3>
            <p className="text-xs text-[#94A3B8]">
              Sesión #{openSuccess.id} iniciada con base Efectivo de <strong className="text-[#10B981]">{formatMoney(openSuccess.initialCash)}</strong> y fondo Banco QR de <strong className="text-[#00E5FF]">{formatMoney(openSuccess.initialQr || 0)}</strong>. Las operaciones de recepción, venta y compras ya están habilitadas.
            </p>
            <button
              onClick={() => setOpenSuccess(null)}
              className="w-full py-2.5 bg-[#10B981] hover:bg-emerald-600 text-[#080B11] font-bold rounded-xl text-xs cursor-pointer"
            >
              Comenzar a Operar
            </button>
          </div>
        </div>
      )}

      {/* Modal Éxito Cierre */}
      {closeSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#0D121F] border border-[#00E5FF]/40 rounded-3xl p-6 max-w-sm w-full text-center space-y-4 glow-cyan shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-[#10B981]/15 text-[#10B981] flex items-center justify-center mx-auto">
              <CheckCircle2 size={28} />
            </div>
            <h3 className="text-xl font-extrabold text-white">¡Caja Cerrada Correctamente!</h3>
            <div className="text-xs text-[#94A3B8] space-y-1">
              <p>
                Diferencia Efectivo: <strong className={closeSuccess.difference >= 0 ? 'text-[#10B981]' : 'text-red-400'}>{formatMoney(closeSuccess.difference)}</strong>
              </p>
              <p>
                Diferencia Banco / QR: <strong className={(closeSuccess.differenceQr || 0) >= 0 ? 'text-[#00E5FF]' : 'text-red-400'}>{formatMoney(closeSuccess.differenceQr || 0)}</strong>
              </p>
            </div>
            <button
              onClick={() => setCloseSuccess(null)}
              className="w-full py-2.5 bg-[#1E293B] hover:bg-[#334155] text-white font-bold rounded-xl text-xs cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* Modal Registrar Gasto del Día / Traspaso Interno QR <-> Efectivo */}
      {movementModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#0D121F] border border-[#1E293B] rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                {movementModalMode === 'GASTO' ? (
                  <>
                    <ArrowDownLeft size={18} className="text-rose-400" />
                    <span>Registrar Gasto del Día (Caja Chica)</span>
                  </>
                ) : (
                  <>
                    <ArrowLeftRight size={18} className="text-[#00E5FF]" />
                    <span>Traspaso Interno (QR ↔ Efectivo)</span>
                  </>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setMovementModalMode(null)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#131926] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitMovement} className="space-y-4 text-xs">
              {movError && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400">
                  {movError}
                </div>
              )}

              {movementModalMode === 'GASTO' ? (
                <div className="space-y-1.5">
                  <label className="block text-[#94A3B8] font-semibold">¿De qué canal sale este gasto?</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMovChannel('EFECTIVO')}
                      className={`py-2.5 px-3 rounded-xl font-bold border transition cursor-pointer ${
                        movChannel === 'EFECTIVO'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-[#131926] text-slate-400 border-[#1E293B] hover:text-white'
                      }`}
                    >
                      💵 Efectivo (Gaveta)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMovChannel('QR')}
                      className={`py-2.5 px-3 rounded-xl font-bold border transition cursor-pointer ${
                        movChannel === 'QR'
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                          : 'bg-[#131926] text-slate-400 border-[#1E293B] hover:text-white'
                      }`}
                    >
                      📱 Banco / QR
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-[#94A3B8] font-semibold">Dirección del Traspaso</label>
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => setTransferDirection('TRASPASO_QR_A_EFECTIVO')}
                      className={`py-2.5 px-3 rounded-xl font-bold border text-left transition cursor-pointer ${
                        transferDirection === 'TRASPASO_QR_A_EFECTIVO'
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                          : 'bg-[#131926] text-slate-400 border-[#1E293B] hover:text-white'
                      }`}
                    >
                      📱 Banco QR → 💵 Caja Efectivo
                      <span className="block text-[10px] font-normal opacity-80">
                        Resta del saldo QR y suma a los billetes en caja física
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransferDirection('TRASPASO_EFECTIVO_A_QR')}
                      className={`py-2.5 px-3 rounded-xl font-bold border text-left transition cursor-pointer ${
                        transferDirection === 'TRASPASO_EFECTIVO_A_QR'
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                          : 'bg-[#131926] text-slate-400 border-[#1E293B] hover:text-white'
                      }`}
                    >
                      💵 Caja Efectivo → 📱 Banco QR
                      <span className="block text-[10px] font-normal opacity-80">
                        Resta de los billetes en caja y suma al saldo en Banco QR
                      </span>
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1.5">Monto (Bs.) *</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  required
                  value={movAmount}
                  onFocus={e => e.target.select()}
                  onChange={e => setMovAmount(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white font-extrabold text-base outline-none focus:border-[#00E5FF]"
                />
              </div>

              <div>
                <label className="block text-[#94A3B8] font-semibold mb-1.5">
                  {movementModalMode === 'GASTO' ? 'Descripción del Gasto *' : 'Motivo del Traspaso *'}
                </label>
                <input
                  type="text"
                  required
                  value={movDescription}
                  onChange={e => setMovDescription(e.target.value)}
                  placeholder={
                    movementModalMode === 'GASTO'
                      ? 'Ej: Pago a Gabriela, Pago a Leo, Alcohol isopropílico...'
                      : 'Ej: Conversión de saldo QR a sencillo para gaveta'
                  }
                  className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
                />
              </div>

              {movementModalMode === 'TRASPASO' && (
                <p className="text-[11px] text-cyan-300/80 bg-cyan-500/10 border border-cyan-500/25 rounded-xl p-2.5">
                  Este traspaso ajusta tu Efectivo en Caja y tu Saldo en Banco QR al instante, <b>sin alterar tus Gastos ni tu Ganancia Limpia</b> en el Libro Contable.
                </p>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMovementModalMode(null)}
                  className="flex-1 py-2.5 bg-[#131926] hover:bg-[#1E293B] text-[#94A3B8] font-bold rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingMovement}
                  className={`flex-1 py-2.5 font-extrabold rounded-xl cursor-pointer transition disabled:opacity-50 ${
                    movementModalMode === 'GASTO'
                      ? 'bg-gradient-to-r from-rose-500 to-red-600 text-white'
                      : 'bg-gradient-to-r from-[#00E5FF] to-[#00B4D8] text-[#080B11]'
                  }`}
                >
                  {creatingMovement ? 'Guardando...' : 'Confirmar Registro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Detalle de Sesión Histórica */}
      {selectedHistorySession && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0D121F] border border-[#1E293B] rounded-3xl w-full max-w-2xl p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
              <div>
                <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                  <History size={18} className="text-[#00E5FF]" />
                  <span>Detalle de Sesión #{selectedHistorySession.id}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    selectedHistorySession.status === 'ABIERTA'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-slate-800 text-slate-300 border border-slate-700'
                  }`}>
                    {selectedHistorySession.status}
                  </span>
                </h3>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  Abierta por <strong className="text-white">{selectedHistorySession.openedByName}</strong> el{' '}
                  {new Date(selectedHistorySession.openedAt).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })}
                  {selectedHistorySession.closedAt && (
                    <>
                      {' '}• Cerrada por <strong className="text-white">{selectedHistorySession.closedByName || 'Sistema'}</strong> el{' '}
                      {new Date(selectedHistorySession.closedAt).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })}
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHistorySession(null)}
                className="p-2 rounded-xl bg-[#131926] text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {/* Columna Efectivo */}
              <div className="p-4 rounded-2xl bg-[#131926] border border-emerald-500/25 space-y-2">
                <h4 className="font-extrabold text-emerald-400 uppercase tracking-wider text-[11px]">💵 Canal Efectivo (Gaveta)</h4>
                <div className="space-y-1.5 font-mono text-[11px]">
                  <div className="flex justify-between"><span className="text-slate-400">Fondo Inicial:</span><span className="text-white">{formatMoney(selectedHistorySession.initialCash)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">+ Ventas Mostrador:</span><span className="text-emerald-300">{formatMoney(selectedHistorySession.salesCash || 0)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">+ Cobros Taller:</span><span className="text-emerald-300">{formatMoney(selectedHistorySession.repairsCash || 0)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">- Gastos / Repuestos:</span><span className="text-rose-400">-{formatMoney(selectedHistorySession.expensesCash || 0)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">- Salidas Menores Cierre:</span><span className="text-rose-400">-{formatMoney(selectedHistorySession.manualExpensesCash || 0)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">- Devoluciones Seña:</span><span className="text-rose-400">-{formatMoney(selectedHistorySession.depositRefundsCash || 0)}</span></div>
                  {selectedHistorySession.status === 'CERRADA' && (
                    <div className="pt-2 mt-1 border-t border-slate-800 space-y-1">
                      <div className="flex justify-between font-bold"><span className="text-slate-300">Esperado:</span><span className="text-white">{formatMoney(selectedHistorySession.expectedCash || 0)}</span></div>
                      <div className="flex justify-between font-bold"><span className="text-slate-300">Contado Físico:</span><span className="text-emerald-400">{formatMoney(selectedHistorySession.actualCash || 0)}</span></div>
                      <div className="flex justify-between font-extrabold">
                        <span className="text-slate-300">Diferencia:</span>
                        <span className={(selectedHistorySession.difference || 0) >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                          {formatMoney(selectedHistorySession.difference || 0)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Columna QR / Banco */}
              <div className="p-4 rounded-2xl bg-[#131926] border border-cyan-500/25 space-y-2">
                <h4 className="font-extrabold text-[#00E5FF] uppercase tracking-wider text-[11px]">📱 Canal Banco / QR</h4>
                <div className="space-y-1.5 font-mono text-[11px]">
                  <div className="flex justify-between"><span className="text-slate-400">Fondo Inicial QR:</span><span className="text-white">{formatMoney(selectedHistorySession.initialQr || 0)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">+ Ventas Mostrador QR:</span><span className="text-cyan-300">{formatMoney(selectedHistorySession.salesQr || 0)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">+ Cobros Taller QR:</span><span className="text-cyan-300">{formatMoney(selectedHistorySession.repairsQr || 0)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">- Gastos / Repuestos QR:</span><span className="text-rose-400">-{formatMoney(selectedHistorySession.expensesQr || 0)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">- Salidas Menores QR:</span><span className="text-rose-400">-{formatMoney(selectedHistorySession.manualExpensesQr || 0)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">- Cambios / Devol. QR:</span><span className="text-rose-400">-{formatMoney((selectedHistorySession.changeQrOut || 0) + (selectedHistorySession.depositRefundsQr || 0))}</span></div>
                  {selectedHistorySession.status === 'CERRADA' && (
                    <div className="pt-2 mt-1 border-t border-slate-800 space-y-1">
                      <div className="flex justify-between font-bold"><span className="text-slate-300">Esperado Banco:</span><span className="text-white">{formatMoney(selectedHistorySession.expectedQrTotal || 0)}</span></div>
                      <div className="flex justify-between font-bold"><span className="text-slate-300">Real en Banco:</span><span className="text-[#00E5FF]">{formatMoney(selectedHistorySession.actualQr ?? selectedHistorySession.expectedQrTotal ?? 0)}</span></div>
                      <div className="flex justify-between font-extrabold">
                        <span className="text-slate-300">Diferencia QR:</span>
                        <span className={(selectedHistorySession.differenceQr || 0) >= 0 ? 'text-[#00E5FF]' : 'text-red-400'}>
                          {formatMoney(selectedHistorySession.differenceQr || 0)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {(selectedHistorySession.notes || selectedHistorySession.closeNotes) && (
              <div className="p-3.5 rounded-2xl bg-[#131926] border border-[#1E293B] text-xs space-y-1.5">
                {selectedHistorySession.notes && (
                  <p className="text-slate-300">
                    <span className="text-slate-500 font-bold uppercase text-[10px] mr-1.5">Nota Apertura:</span>
                    {selectedHistorySession.notes}
                  </p>
                )}
                {selectedHistorySession.closeNotes && (
                  <p className="text-amber-200">
                    <span className="text-amber-400 font-bold uppercase text-[10px] mr-1.5">Nota Cierre:</span>
                    {selectedHistorySession.closeNotes}
                  </p>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedHistorySession(null)}
                className="px-5 py-2.5 bg-[#131926] hover:bg-[#1E293B] border border-[#1E293B] text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Cerrar Detalle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Ayuda y Fórmulas Financieras */}
      <FinancialMetricsHelpModal
        isOpen={Boolean(helpMetricKey)}
        onClose={() => setHelpMetricKey(null)}
        initialMetric={helpMetricKey || 'SALDO_FISICO_CAJA'}
      />

    </div>
  );
};
