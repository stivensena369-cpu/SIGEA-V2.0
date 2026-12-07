// backend/src/controller/registro_uso.controller.ts
import { Request, Response } from 'express';
import { AppError } from '../middlewares/errorHandler';
import { registroUsoService } from '../service/registro_uso.service';

export class RegistroUsoController {
  /**
   * POST /api/registros-uso
   * Registra el puesto de trabajo de un aprendiz autenticado.
   */
  async registrar(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Usuario no autenticado',
        });
      }

      const {
        codigos_barras,
        observaciones,
        reporte_inicial,
      } = req.body ?? {};
      const data = await registroUsoService.registrarPuesto(
        req.user.id_usuario,
        codigos_barras,
        observaciones,
        reporte_inicial,
      );

      return res.status(201).json({
        success: true,
        message: 'Puesto de trabajo registrado exitosamente',
        data,
      });
    } catch (error: any) {
      return this.responderError(res, error, 'Error al registrar el puesto de trabajo');
    }
  }

  /**
   * PATCH /api/registros-uso/finalizar
   * Cierra el puesto abierto del aprendiz autenticado.
   */
  async finalizar(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Usuario no autenticado',
        });
      }

      const { reporte_final } = req.body ?? {};
      const data = await registroUsoService.finalizarPuesto(
        req.user.id_usuario,
        reporte_final,
      );

      return res.status(200).json({
        success: true,
        message: 'Puesto de trabajo finalizado exitosamente',
        data,
      });
    } catch (error: any) {
      return this.responderError(res, error, 'Error al finalizar el puesto de trabajo');
    }
  }

  /**
   * GET /api/registros-uso/historial
   * Devuelve el historial filtrado según el rol del token.
   */
  async historial(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Usuario no autenticado',
        });
      }

      const data = await registroUsoService.obtenerHistorial(
        req.user.id_usuario,
        req.user.rol,
      );

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error: any) {
      return this.responderError(res, error, 'Error al obtener el historial de uso');
    }
  }

  /**
   * Conserva el código HTTP definido por AppError en la capa service.
   */
  private responderError(res: Response, error: any, mensajePorDefecto: string) {
    const statusCode = error instanceof AppError ? error.statusCode : 500;

    return res.status(statusCode).json({
      success: false,
      message: error.message || mensajePorDefecto,
    });
  }
}

export const registroUsoController = new RegistroUsoController();
