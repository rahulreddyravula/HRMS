import http from 'node:http';
import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import env from './config/environment.js';
import realtimeHub from './utils/realtimeHub.js';
import redisManager from './utils/redisClient.js';

let server;
let isShuttingDown = false;

const startServer = async () => {
  try {
    await connectDatabase();
    await redisManager.init();
    await realtimeHub.initRedisAdapter();
    server = http.createServer(app);
    realtimeHub.attachToServer(server);
    server.listen(env.port, () => {
      console.log(
        `[Server] PeopleHub HRMS API & WebSocket running in ${env.nodeEnv} mode on http://localhost:${env.port}/api/v1`
      );
    });
  } catch (error) {
    console.error('[Server] Startup aborted:', error.message);
    process.exit(1);
  }
};

const shutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`[Server] Received ${signal}. Shutting down gracefully...`);
  const forceExitTimer = setTimeout(() => {
    console.error('[Server] Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  if (server) {
    server.close(async () => {
      await redisManager.shutdown();
      await disconnectDatabase();
      process.exit(exitCode);
    });
  } else {
    await redisManager.shutdown();
    await disconnectDatabase();
    process.exit(exitCode);
  }
};

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled promise rejection:', reason);
});
process.on('uncaughtException', (error) => {
  console.error('[Server] Uncaught exception:', error);
  shutdown('uncaughtException', 1);
});

startServer();
