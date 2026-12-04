import { MongoClient, ObjectId, type Binary, type Db } from "mongodb";
import { getMongoConfig } from "@/lib/server/config";

export type UserRole = "student" | "admin";
export type AssignmentStatusValue = "todo" | "in-progress" | "done";

export type UserDoc = {
  _id: ObjectId;
  name: string;
  email: string;
  /** Lower-cased email used for the unique index. */
  emailKey: string;
  /** null for accounts created through GitHub/Google (no password set yet). */
  passwordHash: string | null;
  /** Provider -> the provider's stable user id, for linked social logins. */
  oauth?: Partial<Record<"github" | "google", string>>;
  role: UserRole;
  createdAt: Date;
};

export type PasswordResetDoc = {
  _id: ObjectId;
  /** SHA-256 of the emailed token. The raw token is never stored. */
  tokenHash: string;
  userId: ObjectId;
  createdAt: Date;
  expiresAt: Date;
};

export type SessionDoc = {
  _id: ObjectId;
  /** SHA-256 of the cookie token. The raw token is never stored. */
  tokenHash: string;
  userId: ObjectId;
  createdAt: Date;
  expiresAt: Date;
};

export type AssignmentDoc = {
  _id: ObjectId;
  ownerId: ObjectId;
  title: string;
  description: string;
  course: string;
  dueDate: Date;
  status: AssignmentStatusValue;
  /** Unique per owner: blocks double submits of the same assignment. */
  dedupeKey: string;
  createdAt: Date;
  updatedAt: Date;
};

export type GroupDoc = {
  _id: ObjectId;
  ownerId: ObjectId;
  name: string;
  nameKey: string;
  subject: string;
  description: string;
  memberCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type GroupMemberDoc = {
  _id: ObjectId;
  groupId: ObjectId;
  userId: ObjectId;
  role: "owner" | "member";
  joinedAt: Date;
};

export type MaterialDoc = {
  _id: ObjectId;
  ownerId: ObjectId;
  title: string;
  subject: string;
  description: string;
  /** Plain-text study notes. A material has a file, notes, or both. */
  notes?: string;
  /** File fields are absent for notes-only materials. */
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  fileSha256?: string;
  /** Vercel Blob URL. Legacy rows stored bytes in `materialFiles` instead. */
  blobUrl?: string;
  createdAt: Date;
  updatedAt: Date;
};

/** Legacy storage (pre-Vercel Blob); kept so old uploads stay downloadable. */
export type MaterialFileDoc = {
  /** Same value as the owning material's `_id`. */
  _id: ObjectId;
  data: Binary;
};

type MongoState = {
  client?: Promise<MongoClient>;
  ready?: Promise<void>;
};

// Reused across hot reloads and warm serverless invocations.
const globalState = globalThis as typeof globalThis & {
  __studyconnectMongo?: MongoState;
};
const state: MongoState = (globalState.__studyconnectMongo ??= {});

export async function getDb(): Promise<Db> {
  const { uri, dbName } = getMongoConfig();

  state.client ??= new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 10,
  })
    .connect()
    .catch((error: unknown) => {
      state.client = undefined;
      throw error;
    });

  const db = (await state.client).db(dbName);

  state.ready ??= createIndexes(db).catch((error: unknown) => {
    state.ready = undefined;
    throw error;
  });
  await state.ready;

  return db;
}

/** Closes the shared connection (used by tests and scripts). */
export async function closeDb() {
  const client = state.client;
  state.client = undefined;
  state.ready = undefined;
  if (client) await (await client).close();
}

export async function collections() {
  const db = await getDb();

  return {
    users: db.collection<UserDoc>("users"),
    sessions: db.collection<SessionDoc>("sessions"),
    passwordResets: db.collection<PasswordResetDoc>("passwordResets"),
    assignments: db.collection<AssignmentDoc>("assignments"),
    groups: db.collection<GroupDoc>("groups"),
    groupMembers: db.collection<GroupMemberDoc>("groupMembers"),
    materials: db.collection<MaterialDoc>("materials"),
    materialFiles: db.collection<MaterialFileDoc>("materialFiles"),
  };
}

async function createIndexes(db: Db) {
  await Promise.all([
    db.collection("users").createIndex({ emailKey: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true }),
    db
      .collection("passwordResets")
      .createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection("passwordResets").createIndex({ userId: 1 }),
    db
      .collection("assignments")
      .createIndex({ ownerId: 1, dedupeKey: 1 }, { unique: true }),
    db.collection("assignments").createIndex({ ownerId: 1, dueDate: 1 }),
    db.collection("assignments").createIndex({ ownerId: 1, status: 1 }),
    db
      .collection("groups")
      .createIndex({ ownerId: 1, nameKey: 1 }, { unique: true }),
    db.collection("groups").createIndex({ createdAt: -1 }),
    db
      .collection("groupMembers")
      .createIndex({ groupId: 1, userId: 1 }, { unique: true }),
    db.collection("groupMembers").createIndex({ userId: 1 }),
    ensureMaterialDedupeIndex(db),
    db.collection("materials").createIndex({ createdAt: -1 }),
  ]);

  // TTL index: MongoDB deletes expired sessions by itself. It is only a
  // cleanup aid (expiry is also checked on every request and when a new
  // session is created), so servers that lack TTL support don't block startup.
  for (const name of ["sessions", "passwordResets"]) {
    try {
      await db
        .collection(name)
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    } catch (error) {
      console.warn(`Could not create the ${name} TTL index:`, error);
    }
  }
}

/**
 * Unique per owner+file, but only for materials that actually have a file:
 * notes-only materials have no `fileSha256` and must not collide with each
 * other. Replaces the older non-partial version of the index if present.
 */
async function ensureMaterialDedupeIndex(db: Db) {
  const create = () =>
    db.collection("materials").createIndex(
      { ownerId: 1, fileSha256: 1 },
      {
        unique: true,
        partialFilterExpression: { fileSha256: { $exists: true } },
      },
    );

  try {
    await create();
  } catch (error) {
    const { code } = (error ?? {}) as { code?: number };
    // 85/86: an index with the same keys but different options exists.
    if (code !== 85 && code !== 86) throw error;
    await db.collection("materials").dropIndex("ownerId_1_fileSha256_1");
    await create();
  }
}

/** Returns null (instead of throwing) for malformed ids. */
export function parseObjectId(value: string): ObjectId | null {
  return /^[0-9a-f]{24}$/i.test(value) ? new ObjectId(value) : null;
}

/** Escapes user input so it can be used in a `$regex` safely. */
export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
