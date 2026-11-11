// backend/src/service/activo.service.ts
import { activoRepository } from '../repository/activo.repository';
import { Prisma } from '@prisma/client';

export class ActivoService {
  
  // 1. CREATE: Registra un activo validando que su estado por defecto sea 'Operativo'
  async registrarActivo(data: Prisma.activoUncheckedCreateInput) {
    if (!data.estado_actual) {
      data.estado_actual = 'Operativo';
    }
    return activoRepository.crearActivo(data);
  }

  // 2. READ (Todos): Obtiene la lista completa del inventario
  async obtenerActivos() {
    return activoRepository.obtenerTodosLosActivos();
  }

  // 3. READ (Uno): Busca un activo y valida si existe
  async obtenerActivoPorId(id_activo: number) {
    const activo = await activoRepository.obtenerActivoPorId(id_activo);
    if (!activo) {
      throw new Error(`El activo con ID ${id_activo} no se encuentra registrado en el sistema.`);
    }
    return activo;
  }

  // 4. UPDATE: Modifica un activo asegurándose de que exista previamente
  async actualizarActivo(id_activo: number, data: Prisma.activoUncheckedUpdateInput) {
    await this.obtenerActivoPorId(id_activo); // Valida existencia
    return activoRepository.actualizarActivo(id_activo, data);
  }

  // 5. DELETE: Elimina un activo asegurándose de que exista
  async eliminarActivo(id_activo: number) {
    await this.obtenerActivoPorId(id_activo); // Valida existencia
    return activoRepository.eliminarActivo(id_activo);
  }
}

export const activoService = new ActivoService();