import mongoose from 'mongoose';
import env from './environment.js';

let transactionsSupported = false;

/**
 * Checks whether the connected MongoDB server runs as a replica set or mongos,
 * which is required for multi-document ACID transactions.
 */
const detectTransactionSupport = async () => {
  try {
    const adminDb = mongoose.connection.db.admin();
    const hello = await adminDb.command({ hello: 1 });
    transactionsSupported = Boolean(hello.setName || hello.msg === 'isdbgrid');
    if (transactionsSupported) {
      console.log('[Database] MongoDB replica set detected — ACID transactions enabled.');
    } else {
      console.log(
        '[Database] Standalone MongoDB instance detected — using safe non-transactional fallback. (Configure a single-node replica set to enable multi-document transactions.)'
      );
    }
  } catch {
    transactionsSupported = false;
  }
};

const maskMongoUri = (uri) => uri.replace(/(\/\/[^:/?#]+:)[^@]+(@)/, '$1***$2');

export const isTransactionSupported = () => transactionsSupported;

export const connectDatabase = async () => {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (error) => {
    console.error('[Database] MongoDB runtime error:', error.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[Database] MongoDB disconnected.');
  });

  try {
    const connection = await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
    });

    const { host, port, name } = connection.connection;
    const hostPort = port ? `${host}:${port}` : host;
    console.log(`[Database] Connected to MongoDB at ${hostPort}/${name}`);

    await detectTransactionSupport();
    return connection;
  } catch (error) {
    console.error(
      `[Database] Failed to connect to MongoDB (${maskMongoUri(env.mongodbUri)}):`,
      error.message
    );
    throw error;
  }
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[Database] MongoDB connection closed.');
  }
};
