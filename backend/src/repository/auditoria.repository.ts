import { PrismaClient, Prisma } from '@prisma/client';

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
        registro_uso: { // Trae detalles del evento
          include: { usuario: true, clase_formacion: true }
        }
      }
    });
  }
}

export const auditoriaRepository = new AuditoriaRepository();