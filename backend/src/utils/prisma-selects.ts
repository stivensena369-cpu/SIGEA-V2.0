// backend/src/utils/prisma-selects.ts
import { Prisma } from '@prisma/client';

/**
 * Campos públicos de usuario.
 *
 * Se reutiliza en todas las relaciones para evitar exponer accidentalmente
 * password_hash en respuestas de clases, registros de uso o historiales.
 */
export const usuarioPublicoSelect = {
  id_usuario: true,
  documento: true,
  nombres: true,
  apellidos: true,
  email: true,
  rol: true,
  fecha_registro: true,
  activo: true,
} satisfies Prisma.usuarioSelect;
