import { randomUUID } from "node:crypto";

// Every test file gets its own throw-away database.
if (process.env.MONGODB_URI) {
  process.env.MONGODB_DB = `studyconnect_test_${randomUUID().slice(0, 8)}`;
}
