import { ok } from "@/lib/api-response";
import { ApiError } from "@/lib/server/errors";
import { validateUpload } from "@/lib/server/files";
import { apiRoute, parseQuery } from "@/lib/server/route";
import { createMaterial, listMaterials } from "@/lib/server/services/materials";
import { MAX_UPLOAD_BYTES } from "@/lib/shared/files";
import {
  materialMetaSchema,
  materialQuerySchema,
} from "@/lib/validations/material";

export const GET = apiRoute({}, async ({ request, user }) => {
  const { items, meta } = await listMaterials(
    user,
    parseQuery(request, materialQuerySchema),
  );
  return ok(items, 200, { meta });
});

export const POST = apiRoute({}, async ({ request, user }) => {
  // Reject oversized bodies before buffering them.
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) {
    throw new ApiError(413, "FILE_TOO_LARGE", "The upload is too large.");
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new ApiError(
      400,
      "INVALID_FORM",
      "Send the upload as multipart form data.",
    );
  }

  const meta = materialMetaSchema.parse({
    title: form.get("title") ?? undefined,
    subject: form.get("subject") ?? undefined,
    description: form.get("description") ?? undefined,
    notes: form.get("notes") ?? undefined,
  });

  // An untouched <input type="file"> submits an empty, nameless file.
  const field = form.get("file");
  const file =
    field instanceof File && !(field.size === 0 && field.name === "")
      ? field
      : null;

  if (!file && !meta.notes) {
    throw new ApiError(
      422,
      "VALIDATION_ERROR",
      "Attach a file or add notes.",
      [{ field: "file", message: "Attach a file or add notes." }],
    );
  }

  const validated = file ? await validateUpload(file) : null;
  return ok(await createMaterial(user, meta, validated), 201);
});
