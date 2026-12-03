require('dotenv').config();
const http = require('node:http');
const app = require('./app');
const connectDatabase = require('./config/db');
const { getEnv } = require('./config/env');
const models = [
  require('./models/User'),
  require('./models/Device'),
  require('./models/Session'),
  require('./models/Allowlist'),
  require('./models/Schedule'),
];

async function startServer() {
  const env = getEnv();
  await connectDatabase(env.MONGODB_URI);
  await Promise.all(models.map((model) => model.init()));
  const server = http.createServer(app);

  server.listen(env.PORT, () => {
    console.log(`FocusGuard API listening on port ${env.PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received; closing server`);
    server.close(async (error) => {
      if (error) {
        console.error('HTTP server shutdown failed', error);
        process.exitCode = 1;
      }
      await require('mongoose').disconnect();
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('Unable to start FocusGuard API', error.message);
  process.exitCode = 1;
});
