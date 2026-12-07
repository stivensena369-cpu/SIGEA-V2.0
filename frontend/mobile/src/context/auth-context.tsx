import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  ConsentimientoLegal,
  guardarSesion,
  leerSesion,
  limpiarSesion,
  loginMobile,
  suscribirSesionExpirada,
} from '@/services/api';
import { normalizarRol, type Usuario } from '@/types';

interface AuthContextValue {
  accessToken: string | null;
  usuario: Usuario | null;
  cargando: boolean;
  login: (
    documento: string,
    password: string,
    consentimiento?: ConsentimientoLegal,
  ) => Promise<Usuario>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const MENSAJE_ROL_ADMIN =
  'El perfil Administrador debe ingresar por el Panel Web de SIGEA. Esta aplicación móvil es exclusiva para aprendices e instructores.';

const MENSAJE_ROL_NO_SOPORTADO =
  'Tu perfil no tiene acceso a la aplicación móvil de SIGEA.';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let montado = true;

    const restaurarSesion = async () => {
      try {
        const sesion = await leerSesion();

        if (!montado) return;

        if (!sesion) {
          await limpiarSesion();
          return;
        }

        const rol = normalizarRol(sesion.usuario.rol);

        if (rol === 'aprendiz' || rol === 'instructor') {
          setAccessToken(sesion.accessToken);
          setUsuario(sesion.usuario);
          return;
        }

        await limpiarSesion();
      } catch {
        // Si AsyncStorage falla, se continúa como una sesión no iniciada.
        await limpiarSesion().catch(() => undefined);
      } finally {
        if (montado) setCargando(false);
      }
    };

    void restaurarSesion();

    const desuscribir = suscribirSesionExpirada(() => {
      setAccessToken(null);
      setUsuario(null);
    });

    return () => {
      montado = false;
      desuscribir();
    };
  }, []);

  const login = useCallback(
    async (
      documento: string,
      password: string,
      consentimiento?: ConsentimientoLegal,
    ): Promise<Usuario> => {
      const respuesta = await loginMobile(documento.trim(), password, consentimiento);
      const sesion = respuesta.data;

      if (!sesion?.accessToken || !sesion?.usuario) {
        throw new Error('El servidor no devolvió una sesión válida.');
      }

      const rol = normalizarRol(sesion.usuario.rol);

      if (rol === 'administrador') {
        await limpiarSesion();
        throw new Error(MENSAJE_ROL_ADMIN);
      }

      if (rol !== 'aprendiz' && rol !== 'instructor') {
        await limpiarSesion();
        throw new Error(MENSAJE_ROL_NO_SOPORTADO);
      }

      await guardarSesion(sesion);
      setAccessToken(sesion.accessToken);
      setUsuario(sesion.usuario);
      return sesion.usuario;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await limpiarSesion();
    } finally {
      setAccessToken(null);
      setUsuario(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      accessToken,
      usuario,
      cargando,
      login,
      logout,
    }),
    [accessToken, usuario, cargando, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const contexto = useContext(AuthContext);

  if (!contexto) {
    throw new Error('useAuth debe usarse dentro de AuthProvider.');
  }

  return contexto;
}
