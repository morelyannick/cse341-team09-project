import railTripsRouter from './trips.js';
import apiRoutes from './api-routes.js';
import { trainsPage } from './trains.js';
import { Router } from 'express';
import apiRoutes from './api-routes.js';
import ejsRoutes from './ejs-routes.js';
import authRouter from './auth.js';
import dashboardRouter from './dashboard.js';

const router = Router();

router.use(apiRoutes);
router.use(ejsRoutes);

// About page
router.get('/about', aboutPage);

// Trains page
router.get('/trains', trainsPage);

// API routes
router.use('/api', apiRoutes);

// Rail trips
router.use('/trips', railTripsRouter);

// Test 500 error page
router.get('/500', testErrorPage);

export default router;
