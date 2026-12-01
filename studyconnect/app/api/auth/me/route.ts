import { ok } from "@/lib/api-response";
import { apiRoute } from "@/lib/server/route";
import { toUserDTO } from "@/lib/server/services/users";

export const GET = apiRoute({}, async ({ user }) => ok(toUserDTO(user)));
