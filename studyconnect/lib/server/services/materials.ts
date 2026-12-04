import type { MaterialDTO } from "@/lib/shared/types";
import { ObjectId, type Filter } from "mongodb";
import { pageMeta, skipFor } from "@/lib/server/pagination";
import {
  collections,
  escapeRegex,
  type MaterialDoc,
  type UserDoc,
} from "@/lib/server/db";
import {
  ApiError,
  conflict,
  forbidden,
  notFound,
  isDuplicateKeyError,
} from "@/lib/server/errors";
import type { ValidatedFile } from "@/lib/server/files";
import { deleteBlob, readBlob, uploadMaterialBlob } from "@/lib/server/storage";
import { namesById } from "@/lib/server/services/users";
import type {
  MaterialMetaInput,
  MaterialQuery,
  MaterialUpdateInput,
} from "@/lib/validations/material";

const canManage = (user: UserDoc, material: MaterialDoc) =>
  user.role === "admin" || material.ownerId.equals(user._id);

async function toDTOs(
  items: MaterialDoc[],
  user: UserDoc,
): Promise<MaterialDTO[]> {
  const names = await namesById(items.map((m) => m.ownerId));

  return items.map((m) => ({
    id: m._id.toHexString(),
    title: m.title,
    subject: m.subject,
    description: m.description,
    notes: m.notes ?? "",
    fileName: m.fileName ?? null,
    mimeType: m.mimeType ?? null,
    sizeBytes: m.sizeBytes ?? null,
    uploaderName: names.get(m.ownerId.toHexString()) ?? "Unknown",
    isOwner: m.ownerId.equals(user._id),
    canManage: canManage(user, m),
    createdAt: m.createdAt.toISOString(),
  }));
}

export async function listMaterials(user: UserDoc, query: MaterialQuery) {
  const { materials } = await collections();
  const filter: Filter<MaterialDoc> = {};

  if (query.mine) filter.ownerId = user._id;

  if (query.subject) {
    filter.subject = {
      $regex: `^${escapeRegex(query.subject)}$`,
      $options: "i",
    };
  }

  if (query.q) {
    const rx = { $regex: escapeRegex(query.q), $options: "i" };
    filter.$or = [
      { title: rx },
      { subject: rx },
      { description: rx },
      { notes: rx },
    ];
  }

  const [items, total] = await Promise.all([
    materials
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skipFor(query.page, query.pageSize))
      .limit(query.pageSize)
      .toArray(),
    materials.countDocuments(filter),
  ]);

  return {
    items: await toDTOs(items, user),
    meta: pageMeta(query.page, query.pageSize, total),
  };
}

async function requireMaterial(id: ObjectId) {
  const { materials } = await collections();
  const material = await materials.findOne({ _id: id });
  if (!material) throw notFound("Material");
  return material;
}

export async function getMaterial(user: UserDoc, id: ObjectId) {
  return (await toDTOs([await requireMaterial(id)], user))[0];
}

export async function createMaterial(
  user: UserDoc,
  meta: MaterialMetaInput,
  file: ValidatedFile | null,
) {
  const { materials } = await collections();

  // Upload to Vercel Blob first; a failed upload leaves no database row.
  const stored = file
    ? await uploadMaterialBlob(file.fileName, file.bytes, file.mimeType)
    : null;

  const now = new Date();
  const doc: MaterialDoc = {
    _id: new ObjectId(),
    ownerId: user._id,
    title: meta.title,
    subject: meta.subject,
    description: meta.description,
    notes: meta.notes,
    ...(file && stored
      ? {
          fileName: file.fileName,
          mimeType: file.mimeType,
          sizeBytes: file.bytes.length,
          fileSha256: file.sha256,
          blobUrl: stored.url,
        }
      : {}),
    createdAt: now,
    updatedAt: now,
  };

  try {
    await materials.insertOne(doc);
  } catch (error) {
    if (stored) await deleteBlob(stored.url);
    if (isDuplicateKeyError(error)) {
      throw conflict(
        "DUPLICATE_MATERIAL",
        "You already shared this exact file.",
      );
    }
    throw error;
  }

  return (await toDTOs([doc], user))[0];
}

export async function updateMaterial(
  user: UserDoc,
  id: ObjectId,
  input: MaterialUpdateInput,
) {
  const material = await requireMaterial(id);
  if (!canManage(user, material))
    throw forbidden("Only the uploader can edit this material.");

  const notes = input.notes ?? material.notes ?? "";
  if (!material.fileName && !notes) {
    throw new ApiError(
      422,
      "VALIDATION_ERROR",
      "This material has no file, so it needs notes.",
      [{ field: "notes", message: "Notes are required without a file." }],
    );
  }

  const { materials } = await collections();
  const updated = await materials.findOneAndUpdate(
    { _id: id },
    {
      $set: {
        title: input.title ?? material.title,
        subject: input.subject ?? material.subject,
        description: input.description ?? material.description,
        notes,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
  if (!updated) throw notFound("Material");

  return (await toDTOs([updated], user))[0];
}

export async function deleteMaterial(user: UserDoc, id: ObjectId) {
  const material = await requireMaterial(id);
  if (!canManage(user, material))
    throw forbidden("Only the uploader can delete this material.");

  const { materials, materialFiles } = await collections();
  await materials.deleteOne({ _id: id });
  await materialFiles.deleteOne({ _id: id }); // legacy rows
  if (material.blobUrl) await deleteBlob(material.blobUrl);
}

export async function readMaterialFile(id: ObjectId) {
  const material = await requireMaterial(id);

  if (!material.fileName || !material.mimeType) {
    throw new ApiError(
      404,
      "NO_FILE",
      "This material has notes only; there is no file to download.",
    );
  }

  let bytes: Buffer;
  if (material.blobUrl) {
    bytes = await readBlob(material.blobUrl);
  } else {
    // Legacy uploads stored before the move to Vercel Blob.
    const { materialFiles } = await collections();
    const file = await materialFiles.findOne({ _id: id });
    if (!file) throw notFound("File");
    bytes = Buffer.from(file.data.buffer);
  }

  return {
    fileName: material.fileName,
    mimeType: material.mimeType,
    bytes,
  };
}
