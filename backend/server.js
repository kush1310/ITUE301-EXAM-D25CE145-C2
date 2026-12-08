require('dotenv').config();
require('./listeners/notificationListener');
const { connectDatabase } = require('./config/db');
const { createExpressApp } = require('./app');

/**
 * startServer
 *
 * Initializes the MongoDB connection, instantiates the Express application,
 * and starts listening on the configured PORT environment variable. Event
 * listeners are registered once on module load before incoming requests arrive.
 *
 * @returns {Promise<void>} - Resolves once the HTTP server is listening.
 */
async function startServer() {
  await connectDatabase();

  const port = Number(process.env.PORT) || 5000;
  const app = createExpressApp();

  app.listen(port, () => {
    console.log(`[SERVER] SwiftParcel API listening on http://localhost:${port}`);
  });
}

startServer();
