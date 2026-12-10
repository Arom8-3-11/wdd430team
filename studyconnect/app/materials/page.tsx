import type { Metadata } from "next";
import MaterialsView from "@/components/materials/MaterialsView";

export const metadata: Metadata = {
  title: "Study Materials",
  description: "Share, search and download study materials.",
};

export default function MaterialsPage() {
  return <MaterialsView />;
}
