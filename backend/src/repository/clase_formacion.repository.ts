// backend/src/repository/clase_formacion.repository.ts
import { PrismaClient, clase_formacion, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

export class ClaseFormacionRepository {

  // ==========================================
  // CAPA DE ACCESO A DATOS (CRUD CLASE FORMACIÓN)
  // ==========================================

  // Inserta una nueva clase de formación
  async crearClase(data: Prisma.clase_formacionUncheckedCreateInput): Promise<clase_formacion> {
    return prisma.clase_formacion.create({ data });
  }

  // Obtiene todas las clases de formación incluyendo sus relaciones clave (ambiente, ficha, instructor)
  async obtenerTodasLasClases(): Promise<clase_formacion[]> {
    return prisma.clase_formacion.findMany({
      include: {
        ambiente: true,
        ficha: true,
        usuario: true // Instructor responsable
      }
    });
  }

  // Busca una clase de formación única por su ID con sus respectivas relaciones
  async obtenerClasePorId(id_clase: number): Promise<clase_formacion | null> {
    return prisma.clase_formacion.findUnique({
      where: { id_clase },
      include: {
        ambiente: true,
        ficha: true,
        usuario: true,
        evidencia: true,
        novedad_activo: true
      }
    });
  }

  // Actualiza los datos de una clase existente
  async actualizarClase(id_clase: number, data: Prisma.clase_formacionUncheckedUpdateInput): Promise<clase_formacion> {
    return prisma.clase_formacion.update({
      where: { id_clase },
      data
    });
  }

  // Elimina una clase de formación del sistema
  async eliminarClase(id_clase: number): Promise<clase_formacion> {
    return prisma.clase_formacion.delete({
      where: { id_clase }
    });
  }
}

export const claseFormacionRepository = new ClaseFormacionRepository();