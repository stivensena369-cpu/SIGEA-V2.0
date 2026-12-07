// backend/src/repository/importacion.repository.ts
import { Prisma } from '@prisma/client';
import type { ficha } from '@prisma/client';
import { prisma } from '../database/prisma';

/** Tipos de importación masiva soportados por el endpoint. */
export type TipoImportacionMasiva = 'activos' | 'aprendices' | 'programacion';

/** Resultado por lote de registros procesados en una transacción. */
export interface DetalleImportacion {
  fila: number;
  ok: boolean;
  identificador?: string;
  mensaje?: string;
}

export interface ResultadoImportacion {
  procesados: number;
  omitidos: number;
  detalles: DetalleImportacion[];
}

/** Datos ya cifrados que se persisten al registrar un instructor. */
export interface NuevoInstructor {
  documento: string;
  nombres: string;
  apellidos: string;
  email: string;
  password_hash: string;
}

/** Instructor expuesto por la API, sin el hash de la contraseña. */
export interface InstructorListado {
  id_usuario: number;
  documento: string;
  nombres: string;
  apellidos: string;
  email: string;
  rol: string;
  activo: boolean;
  fecha_registro: Date;
}

export class ImportacionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportacionValidationError';
  }
}

const CAMPOS_INSTRUCTOR = {
  id_usuario: true,
  documento: true,
  nombres: true,
  apellidos: true,
  email: true,
  rol: true,
  activo: true,
  fecha_registro: true,
} as const;

// Devuelve el primer valor no vacío encontrando el registro por una de las claves indicadas.
function valorCampo(registro: Record<string, any> | undefined, claves: string[]): string {
  if (!registro) return '';

  for (const clave of claves) {
    const valor = registro[clave];
    if (valor === null || valor === undefined) continue;

    const texto = limpiarSufijoEjemplo(String(valor));
    if (texto !== '') return texto;
  }

  return '';
}

function normalizarTexto(valor?: string | null): string {
  return limpiarSufijoEjemplo(valor ?? '');
}

function limpiarSufijoEjemplo(valor: string): string {
  return valor
    .replace(/\s*\((?:ejemplo|dato de ejemplo)\)\s*$/i, '')
    .trim();
}

function normalizarTipo(valor?: string | null): string {
  const tipo = (valor ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return tipo;
}

// Convierte las descripciones del inventario SENA a los tipos usados por SIGEA.
function tipoDesdeDescripcion(descripcion?: string | null): string {
  const valor = normalizarTipo(descripcion).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (valor.includes('cpu integrada con monitor')) return 'all_in_one';
  if (/\bcpu\b/.test(valor) || valor.includes('torre')) return 'torre';
  if (valor.includes('teclado')) return 'teclado';
  if (valor.includes('mouse') || valor.includes('raton')) return 'mouse';
  if (valor.includes('monitor')) return 'monitor';
  if (valor.includes('silla')) return 'silla';
  if (valor.includes('mueble')) return 'mueble';
  if (valor.includes('televisor')) return 'televisor';
  if (valor.includes('tablero')) return 'tablero';
  return '';
}

function tipoDesdeCampos(descripcion: string, tipo: string): string {
  const desdeDescripcion = tipoDesdeDescripcion(descripcion);
  if (desdeDescripcion) return desdeDescripcion;

  const valor = normalizarTipo(tipo).replace(/\s+/g, '_');
  if (valor === 'cpu') return 'torre';
  if (valor === 'raton') return 'mouse';
  return valor;
}

function atributo(atributos: string, clave: string): string {
  const coincidencia = atributos.match(
    new RegExp(`(?:^|[;,])\\s*${clave}\\s*:\\s*([^;,]+)`, 'i'),
  );
  return coincidencia ? limpiarSufijoEjemplo(coincidencia[1]) : '';
}

function ambienteDesdeAtributos(atributos: string): string {
  const coincidencia = atributos.match(
    /\bAMBIENTE\s*[:#-]?\s*([A-Z0-9][A-Z0-9_-]*)/i,
  );
  return coincidencia?.[1] ?? '';
}

export class ImportacionRepository {
  // ==========================================
  // CAPA DE ACCESO A DATOS (IMPORTACION MASIVA)
  // ==========================================

  /**
   * Ejecuta la lógica de importación según el tipo dentro de una transacción.
   *
   * Recibe el cliente de transacción de Prisma para garantizar que todos los
   * upserts/insertas del proceso se ejecuten de forma atómica.
   */
  async ejecutarImportacion(
    tx: Prisma.TransactionClient,
    tipo: TipoImportacionMasiva,
    registros: Record<string, any>[],
  ): Promise<ResultadoImportacion> {
    switch (tipo) {
      case 'activos':
        return this.importarActivos(tx, registros);
      case 'aprendices':
        return this.importarAprendices(tx, registros);
      case 'programacion':
        return this.importarProgramacion(tx, registros);
      default:
        throw new Error('Tipo de importacion no soportado');
    }
  }

  // ==========================================
  // IMPORTACION DE ACTIVOS (UPSERT POR CODIGO DE BARRAS)
  // ==========================================

  private async importarActivos(
    tx: Prisma.TransactionClient,
    registros: Record<string, any>[],
  ): Promise<ResultadoImportacion> {
    const detalles: DetalleImportacion[] = [];
    let procesados = 0;
    let omitidos = 0;

    for (let indice = 0; indice < registros.length; indice++) {
      const registro = registros[indice];
      const fila = indice + 1;

      const codigoBarras = valorCampo(registro, [
        'codigo_barras',
        'Placa',
        'placa',
        'codigo',
      ]);
      const descripcion = valorCampo(registro, [
        'Desc.',
        'desc',
        'Descripción Actual',
        'descripcion',
      ]);
      const atributos = valorCampo(registro, ['Atributos', 'atributos']);
      const tipo = tipoDesdeCampos(
        descripcion,
        valorCampo(registro, ['tipo', 'Tipo', 'componente', 'categoria']),
      );
      const marca =
        valorCampo(registro, ['marca', 'Marca', 'fabricante', 'Fabricante']) ||
        atributo(atributos, 'MARCA');
      const modelo =
        valorCampo(registro, ['modelo', 'Modelo', 'modelo']) ||
        atributo(atributos, 'MODELO');
      const serial =
        valorCampo(registro, ['serial', 'Serial', 'SN', 'sn']) ||
        atributo(atributos, 'SERIAL') ||
        null;
      const ambienteCodigo =
        valorCampo(registro, [
          'ambiente',
          'codigo_ambiente',
          'ambiente_codigo',
          'Ambiente',
        ]) ||
        ambienteDesdeAtributos(atributos) ||
        '412';

      if (!codigoBarras) {
        omitidos += 1;
        detalles.push({ fila, ok: false, mensaje: `Fila ${fila}: Falta el codigo de barras (Placa)` });
        continue;
      }

      if (!tipo) {
        omitidos += 1;
        detalles.push({ fila, ok: false, identificador: codigoBarras, mensaje: `Fila ${fila}: Falta el tipo de activo` });
        continue;
      }

      const data = {
        codigo_barras: codigoBarras,
        tipo,
        marca: marca || null,
        modelo: modelo || null,
        serial,
        estado_actual: 'disponible',
        id_ambiente_actual: await this.obtenerOCrearAmbienteId(
          tx,
          ambienteCodigo,
        ),
      };

      // Upsert por codigo_barras (columna unica de PostgreSQL).
      const activoActualizado = await tx.activo.upsert({
        where: { codigo_barras: codigoBarras },
        create: data,
        update: data,
      });

      procesados += 1;
      detalles.push({ fila, ok: true, identificador: activoActualizado.codigo_barras });
    }

    return { procesados, omitidos, detalles };
  }

  // ==========================================
  // IMPORTACION DE APRENDICES (USUARIO + USUARIO_FICHA)
  // ==========================================

  private async importarAprendices(
    tx: Prisma.TransactionClient,
    registros: Record<string, any>[],
  ): Promise<ResultadoImportacion> {
    const detalles: DetalleImportacion[] = [];
    let procesados = 0;
    let omitidos = 0;

    for (let indice = 0; indice < registros.length; indice++) {
      const registro = registros[indice];
      const fila = indice + 1;

      const estado = normalizarTexto(valorCampo(registro, ['estado', 'Estado', 'estado_actual', 'situacion', 'Situacion']));
      const enFormacion = !estado || estado.toUpperCase() === 'EN FORMACION';

      if (!enFormacion) {
        omitidos += 1;
        detalles.push({
          fila,
          ok: false,
          identificador: valorCampo(registro, ['ficha', 'Ficha', 'codigo_ficha', 'Codigo Ficha']),
          mensaje: `Fila ${fila}: Se omitio la fila por estado "${estado}"`,
        });
        continue;
      }

      const fichaCodigo = valorCampo(registro, ['ficha', 'Ficha', 'codigo_ficha', 'Codigo Ficha']);
      const programa = this.extraerPrograma(registro);
      const programaId = await this.obtenerOCrearPrograma(
        tx,
        programa.nombre,
        programa.codigo,
        programa.duracionHoras,
      );
      const ficha = fichaCodigo
        ? await this.obtenerOFicha(
            tx,
            fichaCodigo,
            valorCampo(registro, ['jornada', 'Jornada', 'jornada']),
            programaId,
          )
        : null;

      if (!ficha) {
        omitidos += 1;
        detalles.push({ fila, ok: false, identificador: fichaCodigo, mensaje: `Fila ${fila}: La ficha con codigo ${fichaCodigo} no existe` });
        continue;
      }

      const documento = valorCampo(registro, ['documento', 'Documento', 'documento_aprendiz', 'Documento Aprendiz', 'cedula', 'Cedula']);
      if (!documento) {
        omitidos += 1;
        detalles.push({
          fila,
          ok: false,
          mensaje: `Fila ${fila}: Falta el número de documento del aprendiz.`,
        });
        continue;
      }

      const nombres = normalizarTexto(valorCampo(registro, ['nombres', 'Nombres', 'nombre', 'Nombre']));
      const apellidos = normalizarTexto(valorCampo(registro, ['apellidos', 'Apellidos', 'apellido', 'Apellido']));
      const email = normalizarTexto(valorCampo(registro, ['email', 'Email', 'correo', 'Correo'])).toLowerCase() || `${documento}@sigea.edu.co`;
      const passwordHash = await Bun.password.hash(documento, { algorithm: 'bcrypt' });

      // El email debe ser unico: si colisiona con otro usuario se genera uno nuevo con el documento.
      const emailFinal = await this.obtenerEmailDisponible(tx, documento, email);

      const usuarioActualizado = await tx.usuario.upsert({
        where: { documento },
        create: {
          documento,
          nombres,
          apellidos,
          email: emailFinal,
          password_hash: passwordHash,
          rol: 'aprendiz',
          activo: true,
        },
        update: {
          nombres,
          apellidos,
          email: emailFinal,
          password_hash: passwordHash,
          rol: 'aprendiz',
          activo: true,
        },
      });

      await tx.usuario_ficha.upsert({
        where: { id_usuario_id_ficha: { id_usuario: usuarioActualizado.id_usuario, id_ficha: ficha.id_ficha } },
        create: {
          id_usuario: usuarioActualizado.id_usuario,
          id_ficha: ficha.id_ficha,
          codigo: fichaCodigo,
        },
        update: {
          codigo: fichaCodigo,
        },
      });

      procesados += 1;
      detalles.push({ fila, ok: true, identificador: fichaCodigo });
    }

    return { procesados, omitidos, detalles };
  }

  // ==========================================
  // IMPORTACION DE PROGRAMACION (CLASE DE FORMACION)
  // ==========================================

  private async importarProgramacion(
    tx: Prisma.TransactionClient,
    registros: Record<string, any>[],
  ): Promise<ResultadoImportacion> {
    const detalles: DetalleImportacion[] = [];
    let procesados = 0;

    for (let indice = 0; indice < registros.length; indice++) {
      const registro = registros[indice];
      const fila = indice + 1;

      const trimestre = valorCampo(registro, ['trimestre', 'Trimestre']);
      const fichaCodigo = valorCampo(registro, ['ficha', 'Ficha', 'codigo_ficha', 'Codigo Ficha']);
      const instructorDocumento = valorCampo(
        registro,
        ['documento_instructor', 'instructor_documento', 'instructor', 'documentoInstructor', 'Documento Instructor'],
      );
      const ambienteCodigo = valorCampo(
        registro,
        ['ambiente', 'codigo_ambiente', 'ambiente_codigo', 'Ambiente'],
      );
      const competencia = valorCampo(
        registro,
        ['competencia', 'Competencia', 'competencia_descripcion'],
      );

      if (!fichaCodigo || !instructorDocumento || !ambienteCodigo) {
        throw new ImportacionValidationError(
          `Fila ${fila}: Completa los campos ficha, documento_instructor y ambiente.`,
        );
      }

      // Verificar que la ficha exista en PostgreSQL
      const ficha = await tx.ficha.findUnique({ where: { codigo: fichaCodigo } });
      if (!ficha) {
        throw new ImportacionValidationError(
          `Fila ${fila}: La ficha ${fichaCodigo} no existe. Impórtala primero en el Paso 2.`,
        );
      }

      // Verificar que el instructor exista en usuario con rol instructor
      const instructor = await tx.usuario.findUnique({
        where: { documento: instructorDocumento },
        select: { id_usuario: true, rol: true },
      });
      if (!instructor) {
        throw new ImportacionValidationError(
          `Fila ${fila}: El instructor con documento ${instructorDocumento} no existe. Regístralo primero en la pestaña Instructores.`,
        );
      }
      if (instructor.rol !== 'instructor') {
        throw new ImportacionValidationError(
          `Fila ${fila}: El documento ${instructorDocumento} no corresponde a una cuenta de instructor.`,
        );
      }

      const ambiente = await this.obtenerOCrearAmbiente(tx, ambienteCodigo);

      // Determinar el estado: 'En Curso' si es la clase de hoy, sino 'Programada'
      const fecha = new Date(valorCampo(registro, ['fecha', 'fecha_clase', 'Fecha']));
      const horaInicio = valorCampo(registro, ['hora_inicio', 'horaInicio', 'Hora Inicio']);
      const horaFin = valorCampo(registro, ['hora_fin', 'horaFin', 'Hora Fin']);

      if (Number.isNaN(fecha.getTime())) {
        throw new ImportacionValidationError(
          `Fila ${fila}: La fecha no es válida. Usa el formato YYYY-MM-DD.`,
        );
      }

      const inicioNormalizado = this.normalizarHora(horaInicio);
      const finNormalizado = this.normalizarHora(horaFin);
      if (!inicioNormalizado || !finNormalizado) {
        throw new ImportacionValidationError(
          `Fila ${fila}: Las horas deben tener el formato HH:mm válido (por ejemplo, 08:00).`,
        );
      }

      const estado = this.esClaseDeHoy(fecha) ? 'En Curso' : 'Programada';
      if (trimestre.length > 20) {
        throw new ImportacionValidationError(
          `Fila ${fila}: El trimestre no puede superar los 20 caracteres.`,
        );
      }
      const fechaISO = fecha.toISOString().slice(0, 10);

      // Crear o actualizar la clase_formacion conectando todos los elementos
      // Usamos un enfoque: intentar crear, si ya existe actualizar
      const claseExistente = await tx.clase_formacion.findFirst({
        where: {
          id_ficha: ficha.id_ficha,
          id_instructor: instructor.id_usuario,
          fecha: fecha,
        },
      });

      if (claseExistente) {
        await tx.$executeRaw`
          UPDATE clase_formacion
          SET fecha = ${fechaISO}::date,
              hora_inicio = ${inicioNormalizado}::time,
              hora_fin = ${finNormalizado}::time,
              trimestre = ${trimestre || null},
              competencia = ${competencia || null},
              estado = ${estado},
              id_ambiente = ${ambiente.id_ambiente}
          WHERE id_clase = ${claseExistente.id_clase}
        `;
      } else {
        await tx.$executeRaw`
          INSERT INTO clase_formacion (
            fecha, hora_inicio, hora_fin, trimestre, competencia, estado,
            generada_automaticamente, id_instructor, id_ficha, id_ambiente
          )
          VALUES (
            ${fechaISO}::date,
            ${inicioNormalizado}::time,
            ${finNormalizado}::time,
            ${trimestre || null},
            ${competencia || null},
            ${estado},
            false,
            ${instructor.id_usuario},
            ${ficha.id_ficha},
            ${ambiente.id_ambiente}
          )
        `;
      }

      // Vincular al instructor con la ficha en usuario_ficha si aún no está asociado
      await tx.usuario_ficha.upsert({
        where: { id_usuario_id_ficha: { id_usuario: instructor.id_usuario, id_ficha: ficha.id_ficha } },
        create: {
          id_usuario: instructor.id_usuario,
          id_ficha: ficha.id_ficha,
          codigo: fichaCodigo,
        },
        update: {
          codigo: fichaCodigo,
        },
      });

      procesados += 1;
      detalles.push({
        fila,
        ok: true,
        identificador: fichaCodigo,
        mensaje: [
          trimestre ? `Trimestre ${trimestre}` : '',
          competencia ? `Competencia: ${competencia}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      });
    }

    return { procesados, omitidos: 0, detalles };
  }

  // ==========================================
  // REGISTRO Y CONSULTA DE INSTRUCTORES
  // ==========================================

  /** Crea un instructor activo sin devolver nunca el hash de la contraseña. */
  async crearInstructor(datos: NuevoInstructor): Promise<InstructorListado> {
    return prisma.usuario.create({
      data: {
        documento: datos.documento,
        nombres: datos.nombres,
        apellidos: datos.apellidos,
        email: datos.email,
        password_hash: datos.password_hash,
        rol: 'instructor',
        activo: true,
      },
      select: CAMPOS_INSTRUCTOR,
    });
  }

  /** Lista los instructores registrados, excluyendo el hash de la contraseña. */
  async listarInstructores(): Promise<InstructorListado[]> {
    return prisma.usuario.findMany({
      where: { rol: 'instructor' },
      orderBy: { fecha_registro: 'desc' },
      select: CAMPOS_INSTRUCTOR,
    });
  }

  // ==========================================
  // METODOS DE APOYO (CLIENTE DE TRANSACCION)
  // ==========================================

  private async obtenerOCrearAmbienteId(
    tx: Prisma.TransactionClient,
    codigo: string,
  ): Promise<number> {
    const ambiente = await this.obtenerOCrearAmbiente(tx, codigo);
    return ambiente.id_ambiente;
  }

  private async obtenerOCrearAmbiente(
    tx: Prisma.TransactionClient,
    codigo: string,
  ): Promise<{ id_ambiente: number }> {
    const codigoLimpio = normalizarTexto(codigo);
    if (!codigoLimpio || codigoLimpio.length > 30) {
      throw new ImportacionValidationError(
        'El código de ambiente es obligatorio y no puede superar 30 caracteres.',
      );
    }

    const existente = await tx.ambiente.findUnique({
      where: { codigo: codigoLimpio },
      select: { id_ambiente: true },
    });
    if (existente) return existente;

    const sede = await tx.sede.findFirst({
      orderBy: { id_sede: 'asc' },
      select: { id_sede: true },
    });
    if (!sede) {
      throw new ImportacionValidationError(
        `No hay una sede registrada para crear el ambiente ${codigoLimpio}. Registra primero una sede.`,
      );
    }

    return tx.ambiente.create({
      data: {
        codigo: codigoLimpio,
        nombre: `Ambiente ${codigoLimpio}`,
        tipo: 'Laboratorio',
        capacidad: 30,
        tiene_torre: false,
        id_sede: sede.id_sede,
      },
      select: { id_ambiente: true },
    });
  }

  private normalizarHora(valor: string): string | null {
    const coincidencia = valor.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
    if (!coincidencia) return null;
    return `${coincidencia[1].padStart(2, '0')}:${coincidencia[2]}`;
  }

  /**
   * Extrae el programa de formación desde el payload de aprendices.
   * Acepta un nombre simple o un objeto { nombre, codigo, duracion_horas }.
   */
  private extraerPrograma(registro: Record<string, any>): {
    nombre: string;
    codigo: string;
    duracionHoras: number;
  } {
    const valor = registro.programa ?? registro.Programa ?? registro.nombre_programa;
    let nombre = '';
    let codigo = valorCampo(registro, ['programa_codigo', 'codigo_programa', 'Codigo Programa']);
    let duracionHoras = 0;

    if (typeof valor === 'string') {
      nombre = valor.trim();
    } else if (valor && typeof valor === 'object') {
      nombre = String(valor.nombre ?? valor.name ?? '').trim();
      codigo = codigo || String(valor.codigo ?? valor.code ?? '').trim();
      duracionHoras = Number(valor.duracion_horas ?? valor.duracionHoras ?? 0) || 0;
    }

    if (!nombre) {
      nombre = valorCampo(registro, ['nombre_programa', 'programa_formacion', 'Programa de Formacion']);
    }

    return { nombre, codigo, duracionHoras };
  }

  /**
   * Hace upsert del programa de formación recibido y devuelve su id.
   * Si ya existe un programa con el mismo nombre se reutiliza para no duplicarlo.
   */
  private async obtenerOCrearPrograma(
    tx: Prisma.TransactionClient,
    nombre: string,
    codigo: string,
    duracionHoras: number,
  ): Promise<number | null> {
    const nombreLimpio = normalizarTexto(nombre);
    const codigoLimpio = normalizarTexto(codigo);

    if (!nombreLimpio && !codigoLimpio) return null;

    if (nombreLimpio) {
      const existente = await tx.programa_formacion.findFirst({
        where: { nombre: { equals: nombreLimpio, mode: 'insensitive' } },
        select: { id_programa: true },
      });

      if (existente) return existente.id_programa;
    }

    const codigoFinal = (codigoLimpio || this.generarCodigoPrograma(nombreLimpio)).slice(0, 50);
    const duracion =
      Number.isFinite(duracionHoras) && duracionHoras > 0 ? Math.round(duracionHoras) : 2200;

    const programa = await tx.programa_formacion.upsert({
      where: { codigo: codigoFinal },
      create: {
        codigo: codigoFinal,
        nombre: nombreLimpio || codigoFinal,
        duracion_horas: duracion,
      },
      update: nombreLimpio ? { nombre: nombreLimpio } : {},
      select: { id_programa: true },
    });

    return programa.id_programa;
  }

  private generarCodigoPrograma(nombre: string): string {
    const base = nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);

    return base || 'PROGRAMA-SIN-CODIGO';
  }

  private async obtenerOFicha(
    tx: Prisma.TransactionClient,
    codigo: string,
    jornada?: string,
    programaId?: number | null,
  ): Promise<ficha | null> {
    const fichaExistente = await tx.ficha.findUnique({
      where: { codigo },
    });

    if (fichaExistente) {
      if (programaId && fichaExistente.id_programa !== programaId) {
        return tx.ficha.update({
          where: { codigo },
          data: { id_programa: programaId },
        });
      }

      return fichaExistente;
    }

    const primeraCoordinacion = await tx.coordinacion.findFirst({
      orderBy: { id_coordinacion: 'asc' },
    });
    const programaDestino =
      programaId ??
      (
        await tx.programa_formacion.findFirst({
          orderBy: { id_programa: 'asc' },
          select: { id_programa: true },
        })
      )?.id_programa;

    if (!primeraCoordinacion || !programaDestino) {
      return null;
    }

    // Upsert de la ficha: si no existe se asocia a la coordinacion base y al programa indicado.
    const fichaCreada = await tx.ficha.upsert({
      where: { codigo },
      create: {
        codigo,
        jornada: jornada || 'Nocturna',
        id_programa: programaDestino,
        id_coordinacion: primeraCoordinacion.id_coordinacion,
      },
      update: {
        jornada: jornada || 'Nocturna',
        id_programa: programaDestino,
      },
    });

    return fichaCreada;
  }

  private async obtenerEmailDisponible(
    tx: Prisma.TransactionClient,
    documento: string,
    email: string,
  ): Promise<string> {
    const emailNormalizado = email.trim().toLowerCase();
    const emailGenerado = `${documento}@sigea.edu.co`;

    if (!emailNormalizado || emailNormalizado === emailGenerado) {
      return emailNormalizado;
    }

    const duplicado = await tx.usuario.findUnique({
      where: { email: emailNormalizado },
      select: { documento: true },
    });

    // Si el email ya pertenece a otro usuario, se genera uno con el documento.
    if (duplicado && duplicado.documento !== documento) {
      return emailGenerado;
    }

    return emailNormalizado;
  }

  private esClaseDeHoy(fecha: Date): boolean {
    const hoy = new Date();
    const inicioHoy = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate()));
    const inicioFecha = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()));

    return inicioFecha.getTime() === inicioHoy.getTime();
  }
}

// Exportamos la herramienta lista para ser usada por el Service.
export const importacionRepository = new ImportacionRepository();
