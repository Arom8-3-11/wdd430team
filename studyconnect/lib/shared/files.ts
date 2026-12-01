/** File rules shared by the upload form (UX) and the server (enforcement). */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // Vercel functions cap bodies near 4.5 MB.

export const ALLOWED_EXTENSIONS = [
  "pdf",
  "txt",
  "md",
  "png",
  "jpg",
  "jpeg",
  "docx",
  "pptx",
  "xlsx",
] as const;

export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number];

export const MIME_BY_EXTENSION: Record<AllowedExtension, string> = {
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  md: "text/plain; charset=utf-8",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export function getExtension(fileName: string): string {
  const index = fileName.lastIndexOf(".");
  return index === -1 ? "" : fileName.slice(index + 1).toLowerCase();
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Client-side pre-check; the server repeats it and also inspects content. */
export function checkFileForUpload(file: { name: string; size: number }) {
  const ext = getExtension(file.name);

  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    return `Unsupported file type. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}.`;
  }
  if (file.size === 0) return "The file is empty.";
  if (file.size > MAX_UPLOAD_BYTES) {
    return `The file is larger than ${formatBytes(MAX_UPLOAD_BYTES)}.`;
  }
  return null;
}
