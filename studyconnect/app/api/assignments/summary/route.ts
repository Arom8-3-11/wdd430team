import { ok } from "@/lib/api-response";
import { apiRoute } from "@/lib/server/route";
import {
  listCourses,
  summarizeForOwner,
} from "@/lib/server/services/assignments";

export const GET = apiRoute({}, async ({ user }) => {
  const [summary, courses] = await Promise.all([
    summarizeForOwner(user._id),
    listCourses(user._id),
  ]);
  return ok({ ...summary, courses });
});
