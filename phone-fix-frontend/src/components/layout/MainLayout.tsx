import React, { useState, useEffect, useRef } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  Wrench,
  Package,
  Users,
  DollarSign,
  ClipboardList,
  LogOut,
  Menu,
  X,
  Activity,
  BookOpen,
  Receipt,
  ShieldCheck,
  Store,
  CreditCard,
  BarChart3,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useQuery } from '@apollo/client/react';
import { GET_CURRENT_CASH_SESSION, GET_ME } from '../../api/graphql';
import logoPhoneFixIcon from '../../assets/logo_phonefix_icon.png';
import { GlobalOrderSearch } from './GlobalOrderSearch';

const MainLayout: React.FC = () => {
  const location = useLocation();
  const { logout, user, hasPermission } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('phonefix_sidebar_collapsed') === 'true';
  });

  // Control inteligente de visibilidad para evitar polling innecesario en los logs de Docker
  const [isPageActive, setIsPageActive] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    return document.visibilityState === 'visible';
  });
  const lastRefetchAtRef = useRef<number>(Date.now());

  // Datos reales de la cuenta actual (Nombre y Apellido)
  const { data: meData } = useQuery<any>(GET_ME, {
    fetchPolicy: 'cache-first',
  });

  // Estado de Caja Diaria: solo sondea cada 60s si la pestaña está visible y activa (0 cuando está minimizada/inactiva)
  const { data: sessionData, refetch: refetchCashSession } = useQuery<any>(GET_CURRENT_CASH_SESSION, {
    pollInterval: isPageActive ? 60000 : 0,
    fetchPolicy: 'cache-and-network'
  });

  useEffect(() => {
    const checkActivity = () => {
      const visible = document.visibilityState === 'visible';
      const focused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
      const active = visible && focused;
      setIsPageActive(active);

      if (active && Date.now() - lastRefetchAtRef.current > 15000) {
        lastRefetchAtRef.current = Date.now();
        refetchCashSession().catch(() => { });
      }
    };

    document.addEventListener('visibilitychange', checkActivity);
    window.addEventListener('focus', checkActivity);
    window.addEventListener('blur', checkActivity);
    return () => {
      document.removeEventListener('visibilitychange', checkActivity);
      window.removeEventListener('focus', checkActivity);
      window.removeEventListener('blur', checkActivity);
    };
  }, [refetchCashSession]);

  // Refrescar estado de caja al cambiar de módulo si pasaron más de 20s
  useEffect(() => {
    if (isPageActive && Date.now() - lastRefetchAtRef.current > 20000) {
      lastRefetchAtRef.current = Date.now();
      refetchCashSession().catch(() => { });
    }
  }, [location.pathname, isPageActive, refetchCashSession]);

  const currentSession = sessionData?.currentCashSession;
  const isCajaOpen = currentSession && currentSession.status === 'ABIERTA';

  const toggleSidebar = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('phonefix_sidebar_collapsed', String(next));
      return next;
    });
  };

  const menuGroups = [
    {
      title: 'Taller',
      items: [
        {
          path: '/',
          label: 'Recepción',
          icon: <ClipboardList size={20} />,
          permission: 'recepcion.ordenes.crear'
        },
        {
          path: '/taller',
          label: 'Órdenes',
          icon: <Wrench size={20} />,
          permission: 'taller.reparaciones.ver'
        },
        {
          path: '/clientes',
          label: 'Clientes',
          icon: <Users size={20} />,
          permission: 'clientes.cartera.ver'
        },
      ]
    },
    {
      title: 'Ventas y Stock',
      items: [
        {
          path: '/ventas',
          label: 'Venta Mostrador',
          icon: <Receipt size={20} />,
          permission: 'ventas.pos.vender'
        },
        {
          path: '/inventario',
          label: 'Inventario',
          icon: <Package size={20} />,
          permission: 'inventario.productos.ver'
        },
        {
          path: '/proveedores',
          label: 'Proveedores',
          icon: <Store size={20} />,
          permission: 'taller.reparaciones.ver'
        },
      ]
    },
    {
      title: 'Finanzas',
      items: [
        {
          path: '/caja',
          label: 'Arqueo de Caja',
          icon: <DollarSign size={20} />,
          permission: 'caja.movimientos.ver'
        },
        {
          path: '/deudas',
          label: 'Deudas Casetas',
          icon: <CreditCard size={20} />,
          permission: 'taller.deudas.gestionar'
        },
        {
          path: '/contabilidad',
          label: 'Libro Contable',
          icon: <BookOpen size={20} />,
          permission: 'seguridad.usuarios.ver'
        },
        {
          path: '/reportes',
          label: 'Reportes',
          icon: <BarChart3 size={20} />,
          permission: 'seguridad.usuarios.ver'
        },
      ]
    },
    {
      title: 'Administración',
      items: [
        {
          path: '/usuarios',
          label: 'Personal & Roles',
          icon: <ShieldCheck size={20} />,
          permission: 'seguridad.usuarios.ver'
        },
      ]
    },
  ];

  // Filtramos grupos y opciones por permisos o rol de Administrador
  const visibleGroups = menuGroups
    .map(group => ({
      ...group,
      items: group.items.filter(item => hasPermission(item.permission))
    }))
    .filter(group => group.items.length > 0);

  const allMenuItems = menuGroups.flatMap(g => g.items);

  const roleName = user?.role || 'Staff';
  const meFullName = meData?.me
    ? `${meData.me.firstName || ''} ${meData.me.lastName || ''}`.trim()
    : '';
  const accountDisplayName = meFullName || user?.fullName || meData?.me?.username || roleName;

  return (
    <div className="flex h-screen h-dvh bg-[#080B11] font-sans text-white overflow-hidden">

      {/* ======================================================== */}
      {/* SIDEBAR DESKTOP */}
      {/* ======================================================== */}
      <aside className={`hidden md:flex flex-col relative z-40 bg-[#0D121F] border-r border-[#1E293B] select-none transition-all duration-300 ease-in-out ${isCollapsed ? 'w-20' : 'w-64'
        }`}>

        {/* Logo PhoneFix & Toggle Button */}
        <div className={`border-b border-[#1E293B]/60 transition-all ${isCollapsed ? 'p-3.5 flex flex-col items-center gap-2' : 'p-5 flex items-center justify-between'
          }`}>
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#00E5FF]/15 to-[#00E5FF]/5 border border-[#00E5FF]/35 flex items-center justify-center p-1.5 glow-cyan-subtle shrink-0">
              <img
                src={logoPhoneFixIcon}
                alt="PhoneFix"
                className="w-full h-full object-contain drop-shadow-[0_0_6px_rgba(0,229,255,0.45)]"
              />
            </div>
            {!isCollapsed && (
              <div className="min-w-0 transition-opacity duration-200">
                <span className="text-xl font-extrabold tracking-wider text-white">
                  PHONE<span className="text-[#00E5FF]">FIX</span>
                </span>
                <p className="text-[10px] font-semibold tracking-widest uppercase text-[#64748B] truncate">
                  Taller de Servicio Técnico Especializado en Celulares
                </p>
              </div>
            )}
          </div>

          <button
            onClick={toggleSidebar}
            title={isCollapsed ? "Expandir menú lateral" : "Colapsar a solo iconos"}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#00E5FF] hover:bg-[#131926] transition-colors cursor-pointer shrink-0"
          >
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        {/* Navegación Principal Agrupada */}
                    <nav className={`flex-1 overflow-y-auto ${isCollapsed ? 'px-2 py-4 space-y-3' : 'px-3 py-4 space-y-4'}`}>
                      {visibleGroups.map((group, groupIdx) => (
                        <div key={group.title} className="space-y-1">
                          {!isCollapsed ? (
                            <div className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-[#64748B]/90">
                              {group.title}
                            </div>
                          ) : (
                            groupIdx > 0 && <div className="mx-2 my-2 border-t border-[#1E293B]" />
                          )}
                          {group.items.map((item) => {
                            const isActive = location.pathname === item.path;
                            return (
                              <Link
                                key={item.path}
                                to={item.path}
                                title={item.label}
                                className={`flex items-center rounded-xl transition-all duration-150 text-sm font-medium group relative ${isCollapsed ? 'justify-center p-3' : 'gap-3.5 px-3.5 py-2.5'
                                  } ${isActive
                                    ? 'bg-[#00E5FF]/10 text-[#00E5FF] font-semibold border border-[#00E5FF]/30 glow-cyan-subtle'
                                    : 'text-[#94A3B8] hover:bg-[#131926] hover:text-white'
                                  }`}
                              >
                                <span className={isActive ? 'text-[#00E5FF]' : 'text-[#64748B] group-hover:text-white transition-colors shrink-0'}>
                                  {item.icon}
                                </span>
                                {!isCollapsed && (
                                  <>
                                    <span className="truncate">{item.label}</span>
                                    {isActive && (
                                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF] shrink-0" />
                                    )}
                                  </>
                                )}
                      {isCollapsed && isActive && (
                        <span className="absolute right-1.5 top-1.5 w-2 h-2 rounded-full bg-[#00E5FF] shadow-[0_0_6px_#00E5FF]" />
                      )}
                    </Link>
                    );
              })}
                  </div>
          ))}
              </nav>

        {/* Footer Usuario & Logout */ }
            <div className={`border-t border-[#1E293B] bg-[#0A0E18] transition-all ${isCollapsed ? 'p-3' : 'p-4'}`}>
              {isCollapsed ? (
                <div className="flex flex-col items-center gap-2.5">
                  <div
                    title={`${accountDisplayName} • Montero Central`}
                    className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#00E5FF] to-[#3B82F6] flex items-center justify-center text-[#080B11] font-extrabold text-sm shadow-md cursor-default"
                  >
                    {accountDisplayName.charAt(0).toUpperCase()}
                  </div>
                  <button
                    onClick={logout}
                    title="Cerrar Sesión"
                    className="p-2 text-[#64748B] hover:text-[#EF4444] hover:bg-[#EF4444]/10 rounded-xl transition-colors cursor-pointer"
                  >
                    <LogOut size={18} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3 p-2 rounded-xl bg-[#131926] border border-[#1E293B]">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-[#00E5FF] to-[#3B82F6] flex items-center justify-center text-[#080B11] font-extrabold text-sm shadow-md shrink-0">
                    {accountDisplayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate" title={accountDisplayName}>
                      {accountDisplayName}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                      <p className="text-[10px] text-[#94A3B8] truncate">Montero Central</p>
                    </div>
                  </div>
                  <button
                    onClick={logout}
                    title="Cerrar Sesión"
                    className="p-1.5 text-[#64748B] hover:text-[#EF4444] hover:bg-[#EF4444]/10 rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <LogOut size={16} />
                  </button>
                </div>
              )}
            </div>

      </aside>

      {/* ======================================================== */}
      {/* DRAWER MÓVIL */}
      {/* ======================================================== */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[80%] bg-[#0D121F] border-r border-[#1E293B] flex flex-col h-full z-10 p-5">
            <div className="flex items-center justify-between pb-4 border-b border-[#1E293B]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#00E5FF]/10 border border-[#00E5FF]/35 flex items-center justify-center p-1 shrink-0">
                  <img
                    src={logoPhoneFixIcon}
                    alt="PhoneFix"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="text-lg font-bold text-white">PHONE<span className="text-[#00E5FF]">FIX</span></span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#131926]"
              >
                <X size={20} />
              </button>
            </div>

              <nav className="flex-1 py-4 space-y-4 overflow-y-auto">
                {visibleGroups.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-[#64748B]/90">
                      {group.title}
                    </div>
                    {group.items.map((item) => {
                      const isActive = location.pathname === item.path;
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${isActive
                            ? 'bg-[#00E5FF]/10 text-[#00E5FF] font-semibold border border-[#00E5FF]/30'
                            : 'text-[#94A3B8] hover:bg-[#131926] hover:text-white'
                            }`}
                        >
                          {item.icon}
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </nav>

              <div className="pt-4 border-t border-[#1E293B] space-y-3">
                <div className="flex items-center gap-3 p-2 rounded-xl bg-[#131926] border border-[#1E293B]">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-[#00E5FF] to-[#3B82F6] flex items-center justify-center text-[#080B11] font-extrabold text-sm shadow-md shrink-0">
                    {accountDisplayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate" title={accountDisplayName}>
                      {accountDisplayName}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                      <p className="text-[10px] text-[#94A3B8] truncate">Montero Central</p>
                    </div>
                  </div>
                </div>
                <button
                  onClick={logout}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-xl text-sm font-semibold transition-all"
                >
                  <LogOut size={16} />
                  Cerrar Sesión
                </button>
              </div>
          </aside>
        </div>
      )}

      {/* ======================================================== */}
      {/* ÁREA PRINCIPAL DE CONTENIDO */}
      {/* ======================================================== */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[#080B11]">

        {/* Header Superior Glassmorphism */}
        <header className="h-14 sm:h-16 px-3 sm:px-4 md:px-8 bg-[#0D121F]/80 backdrop-blur-md border-b border-[#1E293B] flex items-center justify-between gap-2 shrink-0 relative z-40">

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-1 text-[#94A3B8] hover:text-white rounded-lg hover:bg-[#131926] cursor-pointer shrink-0"
            >
              <Menu size={22} />
            </button>
            <button
              onClick={toggleSidebar}
              title={isCollapsed ? "Expandir menú lateral" : "Colapsar a solo iconos"}
              className="hidden md:flex p-2 text-[#94A3B8] hover:text-[#00E5FF] rounded-lg hover:bg-[#131926] transition-colors cursor-pointer shrink-0"
            >
              <Menu size={20} />
            </button>
            <h1 className="text-sm sm:text-base md:text-lg font-bold text-white tracking-wide truncate">
              {allMenuItems.find(i => i.path === location.pathname)?.label || 'Panel de Control'}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Buscador global rápido de dispositivos (Ctrl + K) */}
            {hasPermission('taller.reparaciones.ver') && <GlobalOrderSearch />}

            {/* Indicador de Estado de Caja Diaria */}
            <Link
              to="/caja"
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-all cursor-pointer border ${isCajaOpen
                ? 'bg-[#10B981]/10 text-[#10B981] border-[#10B981]/30 hover:bg-[#10B981]/20'
                : 'bg-red-500/15 text-red-400 border-red-500/30 hover:bg-red-500/25 animate-pulse'
                }`}
              title={isCajaOpen ? "Caja Diaria Abierta - Ver arqueo" : "Caja Diaria Cerrada - Clic para abrir"}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${isCajaOpen ? 'bg-[#10B981]' : 'bg-red-500'}`} />
              <span className="hidden sm:inline">
                {isCajaOpen ? `Caja Abierta (Bs. ${Number(currentSession.initialCash).toFixed(0)})` : 'Caja Cerrada'}
              </span>
              <span className="sm:hidden">
                {isCajaOpen ? 'Caja' : 'Cerrada'}
              </span>
            </Link>

            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#131926] border border-[#1E293B] text-xs text-[#94A3B8]">
              <Activity size={14} className="text-[#00E5FF] animate-pulse" />
              <span>Bolivia (BOB) • Montero</span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 bg-[#00E5FF]/10 border border-[#00E5FF]/20 rounded-lg text-[11px] sm:text-xs font-semibold text-[#00E5FF] max-w-[110px] sm:max-w-[180px] md:max-w-none">
              <span className="w-2 h-2 rounded-full bg-[#00E5FF] shadow-[0_0_6px_#00E5FF] shrink-0" />
              <span className="truncate" title={accountDisplayName}>{accountDisplayName}</span>
            </div>
          </div>

        </header>

        {/* Contenedor scrolleable con altura 100% controlada */}
        <main className="relative flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>

      </div>

    </div>
  );
};

export default MainLayout;
