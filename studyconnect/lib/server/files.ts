import { createHash } from "node:crypto";
import { ApiError } from "@/lib/server/errors";
import {
  ALLOWED_EXTENSIONS,
  MAX_UPLOAD_BYTES,
  MIME_BY_EXTENSION,
  getExtension,
  type AllowedExtension,
} from "@/lib/shared/files";

export type ValidatedFile = {
  fileName: string;
  mimeType: string;
  bytes: Buffer;
  sha256: string;
};

const startsWith = (bytes: Buffer, signature: number[]) =>
  signature.every((byte, i) => bytes[i] === byte);

const SIGNATURES: Partial<Record<AllowedExtension, (b: Buffer) => boolean>> = {
  pdf: (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46, 0x2d]), // %PDF-
  png: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  jpg: (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  jpeg: (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  // Office Open XML files are ZIP containers.
  docx: (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]),
  pptx: (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]),
  xlsx: (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]),
};

function isPlainText(bytes: Buffer) {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

/** Strips paths and control characters; never trusts the client's name. */
export function sanitizeFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f"<>:*?|]/g, "")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 120);

  return cleaned || "file";
}

/**
 * Accepts an upload only if the extension is on the allow-list, the size is
 * within limits, and the bytes really look like that file type.
 */
export async function validateUpload(file: File): Promise<ValidatedFile> {
  const fileName = sanitizeFileName(file.name);
  const ext = getExtension(fileName);

  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    throw new ApiError(
      415,
      "UNSUPPORTED_FILE_TYPE",
      `Unsupported file type. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}.`,
    );
  }

  if (file.size === 0) {
    throw new ApiError(422, "EMPTY_FILE", "The file is empty.");
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(
      413,
      "FILE_TOO_LARGE",
      `The file is larger than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`,
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const extension = ext as AllowedExtension;
  const matches =
    extension === "txt" || extension === "md"
      ? isPlainText(bytes)
      : (SIGNATURES[extension]?.(bytes) ?? false);

  if (!matches) {
    throw new ApiError(
      415,
      "FILE_CONTENT_MISMATCH",
      "The file content doesn't match its extension.",
    );
  }

  return {
    fileName,
    mimeType: MIME_BY_EXTENSION[extension],
    bytes,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}
