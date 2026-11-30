import { PrismaClient, Prisma } from '@prisma/client';
import { usuarioPublicoSelect } from '../utils/prisma-selects';

const prisma = new PrismaClient();

export class AuditoriaRepository {
  
  // ==========================================
  // MÉTODOS DE ACCESO A DATOS (Solo Inserción y Lectura)
  // ==========================================

  // Inserta un registro inmutable de auditoría
  async registrarEvento(data: Prisma.auditoriaUncheckedCreateInput) {
    return prisma.auditoria.create({ data });
  }

  // Obtiene el registro global de eventos recientes
  async obtenerHistorialAuditoria() {
    return prisma.auditoria.findMany({
      orderBy: { fecha_hora: 'desc' }, // Ordena del más reciente al más antiguo
      include: {
        registro_uso: { // Trae detalles del evento sin exponer password_hash
          include: {
            usuario: { select: usuarioPublicoSelect },
            clase_formacion: true,
          },
        },
      },
    });
  }
}

export const auditoriaRepository = new AuditoriaRepository();