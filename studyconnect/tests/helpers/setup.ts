import { randomUUID } from "node:crypto";

process.env.AUTH_SECRET ??= "test-only-auth-secret-not-for-production";
process.env.AUTH_TRUST_HOST = "true";

// Every test file gets its own throw-away database.
if (process.env.MONGODB_URI) {
  process.env.MONGODB_DB = `studyconnect_test_${randomUUID().slice(0, 8)}`;
}
