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
  ShieldAlert,
  Info
} from 'lucide-react';
import { 
  GET_DRAWER_SUMMARY, 
  GET_CURRENT_CASH_SESSION, 
  OPEN_CASH_SESSION, 
  CLOSE_CASH_SESSION, 
  GET_CASH_SESSIONS 
} from '../../../api/graphql';
import { formatMoney } from '../../../utils/format';
import { FinancialMetricsHelpModal, type MetricKey } from '../components/FinancialMetricsHelpModal';

export const CashClosePage: React.FC = () => {
  // Estado apertura
  const [openInitialCash, setOpenInitialCash] = useState<number | ''>(200);
  const [openNotes, setOpenNotes] = useState('');

  // Estado cierre
  const [actualCash, setActualCash] = useState<number | ''>('');
  const [expensesCash, setExpensesCash] = useState<number | ''>(0);
  const [closeNotes, setCloseNotes] = useState('');
  const [closeSuccess, setCloseSuccess] = useState<any | null>(null);
  const [openSuccess, setOpenSuccess] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [helpMetricKey, setHelpMetricKey] = useState<MetricKey | null>(null);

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

  // GraphQL: Arqueo en vivo (usa la base de la sesión si está abierta)
  const initialCashForSummary = isCajaOpen ? currentSession.initialCash : Number(openInitialCash || 0);
  const { 
    data: drawerData, 
    loading: loadingDrawer, 
    refetch: refetchDrawer 
  } = useQuery<any>(GET_DRAWER_SUMMARY, {
    variables: { initialCash: initialCashForSummary },
    fetchPolicy: 'network-only'
  });

  // GraphQL: Historial de sesiones
  const { data: historyData, refetch: refetchHistory } = useQuery<any>(GET_CASH_SESSIONS, {
    variables: { limit: 15 },
    fetchPolicy: 'network-only'
  });

  // Mutaciones
  const [openSessionMutation, { loading: openingSession }] = useMutation<any>(OPEN_CASH_SESSION);
  const [closeSessionMutation, { loading: closingSession }] = useMutation<any>(CLOSE_CASH_SESSION);

  const summary = drawerData?.activeDrawerSummary;
  const manualExtraExpenses = Number(expensesCash || 0);
  const expectedCash = (summary ? summary.expectedDrawerCash : 0) - manualExtraExpenses;
  const expectedQr = summary ? summary.expectedBankQr : 0;
  const totalQrOutflows = (summary?.todayExpensesQr || 0) + (summary?.todayRefundsQr || 0) + (summary?.todayChangeQr || 0);
  const netWorkshopCollected = ((summary?.todayRepairsCash || 0) + (summary?.todayRepairsQr || 0)) - (summary?.todayChangeQr || 0);
  const counted = Number(actualCash || 0);
  const difference = actualCash !== '' ? counted - expectedCash : 0;

  // Manejar Apertura de Caja
  const handleOpenSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (openInitialCash === '' || Number(openInitialCash) < 0) {
      setErrorMsg('Ingresa un monto válido de efectivo base inicial para abrir la caja.');
      return;
    }

    try {
      const res = await openSessionMutation({
        variables: {
          initialCash: Number(openInitialCash),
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

    try {
      const res = await closeSessionMutation({
        variables: {
          actualCash: Number(actualCash),
          expensesCash: Number(expensesCash || 0),
          closeNotes: closeNotes.trim() || undefined
        }
      });
      setCloseSuccess(res.data.closeCashSession);
      setActualCash('');
      setExpensesCash(0);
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
              ? `Abierta por ${currentSession.openedByName} el ${new Date(currentSession.openedAt).toLocaleDateString()} a las ${new Date(currentSession.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} con Base de ${formatMoney(currentSession.initialCash)}`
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
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#00E5FF] font-bold text-sm">Bs.</span>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      required
                      value={openInitialCash}
                      onChange={e => setOpenInitialCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full pl-11 pr-4 py-3 bg-[#131926] border border-[#00E5FF]/40 rounded-xl text-white font-extrabold text-base outline-none focus:border-[#00E5FF] glow-cyan-subtle"
                      placeholder="200.00"
                    />
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-1.5">
                    Monto base para cambio en monedas y billetes al inicio del turno.
                  </p>
                </div>

                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-2">
                    Notas u Observaciones de Apertura (Opcional)
                  </label>
                  <input
                    type="text"
                    value={openNotes}
                    onChange={e => setOpenNotes(e.target.value)}
                    className="w-full px-4 py-3 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
                    placeholder="Ej: Turno mañana, billetes de 10 y 20 Bs."
                  />
                  <p className="text-[11px] text-[#64748B] mt-1.5">
                    Detalles relevantes sobre el estado de la caja.
                  </p>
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
                <div key={s.id} className="p-3.5 bg-[#131926] border border-[#1E293B] rounded-xl space-y-1.5">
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
                    <span>Base: {formatMoney(s.initialCash)}</span>
                    {s.status === 'CERRADA' && (
                      <span className={s.difference >= 0 ? 'text-[#10B981] font-bold' : 'text-red-400 font-bold'}>
                        Dif: {formatMoney(s.difference)}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-[#64748B]">Por: {s.openedByName}</p>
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
                Base ({formatMoney(currentSession.initialCash)}) + Entradas - Salidas
              </p>
            </div>

            {/* QR Bancario Esperado */}
            <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <div>
                  <span className="font-bold uppercase tracking-wider text-[10px] text-white">Dinero en Banco (QR)</span>
                  <p className="text-[10px] text-[#64748B]">Cobros en tu cuenta</p>
                </div>
                <div className="p-1.5 rounded-lg bg-[#00E5FF]/15 text-[#00E5FF]">
                  <QrCode size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-[#00E5FF]">
                {formatMoney(expectedQr)}
              </p>
              <p className="text-[11px] text-[#64748B]">
                {totalQrOutflows > 0
                  ? `Salidas/Cambios QR: -${formatMoney(totalQrOutflows)}`
                  : 'Verificar contra extracto bancario'}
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
              <p className="text-[11px] text-[#64748B]">
                {(summary?.todayChangeQr || 0) > 0
                  ? `Ef caja +${formatMoney(summary?.todayRepairsCash || 0)} • Cambio QR -${formatMoney(summary?.todayChangeQr || 0)}`
                  : 'Señas + Entregas netas de la sesión'}
              </p>
            </div>

            {/* Egresos Repuestos Caseta */}
            <div className="bg-[#0D121F] border border-[#1E293B] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <div>
                  <span className="font-bold uppercase tracking-wider text-[10px] text-white">Gastos en Repuestos</span>
                  <p className="text-[10px] text-[#64748B]">Compras en casetas</p>
                </div>
                <div className="p-1.5 rounded-lg bg-red-500/15 text-red-400">
                  <ArrowDownLeft size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-red-400">
                {formatMoney((summary?.todayExpensesCash || 0) + (summary?.todayRefundsCash || 0))}
              </p>
              <p className="text-[11px] text-[#64748B]">
                Caseta: {formatMoney(summary?.todayExpensesCash || 0)} • Señas dev: {formatMoney(summary?.todayRefundsCash || 0)}
              </p>
            </div>

          </div>

          {/* Formulario de Arqueo y Cierre */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            <form onSubmit={handleCloseSession} className="lg:col-span-2 bg-[#0D121F] border border-[#1E293B] rounded-3xl p-6 md:p-8 space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
                <div className="flex items-center gap-2">
                  <Lock size={18} className="text-[#00E5FF]" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    Conteo de Dinero & Cierre de Caja
                  </h3>
                </div>
                <span className="text-xs text-[#94A3B8]">
                  Base inicial de sesión: <strong className="text-white">{formatMoney(currentSession.initialCash)}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1.5">
                    Base Inicial (Bs.)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={formatMoney(currentSession.initialCash)}
                    className="w-full px-3.5 py-2.5 bg-[#131926]/60 border border-[#1E293B] rounded-xl text-[#94A3B8] font-bold outline-none cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-[#94A3B8] font-semibold mb-1.5">
                    Salidas Menores / Gastos Extra (Bs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={expensesCash}
                    onChange={e => setExpensesCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#1E293B] rounded-xl text-white outline-none focus:border-[#00E5FF]"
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
                    onChange={e => setActualCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-[#131926] border border-[#00E5FF]/40 rounded-xl text-[#00E5FF] font-extrabold text-sm outline-none glow-cyan-subtle"
                    placeholder="0.00"
                  />
                </div>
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
                  placeholder="Ej: Justificación de diferencias o motivo de cierre"
                />
              </div>

              {/* Resultado del Cuadre */}
              {actualCash !== '' && (
                <div className={`p-4 rounded-2xl border flex items-center justify-between text-xs ${
                  Math.abs(difference) < 0.01
                    ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]'
                    : difference > 0
                    ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                    : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}>
                  <div>
                    <span className="font-bold">
                      {Math.abs(difference) < 0.01 
                        ? '¡Caja Cuadrada Perfectamente!' 
                        : difference > 0 
                        ? 'Sobrante en Caja:' 
                        : 'Faltante en Caja:'}
                    </span>
                    <p className="text-[11px] opacity-80 mt-0.5">
                      Esperado: {formatMoney(expectedCash)} • Contado: {formatMoney(counted)}
                    </p>
                  </div>
                  <span className="text-lg font-extrabold font-mono">
                    {difference > 0 ? `+${formatMoney(difference)}` : formatMoney(difference)}
                  </span>
                </div>
              )}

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
                  <div key={s.id} className="p-3 bg-[#131926] border border-[#1E293B] rounded-xl space-y-1.5">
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
                      <span>QR: {formatMoney(s.expectedQrTotal || 0)}</span>
                    </div>
                    <p className="text-[10px] text-[#64748B]">Por: {s.openedByName}</p>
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
              Sesión #{openSuccess.id} iniciada con base de <strong className="text-[#10B981]">{formatMoney(openSuccess.initialCash)}</strong>. Las operaciones de recepción, venta y compras ya están habilitadas.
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
            <p className="text-xs text-[#94A3B8]">
              Diferencia final registrada: <strong className="text-[#00E5FF]">{formatMoney(closeSuccess.difference)}</strong>
            </p>
            <button
              onClick={() => setCloseSuccess(null)}
              className="w-full py-2.5 bg-[#1E293B] hover:bg-[#334155] text-white font-bold rounded-xl text-xs cursor-pointer"
            >
              Entendido
            </button>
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
