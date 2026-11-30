// backend/src/service/registro_uso.service.ts
import { AppError } from '../middlewares/errorHandler';
import { claseFormacionRepository } from '../repository/clase_formacion.repository';
import {
  ActivoParaRegistro,
  registroUsoRepository,
} from '../repository/registro_uso.repository';
import { obtenerFechaHoyBogota } from '../utils/fecha';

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

    return registroUsoRepository.crearRegistroUso({
      id_usuario,
      id_clase: clase.id_clase,
      id_ambiente: clase.id_ambiente,
      activos: activos.map((activo) => ({ id_activo: activo.id_activo })),
    });
  }

  /**
   * Cierra el puesto abierto del aprendiz y libera sus activos.
   */
  async finalizarPuesto(id_usuario: number) {
    const registroAbierto =
      await registroUsoRepository.obtenerRegistroAbiertoPorUsuario(id_usuario);

    if (!registroAbierto) {
      throw new AppError(
        'No tienes ningún puesto de trabajo activo para finalizar',
        404,
      );
    }

    const registroFinalizado = await registroUsoRepository.finalizarRegistroUso(
      registroAbierto.id_registro,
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
}

export const registroUsoService = new RegistroUsoService();
