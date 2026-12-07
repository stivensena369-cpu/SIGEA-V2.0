// backend/src/service/importacion.service.ts
import {
  ImportacionRepository,
  ResultadoImportacion,
  TipoImportacionMasiva,
} from '../repository/importacion.repository';

import { prisma } from '../database/prisma';

export class ImportacionService {
  private readonly importacionRepository = new ImportacionRepository();
  /**
   * Procesa la importación masiva de activos, aprendices o programación.
   *
   * La lógica de negocio se ejecuta dentro de una transacción de Prisma para
   * garantizar consistencia en todos los upserts/insertas del proceso.
   */
  async procesarImportacion(
    tipo: TipoImportacionMasiva,
    registros: Record<string, any>[],
  ): Promise<ResultadoImportacion> {
    const tiposValidos: TipoImportacionMasiva[] = ['activos', 'aprendices', 'programacion'];

    if (!tiposValidos.includes(tipo)) {
      throw new Error('El tipo de importación no es válido');
    }

    if (!Array.isArray(registros)) {
      throw new Error('La lista de registros de importación es obligatoria');
    }

    return prisma.$transaction(async (tx) =>
      this.importacionRepository.ejecutarImportacion(tx, tipo, registros),
    );
  }
}

export const importacionService = new ImportacionService();
