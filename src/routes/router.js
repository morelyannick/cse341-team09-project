import { Router } from 'express';
import apiRoutes from './api-routes.js';
import ejsRoutes from './ejs-routes.js';
import authRouter from './auth.js';
import dashboardRouter from './dashboard.js';

const router = Router();

router.use(apiRoutes);
router.use(ejsRoutes);

router.use(authRouter);
router.use(dashboardRouter);

export default router;
