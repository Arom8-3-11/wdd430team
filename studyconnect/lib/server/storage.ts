import { del, put } from "@vercel/blob";
import { ApiError } from "@/lib/server/errors";

/**
 * File storage for shared study materials, backed by Vercel Blob (the
 * team-approved provider, see docs/TECH_DECISIONS.md). Blobs get a random
 * URL suffix and are only handed out through the session-checked download
 * route, which proxies the bytes instead of exposing the blob URL.
 */

export type StoredBlob = { url: string; pathname: string };

function requireToken() {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    throw new ApiError(
      503,
      "STORAGE_UNAVAILABLE",
      "File storage is not configured. Set BLOB_READ_WRITE_TOKEN (see docs/TECH_DECISIONS.md).",
    );
  }
  return token;
}

/** Uploads a validated material file. Throws a clear error on failure. */
export async function uploadMaterialBlob(
  fileName: string,
  bytes: Buffer,
  contentType: string,
): Promise<StoredBlob> {
  const token = requireToken();

  try {
    const blob = await put(
      `materials/${fileName}`,
      new Blob([new Uint8Array(bytes)], { type: contentType }),
      { access: "public", addRandomSuffix: true, contentType, token },
    );
    return { url: blob.url, pathname: blob.pathname };
  } catch (error) {
    console.error("Blob upload failed:", error);
    throw new ApiError(
      502,
      "UPLOAD_FAILED",
      "The file could not be stored. Please try again.",
    );
  }
}

/** Reads a stored file back for the download proxy. */
export async function readBlob(url: string): Promise<Buffer> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch (error) {
    console.error("Blob download failed:", error);
    throw downloadFailed();
  }
  if (!response.ok) throw downloadFailed();
  return Buffer.from(await response.arrayBuffer());
}

const downloadFailed = () =>
  new ApiError(
    502,
    "DOWNLOAD_FAILED",
    "The file could not be retrieved from storage. Please try again.",
  );

/** Best-effort removal; a leftover blob must never block deleting a material. */
export async function deleteBlob(url: string) {
  try {
    await del(url, { token: requireToken() });
  } catch (error) {
    console.warn("Could not delete blob (continuing):", error);
  }
}
