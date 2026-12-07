// backend/src/controller/auth.controller.ts
import { Request, Response } from 'express';
import { AppError } from '../middlewares/errorHandler';
import { authService } from '../service/auth.service';

export class AuthController {
  /**
   * POST /api/auth/login
   *
   * Éxito: HTTP 200 con { success, message, data }.
   * Error controlado: HTTP 400 (datos faltantes) o 401 (credenciales inválidas).
   *
   * El cuerpo puede incluir el consentimiento legal:
   * { aceptoTerminos, aceptoPrivacidad, origen }.
   */
  async login(req: Request, res: Response) {
    try {
      const { documento, password, aceptoTerminos, aceptoPrivacidad, origen } = req.body ?? {};
      const data = await authService.login(documento, password, {
        aceptoTerminos,
        aceptoPrivacidad,
        origen,
      });

      return res.status(200).json({
        success: true,
        message: 'Inicio de sesión exitoso',
        data,
      });
    } catch (error: any) {
      // AppError permite conservar el código HTTP definido en la capa service.
      const statusCode = error instanceof AppError ? error.statusCode : 500;

      return res.status(statusCode).json({
        success: false,
        message: error.message || 'Error al iniciar sesión',
      });
    }
  }
}

// Instancia única del controller para ser usada por las rutas.
export const authController = new AuthController();
