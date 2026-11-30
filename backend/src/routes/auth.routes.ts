// backend/src/routes/auth.routes.ts
import { Router } from 'express';
import { authController } from '../controller/auth.controller';

const router = Router();

// Endpoint público para iniciar sesión y obtener el JWT.
router.post('/login', (req, res) => authController.login(req, res));

export default router;
