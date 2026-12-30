// src/App.tsx
import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PermissionRoute } from './components/auth/PermissionRoute';
import { LoginPage } from './features/staff/pages/LoginPage';
import { NotificationProvider } from './components/common/NotificationProvider';

// Carga diferida (Code-Splitting por módulo) para acelerar el arranque en celulares y PC
const NewOrderPage = lazy(() =>
  import('./features/reception/pages/NewOrderPage').then((m) => ({ default: m.NewOrderPage }))
);
const WorkshopPage = lazy(() =>
  import('./features/workshop/pages/WorkshopPage').then((m) => ({ default: m.WorkshopPage }))
);
const InventoryPage = lazy(() =>
  import('./features/inventory/pages/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const PosPage = lazy(() =>
  import('./features/sales/pages/PosPage').then((m) => ({ default: m.PosPage }))
);
const CashClosePage = lazy(() =>
  import('./features/sales/pages/CashClosePage').then((m) => ({ default: m.CashClosePage }))
);
const ClientsPage = lazy(() =>
  import('./features/clients/pages/ClientsPage').then((m) => ({ default: m.ClientsPage }))
);
const UsersPage = lazy(() =>
  import('./features/staff/pages/UsersPage').then((m) => ({ default: m.UsersPage }))
);
const SuppliersPage = lazy(() =>
  import('./features/workshop/pages/SuppliersPage').then((m) => ({ default: m.SuppliersPage }))
);
const DebtsPage = lazy(() =>
  import('./features/workshop/pages/DebtsPage').then((m) => ({ default: m.DebtsPage }))
);
const AccountingLedgerPage = lazy(() =>
  import('./features/sales/pages/AccountingLedgerPage').then((m) => ({ default: m.AccountingLedgerPage }))
);
const ReportsPage = lazy(() =>
  import('./features/reports/pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const MobilePhotoCapturePage = lazy(() =>
  import('./features/reception/pages/MobilePhotoCapturePage').then((m) => ({ default: m.MobilePhotoCapturePage }))
);
const RemoteSignaturePage = lazy(() =>
  import('./features/signatures/pages/RemoteSignaturePage').then((m) => ({ default: m.RemoteSignaturePage }))
);
const SignatureKioskPage = lazy(() =>
  import('./features/signatures/pages/SignatureKioskPage').then((m) => ({ default: m.SignatureKioskPage }))
);

const RouteLoadingFallback: React.FC = () => (
  <div className="min-h-[50vh] w-full flex flex-col items-center justify-center gap-3 text-xs text-[#94A3B8]">
    <div className="w-8 h-8 rounded-full border-2 border-[#1E293B] border-t-[#00E5FF] animate-spin" />
    <span>Cargando módulo...</span>
  </div>
);

function App() {
  return (
    <NotificationProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            {/* Ruta pública de acceso */}
            <Route path="/login" element={<LoginPage />} />

            {/* Captura Remota de Fotos de Dispositivo vía QR Móvil (Pública con Token Temporal) */}
            <Route path="/captura-movil/:token" element={<MobilePhotoCapturePage />} />
            <Route path="/camera-session/:token" element={<MobilePhotoCapturePage />} />

            {/* Firma Digital Remota vía QR (/firma/:token) y Pantalla Dedicada (/firma-mostrador) */}
            <Route path="/firma/:token" element={<RemoteSignaturePage />} />
            <Route path="/firma-mostrador" element={<SignatureKioskPage />} />

            {/* Todas las rutas del Dashboard están protegidas por sesión */}
            <Route path="/" element={<ProtectedRoute />}>
              <Route element={<MainLayout />}>
                {/* Recepción de Equipos */}
                <Route element={<PermissionRoute permission="recepcion.ordenes.crear" />}>
                  <Route index element={<NewOrderPage />} />
                </Route>

                {/* Taller Activo / Órdenes */}
                <Route element={<PermissionRoute permission="taller.reparaciones.ver" />}>
                  <Route path="taller" element={<WorkshopPage />} />
                </Route>

                {/* Inventario */}
                <Route element={<PermissionRoute permission="inventario.productos.ver" />}>
                  <Route path="inventario" element={<InventoryPage />} />
                </Route>

                {/* Directorio de Proveedores y Casetas */}
                <Route element={<PermissionRoute permission="taller.reparaciones.ver" />}>
                  <Route path="proveedores" element={<SuppliersPage />} />
                </Route>

                {/* Deudas y Compras a Casetas */}
                <Route element={<PermissionRoute permission="taller.deudas.gestionar" />}>
                  <Route path="deudas" element={<DebtsPage />} />
                </Route>

                {/* Venta Mostrador (POS) */}
                <Route element={<PermissionRoute permission="ventas.pos.vender" />}>
                  <Route path="ventas" element={<PosPage />} />
                </Route>

                {/* Arqueo de Caja */}
                <Route element={<PermissionRoute permission="caja.movimientos.ver" />}>
                  <Route path="caja" element={<CashClosePage />} />
                </Route>

                {/* Libro Contable General Inmutable */}
                <Route element={<PermissionRoute permission="seguridad.usuarios.ver" />}>
                  <Route path="contabilidad" element={<AccountingLedgerPage />} />
                </Route>

                {/* Reportes y Analítica del Taller */}
                <Route element={<PermissionRoute permission="seguridad.usuarios.ver" />}>
                  <Route path="reportes" element={<ReportsPage />} />
                </Route>

                {/* Clientes */}
                <Route element={<PermissionRoute permission="clientes.cartera.ver" />}>
                  <Route path="clientes" element={<ClientsPage />} />
                </Route>

                {/* Personal & Matriz de Roles (Seguridad) */}
                <Route element={<PermissionRoute permission="seguridad.usuarios.ver" />}>
                  <Route path="usuarios" element={<UsersPage />} />
                </Route>

                {/* Error 404 local del dashboard */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </NotificationProvider>
  );
}

export default App;
