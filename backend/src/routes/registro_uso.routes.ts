// backend/src/routes/registro_uso.routes.ts
import { Router } from 'express';
import { registroUsoController } from '../controller/registro_uso.controller';
import { requireRole, verifyToken } from '../middlewares/auth.middleware';

const router = Router();

// Solo el aprendiz puede abrir o cerrar su propio puesto de trabajo.
router.post(
  '/',
  verifyToken,
  requireRole(['aprendiz']),
  (req, res) => registroUsoController.registrar(req, res),
);

router.patch(
  '/finalizar',
  verifyToken,
  requireRole(['aprendiz']),
  (req, res) => registroUsoController.finalizar(req, res),
);

// El historial se segmenta por rol dentro del service.
router.get(
  '/historial',
  verifyToken,
  (req, res) => registroUsoController.historial(req, res),
);

export default router;
