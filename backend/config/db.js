import mongoose from 'mongoose';

let listenersRegistered = false;

function sanitizeErrorMessage(error) {
  const raw = error?.message || 'Unknown database connection error';
  return raw.replace(/\/\/[^@/\s]+@/g, '//***@');
}

function registerConnectionListeners() {
  if (listenersRegistered) {
    return;
  }
  listenersRegistered = true;

  mongoose.connection.on('error', (error) => {
    console.error(`MongoDB connection error: ${sanitizeErrorMessage(error)}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });
}

/**
 * Connect to MongoDB using MONGODB_URI before starting the HTTP server.
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    throw new Error('MONGODB_URI environment variable is required');
  }

  registerConnectionListeners();

  try {
    const connection = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(
      `MongoDB connected (database: ${connection.connection.name || 'default'})`
    );
    return connection;
  } catch (error) {
    throw new Error(`MongoDB connection failed: ${sanitizeErrorMessage(error)}`);
  }
}

/**
 * Gracefully close the active Mongoose connection.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('MongoDB connection closed');
  }
}
