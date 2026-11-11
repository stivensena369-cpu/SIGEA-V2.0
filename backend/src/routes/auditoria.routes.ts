import { Router } from 'express';
import { auditoriaController } from '../controller/auditoria.controller';

const router = Router();

// Enrutador para la entidad auditoria (Sin rutas PUT ni DELETE por seguridad)
router.post('/', (req, res) => auditoriaController.crear(req, res));
router.get('/', (req, res) => auditoriaController.listar(req, res));

export default router;