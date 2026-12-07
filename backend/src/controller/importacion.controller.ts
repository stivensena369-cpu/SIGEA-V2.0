// backend/src/controller/importacion.controller.ts
import { Request, Response } from 'express';
import { importacionService } from '../service/importacion.service';

export class ImportacionController {
  /**
   * POST /api/importacion/masiva
   * Procesa la importación masiva de activos, aprendices o programación.
   */
  async procesarMasiva(req: Request, res: Response) {
    try {
      const { tipo, registros } = req.body ?? {};

      const tiposValidos: string[] = ['activos', 'aprendices', 'programacion'];

      if (!tiposValidos.includes(tipo)) {
        return res.status(400).json({
          success: false,
          message: 'El tipo de importación no es válido. Valores permitidos: activos, aprendices, programacion',
        });
      }

      const resultado = await importacionService.procesarImportacion(tipo, registros);

      return res.status(200).json({
        success: true,
        message: 'Importación masiva procesada exitosamente',
        data: resultado,
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Error al procesar la importación masiva',
      });
    }
  }
}

export const importacionController = new ImportacionController();
