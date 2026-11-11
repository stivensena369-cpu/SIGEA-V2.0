import { auditoriaRepository } from '../repository/auditoria.repository';
import { Prisma } from '@prisma/client';

export class AuditoriaService {
  
  // Registra un evento en la bitácora institucional
  async documentarAccion(data: Prisma.auditoriaUncheckedCreateInput) {
    if (!data.accion || !data.tabla_afectada) {
      throw new Error('Faltan parámetros obligatorios para registrar la auditoría.');
    }
    return auditoriaRepository.registrarEvento(data);
  }

  // Retorna toda la bitácora para análisis forense
  async obtenerBitacora() {
    return auditoriaRepository.obtenerHistorialAuditoria();
  }
}

export const auditoriaService = new AuditoriaService();