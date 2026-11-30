// backend/src/service/clase_formacion.service.ts
import { Prisma } from '@prisma/client';
import { AppError } from '../middlewares/errorHandler';
import { claseFormacionRepository } from '../repository/clase_formacion.repository';
import { obtenerFechaHoyBogota } from '../utils/fecha';

export class ClaseFormacionService {

  /**
   * Resuelve el contexto automático de la clase activa de hoy.
   *
   * - Aprendiz: clase activa de alguna de sus fichas, con su registro abierto.
   * - Instructor: clase activa asignada a él, con matrícula y registros de uso.
   *
   * Si no existe una clase "En Curso" para hoy, se lanza un 404 controlado.
   */
  async obtenerClaseActiva(usuario: { id_usuario: number; rol: string }) {
    const rol = usuario.rol.trim().toLowerCase();
    const fechaHoy = obtenerFechaHoyBogota();

    let clase = null;

    if (rol === 'aprendiz') {
      clase = await claseFormacionRepository.obtenerClaseActivaAprendiz(
        usuario.id_usuario,
        fechaHoy,
      );
    } else if (rol === 'instructor') {
      clase = await claseFormacionRepository.obtenerClaseActivaInstructor(
        usuario.id_usuario,
        fechaHoy,
      );
    }

    if (!clase) {
      throw new AppError(
        'No tienes ninguna clase de formación activa en este momento',
        404,
      );
    }

    return clase;
  }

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