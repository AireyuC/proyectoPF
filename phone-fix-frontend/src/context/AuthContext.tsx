import React, { createContext, useContext, useState, useEffect } from 'react';

export interface UserSession {
  id: number;
  role: string;
  fullName?: string;
  permissions: string[];
}

interface AuthContextType {
  user: UserSession | null;
  token: string | null;
  isAuthenticated: boolean;
  hasPermission: (permCode: string) => boolean;
  login: (token: string, userId: number, role: string, permissions?: string[], fullName?: string) => void;
  logout: () => void;
  refreshPermissions: () => void;
}

const DEFAULT_ROLE_PERMS: Record<string, string[]> = {
  RECEPCION: [
    'recepcion.ordenes.crear',
    'recepcion.ordenes.editar',
    'taller.reparaciones.ver',
    'taller.reparaciones.entregar',
    'ventas.pos.vender',
    'caja.movimientos.ver',
    'caja.gastos.registrar',
    'caja.cierre.realizar',
    'clientes.cartera.ver',
    'clientes.cartera.gestionar',
    'inventario.productos.ver',
  ],
  STAFF: [
    'recepcion.ordenes.crear',
    'recepcion.ordenes.editar',
    'taller.reparaciones.ver',
    'taller.reparaciones.entregar',
    'ventas.pos.vender',
    'caja.movimientos.ver',
    'caja.gastos.registrar',
    'caja.cierre.realizar',
    'clientes.cartera.ver',
    'clientes.cartera.gestionar',
    'inventario.productos.ver',
  ],
  TECNICO: [
    'taller.reparaciones.ver',
    'taller.reparaciones.estado',
    'taller.repuestos.asignar_interno',
    'taller.repuestos.compra_externa',
    'recepcion.ordenes.crear',
    'recepcion.ordenes.editar',
    'inventario.productos.ver',
    'clientes.cartera.ver',
  ],
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserSession | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // Decodifica de forma segura el payload de un JWT (soporta Base64URL)
  const decodeJwtPayload = (jwtToken: string): any | null => {
    try {
      const parts = jwtToken.split('.');
      if (parts.length !== 3) return null;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      return JSON.parse(atob(padded));
    } catch {
      return null;
    }
  };

  const isTokenExpired = (jwtToken: string): boolean => {
    const payload = decodeJwtPayload(jwtToken);
    if (!payload) return true;
    if (typeof payload.exp === 'number') {
      return payload.exp * 1000 <= Date.now();
    }
    return false;
  };

  // Decodifica y extrae permisos del token o rol
  const resolvePermissions = (savedToken: string, role: string, initialPerms: string[]): string[] => {
    let perms = [...initialPerms];

    // 1. Si no tiene permisos, intentar decodificar desde el payload del JWT
    if (perms.length === 0 && savedToken) {
      const payload = decodeJwtPayload(savedToken);
      if (payload && Array.isArray(payload.permissions) && payload.permissions.length > 0) {
        perms = payload.permissions;
      }
    }

    // 2. Si aún está vacío, aplicar fallback inteligente según el rol
    if (perms.length === 0) {
      const r = (role || '').toUpperCase();
      for (const [key, defaultList] of Object.entries(DEFAULT_ROLE_PERMS)) {
        if (r.includes(key) || key.includes(r)) {
          perms = [...defaultList];
          break;
        }
      }
    }

    return perms;
  };

  useEffect(() => {
    const clearStoredSession = () => {
      setToken(null);
      setUser(null);
      localStorage.removeItem('jwt_token');
      localStorage.removeItem('user_role');
      localStorage.removeItem('user_id');
      localStorage.removeItem('user_perms');
      localStorage.removeItem('user_full_name');
    };

    const savedToken = localStorage.getItem('jwt_token');
    const savedRole = localStorage.getItem('user_role');
    const savedId = localStorage.getItem('user_id');
    const savedPerms = localStorage.getItem('user_perms');
    const savedFullName = localStorage.getItem('user_full_name') || undefined;

    if (savedToken && savedRole && savedId) {
      if (isTokenExpired(savedToken)) {
        clearStoredSession();
      } else {
        let rawPerms: string[] = [];
        try {
          rawPerms = savedPerms ? JSON.parse(savedPerms) : [];
        } catch {
          rawPerms = [];
        }

        const resolved = resolvePermissions(savedToken, savedRole, rawPerms);

        // Persistir si se resolvieron permisos nuevos
        if (resolved.length > rawPerms.length) {
          localStorage.setItem('user_perms', JSON.stringify(resolved));
        }

        const payload = decodeJwtPayload(savedToken);
        const resolvedName = savedFullName || payload?.full_name || undefined;

        setToken(savedToken);
        setUser({ id: Number(savedId), role: savedRole, fullName: resolvedName, permissions: resolved });
      }
    }
    
    setIsInitializing(false);

    const handleExpired = () => {
      clearStoredSession();
    };
    window.addEventListener('phonefix:auth-expired', handleExpired);
    return () => window.removeEventListener('phonefix:auth-expired', handleExpired);
  }, []);

  const login = (newToken: string, userId: number, role: string, permissions: string[] = [], fullName?: string) => {
    const resolved = resolvePermissions(newToken, role, permissions);
    const cleanName = (fullName || '').trim() || undefined;
    setToken(newToken);
    setUser({ id: userId, role, fullName: cleanName, permissions: resolved });

    localStorage.setItem('jwt_token', newToken);
    localStorage.setItem('user_role', role);
    localStorage.setItem('user_id', userId.toString());
    localStorage.setItem('user_perms', JSON.stringify(resolved));
    if (cleanName) localStorage.setItem('user_full_name', cleanName);
    else localStorage.removeItem('user_full_name');
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user_role');
    localStorage.removeItem('user_id');
    localStorage.removeItem('user_perms');
    localStorage.removeItem('user_full_name');
  };

  const refreshPermissions = () => {
    if (!token || !user) return;
    const resolved = resolvePermissions(token, user.role, []);
    setUser(prev => prev ? { ...prev, permissions: resolved } : null);
    localStorage.setItem('user_perms', JSON.stringify(resolved));
  };

  const hasPermission = (permCode: string): boolean => {
    if (!user) return false;
    const r = (user.role || '').toUpperCase();
    if (r === 'ADMIN' || r === 'ADMINISTRADOR' || r === 'SUPERUSER') {
      return true;
    }
    if (user.permissions && user.permissions.includes(permCode)) {
      return true;
    }
    // Fallback de rol si la lista explícita aún no lo contiene
    for (const [key, defaultList] of Object.entries(DEFAULT_ROLE_PERMS)) {
      if (r.includes(key) || key.includes(r)) {
        if (defaultList.includes(permCode)) {
          return true;
        }
      }
    }
    return false;
  };

  if (isInitializing) return null;

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: !!token, hasPermission, login, logout, refreshPermissions }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
