import fs from 'fs';
import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  let uri = env.mongoUri;
  let usingEmbedded = false;

  if (!uri) {
    // Attempt local default mongod first only briefly; fallback to embedded mongodb-memory-server
    try {
      await mongoose.connect('mongodb://127.0.0.1:27017/area-connect', {
        serverSelectionTimeoutMS: 1200,
      });
      console.log('[DB] Connected to local MongoDB at mongodb://127.0.0.1:27017/area-connect');
      return mongoose.connection;
    } catch {
      // Proceed to embedded MongoDB server
    }

    const { MongoMemoryServer } = await import('mongodb-memory-server');
    fs.mkdirSync(env.mongoDataDir, { recursive: true });
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'area-connect',
        dbPath: env.mongoDataDir,
        storageEngine: 'wiredTiger',
      },
    });
    uri = memoryServer.getUri('area-connect');
    usingEmbedded = true;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  if (usingEmbedded) {
    console.log('[DB] Connected to persistent embedded MongoDB (.mongo-data/wiredTiger)');
  } else {
    console.log('[DB] Connected to MongoDB via MONGO_URI');
  }

  return mongoose.connection;
}

export async function closeDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
