// backend/src/controller/importacion.controller.ts
import { Request, Response } from 'express';
import { responderErrorControlador } from '../middlewares/errorHandler';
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
    } catch (error) {
      return responderErrorControlador(
        res,
        error,
        'No fue posible procesar la importación masiva.',
        400,
      );
    }
  }

  /**
   * POST /api/importacion/instructores
   * Registro rápido de instructores (HU-SIGEA-018).
   */
  async crearInstructor(req: Request, res: Response) {
    try {
      const { documento, nombres, apellidos, email, password } = req.body ?? {};

      const instructor = await importacionService.registrarInstructor({
        documento,
        nombres,
        apellidos,
        email,
        password,
      });

      return res.status(201).json({
        success: true,
        message: 'Instructor registrado exitosamente',
        data: instructor,
      });
    } catch (error) {
      return responderErrorControlador(
        res,
        error,
        'No fue posible registrar el instructor.',
        400,
      );
    }
  }

  /**
   * GET /api/importacion/instructores
   * Lista los instructores registrados sin exponer su contraseña.
   */
  async listarInstructores(_req: Request, res: Response) {
    try {
      const instructores = await importacionService.listarInstructores();

      return res.status(200).json({
        success: true,
        data: instructores,
      });
    } catch (error) {
      return responderErrorControlador(
        res,
        error,
        'No fue posible listar los instructores.',
      );
    }
  }
}

export const importacionController = new ImportacionController();
