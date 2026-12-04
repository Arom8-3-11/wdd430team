import { ok } from "@/lib/api-response";
import { requireId } from "@/lib/server/ids";
import { apiRoute, parseBody } from "@/lib/server/route";
import {
  deleteGroup,
  getGroup,
  updateGroup,
} from "@/lib/server/services/groups";
import { groupUpdateSchema } from "@/lib/validations/group";

type Params = { id: string };

export const GET = apiRoute<Params>({}, async ({ params, user }) =>
  ok(await getGroup(user, requireId(params.id, "Group"))),
);

export const PATCH = apiRoute<Params>({}, async ({ request, params, user }) => {
  const id = requireId(params.id, "Group");
  const input = await parseBody(request, groupUpdateSchema);
  return ok(await updateGroup(user, id, input));
});

export const DELETE = apiRoute<Params>({}, async ({ params, user }) => {
  await deleteGroup(user, requireId(params.id, "Group"));
  return ok({ deleted: true });
});
