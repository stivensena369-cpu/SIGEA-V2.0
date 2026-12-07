// backend/src/repository/registro_uso.repository.ts
import { Prisma } from '@prisma/client';
import { prisma } from '../database/prisma';
import { usuarioPublicoSelect } from '../utils/prisma-selects';

// Valid types for novedad_activo CHECK constraint (must match pg constraints)
export const TIPOS_NOVEDAD = ['Funcional', 'Físico', 'Eléctrico', 'Otro'];

// Valid states for novedad_activo
export const ESTADOS_NOVEDAD = ['Abierta', 'Con novedad', 'Resuelta'];

/** Validates that a tipo_novedad value is allowed */
function validarTipoNovedad(tipo: string): boolean {
  return TIPOS_NOVEDAD.includes(tipo);
}

/** Validates that an estado_novedad value is allowed */
function validarEstadoNovedad(estado: string): boolean {
  return ESTADOS_NOVEDAD.includes(estado);
}

// Relaciones comunes para devolver un registro de uso completo y seguro.
const registroUsoInclude = {
  usuario: {
    select: usuarioPublicoSelect,
  },
  clase_formacion: {
    include: {
      ambiente: true,
      ficha: {
        include: {
          programa_formacion: true,
        },
      },
      usuario: {
        select: usuarioPublicoSelect,
      },
    },
  },
  registro_uso_activo: {
    include: {
      activo: true,
    },
  },
} satisfies Prisma.registro_usoInclude;

type RegistroUsoConRelaciones = Prisma.registro_usoGetPayload<{
  include: typeof registroUsoInclude;
}>;

export interface ActivoParaRegistro {
  id_activo: number;
  codigo_barras: string;
  tipo: string;
  estado_actual: string;
  fecha_baja: Date | null;
}

export interface NovedadPuesto {
  id_activo: number;
  tipo_novedad: string;
  descripcion: string;
}

export interface CrearRegistroUsoData {
  id_usuario: number;
  id_clase: number;
  id_ambiente: number;
  activos: Array<{ id_activo: number }>;
  novedadesIniciales?: NovedadPuesto[];
}

export interface FinalizarRegistroUsoData {
  novedadesFinales?: NovedadPuesto[];
}

export class RegistroUsoRepository {
  /**
   * Busca activos por sus códigos de barras ya normalizados.
   * Solo trae los campos necesarios para validar estado, baja y tipo.
   */
  async obtenerActivosPorCodigos(codigos: string[]): Promise<ActivoParaRegistro[]> {
    return prisma.activo.findMany({
      where: {
        codigo_barras: {
          in: codigos,
        },
      },
      select: {
        id_activo: true,
        codigo_barras: true,
        tipo: true,
        estado_actual: true,
        fecha_baja: true,
      },
    });
  }

  /**
   * Detecta activos vinculados a cualquier registro de uso todavía abierto.
   * Es la validación que evita que un mismo equipo esté en dos puestos.
   */
  async obtenerActivosConRegistroAbierto(idsActivo: number[]) {
    return prisma.registro_uso_activo.findMany({
      where: {
        id_activo: {
          in: idsActivo,
        },
        registro_uso: {
          is: {
            fecha_hora_fin: null,
          },
        },
      },
      select: {
        id_activo: true,
        activo: {
          select: {
            codigo_barras: true,
          },
        },
        registro_uso: {
          select: {
            id_registro: true,
            id_usuario: true,
          },
        },
      },
    });
  }

  /**
   * Obtiene el registro de uso abierto de un aprendiz.
   * Se usa para impedir puestos simultáneos y para el cierre de entrega.
   */
  async obtenerRegistroAbiertoPorUsuario(
    id_usuario: number,
  ): Promise<RegistroUsoConRelaciones | null> {
    return prisma.registro_uso.findFirst({
      where: {
        id_usuario,
        fecha_hora_fin: null,
      },
      include: registroUsoInclude,
      orderBy: {
        fecha_hora_registro: 'desc',
      },
    });
  }

  /**
   * Ejecuta el registro atómico de un puesto de trabajo.
   *
   * La transacción garantiza que no exista un registro_uso sin sus activos,
   * sin la auditoría o con los equipos en un estado inconsistente.
   */
  async crearRegistroUso(
    data: CrearRegistroUsoData,
  ): Promise<RegistroUsoConRelaciones> {
    const novedades = data.novedadesIniciales ?? [];
    const idsConNovedad = new Set(novedades.map((novedad) => novedad.id_activo));

    return prisma.$transaction(async (tx) => {
      const registro = await tx.registro_uso.create({
        data: {
          id_usuario: data.id_usuario,
          id_clase: data.id_clase,
          fecha_hora_registro: new Date(),
        },
      });

      await tx.registro_uso_activo.createMany({
        data: data.activos.map((activo) => ({
          id_registro: registro.id_registro,
          id_activo: activo.id_activo,
          estado_inicial: idsConNovedad.has(activo.id_activo)
            ? 'Con novedad'
            : 'Operativo',
          estado_final: 'En uso',
        })),
      });

      // Ubicación física dinámica: los equipos quedan en el ambiente de la clase.
      await tx.activo.updateMany({
        where: {
          id_activo: {
            in: data.activos.map((activo) => activo.id_activo),
          },
        },
        data: {
          estado_actual: 'en_uso',
          id_ambiente_actual: data.id_ambiente,
        },
      });

      // Reporte de estado inicial: novedad declarada por el aprendiz al abrir.
      if (novedades.length > 0) {
        // Validar tipos de novedad antes de crear registros
        const tiposInvalidos = novedades.filter(
          (n) => !validarTipoNovedad(n.tipo_novedad)
        );
        if (tiposInvalidos.length > 0) {
          throw new Error(
            `Tipo de novedad inválido: ${tiposInvalidos[0].tipo_novedad}. Use uno de: ${TIPOS_NOVEDAD.join(', ')}`
          );
        }

        await tx.novedad_activo.createMany({
          data: novedades.map((novedad) => ({
            id_activo: novedad.id_activo,
            reportado_por: data.id_usuario,
            rol_reportante: 'Aprendiz',
            id_clase: data.id_clase,
            tipo_novedad: novedad.tipo_novedad,
            descripcion: novedad.descripcion,
          })),
        });

        await tx.reporte.createMany({
          data: novedades.map((novedad) => ({
            id_registro: registro.id_registro,
            id_activo: novedad.id_activo,
            tipo: 'Novedad inicial',
            descripcion: novedad.descripcion,
          })),
        });
      }

      await tx.auditoria.create({
        data: {
          accion: 'INICIO_USO_PUESTO',
          tabla_afectada: 'registro_uso',
          registro_afectado: registro.id_registro,
          id_registro: registro.id_registro,
        },
      });

      return tx.registro_uso.findUniqueOrThrow({
        where: {
          id_registro: registro.id_registro,
        },
        include: registroUsoInclude,
      });
    });
  }

  /**
   * Cierra un registro de uso de forma atómica.
   *
   * Devuelve null si el registro ya estaba cerrado, lo que permite al service
   * responder un 409 sin duplicar auditorías ni cambios de estado.
   */
  async finalizarRegistroUso(
    id_registro: number,
    data: FinalizarRegistroUsoData = {},
  ): Promise<RegistroUsoConRelaciones | null> {
    const novedades = data.novedadesFinales ?? [];

    return prisma.$transaction(async (tx) => {
      const registroAbierto = await tx.registro_uso.findFirst({
        where: {
          id_registro,
          fecha_hora_fin: null,
        },
        select: {
          id_registro: true,
          id_usuario: true,
          id_clase: true,
        },
      });

      if (!registroAbierto) {
        return null;
      }

      const activos = await tx.registro_uso_activo.findMany({
        where: { id_registro },
        select: { id_activo: true },
      });

      await tx.registro_uso.update({
        where: { id_registro },
        data: {
          fecha_hora_fin: new Date(),
        },
      });

      // Todos los equipos se entregan operativos salvo los que tengan novedad.
      await tx.registro_uso_activo.updateMany({
        where: { id_registro },
        data: {
          estado_final: 'Operativo',
        },
      });

      for (const novedad of novedades) {
        await tx.registro_uso_activo.update({
          where: {
            id_registro_id_activo: {
              id_registro,
              id_activo: novedad.id_activo,
            },
          },
          data: {
            estado_final: 'Con novedad',
          },
        });
      }

      if (novedades.length > 0) {
        // Validar tipos de novedad antes de crear registros
        const tiposInvalidos = novedades.filter(
          (n) => !validarTipoNovedad(n.tipo_novedad)
        );
        if (tiposInvalidos.length > 0) {
          throw new Error(
            `Tipo de novedad inválido: ${tiposInvalidos[0].tipo_novedad}. Use uno de: ${TIPOS_NOVEDAD.join(', ')}`
          );
        }

        await tx.novedad_activo.createMany({
          data: novedades.map((novedad) => ({
            id_activo: novedad.id_activo,
            reportado_por: registroAbierto.id_usuario,
            rol_reportante: 'Aprendiz',
            id_clase: registroAbierto.id_clase,
            tipo_novedad: novedad.tipo_novedad,
            descripcion: novedad.descripcion,
          })),
        });

        await tx.reporte.createMany({
          data: novedades.map((novedad) => ({
            id_registro,
            id_activo: novedad.id_activo,
            tipo: 'Novedad final',
            descripcion: novedad.descripcion,
          })),
        });
      }

      await tx.activo.updateMany({
        where: {
          id_activo: {
            in: activos.map((activo) => activo.id_activo),
          },
        },
        data: {
          estado_actual: 'disponible',
        },
      });

      await tx.auditoria.create({
        data: {
          accion: 'CIERRE_USO_PUESTO',
          tabla_afectada: 'registro_uso',
          registro_afectado: id_registro,
          id_registro,
        },
      });

      return tx.registro_uso.findUniqueOrThrow({
        where: { id_registro },
        include: registroUsoInclude,
      });
    });
  }

  /**
   * Historial del aprendiz: únicamente sus propios registros.
   */
  async obtenerHistorialAprendiz(id_usuario: number) {
    return prisma.registro_uso.findMany({
      where: { id_usuario },
      include: registroUsoInclude,
      orderBy: {
        fecha_hora_registro: 'desc',
      },
    });
  }

  /**
   * Historial del instructor: registros de las clases que ha impartido.
   */
  async obtenerHistorialInstructor(id_instructor: number) {
    return prisma.registro_uso.findMany({
      where: {
        clase_formacion: {
          is: {
            id_instructor,
          },
        },
      },
      include: registroUsoInclude,
      orderBy: {
        fecha_hora_registro: 'desc',
      },
    });
  }

  /**
   * Historial global para administradores, del más reciente al más antiguo.
   */
  async obtenerHistorialGlobal() {
    return prisma.registro_uso.findMany({
      include: registroUsoInclude,
      orderBy: {
        fecha_hora_registro: 'desc',
      },
    });
  }
}

export const registroUsoRepository = new RegistroUsoRepository();
