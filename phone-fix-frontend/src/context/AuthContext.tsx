import React, { createContext, useContext, useState, useEffect } from 'react';

export interface UserSession {
  id: number;
  role: string;
  permissions: string[];
}

interface AuthContextType {
  user: UserSession | null;
  token: string | null;
  isAuthenticated: boolean;
  hasPermission: (permCode: string) => boolean;
  login: (token: string, userId: number, role: string, permissions?: string[]) => void;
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

  // Decodifica y extrae permisos del token o rol
  const resolvePermissions = (savedToken: string, role: string, initialPerms: string[]): string[] => {
    let perms = [...initialPerms];

    // 1. Si no tiene permisos, intentar decodificar desde el payload del JWT
    if (perms.length === 0 && savedToken) {
      try {
        const parts = savedToken.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          if (Array.isArray(payload.permissions) && payload.permissions.length > 0) {
            perms = payload.permissions;
          }
        }
      } catch {
        // Ignorar error de parsing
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
    const savedToken = localStorage.getItem('jwt_token');
    const savedRole = localStorage.getItem('user_role');
    const savedId = localStorage.getItem('user_id');
    const savedPerms = localStorage.getItem('user_perms');

    if (savedToken && savedRole && savedId) {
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

      setToken(savedToken);
      setUser({ id: Number(savedId), role: savedRole, permissions: resolved });
    }
    
    setIsInitializing(false);
  }, []);

  const login = (newToken: string, userId: number, role: string, permissions: string[] = []) => {
    const resolved = resolvePermissions(newToken, role, permissions);
    setToken(newToken);
    setUser({ id: userId, role, permissions: resolved });

    localStorage.setItem('jwt_token', newToken);
    localStorage.setItem('user_role', role);
    localStorage.setItem('user_id', userId.toString());
    localStorage.setItem('user_perms', JSON.stringify(resolved));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user_role');
    localStorage.removeItem('user_id');
    localStorage.removeItem('user_perms');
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
