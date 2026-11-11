// backend/src/repository/ambiente.repository.ts
import { PrismaClient, ambiente, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

export class AmbienteRepository {
  
  // ==========================================
  // MÉTODOS CRUD (Capa de Acceso a Datos)
  // ==========================================

  // Inserta un nuevo ambiente de formación en la base de datos
  async crearAmbiente(data: Prisma.ambienteUncheckedCreateInput): Promise<ambiente> {
    return prisma.ambiente.create({ data });
  }

  // Obtiene todos los ambientes registrando su relación con la sede
  async obtenerTodosLosAmbientes(): Promise<ambiente[]> {
    return prisma.ambiente.findMany({
      include: { sede: true }
    });
  }

  // Busca un ambiente único por su llave primaria e incluye su sede y activos
  async obtenerAmbientePorId(id_ambiente: number): Promise<ambiente | null> {
    return prisma.ambiente.findUnique({
      where: { id_ambiente: id_ambiente },
      include: { sede: true, activo: true }
    });
  }

  // Actualiza la información de un ambiente existente
  async actualizarAmbiente(id_ambiente: number, data: Prisma.ambienteUncheckedUpdateInput): Promise<ambiente> {
    return prisma.ambiente.update({
      where: { id_ambiente: id_ambiente },
      data,
    });
  }

  // Elimina un ambiente del sistema
  async eliminarAmbiente(id_ambiente: number): Promise<ambiente> {
    return prisma.ambiente.delete({
      where: { id_ambiente: id_ambiente },
    });
  }
}

export const ambienteRepository = new AmbienteRepository();