import { Request, Response } from 'express';
import { auditoriaService } from '../service/auditoria.service';

export class AuditoriaController {

  // Endpoint HTTP POST: Registra manualmente un evento (Generalmente usado por otros servicios)
  async crear(req: Request, res: Response) {
    try {
      const evento = await auditoriaService.documentarAccion(req.body);
      return res.status(201).json({
        success: true,
        message: 'Evento auditado correctamente',
        data: evento
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  // Endpoint HTTP GET: Lista el historial inmutable de acciones
  async listar(req: Request, res: Response) {
    try {
      const historial = await auditoriaService.obtenerBitacora();
      return res.status(200).json({
        success: true,
        data: historial
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
}

export const auditoriaController = new AuditoriaController();