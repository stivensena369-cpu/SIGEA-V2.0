// backend/src/service/clase_formacion.service.ts
import { claseFormacionRepository } from '../repository/clase_formacion.repository';
import { Prisma } from '@prisma/client';

export class ClaseFormacionService {

  // Registra una clase aplicando validaciones previas de negocio
  async registrarClase(data: Prisma.clase_formacionUncheckedCreateInput) {
    if (!data.fecha || !data.hora_inicio || !data.hora_fin) {
      throw new Error('La fecha, hora de inicio y hora de fin son obligatorias.');
    }
    return claseFormacionRepository.crearClase(data);
  }

  // Retorna el listado completo de clases de formación
  async obtenerClases() {
    return claseFormacionRepository.obtenerTodasLasClases();
  }

  // Busca una clase específica y valida su existencia en el sistema
  async obtenerClasePorId(id_clase: number) {
    const clase = await claseFormacionRepository.obtenerClasePorId(id_clase);
    if (!clase) {
      throw new Error(`La clase de formación con ID ${id_clase} no se encuentra registrada.`);
    }
    return clase;
  }

  // Actualiza los datos de una clase asegurando su existencia previa
  async actualizarClase(id_clase: number, data: Prisma.clase_formacionUncheckedUpdateInput) {
    await this.obtenerClasePorId(id_clase);
    return claseFormacionRepository.actualizarClase(id_clase, data);
  }

  // Elimina una clase asegurando su existencia previa
  async eliminarClase(id_clase: number) {
    await this.obtenerClasePorId(id_clase);
    return claseFormacionRepository.eliminarClase(id_clase);
  }
}

export const claseFormacionService = new ClaseFormacionService();