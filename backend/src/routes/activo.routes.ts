// backend/src/routes/activo.routes.ts
import { Router } from 'express';
import { activoController } from '../controller/activo.controller';
import { registroUsoController } from '../controller/registro_uso.controller';
import { requireRole, verifyToken } from '../middlewares/auth.middleware';

const router = Router();

// Validación inmediata del código de barras antes de vincularlo a un puesto.
router.get('/validar/:codigo', verifyToken, (req, res) =>
  activoController.validarCodigo(req, res),
);

router.get(
  '/novedades',
  verifyToken,
  requireRole(['administrador', 'instructor']),
  (req, res) => registroUsoController.listarNovedades(req, res),
);
router.patch(
  '/novedades/:id/estado',
  verifyToken,
  requireRole(['administrador']),
  (req, res) => registroUsoController.actualizarEstadoNovedad(req, res),
);

// Definición de endpoints HTTP para la entidad Activo
router.post('/', (req, res) => activoController.crear(req, res));
router.get('/', (req, res) => activoController.listar(req, res));
router.get('/:id', (req, res) => activoController.obtenerPorId(req, res));
router.put('/:id', (req, res) => activoController.actualizar(req, res));
router.delete('/:id', (req, res) => activoController.eliminar(req, res));

export default router;
