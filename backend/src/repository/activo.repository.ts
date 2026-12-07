// backend/src/repository/activo.repository.ts
import { PrismaClient, activo, Prisma } from '@prisma/client';

// Cliente global de Prisma (Instancia de conexión)
const prisma = new PrismaClient();

export class ActivoRepository {
  
  // ==========================================
  // MÉTODOS CRUD (Solo hablan con la BD)
  // ==========================================

  // 1. CREATE: Inserta un nuevo equipo en PostgreSQL
  async crearActivo(data: Prisma.activoUncheckedCreateInput): Promise<activo> {
    return prisma.activo.create({ data });
  }

  // 2. READ (Todos): Trae la lista completa y anexa la info del ambiente
  async obtenerTodosLosActivos(): Promise<activo[]> {
    return prisma.activo.findMany({
      include: { ambiente: true } // JOIN con la tabla ambiente
    });
  }

  // 3. READ (Uno): Busca un equipo específico usando su ID (Int)
  async obtenerActivoPorId(id_activo: number): Promise<activo | null> {
    return prisma.activo.findUnique({
      where: { id_activo: id_activo },
      include: { ambiente: true }
    });
  }

  // 3.1 READ (Código): Busca un equipo por su código de barras único
  async obtenerActivoPorCodigo(codigo_barras: string): Promise<activo | null> {
    return prisma.activo.findUnique({
      where: { codigo_barras },
      include: { ambiente: true },
    });
  }

  // 4. UPDATE: Modifica los datos de un equipo existente
  async actualizarActivo(id_activo: number, data: Prisma.activoUncheckedUpdateInput): Promise<activo> {
    return prisma.activo.update({
      where: { id_activo: id_activo },
      data,
    });
  }

  // 5. DELETE: Borra el equipo físicamente de la base de datos
  async eliminarActivo(id_activo: number): Promise<activo> {
    return prisma.activo.delete({
      where: { id_activo: id_activo },
    });
  }
}

// Exportamos la herramienta lista para ser usada por el Service
export const activoRepository = new ActivoRepository();