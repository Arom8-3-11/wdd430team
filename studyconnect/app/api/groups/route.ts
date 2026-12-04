import { ok } from "@/lib/api-response";
import { apiRoute, parseBody, parseQuery } from "@/lib/server/route";
import { createGroup, listGroups } from "@/lib/server/services/groups";
import { groupQuerySchema, groupSchema } from "@/lib/validations/group";

export const GET = apiRoute({}, async ({ request, user }) => {
  const { items, meta } = await listGroups(
    user,
    parseQuery(request, groupQuerySchema),
  );
  return ok(items, 200, { meta });
});

export const POST = apiRoute({}, async ({ request, user }) => {
  const input = await parseBody(request, groupSchema);
  return ok(await createGroup(user, input), 201);
});
