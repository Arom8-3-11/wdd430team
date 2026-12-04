import { ok } from "@/lib/api-response";
import { requireId } from "@/lib/server/ids";
import { apiRoute, parseBody } from "@/lib/server/route";
import {
  deleteAssignment,
  getAssignment,
  updateAssignment,
} from "@/lib/server/services/assignments";
import { assignmentUpdateSchema } from "@/lib/validations/assignment";

type Params = { id: string };

export const GET = apiRoute<Params>({}, async ({ params, user }) =>
  ok(await getAssignment(user._id, requireId(params.id, "Assignment"))),
);

export const PATCH = apiRoute<Params>({}, async ({ request, params, user }) => {
  const id = requireId(params.id, "Assignment");
  const input = await parseBody(request, assignmentUpdateSchema);
  return ok(await updateAssignment(user._id, id, input));
});

export const DELETE = apiRoute<Params>({}, async ({ params, user }) => {
  await deleteAssignment(user._id, requireId(params.id, "Assignment"));
  return ok({ deleted: true });
});
