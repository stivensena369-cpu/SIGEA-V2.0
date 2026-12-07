// Contratos reales de la API SIGEA.
// Los campos de fecha se reciben como ISO 8601 desde Express/Prisma.

export type RolUsuario = 'aprendiz' | 'instructor' | 'administrador' | 'desconocido';

export interface Usuario {
  id_usuario: number;
  documento: string;
  nombres: string;
  apellidos: string;
  email: string;
  rol: string;
  fecha_registro: string;
  activo: boolean;
  /** Consentimiento legal registrado en el backend al iniciar sesión. */
  acepto_terminos_at?: string | null;
  acepto_privacidad_at?: string | null;
  consentimiento_origen?: string | null;
}

export interface ProgramaFormacion {
  id_programa: number;
  nombre: string;
  codigo: string;
  duracion_horas: number;
}

export interface Ficha {
  id_ficha: number;
  codigo: string;
  jornada: string;
  id_programa: number;
  id_coordinacion: number;
  programa_formacion: ProgramaFormacion;
  usuario_ficha?: UsuarioFicha[];
}

export interface UsuarioFicha {
  id_usuficha: number;
  codigo: string | null;
  id_usuario: number;
  id_ficha: number;
  usuario: Usuario;
}

export interface Sede {
  id_sede: number;
  nombre: string;
  direccion: string;
  codigo: string;
  descripcion?: string | null;
}

export interface Ambiente {
  id_ambiente: number;
  nombre: string;
  codigo: string;
  capacidad: number;
  tipo: string;
  tiene_torre: boolean;
  id_sede: number;
  sede?: Sede;
}

export interface Activo {
  id_activo: number;
  codigo_barras: string;
  tipo: string;
  marca: string | null;
  modelo: string | null;
  serial: string | null;
  estado_actual: string;
  fecha_registro: string;
  fecha_baja: string | null;
  id_ambiente_actual: number | null;
  ambiente?: Ambiente | null;
}

export interface RegistroUsoActivo {
  id_registro: number;
  id_activo: number;
  estado_inicial: string;
  estado_final: string;
  activo: Activo;
}

export interface ClaseFormacionResumen {
  id_clase: number;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  estado: string;
  generada_automaticamente: boolean;
  id_instructor: number;
  id_ficha: number;
  id_ambiente: number;
  ambiente: Ambiente;
  ficha: Ficha;
  usuario: Usuario;
}

export interface ClaseActiva extends ClaseFormacionResumen {
  registro_uso: RegistroUso[];
}

export interface RegistroUso {
  id_registro: number;
  fecha_hora_registro: string;
  fecha_hora_fin: string | null;
  id_usuario: number;
  id_clase: number;
  usuario: Usuario;
  clase_formacion: ClaseFormacionResumen;
  registro_uso_activo: RegistroUsoActivo[];
  novedades_reportadas?: NovedadHistorial[];
}

export interface NovedadHistorial {
  id_novedad: number;
  tipo_novedad: string | null;
  severidad: string | null;
  descripcion: string;
  estado_novedad: string | null;
  fecha_reporte: string | null;
  activo: Pick<Activo, 'id_activo' | 'codigo_barras' | 'tipo'>;
}

export interface NovedadActivo {
  id_novedad: number;
  tipo_novedad: string | null;
  severidad: string | null;
  descripcion: string;
  estado_novedad: string | null;
  fecha_reporte: string | null;
  activo: Activo & {
    descripcion: string;
    ambiente: Ambiente | null;
  };
  clase_formacion: {
    id_clase: number;
    ambiente: Pick<Ambiente, 'nombre' | 'codigo'>;
    ficha: Pick<Ficha, 'codigo'>;
  } | null;
  usuario: Pick<Usuario, 'nombres' | 'apellidos' | 'documento'>;
  rol_reportante: string | null;
}

export interface RegistroAuditoria {
  id_auditoria: number;
  accion: string;
  tabla_afectada: string;
  registro_afectado: number | null;
  fecha_hora: string;
  ip_origen: string | null;
  id_registro: number;
  registro_uso?: {
    id_registro: number;
    fecha_hora_registro: string;
    fecha_hora_fin: string | null;
    id_usuario: number;
    id_clase: number;
    usuario: Usuario;
    clase_formacion: ClaseFormacionResumen;
  };
}

export interface LoginData {
  accessToken: string;
  usuario: Usuario;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export type TipoComponente = 'monitor' | 'teclado' | 'mouse' | 'torre';

export interface ComponentePuesto {
  tipo: TipoComponente;
  etiqueta: string;
  descripcion: string;
}

/** Novedad declarada por el aprendiz sobre un componente del puesto. */
export interface NovedadReporte {
  codigo_barras: string;
  tipo_novedad: string;
  severidad: string;
  descripcion: string;
}

/** Reporte de estado inicial o final de los equipos del puesto. */
export interface ReportePuesto {
  estado: 'Operativo' | 'Con novedad';
  novedades?: NovedadReporte[];
}

/** Normaliza los roles del backend, que siempre llegan en minúsculas. */
export function normalizarRol(rol?: string | null): RolUsuario {
  const valor = (rol ?? '').trim().toLowerCase();

  if (valor === 'aprendiz') return 'aprendiz';
  if (valor === 'instructor') return 'instructor';
  if (valor === 'administrador' || valor === 'admin') return 'administrador';
  return 'desconocido';
}

/** Convierte cualquier variante de tipo de activo en el tipo operativo. */
export function normalizarTipoComponente(tipo?: string | null): TipoComponente | null {
  const valor = (tipo ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (valor === 'monitor') return 'monitor';
  if (valor === 'teclado') return 'teclado';
  if (valor === 'mouse' || valor === 'raton') return 'mouse';
  if (valor === 'torre' || valor === 'cpu') return 'torre';
  return null;
}

export function nombreCompleto(usuario?: Pick<Usuario, 'nombres' | 'apellidos'> | null): string {
  return [usuario?.nombres, usuario?.apellidos].filter(Boolean).join(' ').trim() || 'Sin nombre';
}

export function iniciales(usuario?: Pick<Usuario, 'nombres' | 'apellidos'> | null): string {
  const nombre = usuario?.nombres?.trim().charAt(0) ?? '';
  const apellido = usuario?.apellidos?.trim().charAt(0) ?? '';
  return `${nombre}${apellido}`.toUpperCase() || 'US';
}

/** Devuelve el registro abierto de una clase, si existe. */
export function obtenerRegistroAbierto(registros?: RegistroUso[] | null): RegistroUso | null {
  return registros?.find((registro) => registro.fecha_hora_fin === null) ?? null;
}

/** Etiqueta legible para los estados almacenados en PostgreSQL. */
export function etiquetaEstadoActivo(estado?: string | null): string {
  const valor = (estado ?? '').trim().toLowerCase();

  if (valor === 'disponible') return 'Disponible';
  if (valor === 'en_uso' || valor === 'en uso') return 'En Uso';
  if (valor === 'en_mantenimiento' || valor === 'mantenimiento') return 'En Mantenimiento';
  if (valor === 'dado_de_baja' || valor === 'dado de baja' || valor === 'de_baja') return 'De Baja';
  if (valor === 'operativo') return 'Operativo';

  return estado?.trim() || 'Sin estado';
}

export function etiquetaTipoActivo(tipo?: string | null): string {
  const normalizado = normalizarTipoComponente(tipo);
  if (normalizado === 'monitor') return 'Monitor';
  if (normalizado === 'teclado') return 'Teclado';
  if (normalizado === 'mouse') return 'Mouse';
  if (normalizado === 'torre') return 'Torre';
  return tipo?.trim() || 'Activo';
}

/** Un activo solo puede asignarse a un puesto si está disponible y vigente. */
export function esActivoDisponible(activo: Activo): boolean {
  const estado = activo.estado_actual.trim().toLowerCase();
  return activo.fecha_baja === null && (estado === 'disponible' || estado === 'operativo');
}
