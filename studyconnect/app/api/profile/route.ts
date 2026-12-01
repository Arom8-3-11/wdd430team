import { ok } from "@/lib/api-response";
import { apiRoute, parseBody } from "@/lib/server/route";
import { toUserDTO, updateProfile } from "@/lib/server/services/users";
import { profileSchema } from "@/lib/validations/auth";

export const GET = apiRoute({}, async ({ user }) => ok(toUserDTO(user)));

export const PATCH = apiRoute({}, async ({ request, user }) => {
  const { name } = await parseBody(request, profileSchema);
  const updated = await updateProfile(user._id, name);
  return ok(toUserDTO(updated ?? user));
});
