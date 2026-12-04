import type { Metadata } from "next";
import GroupsView from "@/components/groups/GroupsView";

export const metadata: Metadata = {
  title: "Study Groups | StudyConnect",
  description: "Find, create and join study groups with your classmates.",
};

export default function GroupsPage() {
  return <GroupsView />;
}
