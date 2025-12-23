import mongoose from 'mongoose';

export async function connectToDatabase() {
	const mongoUri = process.env.MONGO_URI;
	if (!mongoUri) {
		throw new Error('MONGO_URI is not set');
	}

	mongoose.set('strictQuery', true);

	await mongoose.connect(mongoUri, {
		// Mongoose 8 default options are sufficient
	});

	console.log('MongoDB connected');
}
