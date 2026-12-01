import { ok } from "@/lib/api-response";
import { apiRoute, parseBody, parseQuery } from "@/lib/server/route";
import {
  createAssignment,
  listAssignments,
} from "@/lib/server/services/assignments";
import {
  assignmentQuerySchema,
  assignmentSchema,
} from "@/lib/validations/assignment";

export const GET = apiRoute({}, async ({ request, user }) => {
  const { items, meta } = await listAssignments(
    user._id,
    parseQuery(request, assignmentQuerySchema),
  );
  return ok(items, 200, { meta });
});

export const POST = apiRoute({}, async ({ request, user }) => {
  const input = await parseBody(request, assignmentSchema);
  return ok(await createAssignment(user._id, input), 201);
});
