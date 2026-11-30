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
}

// Instancia única del repositorio para ser usada por el service.
export const authRepository = new AuthRepository();
