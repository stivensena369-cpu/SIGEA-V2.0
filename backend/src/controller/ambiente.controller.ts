// backend/src/controller/ambiente.controller.ts
import { Request, Response } from 'express';
import { responderErrorControlador } from '../middlewares/errorHandler';
import { ambienteService } from '../service/ambiente.service';

export class AmbienteController {

  // Endpoint HTTP POST: Crea un nuevo ambiente
  async crear(req: Request, res: Response) {
    try {
      const nuevoAmbiente = await ambienteService.registrarAmbiente(req.body);
      return res.status(201).json({
        success: true,
        message: 'Ambiente registrado exitosamente',
        data: nuevoAmbiente
      });
    } catch (error) {
      return responderErrorControlador(res, error, 'No fue posible registrar el ambiente.', 400);
    }
  }

  // Endpoint HTTP GET: Lista todos los ambientes
  async listar(req: Request, res: Response) {
    try {
      const ambientes = await ambienteService.obtenerAmbientes();
      return res.status(200).json({
        success: true,
        data: ambientes
      });
    } catch (error) {
      return responderErrorControlador(res, error, 'No fue posible obtener los ambientes.');
    }
  }

  // Endpoint HTTP GET: Obtiene un ambiente por su ID
  async obtenerPorId(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const ambiente = await ambienteService.obtenerAmbientePorId(id);
      return res.status(200).json({
        success: true,
        data: ambiente
      });
    } catch (error) {
      return responderErrorControlador(res, error, 'No se encontró el ambiente.', 404);
    }
  }

  // Endpoint HTTP PUT: Actualiza un ambiente existente
  async actualizar(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const ambienteActualizado = await ambienteService.actualizarAmbiente(id, req.body);
      return res.status(200).json({
        success: true,
        message: 'Ambiente actualizado exitosamente',
        data: ambienteActualizado
      });
    } catch (error) {
      return responderErrorControlador(res, error, 'No fue posible actualizar el ambiente.', 400);
    }
  }

  // Endpoint HTTP DELETE: Elimina un ambiente
  async eliminar(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      await ambienteService.eliminarAmbiente(id);
      return res.status(200).json({
        success: true,
        message: 'Ambiente eliminado exitosamente'
      });
    } catch (error) {
      return responderErrorControlador(res, error, 'No se encontró el ambiente.', 404);
    }
  }
}

export const ambienteController = new AmbienteController();