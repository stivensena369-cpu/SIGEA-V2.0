import type {
  Activo,
  Ambiente,
  ApiEnvelope,
  ClaseActiva,
  LoginData,
  NovedadActivo,
  RegistroAuditoria,
  RegistroUso,
  ReportePuesto,
  TipoComponente,
  Usuario,
} from '../types';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/+$/, '');

function construirUrlApi(path: string): string {
  const ruta = `/${path.replace(/^\/+/, '')}`;
  const rutaSinApiDuplicado = API_URL.endsWith('/api') && /^\/api(?:\/|$)/i.test(ruta)
    ? ruta.slice(4)
    : ruta;

  return `${API_URL}${rutaSinApiDuplicado}`;
}

export const TOKEN_KEY = 'sigea_access_token';
export const USUARIO_KEY = 'sigea_usuario';

// Claves del prototipo anterior que deben desaparecer al cerrar sesión.
const CLAVES_LEGACY = [
  'sigea_current_user',
  'sigea_users',
  'sigea_sedes',
  'sigea_ambientes',
  'sigea_fichas',
  'sigea_activos',
  'sigea_clases',
  'sigea_registros',
  'sigea_solicitudes',
  'sigea_novedades',
  'sigea_auditoria',
  'sigea_active_class_id',
];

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

export function obtenerToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function leerUsuarioGuardado(): Usuario | null {
  const guardado = localStorage.getItem(USUARIO_KEY);
  if (!guardado) return null;

  try {
    return JSON.parse(guardado) as Usuario;
  } catch {
    localStorage.removeItem(USUARIO_KEY);
    return null;
  }
}

export function guardarSesion(data: LoginData): void {
  localStorage.setItem(TOKEN_KEY, data.accessToken);
  localStorage.setItem(USUARIO_KEY, JSON.stringify(data.usuario));
}

export function limpiarSesion(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USUARIO_KEY);
  CLAVES_LEGACY.forEach((clave) => localStorage.removeItem(clave));
}

interface ApiRequestOptions extends RequestInit {
  /** Las rutas públicas, como el login, no deben cerrar una sesión ajena. */
  autenticada?: boolean;
}

/**
 * Cliente HTTP único de SIGEA.
 *
 * Adjunta el JWT y el Content-Type, normaliza los errores del backend y
 * centraliza el cierre de sesión cuando el token ya no es válido.
 */
export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const { autenticada = true, ...init } = options;
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');

  if (autenticada) {
    const token = obtenerToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  let response: Response;

  try {
    response = await fetch(construirUrlApi(path), { ...init, headers });
  } catch {
    // RI-04 / RNF-30: mensaje amigable y estable ante una caída del backend.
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
      limpiarSesion();
      window.dispatchEvent(new Event('sigea:sesion-expirada'));
    }

    throw new ApiError(message, response.status);
  }

  return payload as ApiEnvelope<T>;
}

/** Consentimiento legal enviado al iniciar sesión. */
export interface ConsentimientoPayload {
  aceptoTerminos?: boolean;
  aceptoPrivacidad?: boolean;
  origen?: string | null;
}

/** POST /api/auth/login */
export function loginRequest(
  documento: string,
  password: string,
  consentimiento?: ConsentimientoPayload,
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
export function getClaseActiva(): Promise<ApiEnvelope<ClaseActiva>> {
  return apiFetch<ClaseActiva>('/clases_formacion/activa');
}

/** GET /api/activos/validar/:codigo */
export function validarCodigoActivo(
  codigo: string,
  tipo?: TipoComponente,
): Promise<ApiEnvelope<Activo>> {
  const query = tipo ? `?tipo=${encodeURIComponent(tipo)}` : '';
  return apiFetch<Activo>(
    `/activos/validar/${encodeURIComponent(codigo)}${query}`,
  );
}

/** POST /api/registros-uso */
export function registrarPuestoUso(
  codigos_barras: string[],
  reporte_inicial?: ReportePuesto,
): Promise<ApiEnvelope<RegistroUso>> {
  return apiFetch<RegistroUso>('/registros-uso', {
    method: 'POST',
    body: JSON.stringify({
      codigos_barras,
      ...(reporte_inicial ? { reporte_inicial } : {}),
    }),
  });
}

/** PATCH /api/registros-uso/finalizar */
export function finalizarPuestoUso(
  reporte_final?: ReportePuesto,
): Promise<ApiEnvelope<RegistroUso>> {
  return apiFetch<RegistroUso>('/registros-uso/finalizar', {
    method: 'PATCH',
    body: JSON.stringify(reporte_final ? { reporte_final } : {}),
  });
}

/** GET /api/registros-uso/historial */
export function getHistorialRegistros(): Promise<ApiEnvelope<RegistroUso[]>> {
  return apiFetch<RegistroUso[]>('/registros-uso/historial');
}

/** GET /api/activos/novedades */
export function getNovedades(): Promise<ApiEnvelope<NovedadActivo[]>> {
  return apiFetch<NovedadActivo[]>('/activos/novedades');
}

/** PATCH /api/activos/novedades/:id/estado */
export function actualizarEstadoNovedad(
  id: number,
  estado_novedad: string,
): Promise<ApiEnvelope<{ id_novedad: number; estado_novedad: string }>> {
  return apiFetch<{ id_novedad: number; estado_novedad: string }>(
    `/activos/novedades/${id}/estado`,
    {
    method: 'PATCH',
    body: JSON.stringify({ estado_novedad }),
    },
  );
}

/** GET /api/activos */
export function getActivos(): Promise<ApiEnvelope<Activo[]>> {
  return apiFetch<Activo[]>('/activos');
}

/** GET /api/ambientes */
export function getAmbientes(): Promise<ApiEnvelope<Ambiente[]>> {
  return apiFetch<Ambiente[]>('/ambientes');
}

/** GET /api/auditoria */
export function getAuditoria(): Promise<ApiEnvelope<RegistroAuditoria[]>> {
  return apiFetch<RegistroAuditoria[]>('/auditoria');
}
