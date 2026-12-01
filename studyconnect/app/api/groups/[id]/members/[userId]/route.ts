import { ok } from "@/lib/api-response";
import { requireId } from "@/lib/server/ids";
import { apiRoute } from "@/lib/server/route";
import { removeMember } from "@/lib/server/services/groups";

type Params = { id: string; userId: string };

/** Owner (or admin) removes another member. */
export const DELETE = apiRoute<Params>({}, async ({ params, user }) => {
  await removeMember(
    user,
    requireId(params.id, "Group"),
    requireId(params.userId, "Member"),
  );
  return ok({ removed: true });
});
