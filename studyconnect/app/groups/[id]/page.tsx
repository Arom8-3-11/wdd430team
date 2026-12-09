import type { Metadata } from "next";
import { Suspense } from "react";
import GroupDetailView from "@/components/groups/GroupDetailView";

export const metadata: Metadata = {
  title: "Study Group",
  description: "Connect and collaborate with your study group.",
};

export default function GroupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // The id is only known per request, so it is read behind a Suspense boundary.
  return (
    <Suspense>
      <GroupDetailView params={params} />
    </Suspense>
  );
}
