// backend/src/repository/registro_uso.repository.ts
import { Prisma } from '@prisma/client';
import { prisma } from '../database/prisma';
import { usuarioPublicoSelect } from '../utils/prisma-selects';

export const TIPOS_NOVEDAD = [
  'Fallo Físico',
  'Fallo Eléctrico',
  'Falta Accesorio',
  'Desgaste',
  'Otro',
] as const;
export const SEVERIDADES_NOVEDAD = ['Baja', 'Media', 'Alta', 'Crítica'] as const;
export const ESTADOS_NOVEDAD = ['Abierta', 'En Revisión', 'Resuelta'] as const;

function normalizarTexto(valor: string): string {
  return valor
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normalizarTipoNovedad(tipo: string): string | null {
  const normalizado = normalizarTexto(tipo);
  const equivalencias: Record<string, string> = {
    funcional: 'Fallo Físico',
    fisico: 'Fallo Físico',
    'fallo fisico': 'Fallo Físico',
    electrico: 'Fallo Eléctrico',
    'fallo electrico': 'Fallo Eléctrico',
    'falta accesorio': 'Falta Accesorio',
    desgaste: 'Desgaste',
    otro: 'Otro',
  };
  return equivalencias[normalizado] ?? null;
}

export function normalizarSeveridad(severidad: string): string | null {
  const normalizado = normalizarTexto(severidad);
  const equivalencias: Record<string, string> = {
    baja: 'Baja',
    media: 'Media',
    alta: 'Alta',
    critica: 'Crítica',
  };
  return equivalencias[normalizado] ?? null;
}

export function normalizarEstadoNovedad(estado: string): string | null {
  const normalizado = normalizarTexto(estado);
  const equivalencias: Record<string, string> = {
    abierta: 'Abierta',
    'en revision': 'En Revisión',
    resuelta: 'Resuelta',
  };
  return equivalencias[normalizado] ?? null;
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
  severidad: string;
  descripcion: string;
}

const novedadListaInclude = {
  activo: {
    include: {
      ambiente: true,
    },
  },
  clase_formacion: {
    include: {
      ambiente: true,
      ficha: true,
    },
  },
  usuario: {
    select: {
      nombres: true,
      apellidos: true,
      documento: true,
    },
  },
} satisfies Prisma.novedad_activoInclude;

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
        await tx.novedad_activo.createMany({
          data: novedades.map((novedad) =>
            this.aDatosNovedad(novedad, data.id_usuario, data.id_clase),
          ),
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
        await tx.novedad_activo.createMany({
          data: novedades.map((novedad) =>
            this.aDatosNovedad(
              novedad,
              registroAbierto.id_usuario,
              registroAbierto.id_clase,
            ),
          ),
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

      const novedadesAbiertas = await tx.novedad_activo.findMany({
        where: {
          id_activo: { in: activos.map((activo) => activo.id_activo) },
          OR: [{ estado: { not: 'Resuelta' } }, { estado: null }],
        },
        select: { id_activo: true },
      });
      const idsEnMantenimiento = [
        ...new Set([
          ...novedades.map((novedad) => novedad.id_activo),
          ...novedadesAbiertas.map((novedad) => novedad.id_activo),
        ]),
      ];
      const idsDisponibles = activos
        .map((activo) => activo.id_activo)
        .filter((id_activo) => !idsEnMantenimiento.includes(id_activo));

      if (idsDisponibles.length > 0) {
        await tx.activo.updateMany({
          where: { id_activo: { in: idsDisponibles } },
          data: { estado_actual: 'disponible' },
        });
      }
      if (idsEnMantenimiento.length > 0) {
        await tx.activo.updateMany({
          where: { id_activo: { in: idsEnMantenimiento } },
          data: { estado_actual: 'en_mantenimiento' },
        });
      }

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
    const registros = await prisma.registro_uso.findMany({
      where: { id_usuario },
      include: registroUsoInclude,
      orderBy: {
        fecha_hora_registro: 'desc',
      },
    });

    const idsClase = [...new Set(registros.map((registro) => registro.id_clase))];
    const novedades = idsClase.length
      ? await prisma.novedad_activo.findMany({
          where: {
            reportado_por: id_usuario,
            id_clase: { in: idsClase },
          },
          include: {
            activo: {
              select: {
                id_activo: true,
                codigo_barras: true,
                tipo: true,
              },
            },
          },
          orderBy: { fecha_reporte: { sort: 'desc', nulls: 'last' } },
        })
      : [];

    return registros.map((registro) => {
      const activosDelRegistro = new Set(
        registro.registro_uso_activo.map((item) => item.id_activo),
      );
      const inicio = registro.fecha_hora_registro.getTime() - 5 * 60 * 1000;
      const fin = (registro.fecha_hora_fin ?? new Date()).getTime() + 5 * 60 * 1000;

      return {
        ...registro,
        novedades_reportadas: novedades
          .filter((novedad) => {
            const fecha = novedad.fecha_reporte?.getTime();
            return (
              novedad.id_clase === registro.id_clase &&
              activosDelRegistro.has(novedad.id_activo) &&
              fecha !== undefined &&
              fecha >= inicio &&
              fecha <= fin
            );
          })
          .map((novedad) => ({
            id_novedad: novedad.id_novedad,
            tipo_novedad: novedad.tipo_novedad,
            severidad: novedad.prioridad,
            descripcion: novedad.descripcion,
            estado_novedad: novedad.estado,
            fecha_reporte: novedad.fecha_reporte,
            activo: novedad.activo,
          })),
      };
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

  async listarNovedades(id_instructor?: number) {
    const novedades = await prisma.novedad_activo.findMany({
      where: id_instructor === undefined
        ? undefined
        : {
            clase_formacion: {
              is: { id_instructor },
            },
          },
      include: novedadListaInclude,
      orderBy: { fecha_reporte: 'desc' },
    });

    return novedades.map((novedad) => ({
      ...novedad,
      severidad: novedad.prioridad,
      estado_novedad: novedad.estado,
      activo: {
        ...novedad.activo,
        descripcion:
          [novedad.activo.marca, novedad.activo.modelo].filter(Boolean).join(' ') ||
          novedad.activo.tipo,
      },
    }));
  }

  async actualizarEstadoNovedad(id_novedad: number, estado_novedad: string) {
    const estado = normalizarEstadoNovedad(estado_novedad);
    if (!estado || !ESTADOS_NOVEDAD.includes(estado as (typeof ESTADOS_NOVEDAD)[number])) {
      return null;
    }

    return prisma.$transaction(async (tx) => {
      const novedad = await tx.novedad_activo.update({
        where: { id_novedad },
        data: {
          estado,
          fecha_resolucion: estado === 'Resuelta' ? new Date() : null,
        },
        include: { activo: true },
      });

      const estadoActivo = novedad.activo.estado_actual.trim().toLowerCase();
      const otrasNovedadesAbiertas =
        estado === 'Resuelta'
          ? await tx.novedad_activo.count({
              where: {
                id_activo: novedad.id_activo,
                id_novedad: { not: id_novedad },
                OR: [{ estado: { not: 'Resuelta' } }, { estado: null }],
              },
            })
          : 0;

      if (
        estado === 'Resuelta' &&
        otrasNovedadesAbiertas === 0 &&
        estadoActivo === 'en_mantenimiento'
      ) {
        await tx.activo.update({
          where: { id_activo: novedad.id_activo },
          data: { estado_actual: 'disponible' },
        });
      } else if (
        estado !== 'Resuelta' &&
        estadoActivo !== 'en_uso' &&
        estadoActivo !== 'dado_de_baja' &&
        estadoActivo !== 'dado_baja' &&
        estadoActivo !== 'dado de baja'
      ) {
        await tx.activo.update({
          where: { id_activo: novedad.id_activo },
          data: { estado_actual: 'en_mantenimiento' },
        });
      }

      return {
        ...novedad,
        severidad: novedad.prioridad,
        estado_novedad: novedad.estado,
      };
    });
  }

  private aDatosNovedad(
    novedad: NovedadPuesto,
    reportado_por: number,
    id_clase: number,
  ): Prisma.novedad_activoCreateManyInput {
    const tipo_novedad = normalizarTipoNovedad(novedad.tipo_novedad);
    const prioridad = normalizarSeveridad(novedad.severidad);

    if (
      !tipo_novedad ||
      !TIPOS_NOVEDAD.includes(tipo_novedad as (typeof TIPOS_NOVEDAD)[number]) ||
      !prioridad ||
      !SEVERIDADES_NOVEDAD.includes(prioridad as (typeof SEVERIDADES_NOVEDAD)[number])
    ) {
      throw new Error('El tipo o la severidad de la novedad no son válidos.');
    }

    return {
      id_activo: novedad.id_activo,
      reportado_por,
      rol_reportante: 'Aprendiz',
      id_clase,
      tipo_novedad,
      prioridad,
      descripcion: novedad.descripcion,
    };
  }
}

export const registroUsoRepository = new RegistroUsoRepository();
