// backend/src/routes/ambiente.routes.ts
import { Router } from 'express';
import { ambienteController } from '../controller/ambiente.controller';

const router = Router();

// Enrutador para la entidad ambiente
router.post('/', (req, res) => ambienteController.crear(req, res));
router.get('/', (req, res) => ambienteController.listar(req, res));
router.get('/:id', (req, res) => ambienteController.obtenerPorId(req, res));
router.put('/:id', (req, res) => ambienteController.actualizar(req, res));
router.delete('/:id', (req, res) => ambienteController.eliminar(req, res));

export default router;