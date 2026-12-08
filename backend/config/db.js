const mongoose = require('mongoose');

/**
 * connectDatabase
 *
 * Establishes a connection to the MongoDB instance configured by the MONGO_URI
 * environment variable using Mongoose. Terminates the Node process with exit
 * code 1 if the URI is missing or if the initial connection fails so the server
 * never runs in a half-initialized state.
 *
 * @param   {string} [mongoUri=process.env.MONGO_URI] - Valid MongoDB connection string.
 * @returns {Promise<typeof mongoose>}                - Resolves with the active Mongoose instance.
 * @validates                                         - Presence of non-empty MONGO_URI string.
 * @edge-cases                                        - Exits process on missing URI or connection failure.
 */
async function connectDatabase(mongoUri = process.env.MONGO_URI) {
  if (!mongoUri || typeof mongoUri !== 'string' || !mongoUri.trim()) {
    console.error('[DB] MONGO_URI is not defined in environment variables.');
    process.exit(1);
  }

  try {
    const connection = await mongoose.connect(mongoUri);
    console.log(`[DB] Connected to MongoDB host: ${connection.connection.host}`);
    return connection;
  } catch (error) {
    console.error(`[DB] Connection error: ${error.message}`);
    process.exit(1);
  }
}

module.exports = { connectDatabase };
