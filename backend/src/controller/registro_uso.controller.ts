// backend/src/controller/registro_uso.controller.ts
import { Request, Response } from 'express';
import { responderErrorControlador } from '../middlewares/errorHandler';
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
    } catch (error) {
      return responderErrorControlador(
        res,
        error,
        'No fue posible registrar el puesto de trabajo.',
        400,
      );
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
    } catch (error) {
      return responderErrorControlador(
        res,
        error,
        'No fue posible finalizar el puesto de trabajo.',
        400,
      );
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
    } catch (error) {
      return responderErrorControlador(
        res,
        error,
        'No fue posible obtener el historial de uso.',
      );
    }
  }

  async listarNovedades(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Usuario no autenticado',
        });
      }

      const data = await registroUsoService.obtenerNovedades(
        req.user.id_usuario,
        req.user.rol,
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return responderErrorControlador(
        res,
        error,
        'No fue posible obtener las novedades reportadas.',
      );
    }
  }

  async actualizarEstadoNovedad(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const { estado_novedad } = req.body ?? {};
      const data = await registroUsoService.actualizarEstadoNovedad(
        id,
        estado_novedad,
      );
      return res.status(200).json({
        success: true,
        message: 'Estado de la novedad actualizado correctamente.',
        data: {
          id_novedad: data.id_novedad,
          estado_novedad: data.estado_novedad,
        },
      });
    } catch (error) {
      return responderErrorControlador(
        res,
        error,
        'No fue posible actualizar el estado de la novedad.',
        400,
      );
    }
  }

}

export const registroUsoController = new RegistroUsoController();
