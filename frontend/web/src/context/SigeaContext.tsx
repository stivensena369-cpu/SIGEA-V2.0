import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Usuario } from '../types';
import {
  guardarSesion,
  leerUsuarioGuardado,
  limpiarSesion,
  loginRequest,
  MENSAJE_ERROR_RED,
  obtenerToken,
  type ConsentimientoPayload,
} from '../services/api';

interface SigeaContextType {
  currentUser: Usuario | null;
  isAuthenticated: boolean;
  login: (
    documento: string,
    password: string,
    consentimiento?: ConsentimientoPayload,
  ) => Promise<Usuario>;
  logout: () => void;
}

const SigeaContext = createContext<SigeaContextType | undefined>(undefined);

function obtenerSesionInicial(): Usuario | null {
  const token = obtenerToken();
  const usuario = leerUsuarioGuardado();

  if (!token || !usuario) {
    limpiarSesion();
    return null;
  }

  return usuario;
}

export const SigeaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<Usuario | null>(obtenerSesionInicial);

  // El cliente HTTP emite este evento cuando una ruta autenticada responde 401.
  useEffect(() => {
    const cerrarSesionExpirada = () => setCurrentUser(null);
    window.addEventListener('sigea:sesion-expirada', cerrarSesionExpirada);

    return () => window.removeEventListener('sigea:sesion-expirada', cerrarSesionExpirada);
  }, []);

  const login = useCallback(
    async (
      documento: string,
      password: string,
      consentimiento?: ConsentimientoPayload,
    ): Promise<Usuario> => {
      const respuesta = await loginRequest(documento.trim(), password, consentimiento);
      const sesion = respuesta.data;

    if (!sesion?.accessToken || !sesion?.usuario) {
      throw new Error('El servidor no devolvió una sesión válida.');
    }

    guardarSesion(sesion);
    setCurrentUser(sesion.usuario);
    return sesion.usuario;
  }, []);

  const logout = useCallback(() => {
    limpiarSesion();
    setCurrentUser(null);
  }, []);

  const value = useMemo<SigeaContextType>(
    () => ({
      currentUser,
      isAuthenticated: currentUser !== null,
      login,
      logout,
    }),
    [currentUser, login, logout],
  );

  return <SigeaContext.Provider value={value}>{children}</SigeaContext.Provider>;
};

export function useSigea(): SigeaContextType {
  const contexto = useContext(SigeaContext);

  if (!contexto) {
    throw new Error('useSigea debe usarse dentro de SigeaProvider.');
  }

  return contexto;
}

/** Reexporta el mensaje para que las vistas puedan mostrar ayuda de conexión. */
export { MENSAJE_ERROR_RED };
