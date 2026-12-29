import { MongoClient, type Db, type Collection, type Document } from "mongodb";
import { getEnv } from "./env";

declare global {
  var __senuMongoClientPromise: Promise<MongoClient> | undefined;
  var __senuTestDbOverride: Db | undefined;
}

export function setTestDb(db: Db | undefined) {
  globalThis.__senuTestDbOverride = db;
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!globalThis.__senuMongoClientPromise) {
    const env = getEnv();
    if (!env.MONGODB_URI) {
      throw new Error(
        "MONGODB_URI is not configured. Set MONGODB_URI in .env.local pointing to your dedicated LMS MongoDB database."
      );
    }
    const client = new MongoClient(env.MONGODB_URI, {
      maxPoolSize: 15,
      minPoolSize: 1,
      serverSelectionTimeoutMS: 8000,
    });
    globalThis.__senuMongoClientPromise = client.connect();
  }
  return globalThis.__senuMongoClientPromise;
}

export async function getDb(): Promise<Db> {
  if (globalThis.__senuTestDbOverride) {
    return globalThis.__senuTestDbOverride;
  }
  const client = await getMongoClient();
  const env = getEnv();
  return client.db(env.MONGODB_DB_NAME);
}

export async function getCollection<T extends Document>(
  name: string
): Promise<Collection<T>> {
  const db = await getDb();
  return db.collection<T>(name);
}

/**
 * Atomic, concurrency-safe counter using MongoDB findOneAndUpdate($inc).
 * Used for immutable LMS IDs (e.g., LMS-000001) and Certificate IDs.
 */
export async function nextSequence(counterId: string): Promise<number> {
  const db = await getDb();
  const counters = db.collection<{ _id: string; seq: number }>("counters");
  const result = await counters.findOneAndUpdate(
    { _id: counterId },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );
  if (!result || typeof result.seq !== "number") {
    throw new Error(`Failed to allocate atomic sequence for ${counterId}`);
  }
  return result.seq;
}

export function formatLmsId(seq: number): string {
  return `LMS-${String(seq).padStart(6, "0")}`;
}
