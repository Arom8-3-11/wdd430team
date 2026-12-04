import { ok } from "@/lib/api-response";
import { requireId } from "@/lib/server/ids";
import { apiRoute, parseBody } from "@/lib/server/route";
import {
  deleteMaterial,
  getMaterial,
  updateMaterial,
} from "@/lib/server/services/materials";
import { materialUpdateSchema } from "@/lib/validations/material";

type Params = { id: string };

export const GET = apiRoute<Params>({}, async ({ params, user }) =>
  ok(await getMaterial(user, requireId(params.id, "Material"))),
);

export const PATCH = apiRoute<Params>({}, async ({ request, params, user }) => {
  const id = requireId(params.id, "Material");
  const input = await parseBody(request, materialUpdateSchema);
  return ok(await updateMaterial(user, id, input));
});

export const DELETE = apiRoute<Params>({}, async ({ params, user }) => {
  await deleteMaterial(user, requireId(params.id, "Material"));
  return ok({ deleted: true });
});
