import { Prisma } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

function obtenerCodigoBaseDatos(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const value = error as {
    code?: unknown;
    meta?: { code?: unknown };
  };
  if (typeof value.code === 'string') return value.code;
  return typeof value.meta?.code === 'string' ? value.meta.code : undefined;
}

function esErrorPrismaOPostgres(error: unknown): boolean {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError ||
    error instanceof Prisma.PrismaClientValidationError
  ) {
    return true;
  }

  const code = obtenerCodigoBaseDatos(error);
  return Boolean(code && (/^P\d{4}$/.test(code) || /^23[A-Z0-9]{3}$/.test(code)));
}

function mensajeSeguro(error: unknown, mensajePorDefecto: string): string {
  if (error instanceof AppError) return error.message;
  if (esErrorPrismaOPostgres(error)) {
    return 'No fue posible completar la solicitud por un problema con los datos. Verifica la información e inténtalo nuevamente.';
  }
  return mensajePorDefecto;
}

export function responderErrorControlador(
  res: Response,
  error: unknown,
  mensajePorDefecto: string,
  statusPorDefecto = 500,
) {
  console.error('Error en controlador SIGEA:', error);
  const statusCode =
    error instanceof AppError
      ? error.statusCode
      : esErrorPrismaOPostgres(error)
        ? 500
        : statusPorDefecto;

  return res.status(statusCode).json({
    success: false,
    message: mensajeSeguro(error, mensajePorDefecto),
  });
}

/** Middleware global: registra el error técnico y nunca lo entrega al cliente. */
export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
) => {
  console.error('Error no controlado en SIGEA:', {
    error: err,
    method: req.method,
    url: req.originalUrl,
  });

  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message = mensajeSeguro(err, 'Ocurrió un error inesperado. Inténtalo nuevamente.');

  return res.status(statusCode).json({
    success: false,
    message,
    timestamp: new Date().toISOString(),
  });
};
