// backend/src/repository/auth.repository.ts
import { usuario } from '@prisma/client';
import { prisma } from '../database/prisma';

export class AuthRepository {
  /**
   * Busca un usuario único por su documento.
   *
   * Se usa el cliente singleton de Prisma para reutilizar la misma conexión
   * en toda la aplicación. No se filtra por "activo" en la consulta: esa
   * decisión de negocio queda en la capa service.
   */
  async buscarUsuarioPorDocumento(documento: string): Promise<usuario | null> {
    return prisma.usuario.findUnique({
      where: { documento },
    });
  }

  /**
   * Registra (o renueva) el consentimiento legal del usuario.
   *
   * Se persiste la marca de tiempo del servidor (`new Date()`) y el origen del
   * consentimiento (`WEB` o `MOBILE`) únicamente cuando el cliente lo reporta
   * como aceptado.
   */
  async registrarAceptacion(
    id_usuario: number,
    consentimiento: {
      aceptoTerminosAt?: Date;
      aceptoPrivacidadAt?: Date;
      consentimientoOrigen?: string;
    },
  ): Promise<usuario> {
    return prisma.usuario.update({
      where: { id_usuario },
      data: {
        ...(consentimiento.aceptoTerminosAt ? { acepto_terminos_at: consentimiento.aceptoTerminosAt } : {}),
        ...(consentimiento.aceptoPrivacidadAt ? { acepto_privacidad_at: consentimiento.aceptoPrivacidadAt } : {}),
        ...(consentimiento.consentimientoOrigen ? { consentimiento_origen: consentimiento.consentimientoOrigen } : {}),
      },
    });
  }
}

// Instancia única del repositorio para ser usada por el service.
export const authRepository = new AuthRepository();
