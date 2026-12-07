// backend/src/routes/importacion.routes.ts
import { Router } from 'express';
import { importacionController } from '../controller/importacion.controller';
import { requireRole, verifyToken } from '../middlewares/auth.middleware';

const router = Router();

// Importación masiva (Excel a JSON) exclusiva para el rol administrador.
router.post(
  '/masiva',
  verifyToken,
  requireRole(['administrador']),
  (req, res) => importacionController.procesarMasiva(req, res),
);

export default router;
