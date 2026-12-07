import { Request, Response, NextFunction } from 'express';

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

/** Obtiene un mensaje amigable para errores de Prisma/PostgreSQL */
function obtenerMensajePrisma(err: Error): string {
  if (!err.message) return 'Error interno del servidor';

  const mensaje = err.message;

  // Manejar basándonos en el contenido del mensaje de error
  if (mensaje.includes('validation') || mensaje.includes('Validation')) {
    return 'Los datos enviados no cumplen con los requisitos de validación.';
  }
  if (mensaje.includes('constraint') || mensaje.includes('Constraint')) {
    return 'Los datos violan una restricción de la base de datos.';
  }
  if (mensaje.includes('Foreign key') || mensaje.includes('clave foránea')) {
    return 'Los datos referencian a un registro que no existe en la base de datos.';
  }
  if (mensaje.includes('Not null') || mensaje.includes('NOT NULL')) {
    return 'Falta un dato obligatorio requerido por la base de datos.';
  }
  if (mensaje.includes('Unique constraint failed')) {
    return 'Ya existe un registro con esos datos. Por favor, verifique la información.';
  }
  if (mensaje.includes('relation') && mensaje.includes('does not exist')) {
    return 'Se referencia a una tabla o entidad que no existe.';
  }

  // Extraer código de error (P2002, 23505, etc.)
  const codigo = mensaje.match(/(P\d{4}|\d{5})$/);
  if (codigo) {
    const codigoStr = codigo[1];
    // Mensajes mapeados por código conocido
    const mensajesMap: Record<string, string> = {
      P2002: 'Ya existe un registro con esos datos. Por favor, verifique la información.',
      P2003: 'No es posible eliminar el registro porque está relacionado con otros datos.',
      P2005: 'No se encontraron registros relacionados.',
      P2006: 'Error de conexión con la base de datos, intente nuevamente.',
      P2007: 'Los datos exceden el límite permitido.',
      P2008: 'Error en el índice de la base de datos.',
      P2010: 'Error en la consulta de la base de datos.',
      P2012: 'El registro no fue encontrado.',
      P2014: 'No se puede borrar el registro dentro de la transacción activa.',
      P2015: 'No se puede deshacer la transacción.',
      '23505': 'Violación de restricción de integridad. Los datos duplican o conflictan con registros existentes.',
      '23000': 'Error de integridad en la base de datos. Verifique los datos obligatorios.',
      '23503': 'Intenta insertar un valor de clave foránea que no existe.',
      '23514': 'Violación de constraint CHECK. El valor no cumple con la restricción definida.',
    };
    if (mensajesMap[codigoStr]) return mensajesMap[codigoStr];
  }

  // Mensaje genérico limpio (sin rutas de disco ni trazas SQL)
  const mensajeLimpio = mensaje
    .replace(/C:\\/g, '')
    .replace(/\\/g, '/')
    .replace(/pg-/gi, '')
    .replace(/SQL:/g, '')
    .replace(/Error \d+/g, 'Error de base de datos')
    .trim();
  return mensajeLimpio || 'Error interno del servidor';
}

/** Middleware global de errores */
export const errorHandler = (
  err: Error | AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  // Si es un AppError, usar su statusCode y mensaje
  if (err instanceof AppError) {
    const statusCode = err.statusCode;
    const message = err.message || 'Error interno del servidor';

    // Log detallado solo en desarrollo
    if (process.env.NODE_ENV !== 'production') {
      console.error(' Error capturado (AppError):');
      console.error('Mensaje:', message);
      console.error('Stack trace:', err.stack);
    }

    return res.status(statusCode).json({
      success: false,
      error: {
        message,
      },
      timestamp: new Date().toISOString(),
    });
  }

  // Manejar errores de base de datos/validación
  const statusCode = err.message?.includes('Validaci') ? 400 : 
                    err.message?.includes('restricción') || err.message?.includes('constraint') ? 400 :
                    err.message?.includes('foránea') ? 400 :
                    err.message?.includes('Not null') || err.message?.includes('NOT NULL') ? 400 : 500;

  const message = obtenerMensajePrisma(err);

  // Log técnico detallado solo en desarrollo (nunca exponer trazas al usuario)
  if (process.env.NODE_ENV !== 'production') {
    console.error(' Error capturado:');
    console.error('Mensaje:', message);
    console.error('Stack trace:', err.stack);
    console.error('URL:', _req.originalUrl);
    console.error('Método:', _req.method);
    console.error('Body:', _req.body);
    console.error('---');
  }

  // Respuesta al cliente - nunca exponer trazas de Prisma/SQL ni rutas de disco
  res.status(statusCode).json({
    success: false,
    error: {
      message,
    },
    timestamp: new Date().toISOString(),
  });
};