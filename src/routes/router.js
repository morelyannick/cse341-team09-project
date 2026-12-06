import { Router } from 'express';
import { homePage, aboutPage, testErrorPage } from './index.js';
import authRouter from './auth.js';
import dashboardRouter from './dashboard.js';

const router = Router();

router.use(apiRoutes);
router.use(ejsRoutes);

router.use(authRouter);
router.use(dashboardRouter);

export default router;