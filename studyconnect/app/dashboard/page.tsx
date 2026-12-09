import type { Metadata } from "next";
import DashboardView from "@/components/dashboard/DashboardView";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Dashboard",
  description: "Your assignments, deadlines, and progress at a glance.",
};

export default function DashboardPage() {
  return <DashboardView />;
}
