import { Router } from 'express';
import { homePage, aboutPage, testErrorPage } from '../controllers/pages.js';
import { bookingConfirmationPage, bookingPage, processBookingRequest } from '../controllers/bookings.js';
import { tripDetailsPage, tripListPage, trainsPage } from '../controllers/trip-pages.js';
import { requireAuth } from '../middleware/auth.js';


const router = Router();

router.get('/', homePage);
router.get('/about', aboutPage);
router.get('/trains', trainsPage);
router.get('/trips', tripListPage);
router.get('/trips/:tripId', tripDetailsPage);
router.get('/trips/booking/:scheduleId', bookingPage);
router.post('/trips/book', processBookingRequest);
router.get('/trips/confirmation/:bookingId', bookingConfirmationPage);
router.get('/bookings-admin', requireAuth, (req, res) => {
  res.render('bookings', { title: 'Bookings Administration', user: req.user });
});
router.get('/login', (req, res) => {
  res.render('login', { title: 'Login' });
});
router.get('/500', testErrorPage);

export default router;
