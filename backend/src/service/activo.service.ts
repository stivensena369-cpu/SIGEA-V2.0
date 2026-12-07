// backend/src/service/activo.service.ts
import { activoRepository } from '../repository/activo.repository';
import { AppError } from '../middlewares/errorHandler';
import { Prisma } from '@prisma/client';

const TIPOS_VALIDOS = new Set([
  'monitor',
  'teclado',
  'mouse',
  'torre',
  'all_in_one',
  'silla',
  'mueble',
  'televisor',
  'tablero',
]);

export class ActivoService {
  
  // 1. CREATE: Registra un activo validando que su estado por defecto sea 'Operativo'
  async registrarActivo(data: Prisma.activoUncheckedCreateInput) {
    if (!data.estado_actual) {
      data.estado_actual = 'Operativo';
    }
    return activoRepository.crearActivo(data);
  }

  // 2. READ (Todos): Obtiene la lista completa del inventario
  async obtenerActivos() {
    return activoRepository.obtenerTodosLosActivos();
  }

  // 2.1 VALIDACIÓN INMEDIATA: Verifica un código antes de vincularlo al puesto.
  async validarCodigoBarras(codigo: unknown, tipo?: unknown) {
    const codigoLimpio = typeof codigo === 'string' ? codigo.trim() : '';

    if (!codigoLimpio) {
      throw new AppError(
        'El código de barras ingresado no existe en el inventario.',
        404,
      );
    }

    const activo = await activoRepository.obtenerActivoPorCodigo(codigoLimpio);

    if (!activo) {
      throw new AppError(
        'El código de barras ingresado no existe en el inventario.',
        404,
      );
    }

    const estado = this.normalizarEstado(activo.estado_actual);

    if (
      activo.fecha_baja !== null ||
      estado === 'dado de baja' ||
      estado === 'en mantenimiento'
    ) {
      throw new AppError('Este equipo no está disponible actualmente.', 409);
    }

    if (estado === 'en uso') {
      throw new AppError(
        'Este equipo ya está vinculado a otro aprendiz en este momento.',
        409,
      );
    }

    if (tipo !== undefined && tipo !== null && String(tipo).trim() !== '') {
      const tipoEsperado = this.normalizarTipo(String(tipo));
      const tipoReal = this.normalizarTipo(activo.tipo);

      if (!tipoEsperado) {
        throw new AppError(
          'El tipo de activo solicitado no es válido.',
          400,
        );
      }

      if (tipoEsperado !== tipoReal) {
        throw new AppError(
          `El código pertenece a un ${this.etiquetaTipo(tipoReal)}, no a un ${this.etiquetaTipo(tipoEsperado)}.`,
          400,
        );
      }
    }

    return activo;
  }

  // 3. READ (Uno): Busca un activo y valida si existe
  async obtenerActivoPorId(id_activo: number) {
    const activo = await activoRepository.obtenerActivoPorId(id_activo);
    if (!activo) {
      throw new Error(`El activo con ID ${id_activo} no se encuentra registrado en el sistema.`);
    }
    return activo;
  }

  // 4. UPDATE: Modifica un activo asegurándose de que exista previamente
  async actualizarActivo(id_activo: number, data: Prisma.activoUncheckedUpdateInput) {
    await this.obtenerActivoPorId(id_activo); // Valida existencia
    return activoRepository.actualizarActivo(id_activo, data);
  }

  // 5. DELETE: Elimina un activo asegurándose de que exista
  async eliminarActivo(id_activo: number) {
    await this.obtenerActivoPorId(id_activo); // Valida existencia
    return activoRepository.eliminarActivo(id_activo);
  }

  /** Normaliza los estados del inventario para compararlos sin ambigüedad. */
  private normalizarEstado(estado: string): string {
    return (estado ?? '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/_/g, ' ');
  }

  /** Convierte cualquier variante de tipo en el identificador operativo. */
  private normalizarTipo(tipo: string): string | null {
    const valor = (tipo ?? '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '_');

    if (valor === 'raton') return 'mouse';
    if (valor === 'cpu') return 'torre';
    if (valor === 'cpu_integrada_con_monitor') return 'all_in_one';

    return TIPOS_VALIDOS.has(valor) ? valor : null;
  }

  private etiquetaTipo(tipo: string | null): string {
    if (tipo === 'monitor') return 'monitor';
    if (tipo === 'teclado') return 'teclado';
    if (tipo === 'mouse') return 'mouse';
    if (tipo === 'torre') return 'torre';
    if (tipo === 'all_in_one') return 'equipo todo en uno';
    if (tipo === 'silla') return 'silla';
    if (tipo === 'mueble') return 'mueble';
    if (tipo === 'televisor') return 'televisor';
    if (tipo === 'tablero') return 'tablero';
    return 'activo';
  }
}

export const activoService = new ActivoService();