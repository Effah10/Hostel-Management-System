import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { Server as SocketIOServer } from 'socket.io';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { connectToDatabase } from './config/db.js';
import apiRouter from './routes/index.js';
import { authenticateSocket, handleSocketConnection } from './sockets/socketHandler.js';
import { expireBookings } from './jobs/expireBookings.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config();

const app = express();
const server = http.createServer(app);

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Enable CORS
app.use(
	cors({
		origin: process.env.CLIENT_URL || '*',
		credentials: true,
		methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
		allowedHeaders: ['Content-Type', 'Authorization']
	})
);

// Body parsers
// Note: Paystack webhook needs raw body for signature verification
// So we need to handle it before JSON parser for webhook route
app.use('/api/v1/payments/paystack-webhook', express.raw({ type: 'application/json' }));
// WhatsApp webhook also needs raw body for signature verification
app.use('/api/v1/whatsapp/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files from uploads directory
app.use('/uploads', express.static(join(__dirname, 'uploads')));
// Serve documents directory
app.use('/uploads/documents', express.static(join(__dirname, 'uploads', 'documents')));
// Serve images directory
app.use('/uploads/images', express.static(join(__dirname, 'uploads', 'images')));

// Trust proxy for accurate IP addresses
app.set('trust proxy', 1);

// Health check
app.get('/health', (_req, res) => {
	res.status(200).json({ 
		status: 'ok', 
		service: 'hsm-backend',
		timestamp: new Date().toISOString(),
		uptime: process.uptime()
	});
});

// API routes
app.use('/api/v1', apiRouter);

// Socket.io setup with authentication
const io = new SocketIOServer(server, {
	cors: {
		origin: process.env.CLIENT_URL || '*',
		methods: ['GET', 'POST'],
		credentials: true
	},
	pingTimeout: 60000,
	pingInterval: 25000
});

// Socket authentication middleware
io.use(authenticateSocket);

// Socket connection handler
io.on('connection', handleSocketConnection(io));

// Error handling middleware
app.use((err, req, res, next) => {
	console.error('Error:', err.stack);
	
	if (err.name === 'ValidationError') {
		return res.status(400).json({
			success: false,
			message: 'Validation Error',
			errors: Object.values(err.errors).map(e => e.message)
		});
	}

	if (err.name === 'CastError') {
		return res.status(400).json({
			success: false,
			message: 'Invalid ID format'
		});
	}

	if (err.name === 'MongoError' && err.code === 11000) {
		return res.status(400).json({
			success: false,
			message: 'Duplicate field value',
			field: Object.keys(err.keyPattern)[0]
		});
	}

	res.status(err.status || 500).json({
		success: false,
		message: err.message || 'Internal Server Error'
	});
});

// 404 handler
app.use('*', (req, res) => {
	res.status(404).json({
		success: false,
		message: 'Route not found'
	});
});

// Start server after DB connection
const port = process.env.PORT || 5000;
connectToDatabase()
	.then(async () => {
		server.listen(port, async () => {
			console.log('🚀 HMS Backend Server Started');
			console.log(`📡 Server running on port ${port}`);
			console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
			console.log('📋 Available endpoints:');
			console.log('   GET  /health - Health check');
			console.log('   GET  /api/v1 - API information');
			console.log('   POST /api/v1/auth/register - User registration');
			console.log('   POST /api/v1/auth/login - User login');
			console.log('   POST /api/v1/auth/forgot-password - Forgot password');
			
			// Verify email connection on startup
			try {
				const { verifyEmailConnection } = await import('./utils/emailService.js');
				await verifyEmailConnection();
			} catch (error) {
				console.error('⚠️  Email service verification failed:', error.message);
			}
			console.log('   POST /api/v1/auth/reset-password/:token - Reset password');
			console.log('   GET  /api/v1/hostels - Get hostels');
			console.log('   GET  /api/v1/rooms - Get rooms');
			console.log('   POST /api/v1/bookings - Create booking');
			console.log('   POST /api/v1/issues - Report issue');
			console.log('   GET  /api/v1/messages - Get messages');
			console.log('   GET  /api/v1/notifications - Get notifications');
			console.log('🔌 Socket.io enabled for real-time communication');
			
			// Start booking expiration job (runs every 10 minutes)
			setInterval(async () => {
				try {
					const result = await expireBookings();
					if (result.expiredCount > 0) {
						console.log(`⏰ Expired ${result.expiredCount} booking(s)`);
					}
				} catch (error) {
					console.error('❌ Error in booking expiration job:', error);
				}
			}, 10 * 60 * 1000); // 10 minutes
			console.log('⏰ Booking expiration job started (runs every 10 minutes)');
		});
	})
	.catch((err) => {
		console.error('❌ Failed to start server due to DB error:', err);
		process.exit(1);
	});

// Graceful shutdown
process.on('SIGTERM', () => {
	console.log('SIGTERM received. Shutting down gracefully...');
	server.close(() => {
		console.log('Process terminated');
		process.exit(0);
	});
});

process.on('SIGINT', () => {
	console.log('SIGINT received. Shutting down gracefully...');
	server.close(() => {
		console.log('Process terminated');
		process.exit(0);
	});
});
