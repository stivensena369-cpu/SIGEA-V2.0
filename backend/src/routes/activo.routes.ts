// backend/src/routes/activo.routes.ts
import { Router } from 'express';
import { activoController } from '../controller/activo.controller';

const router = Router();

// Definición de endpoints HTTP para la entidad Activo
router.post('/', (req, res) => activoController.crear(req, res));
router.get('/', (req, res) => activoController.listar(req, res));
router.get('/:id', (req, res) => activoController.obtenerPorId(req, res));
router.put('/:id', (req, res) => activoController.actualizar(req, res));
router.delete('/:id', (req, res) => activoController.eliminar(req, res));

export default router;