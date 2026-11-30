// backend/src/middlewares/auth.middleware.ts
import { NextFunction, Request, Response } from 'express';
import { TokenExpiredError, verify } from 'jsonwebtoken';
import type { JwtPayload } from 'jsonwebtoken';

// Datos mínimos que el service incluye dentro del JWT.
export interface UsuarioAutenticado extends JwtPayload {
  id_usuario: number;
  documento: string;
  rol: string;
}

// Extensión global del tipo Request de Express para disponer de req.user.
declare global {
  namespace Express {
    interface Request {
      user?: UsuarioAutenticado;
    }
  }
}

/**
 * Verifica el header Authorization: Bearer <token>.
 *
 * - Sin token o con formato incorrecto: HTTP 401.
 * - Token expirado o con firma inválida: HTTP 401.
 * - Token válido: guarda el payload en req.user y continúa.
 */
export const verifyToken = (req: Request, res: Response, next: NextFunction) => {
  const authorization = req.headers.authorization;
  const coincidencia = authorization?.match(/^Bearer\s+(.+)$/i);

  if (!coincidencia) {
    return res.status(401).json({
      success: false,
      message: 'Token de acceso no proporcionado',
    });
  }

  const token = coincidencia[1].trim();
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Token de acceso no proporcionado',
    });
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    return res.status(500).json({
      success: false,
      message: 'La configuración de autenticación no está disponible',
    });
  }

  try {
    const payload = verify(token, jwtSecret);

    // verify() puede devolver un string si el JWT no contiene un objeto.
    if (
      typeof payload !== 'object' ||
      payload === null ||
      typeof payload.id_usuario !== 'number' ||
      typeof payload.documento !== 'string' ||
      typeof payload.rol !== 'string'
    ) {
      return res.status(401).json({
        success: false,
        message: 'Token inválido',
      });
    }

    req.user = payload as UsuarioAutenticado;
    return next();
  } catch (error) {
    // Se distingue la expiración para dar un mensaje útil al cliente.
    const message =
      error instanceof TokenExpiredError
        ? 'El token de acceso ha expirado'
        : 'Token inválido';

    return res.status(401).json({
      success: false,
      message,
    });
  }
};

/**
 * Middleware de autorización por roles.
 *
 * La comparación es insensible a mayúsculas/minúsculas y a espacios accidentales.
 * Debe ejecutarse siempre después de verifyToken.
 *
 * Ejemplo:
 *   router.get('/ruta', verifyToken, requireRole(['administrador']), handler);
 */
export const requireRole = (rolesPermitidos: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Usuario no autenticado',
      });
    }

    const rolUsuario = req.user.rol.trim().toLowerCase();
    const tienePermiso = rolesPermitidos.some(
      (rol) => rol.trim().toLowerCase() === rolUsuario,
    );

    if (!tienePermiso) {
      return res.status(403).json({
        success: false,
        message: 'No tiene permisos para realizar esta acción',
      });
    }

    return next();
  };
};
