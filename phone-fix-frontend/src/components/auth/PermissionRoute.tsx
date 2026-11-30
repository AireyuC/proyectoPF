import React from 'react';
import { Navigate, Outlet, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

interface PermissionRouteProps {
  permission: string;
}

export const PermissionRoute: React.FC<PermissionRouteProps> = ({ permission }) => {
  const { hasPermission, isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!hasPermission(permission)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center space-y-4 max-w-lg mx-auto">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
          <ShieldAlert size={32} />
        </div>
        <h3 className="text-xl font-extrabold text-white">Módulo Restringido</h3>
        <p className="text-xs text-[#94A3B8]">
          Tu rol actual (<strong>{user?.role || 'Personal'}</strong>) no cuenta con el permiso requerido:
        </p>
        <span className="px-3 py-1 bg-[#131926] border border-[#1E293B] rounded-lg text-xs font-mono text-[#00E5FF]">
          {permission}
        </span>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1E293B] hover:bg-[#334155] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
          >
            <ArrowLeft size={14} />
            Ir a la Recepción
          </Link>
        </div>
      </div>
    );
  }

  return <Outlet />;
};
