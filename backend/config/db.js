import dns from 'node:dns';
import mongoose from 'mongoose';

/**
 * Connect to MongoDB Atlas using the MONGODB_URI environment variable.
 * Includes a fallback to public DNS resolvers when Windows/ISP DNS refuses SRV lookups.
 */
const connectDB = async () => {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Please copy backend/.env.example to backend/.env and add your MongoDB Atlas connection string.'
    );
  }

  const options = { serverSelectionTimeoutMS: 10000 };

  try {
    const conn = await mongoose.connect(uri, options);
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    const isSrvDnsError =
      uri.startsWith('mongodb+srv://') &&
      /querySrv|EREFUSED|ECONNREFUSED/i.test(error?.message || '');

    if (!isSrvDnsError) {
      throw error;
    }

    console.warn('SRV DNS lookup failed with system DNS; retrying with 8.8.8.8 / 1.1.1.1...');
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    const conn = await mongoose.connect(uri, options);
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  }
};

export default connectDB;
