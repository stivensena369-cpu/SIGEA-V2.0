// backend/src/controller/clase_formacion.controller.ts
import { Request, Response } from 'express';
import { AppError } from '../middlewares/errorHandler';
import { claseFormacionService } from '../service/clase_formacion.service';

export class ClaseFormacionController {

  /**
   * GET /api/clases_formacion/activa
   * Devuelve el contexto de la clase activa según el rol del token.
   */
  async obtenerActiva(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Usuario no autenticado'
        });
      }

      const clase = await claseFormacionService.obtenerClaseActiva(req.user);

      return res.status(200).json({
        success: true,
        data: clase
      });
    } catch (error: any) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return res.status(statusCode).json({
        success: false,
        message: error.message || 'Error al obtener la clase activa'
      });
    }
  }

  // Endpoint HTTP POST: Crea una nueva clase de formación
  async crear(req: Request, res: Response) {
    try {
      const nuevaClase = await claseFormacionService.registrarClase(req.body);
      return res.status(201).json({
        success: true,
        message: 'Clase de formación registrada exitosamente',
        data: nuevaClase
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Error al registrar la clase de formación'
      });
    }
  }

  // Endpoint HTTP GET: Lista todas las clases de formación
  async listar(req: Request, res: Response) {
    try {
      const clases = await claseFormacionService.obtenerClases();
      return res.status(200).json({
        success: true,
        data: clases
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        message: error.message || 'Error al obtener las clases de formación'
      });
    }
  }

  // Endpoint HTTP GET: Obtiene una clase por su ID
  async obtenerPorId(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const clase = await claseFormacionService.obtenerClasePorId(id);
      return res.status(200).json({
        success: true,
        data: clase
      });
    } catch (error: any) {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }
  }

  // Endpoint HTTP PUT: Actualiza una clase de formación existente
  async actualizar(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const claseActualizada = await claseFormacionService.actualizarClase(id, req.body);
      return res.status(200).json({
        success: true,
        message: 'Clase de formación actualizada exitosamente',
        data: claseActualizada
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  // Endpoint HTTP DELETE: Elimina una clase de formación
  async eliminar(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      await claseFormacionService.eliminarClase(id);
      return res.status(200).json({
        success: true,
        message: 'Clase de formación eliminada exitosamente'
      });
    } catch (error: any) {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }
  }
}

export const claseFormacionController = new ClaseFormacionController();