const app = require('./app');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');

let server;
let shutdownPromise;

async function startServer() {
  if (!env.mongoUri) {
    throw new Error('MONGO_URI must be configured before starting the server.');
  }
  if (!env.jwtSecret || Buffer.byteLength(env.jwtSecret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes before starting the server.');
  }

  await connectDB(env.mongoUri);
  server = await new Promise((resolve, reject) => {
    const listener = app.listen(env.port, () => resolve(listener));
    listener.once('error', reject);
  });

  process.once('SIGINT', () => handleShutdown('SIGINT'));
  process.once('SIGTERM', () => handleShutdown('SIGTERM'));
  console.log(`ResolveDesk API listening on port ${env.port}`);
  return server;
}

function shutdown() {
  if (!shutdownPromise) {
    shutdownPromise = (async () => {
      try {
        if (server && server.listening) {
          await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
          });
        }
      } finally {
        await disconnectDB();
      }
    })();
  }

  return shutdownPromise;
}

function handleShutdown(signal) {
  console.log(`${signal} received; shutting down gracefully.`);
  shutdown().then(
    () => {
      process.exitCode = 0;
    },
    (error) => {
      console.error('Graceful shutdown failed.', error);
      process.exitCode = 1;
    },
  );
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Failed to start ResolveDesk API.', error);
    process.exitCode = 1;
  });
}

module.exports = { startServer, shutdown };
