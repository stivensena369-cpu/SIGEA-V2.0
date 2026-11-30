const formatoFechaClase = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const formatoHoraClase = new Intl.DateTimeFormat('es-CO', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'UTC',
});

const formatoFechaHora = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'America/Bogota',
});

function fechaValida(valor?: string | null): Date | null {
  if (!valor) return null;
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/** Fecha de la clase almacenada como DATE (medianoche UTC). */
export function formatearFechaClase(valor?: string | null): string {
  const fecha = fechaValida(valor);
  return fecha ? formatoFechaClase.format(fecha) : 'Sin fecha';
}

/** Hora de clase almacenada como TIME y serializada por Prisma. */
export function formatearHoraClase(valor?: string | null): string {
  const fecha = fechaValida(valor);
  return fecha ? formatoHoraClase.format(fecha) : '--:--';
}

export function formatearRangoClase(inicio?: string | null, fin?: string | null): string {
  return `${formatearHoraClase(inicio)} - ${formatearHoraClase(fin)}`;
}

/** Marcas de tiempo reales de PostgreSQL, mostradas en hora de Bogotá. */
export function formatearFechaHora(valor?: string | null): string {
  const fecha = fechaValida(valor);
  return fecha ? formatoFechaHora.format(fecha) : 'Sin fecha';
}

export function formatearFechaCorta(valor?: string | null): string {
  const fecha = fechaValida(valor);
  if (!fecha) return 'Sin fecha';

  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Bogota',
  }).format(fecha);
}

export function formatearDuracion(inicio: string, fin?: string | null): string {
  const fechaInicio = fechaValida(inicio);
  if (!fechaInicio) return 'Sin duración';

  const fechaFin = fechaValida(fin) ?? new Date();
  const minutos = Math.max(0, Math.round((fechaFin.getTime() - fechaInicio.getTime()) / 60000));

  if (minutos < 60) return `${minutos} min`;

  const horas = Math.floor(minutos / 60);
  const restantes = minutos % 60;
  return restantes === 0 ? `${horas} h` : `${horas} h ${restantes} min`;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return 'Ocurrió un error inesperado. Intenta nuevamente.';
}

/** Alias conservado para llamadas internas previas. */
export const obtenerMensajeError = getErrorMessage;
