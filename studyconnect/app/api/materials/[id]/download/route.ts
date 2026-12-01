import { requireId } from "@/lib/server/ids";
import { apiRoute } from "@/lib/server/route";
import { readMaterialFile } from "@/lib/server/services/materials";

export const GET = apiRoute<{ id: string }>({}, async ({ params }) => {
  const { material, bytes } = await readMaterialFile(
    requireId(params.id, "Material"),
  );

  // Always a download (never rendered inline) and never sniffed, so an
  // uploaded file can't run as a page on our origin.
  const ascii = material.fileName
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/"/g, "");

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": material.mimeType,
      "Content-Length": String(bytes.length),
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(material.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
});
