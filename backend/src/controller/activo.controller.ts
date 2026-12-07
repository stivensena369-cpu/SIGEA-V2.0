// backend/src/controller/activo.controller.ts
import { Request, Response } from 'express';
import { AppError } from '../middlewares/errorHandler';
import { activoService } from '../service/activo.service';

export class ActivoController {

  // POST: Crear activo
  async crear(req: Request, res: Response) {
    try {
      const nuevoActivo = await activoService.registrarActivo(req.body);
      return res.status(201).json({
        success: true,
        message: 'Activo registrado exitosamente',
        data: nuevoActivo
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Error al registrar el activo'
      });
    }
  }

  // GET: Obtener todos los activos
  async listar(req: Request, res: Response) {
    try {
      const activos = await activoService.obtenerActivos();
      return res.status(200).json({
        success: true,
        data: activos
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        message: error.message || 'Error al obtener los activos'
      });
    }
  }

  // GET: Validar un código de barras antes de vincularlo al puesto
  async validarCodigo(req: Request, res: Response) {
    try {
      const { codigo } = req.params;
      const { tipo } = req.query;
      const activo = await activoService.validarCodigoBarras(codigo, tipo);

      return res.status(200).json({
        success: true,
        message: 'Código de barras validado correctamente',
        data: activo,
      });
    } catch (error: any) {
      const statusCode = error instanceof AppError ? error.statusCode : 400;

      return res.status(statusCode).json({
        success: false,
        message: error.message || 'No se pudo validar el código de barras',
      });
    }
  }

  // GET: Obtener un activo por ID
  async obtenerPorId(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const activo = await activoService.obtenerActivoPorId(id);
      return res.status(200).json({
        success: true,
        data: activo
      });
    } catch (error: any) {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }
  }

  // PUT: Actualizar activo
  async actualizar(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const activoActualizado = await activoService.actualizarActivo(id, req.body);
      return res.status(200).json({
        success: true,
        message: 'Activo actualizado exitosamente',
        data: activoActualizado
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  // DELETE: Eliminar activo
  async eliminar(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      await activoService.eliminarActivo(id);
      return res.status(200).json({
        success: true,
        message: 'Activo eliminado exitosamente'
      });
    } catch (error: any) {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }
  }
}

export const activoController = new ActivoController();