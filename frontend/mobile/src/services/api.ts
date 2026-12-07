import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type {
  Activo,
  ApiEnvelope,
  ClaseActiva,
  LoginData,
  NovedadActivo,
  RegistroUso,
  ReportePuesto,
  TipoComponente,
  Usuario,
} from '@/types';

/** Consentimiento legal enviado al iniciar sesión. */
export interface ConsentimientoLegal {
  aceptoTerminos?: boolean;
  aceptoPrivacidad?: boolean;
  origen?: string | null;
}

export const TOKEN_KEY = 'sigea_access_token';
export const USUARIO_KEY = 'sigea_usuario';

export const MENSAJE_ERROR_RED =
  'No se pudo conectar con el servidor. Verifica tu conexión a internet e intenta nuevamente.';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

/** Extrae el host de un `hostUri` como "192.168.1.10:8081" o "[::1]:8081". */
function extraerHost(hostUri: string): string {
  const sinProtocolo = hostUri.replace(/^[a-zA-Z][a-zA-Z\d+.-]*:\/\//, '');
  const host = sinProtocolo.split('/')[0] ?? '';

  if (host.startsWith('[')) {
    const cierre = host.indexOf(']');
    return cierre > 0 ? host.slice(0, cierre + 1) : host;
  }

  return host.split(':')[0] ?? '';
}

/**
 * En Expo Go físico, Metro conoce la IP LAN del equipo de desarrollo. El
 * backend corre en ese mismo equipo, así que se conserva el host y se cambia
 * el puerto de Metro por el 4000. En builds o web se usa la variable pública.
 */
export function resolverApiUrl(): string {
  const urlEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  const fallback = (urlEnv || 'http://localhost:4000/api').replace(/\/+$/, '');
  const hostUri = Constants.expoConfig?.hostUri;

  if (!hostUri) return fallback;

  let host = extraerHost(hostUri);
  if (!host) return fallback;

  // El emulador de Android alcanza al equipo anfitrión mediante 10.0.2.2.
  if (Platform.OS === 'android' && (host === 'localhost' || host === '127.0.0.1')) {
    host = '10.0.2.2';
  }

  return `http://${host}:4000/api`;
}

const API_URL = resolverApiUrl();

type SesionExpiradaListener = () => void;
const sesionExpiradaListeners = new Set<SesionExpiradaListener>();

/** Permite que AuthContext reaccione cuando una petición autenticada recibe 401. */
export function suscribirSesionExpirada(listener: SesionExpiradaListener): () => void {
  sesionExpiradaListeners.add(listener);
  return () => sesionExpiradaListeners.delete(listener);
}

function notificarSesionExpirada(): void {
  sesionExpiradaListeners.forEach((listener) => listener());
}

export async function guardarSesion(data: LoginData): Promise<void> {
  await AsyncStorage.multiSet([
    [TOKEN_KEY, data.accessToken],
    [USUARIO_KEY, JSON.stringify(data.usuario)],
  ]);
}

export async function leerSesion(): Promise<LoginData | null> {
  const [[, token], [, usuarioGuardado]] = await AsyncStorage.multiGet([
    TOKEN_KEY,
    USUARIO_KEY,
  ]);

  if (!token || !usuarioGuardado) return null;

  try {
    const usuario = JSON.parse(usuarioGuardado) as Usuario;
    if (!usuario?.id_usuario) return null;

    return { accessToken: token, usuario };
  } catch {
    return null;
  }
}

export async function limpiarSesion(): Promise<void> {
  await AsyncStorage.multiRemove([TOKEN_KEY, USUARIO_KEY]);
}

type ApiRequestOptions = RequestInit & {
  /** Las rutas públicas, como el login, no deben cerrar una sesión ajena. */
  autenticada?: boolean;
};

/**
 * Cliente HTTP único de SIGEA móvil.
 *
 * Adjunta el JWT guardado en AsyncStorage, normaliza los errores del backend
 * y centraliza el cierre de sesión cuando el token ya no es válido.
 */
export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const { autenticada = true, ...init } = options;
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');

  if (autenticada) {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    // RI-04 / RNF-30: mensaje amigable y estable ante una caída del backend o de la red Wi-Fi.
    throw new ApiError(MENSAJE_ERROR_RED, 0);
  }

  let payload: Partial<ApiEnvelope<T>> | null = null;
  try {
    payload = (await response.json()) as Partial<ApiEnvelope<T>>;
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success !== true) {
    const message =
      typeof payload?.message === 'string' && payload.message.trim()
        ? payload.message
        : `Error del servidor (${response.status})`;

    if (response.status === 401 && autenticada) {
      await limpiarSesion();
      notificarSesionExpirada();
    }

    throw new ApiError(message, response.status);
  }

  return payload as ApiEnvelope<T>;
}

/** POST /api/auth/login */
export function loginMobile(
  documento: string,
  password: string,
  consentimiento?: ConsentimientoLegal,
): Promise<ApiEnvelope<LoginData>> {
  return apiFetch<LoginData>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      documento,
      password,
      ...(consentimiento?.aceptoTerminos ? { aceptoTerminos: true } : {}),
      ...(consentimiento?.aceptoPrivacidad ? { aceptoPrivacidad: true } : {}),
      ...(consentimiento?.origen ? { origen: consentimiento.origen } : {}),
    }),
    autenticada: false,
  });
}

/** GET /api/clases_formacion/activa */
export function getClaseActivaMobile(): Promise<ApiEnvelope<ClaseActiva>> {
  return apiFetch<ClaseActiva>('/clases_formacion/activa');
}

/** GET /api/activos/validar/:codigo */
export function validarCodigoActivoMobile(
  codigo: string,
  tipo?: TipoComponente,
): Promise<ApiEnvelope<Activo>> {
  const query = tipo ? `?tipo=${encodeURIComponent(tipo)}` : '';
  return apiFetch<Activo>(
    `/activos/validar/${encodeURIComponent(codigo)}${query}`,
  );
}

/** POST /api/registros-uso */
export function registrarPuestoMobile(
  codigosBarras: string[],
  reporteInicial?: ReportePuesto,
): Promise<ApiEnvelope<RegistroUso>> {
  return apiFetch<RegistroUso>('/registros-uso', {
    method: 'POST',
    body: JSON.stringify({
      codigos_barras: codigosBarras,
      ...(reporteInicial ? { reporte_inicial: reporteInicial } : {}),
    }),
  });
}

/** PATCH /api/registros-uso/finalizar */
export function finalizarPuestoMobile(
  reporteFinal?: ReportePuesto,
): Promise<ApiEnvelope<RegistroUso>> {
  return apiFetch<RegistroUso>('/registros-uso/finalizar', {
    method: 'PATCH',
    body: JSON.stringify(
      reporteFinal ? { reporte_final: reporteFinal } : {},
    ),
  });
}

/** GET /api/registros-uso/historial */
export function getHistorialMobile(): Promise<ApiEnvelope<RegistroUso[]>> {
  return apiFetch<RegistroUso[]>('/registros-uso/historial');
}

/** GET /api/activos/novedades (instructores y administradores). */
export function getNovedadesMobile(): Promise<ApiEnvelope<NovedadActivo[]>> {
  return apiFetch<NovedadActivo[]>('/activos/novedades');
}
