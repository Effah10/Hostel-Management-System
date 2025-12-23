import express from 'express';
import authRoutes from './authRoutes.js';
import hostelRoutes from './hostelRoutes.js';
import roomRoutes from './roomRoutes.js';
import bookingRoutes from './bookingRoutes.js';
import issueRoutes from './issueRoutes.js';
import messageRoutes from './messageRoutes.js';
import paymentRoutes from './paymentRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import selectionRoutes from './selectionRoutes.js';
import hostelPortalRoutes from './hostelPortalRoutes.js';
import roommateRoutes from './roommateRoutes.js';
import whatsappRoutes from './whatsappRoutes.js';
import onboardingRoutes from './onboardingRoutes.js';

const router = express.Router();

// Route groups
router.use('/auth', authRoutes);
router.use('/hostels', hostelRoutes);
router.use('/hostel-portal', hostelPortalRoutes);
router.use('/roommates', roommateRoutes);
router.use('/rooms', roomRoutes);
router.use('/bookings', bookingRoutes);
router.use('/issues', issueRoutes);
router.use('/messages', messageRoutes);
router.use('/payments', paymentRoutes);
router.use('/notifications', notificationRoutes);
router.use('/selections', selectionRoutes);
router.use('/whatsapp', whatsappRoutes);
router.use('/onboarding', onboardingRoutes);

// API root
router.get('/', (_req, res) => {
	res.json({ 
		message: 'HMS API v1',
		version: '1.0.0',
		endpoints: {
			auth: '/api/v1/auth',
			hostels: '/api/v1/hostels',
			hostel_portal: '/api/v1/hostel-portal',
			roommates: '/api/v1/roommates',
			rooms: '/api/v1/rooms',
			bookings: '/api/v1/bookings',
			issues: '/api/v1/issues',
			messages: '/api/v1/messages',
			payments: '/api/v1/payments',
			notifications: '/api/v1/notifications',
			selections: '/api/v1/selections',
			whatsapp: '/api/v1/whatsapp',
			onboarding: '/api/v1/onboarding'
		}
	});
});

export default router;
