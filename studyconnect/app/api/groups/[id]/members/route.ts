import { ok } from "@/lib/api-response";
import { requireId } from "@/lib/server/ids";
import { apiRoute } from "@/lib/server/route";
import {
  joinGroup,
  leaveGroup,
  listMembers,
} from "@/lib/server/services/groups";

type Params = { id: string };

/** Members-only: lists who is in the group. */
export const GET = apiRoute<Params>({}, async ({ params, user }) =>
  ok(await listMembers(user, requireId(params.id, "Group"))),
);

/** Join as the current user. Repeating the request is harmless. */
export const POST = apiRoute<Params>({}, async ({ params, user }) =>
  ok(await joinGroup(user, requireId(params.id, "Group"))),
);

/** Leave as the current user. */
export const DELETE = apiRoute<Params>({}, async ({ params, user }) =>
  ok(await leaveGroup(user, requireId(params.id, "Group"))),
);
