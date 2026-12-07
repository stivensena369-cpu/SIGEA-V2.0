// backend/src/service/registro_uso.service.ts
import { AppError } from '../middlewares/errorHandler';
import { claseFormacionRepository } from '../repository/clase_formacion.repository';
import {
  ActivoParaRegistro,
  ESTADOS_NOVEDAD,
  NovedadPuesto,
  normalizarSeveridad,
  normalizarEstadoNovedad,
  normalizarTipoNovedad,
  registroUsoRepository,
} from '../repository/registro_uso.repository';
import { obtenerFechaHoyBogota } from '../utils/fecha';

interface ReportePuesto {
  estado?: unknown;
  novedades?: unknown;
}

export class RegistroUsoService {
  /**
   * Registra atómicamente el puesto de trabajo de un aprendiz.
   *
   * Validaciones de negocio:
   * 1. Debe existir una clase "En Curso" hoy para alguna de sus fichas.
   * 2. El aprendiz no puede tener otro registro abierto en esa clase.
   * 3. Todos los códigos deben existir, estar vigentes y disponibles.
   * 4. Ningún activo puede pertenecer a otro registro abierto.
   * 5. El puesto debe tener exactamente monitor, teclado y mouse; la torre
   *    solo se exige (o se rechaza) según el ambiente de la clase.
   */
  async registrarPuesto(
    id_usuario: number,
    codigos_barras: unknown,
    observaciones?: unknown,
    reporteInicial?: unknown,
  ) {
    const codigos = this.normalizarCodigos(codigos_barras);
    this.validarObservaciones(observaciones);

    const fechaHoy = obtenerFechaHoyBogota();
    const clase = await claseFormacionRepository.obtenerClaseActivaAprendiz(
      id_usuario,
      fechaHoy,
    );

    // Sin clase activa no es posible asociar el puesto a una sesión formativa.
    if (!clase) {
      throw new AppError(
        'No tienes ninguna clase de formación activa en este momento',
        400,
      );
    }

    // Un aprendiz solo puede tener un puesto abierto por clase.
    if (clase.registro_uso.length > 0) {
      throw new AppError(
        'Ya tienes un puesto de trabajo activo en esta clase. Finaliza el registro actual antes de iniciar otro.',
        409,
      );
    }

    const activos = await registroUsoRepository.obtenerActivosPorCodigos(codigos);

    // Todos los códigos enviados deben corresponder a activos reales.
    const codigosEncontrados = new Set(activos.map((activo) => activo.codigo_barras));
    const codigosFaltantes = codigos.filter((codigo) => !codigosEncontrados.has(codigo));

    if (codigosFaltantes.length > 0) {
      throw new AppError(
        `No se encontraron los siguientes activos: ${codigosFaltantes.join(', ')}.`,
        404,
      );
    }

    // No se permite usar equipos dados de baja, aunque sigan en inventario.
    const activosDadosDeBaja = activos.filter(
      (activo) =>
        activo.fecha_baja !== null || this.esEstadoDadoDeBaja(activo.estado_actual),
    );

    if (activosDadosDeBaja.length > 0) {
      throw new AppError(
        `Los siguientes activos están dados de baja: ${activosDadosDeBaja
          .map((activo) => activo.codigo_barras)
          .join(', ')}.`,
        400,
      );
    }

    // El estado "en_uso" es una primera barrera; luego se valida el registro abierto.
    const activosEnUso = activos.filter(
      (activo) => activo.estado_actual.trim().toLowerCase() === 'en_uso',
    );

    if (activosEnUso.length > 0) {
      throw new AppError(
        `Los siguientes activos ya están en uso: ${activosEnUso
          .map((activo) => activo.codigo_barras)
          .join(', ')}.`,
        409,
      );
    }

    // Verificación definitiva: ningún equipo puede estar en otro registro abierto.
    const activosOcupados = await registroUsoRepository.obtenerActivosConRegistroAbierto(
      activos.map((activo) => activo.id_activo),
    );

    if (activosOcupados.length > 0) {
      const codigosOcupados = [
        ...new Set(activosOcupados.map((ocupado) => ocupado.activo.codigo_barras)),
      ];

      throw new AppError(
        `Los siguientes activos están vinculados a otro puesto activo: ${codigosOcupados.join(', ')}.`,
        409,
      );
    }

    // Coherencia del puesto: componentes exactos y torre según el ambiente.
    this.validarComponentes(activos, clase.ambiente.tiene_torre);

    // Reporte de estado inicial declarado por el aprendiz antes de confirmar.
    const novedadesIniciales = this.normalizarNovedades(
      reporteInicial,
      activos,
      'inicial',
    );

    return registroUsoRepository.crearRegistroUso({
      id_usuario,
      id_clase: clase.id_clase,
      id_ambiente: clase.id_ambiente,
      activos: activos.map((activo) => ({ id_activo: activo.id_activo })),
      novedadesIniciales,
    });
  }

  /**
   * Cierra el puesto abierto del aprendiz y libera sus activos.
   */
  async finalizarPuesto(id_usuario: number, reporteFinal?: unknown) {
    const registroAbierto =
      await registroUsoRepository.obtenerRegistroAbiertoPorUsuario(id_usuario);

    if (!registroAbierto) {
      throw new AppError(
        'No tienes ningún puesto de trabajo activo para finalizar',
        404,
      );
    }

    // Solo se pueden reportar novedades de los equipos del puesto abierto.
    const activosDelPuesto: ActivoParaRegistro[] =
      registroAbierto.registro_uso_activo.map((item) => ({
        id_activo: item.id_activo,
        codigo_barras: item.activo.codigo_barras,
        tipo: item.activo.tipo,
        estado_actual: item.activo.estado_actual,
        fecha_baja: item.activo.fecha_baja,
      }));

    const novedadesFinales = this.normalizarNovedades(
      reporteFinal,
      activosDelPuesto,
      'final',
    );

    const registroFinalizado = await registroUsoRepository.finalizarRegistroUso(
      registroAbierto.id_registro,
      { novedadesFinales },
    );

    // Protección ante dos cierres concurrentes del mismo puesto.
    if (!registroFinalizado) {
      throw new AppError('El puesto de trabajo ya fue finalizado', 409);
    }

    return registroFinalizado;
  }

  /**
   * Historial segmentado por rol:
   * - aprendiz: solo sus registros;
   * - instructor: registros de sus clases;
   * - administrador: historial global.
   */
  async obtenerHistorial(id_usuario: number, rolUsuario: string) {
    const rol = rolUsuario.trim().toLowerCase();

    if (rol === 'aprendiz') {
      return registroUsoRepository.obtenerHistorialAprendiz(id_usuario);
    }

    if (rol === 'instructor') {
      return registroUsoRepository.obtenerHistorialInstructor(id_usuario);
    }

    if (rol === 'administrador') {
      return registroUsoRepository.obtenerHistorialGlobal();
    }

    throw new AppError('No tiene permisos para consultar el historial', 403);
  }

  async obtenerNovedades(id_usuario: number, rolUsuario: string) {
    const rol = rolUsuario.trim().toLowerCase();
    if (rol === 'administrador') {
      return registroUsoRepository.listarNovedades();
    }
    if (rol === 'instructor') {
      return registroUsoRepository.listarNovedades(id_usuario);
    }
    throw new AppError('No tiene permisos para consultar las novedades', 403);
  }

  async actualizarEstadoNovedad(id_novedad: number, estadoSolicitado: unknown) {
    if (!Number.isInteger(id_novedad) || id_novedad <= 0) {
      throw new AppError('El identificador de la novedad no es válido.', 400);
    }
    if (typeof estadoSolicitado !== 'string') {
      throw new AppError('Selecciona un estado válido para la novedad.', 400);
    }

    const estado = normalizarEstadoNovedad(estadoSolicitado);
    if (
      !estado ||
      !ESTADOS_NOVEDAD.includes(estado as (typeof ESTADOS_NOVEDAD)[number])
    ) {
      throw new AppError(
        `El estado debe ser uno de estos valores: ${ESTADOS_NOVEDAD.join(', ')}.`,
        400,
      );
    }

    const actualizada = await registroUsoRepository.actualizarEstadoNovedad(
      id_novedad,
      estado,
    );
    if (!actualizada) {
      throw new AppError('La novedad no existe.', 404);
    }
    return actualizada;
  }

  /**
   * Normaliza los códigos con trim, rechaza valores vacíos y duplicados.
   * Los duplicados producirían conteos de componentes incorrectos.
   */
  private normalizarCodigos(codigos_barras: unknown): string[] {
    if (!Array.isArray(codigos_barras) || codigos_barras.length === 0) {
      throw new AppError(
        'Debes enviar al menos un código de barras para registrar el puesto.',
        400,
      );
    }

    const codigos: string[] = [];

    for (const codigo of codigos_barras) {
      if (typeof codigo !== 'string' || codigo.trim() === '') {
        throw new AppError(
          'Todos los códigos de barras deben ser textos no vacíos.',
          400,
        );
      }
      codigos.push(codigo.trim());
    }

    if (new Set(codigos).size !== codigos.length) {
      throw new AppError(
        'No se permiten códigos de barras duplicados en el mismo puesto.',
        400,
      );
    }

    return codigos;
  }

  /**
   * Valida la forma del campo opcional observaciones.
   *
   * Nota: el esquema actual no tiene una columna para persistirlas. Se valida
   * el contrato del endpoint para no aceptar datos malformados, pero no se
   * inventa una tabla ni se altera el modelo.
   */
  private validarObservaciones(observaciones: unknown) {
    if (observaciones === undefined) {
      return;
    }

    if (
      typeof observaciones !== 'object' ||
      observaciones === null ||
      Array.isArray(observaciones)
    ) {
      throw new AppError(
        'El campo observaciones debe ser un objeto con valores de texto.',
        400,
      );
    }

    const tieneValoresInvalidos = Object.values(observaciones).some(
      (valor) => typeof valor !== 'string',
    );

    if (tieneValoresInvalidos) {
      throw new AppError(
        'Todos los valores de observaciones deben ser textos.',
        400,
      );
    }
  }

  /**
   * Valida la composición exacta del puesto:
   * - Siempre: 1 monitor, 1 teclado y 1 mouse.
   * - Ambiente con torre: además, exactamente 1 torre.
   * - Ambiente sin torre: no se permite enviar torre.
   */
  private validarComponentes(activos: ActivoParaRegistro[], tieneTorre: boolean) {
    const conteos = activos.reduce<Record<string, number>>((acumulado, activo) => {
      const tipo = activo.tipo.trim().toLowerCase();
      acumulado[tipo] = (acumulado[tipo] ?? 0) + 1;
      return acumulado;
    }, {});

    const problemas: string[] = [];

    if (conteos.monitor !== 1) {
      problemas.push(
        `debe incluir exactamente 1 monitor (recibidos: ${conteos.monitor ?? 0})`,
      );
    }

    if (conteos.teclado !== 1) {
      problemas.push(
        `debe incluir exactamente 1 teclado (recibidos: ${conteos.teclado ?? 0})`,
      );
    }

    if (conteos.mouse !== 1) {
      problemas.push(
        `debe incluir exactamente 1 mouse (recibidos: ${conteos.mouse ?? 0})`,
      );
    }

    if (tieneTorre && conteos.torre !== 1) {
      problemas.push(
        `el ambiente requiere exactamente 1 torre (recibidas: ${conteos.torre ?? 0})`,
      );
    }

    if (!tieneTorre && (conteos.torre ?? 0) > 0) {
      problemas.push('el ambiente no tiene torre, por lo que no debe enviarse una');
    }

    const tiposPermitidos = new Set(['monitor', 'teclado', 'mouse']);
    if (tieneTorre) {
      tiposPermitidos.add('torre');
    }

    const tiposNoPermitidos = Object.keys(conteos).filter(
      (tipo) => !tiposPermitidos.has(tipo),
    );

    if (tiposNoPermitidos.length > 0) {
      problemas.push(`contiene tipos no permitidos: ${tiposNoPermitidos.join(', ')}`);
    }

    const totalEsperado = tieneTorre ? 4 : 3;
    if (activos.length !== totalEsperado) {
      problemas.push(
        `se esperaban ${totalEsperado} componentes y se recibieron ${activos.length}`,
      );
    }

    if (problemas.length > 0) {
      throw new AppError(
        `Puesto de trabajo incompleto o incoherente: ${problemas.join('; ')}.`,
        400,
      );
    }
  }

  private esEstadoDadoDeBaja(estado: string) {
    const normalizado = estado.trim().toLowerCase();
    return normalizado === 'dado de baja' || normalizado === 'dado_de_baja';
  }

  /**
   * Normaliza el reporte de estado (inicial o final) enviado por el cliente.
   * La descripción es obligatoria cuando se declara una novedad.
   */
  private normalizarNovedades(
    reporte: unknown,
    activos: ActivoParaRegistro[],
    momento: 'inicial' | 'final',
  ): NovedadPuesto[] {
    if (reporte === undefined || reporte === null) {
      return [];
    }

    if (
      typeof reporte !== 'object' ||
      Array.isArray(reporte)
    ) {
      throw new AppError(
        `El reporte ${momento} debe ser un objeto con el estado y las novedades.`,
        400,
      );
    }

    const { estado, novedades } = reporte as Record<string, unknown>;
    let declaraNovedad = false;

    if (estado !== undefined && estado !== null) {
      if (typeof estado !== 'string') {
        throw new AppError(
          `El estado ${momento} debe ser "Operativo" o "Con novedad".`,
          400,
        );
      }

      const estadoNormalizado = estado.trim().toLowerCase();

      if (estadoNormalizado !== 'operativo' && estadoNormalizado !== 'con novedad') {
        throw new AppError(
          `El estado ${momento} debe ser "Operativo" o "Con novedad".`,
          400,
        );
      }

      declaraNovedad = estadoNormalizado === 'con novedad';
    }

    if (novedades === undefined || novedades === null) {
      if (declaraNovedad) {
        throw new AppError(
          `Debes indicar el componente afectado y la descripción de la novedad ${momento}.`,
          400,
        );
      }
      return [];
    }

    if (!Array.isArray(novedades)) {
      throw new AppError(
        `Las novedades ${momento} deben enviarse como una lista.`,
        400,
      );
    }

    if (novedades.length === 0) {
      if (declaraNovedad) {
        throw new AppError(
          `Debes indicar el componente afectado y la descripción de la novedad ${momento}.`,
          400,
        );
      }
      return [];
    }

    const activoPorCodigo = new Map(
      activos.map((activo) => [activo.codigo_barras, activo]),
    );
    const idsReportados = new Set<number>();
    const resultado: NovedadPuesto[] = [];

    for (const item of novedades) {
      if (typeof item !== 'object' || item === null || Array.isArray(item)) {
        throw new AppError(
          `Cada novedad ${momento} debe incluir código, tipo y descripción.`,
          400,
        );
      }

      const {
        codigo_barras,
        tipo_novedad,
        severidad,
        descripcion,
      } = item as Record<string, unknown>;

      if (typeof codigo_barras !== 'string' || codigo_barras.trim() === '') {
        throw new AppError(
          `Debes indicar el componente afectado en la novedad ${momento}.`,
          400,
        );
      }

      const codigo = codigo_barras.trim();
      const activo = activoPorCodigo.get(codigo);

      if (!activo) {
        throw new AppError(
          `El código ${codigo} no pertenece al puesto que estás registrando.`,
          400,
        );
      }

      if (idsReportados.has(activo.id_activo)) {
        throw new AppError(
          'No puedes reportar dos novedades para el mismo componente.',
          400,
        );
      }

      if (typeof descripcion !== 'string' || descripcion.trim() === '') {
        throw new AppError(
          `La descripción de la novedad ${momento} es obligatoria.`,
          400,
        );
      }

      const tipoSolicitado =
        typeof tipo_novedad === 'string' && tipo_novedad.trim() !== ''
          ? tipo_novedad.trim()
          : 'Fallo Físico';
      const tipoNovedad = normalizarTipoNovedad(tipoSolicitado);
      if (!tipoNovedad) {
        throw new AppError(
          'El tipo de novedad no es válido. Selecciona una opción de la lista.',
          400,
        );
      }

      const severidadSolicitada = typeof severidad === 'string' ? severidad : 'Media';
      const severidadNormalizada = normalizarSeveridad(severidadSolicitada);
      if (!severidadNormalizada) {
        throw new AppError(
          'La severidad no es válida. Selecciona una opción de la lista.',
          400,
        );
      }

      resultado.push({
        id_activo: activo.id_activo,
        tipo_novedad: tipoNovedad,
        severidad: severidadNormalizada,
        descripcion: descripcion.trim(),
      });
      idsReportados.add(activo.id_activo);
    }

    return resultado;
  }
}

export const registroUsoService = new RegistroUsoService();
