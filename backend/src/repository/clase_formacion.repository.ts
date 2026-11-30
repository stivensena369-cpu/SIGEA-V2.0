// backend/src/repository/clase_formacion.repository.ts
import { clase_formacion, Prisma } from '@prisma/client';
import { prisma } from '../database/prisma';
import { usuarioPublicoSelect } from '../utils/prisma-selects';

// Contexto común para el endpoint de clase activa.
const contextoClaseActivaInclude = {
  ambiente: true,
  ficha: {
    include: {
      programa_formacion: true,
    },
  },
  usuario: {
    select: usuarioPublicoSelect,
  },
} satisfies Prisma.clase_formacionInclude;

// Contexto del aprendiz: solo su registro abierto actual, si ya escaneó puesto.
function includeClaseActivaAprendiz(id_usuario: number) {
  return {
    ...contextoClaseActivaInclude,
    registro_uso: {
      where: {
        id_usuario,
        fecha_hora_fin: null,
      },
      include: {
        registro_uso_activo: {
          include: {
            activo: true,
          },
        },
      },
    },
  } satisfies Prisma.clase_formacionInclude;
}

// Contexto del instructor: matrícula de aprendices y todos los registros de la clase.
const includeClaseActivaInstructor = {
  ...contextoClaseActivaInclude,
  ficha: {
    include: {
      programa_formacion: true,
      usuario_ficha: {
        where: {
          usuario: {
            is: {
              rol: 'aprendiz',
            },
          },
        },
        include: {
          usuario: {
            select: usuarioPublicoSelect,
          },
        },
      },
    },
  },
  registro_uso: {
    include: {
      usuario: {
        select: usuarioPublicoSelect,
      },
      registro_uso_activo: {
        include: {
          activo: true,
        },
      },
    },
    orderBy: {
      fecha_hora_registro: 'asc',
    },
  },
} satisfies Prisma.clase_formacionInclude;

export class ClaseFormacionRepository {
  // ==========================================
  // CAPA DE ACCESO A DATOS (CRUD CLASE FORMACIÓN)
  // ==========================================

  // Inserta una nueva clase de formación
  async crearClase(data: Prisma.clase_formacionUncheckedCreateInput): Promise<clase_formacion> {
    return prisma.clase_formacion.create({ data });
  }

  // Obtiene todas las clases de formación incluyendo sus relaciones clave.
  async obtenerTodasLasClases(): Promise<clase_formacion[]> {
    return prisma.clase_formacion.findMany({
      include: {
        ambiente: true,
        ficha: true,
        usuario: true, // Instructor responsable
      },
    });
  }

  // Busca una clase de formación única por su ID con sus respectivas relaciones.
  async obtenerClasePorId(id_clase: number): Promise<clase_formacion | null> {
    return prisma.clase_formacion.findUnique({
      where: { id_clase },
      include: {
        ambiente: true,
        ficha: true,
        usuario: true,
        evidencia: true,
        novedad_activo: true,
      },
    });
  }

  /**
   * Busca la clase "En Curso" de hoy para un aprendiz.
   *
   * Primero obtiene las fichas matriculadas del usuario y luego la clase
   * activa de cualquiera de ellas. Incluye únicamente su registro de uso
   * abierto, con los activos que ya haya escaneado.
   */
  async obtenerClaseActivaAprendiz(id_usuario: number, fecha: Date) {
    const fichas = await prisma.usuario_ficha.findMany({
      where: { id_usuario },
      select: { id_ficha: true },
    });

    if (fichas.length === 0) {
      return null;
    }

    return prisma.clase_formacion.findFirst({
      where: {
        fecha,
        estado: 'En Curso',
        id_ficha: {
          in: fichas.map((ficha) => ficha.id_ficha),
        },
      },
      include: includeClaseActivaAprendiz(id_usuario),
      orderBy: {
        id_clase: 'asc',
      },
    });
  }

  /**
   * Busca la clase "En Curso" de hoy asignada a un instructor.
   *
   * Incluye la matrícula de aprendices de la ficha y todos los registros de
   * uso de la clase para la supervisión en tiempo real.
   */
  async obtenerClaseActivaInstructor(id_instructor: number, fecha: Date) {
    return prisma.clase_formacion.findFirst({
      where: {
        fecha,
        estado: 'En Curso',
        id_instructor,
      },
      include: includeClaseActivaInstructor,
      orderBy: {
        id_clase: 'asc',
      },
    });
  }

  // Actualiza los datos de una clase existente
  async actualizarClase(id_clase: number, data: Prisma.clase_formacionUncheckedUpdateInput): Promise<clase_formacion> {
    return prisma.clase_formacion.update({
      where: { id_clase },
      data,
    });
  }

  // Elimina una clase de formación del sistema
  async eliminarClase(id_clase: number): Promise<clase_formacion> {
    return prisma.clase_formacion.delete({
      where: { id_clase },
    });
  }
}

export const claseFormacionRepository = new ClaseFormacionRepository();
