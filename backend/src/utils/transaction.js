import mongoose from 'mongoose';
import { isTransactionSupported } from '../config/database.js';

const isUnsupportedTransactionError = (error) => {
  if (!error) return false;
  return (
    error.code === 20 ||
    error.codeName === 'IllegalOperation' ||
    (typeof error.message === 'string' &&
      error.message.includes('Transaction numbers are only allowed on a replica set'))
  );
};

/**
 * Executes work inside a MongoDB ACID transaction when supported by the
 * connected topology (replica set / mongos). Falls back cleanly to direct
 * execution on standalone local MongoDB Community Server instances.
 *
 * @param {(session: import('mongoose').ClientSession | null) => Promise<any>} work
 */
export const runInTransaction = async (work) => {
  if (!isTransactionSupported()) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    if (isUnsupportedTransactionError(error)) {
      return work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

export const withSessionOption = (session) => (session ? { session } : {});
