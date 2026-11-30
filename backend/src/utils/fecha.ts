// backend/src/utils/fecha.ts

/**
 * Devuelve la fecha actual de Bogotá como un Date a medianoche UTC.
 *
 * Las columnas PostgreSQL de tipo DATE se comparan de forma estable usando
 * este formato, independientemente de la hora exacta en que se ejecute el API.
 */
export function obtenerFechaHoyBogota(): Date {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const valor = (tipo: string) => Number(partes.find((parte) => parte.type === tipo)?.value);
  return new Date(Date.UTC(valor('year'), valor('month') - 1, valor('day')));
}
