// backend/src/routes/clase_formacion.routes.ts
import { Router } from 'express';
import { claseFormacionController } from '../controller/clase_formacion.controller';
import { verifyToken } from '../middlewares/auth.middleware';

const router = Router();

// Enrutador para la entidad clase_formacion
router.post('/', (req, res) => claseFormacionController.crear(req, res));
router.get('/', (req, res) => claseFormacionController.listar(req, res));

// Debe declararse antes de '/:id' para que Express no interprete "activa" como un ID.
router.get('/activa', verifyToken, (req, res) => claseFormacionController.obtenerActiva(req, res));

router.get('/:id', (req, res) => claseFormacionController.obtenerPorId(req, res));
router.put('/:id', (req, res) => claseFormacionController.actualizar(req, res));
router.delete('/:id', (req, res) => claseFormacionController.eliminar(req, res));

export default router;