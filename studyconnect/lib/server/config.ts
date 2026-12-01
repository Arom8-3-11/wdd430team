export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

export const IS_PRODUCTION = process.env.NODE_ENV === "production";

/** Reads database settings lazily so builds don't need secrets. */
export function getMongoConfig() {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    throw new ConfigError(
      "MONGODB_URI is not set. Copy .env.example to .env.local and fill it in.",
    );
  }

  return { uri, dbName: process.env.MONGODB_DB?.trim() || "studyconnect" };
}
