// backend/src/app.ts
import express from 'express';
import cors from 'cors';
import { routes } from './routes';
import activoRoutes from './routes/activo.routes'; // importacion de rutas de activos
import ambienteRoutes from './routes/ambiente.routes'; // importacion de rutas de ambientes
import auditoriaRoutes from './routes/auditoria.routes'; // importacion de rutas de auditoria
import claseFormacionRoutes from './routes/clase_formacion.routes'; // Importa las rutas de clase de formación
import authRoutes from './routes/auth.routes'; // importacion de rutas de autenticacion
import registroUsoRoutes from './routes/registro_uso.routes'; // importacion de rutas de registros de uso
import importacionRoutes from './routes/importacion.routes'; // Importacion masiva (Excel a JSON)
import { errorHandler } from './middlewares/errorHandler';

export const app = express();

// Orígenes locales permitidos para el frontend (Vite usa 3000 y el equipo puede usar 5173).
const ORIGEN_LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const ORIGEN_PRODUCCION = 'https://sigea-v2-0.vercel.app';
const origenesConfigurados = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((origen) => origen.trim())
  .filter(Boolean);

// El frontend necesita enviar Authorization en cada petición autenticada.
app.use(cors({
  origin(origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) {
    if (
      !origin
      || origin === ORIGEN_PRODUCCION
      || ORIGEN_LOCAL.test(origin)
      || origenesConfigurados.includes(origin)
    ) {
      return callback(null, true);
    }

    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rutas
app.use('/api', routes);
app.use('/api/activos', activoRoutes); // Registra el endpoint base para la entidad activo
app.use('/api/ambientes', ambienteRoutes); // Registra el endpoint base para la entidad ambiente
app.use('/api/auditoria', auditoriaRoutes); // Registra el endpoint base para la entidad auditoria
app.use('/api/clases_formacion', claseFormacionRoutes); // Registra el endpoint base para la entidad clase_formacion
app.use('/api/auth', authRoutes); // Registra el endpoint base de autenticacion
app.use('/api/registros-uso', registroUsoRoutes); // Registra el endpoint base de registros de uso
app.use('/api/importacion', importacionRoutes); // Registra el endpoint base para la importacion masiva

// Health check
app.get('/health', (_req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString()
    });
});

app.use(errorHandler);