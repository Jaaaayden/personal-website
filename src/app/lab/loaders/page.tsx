import type { Metadata } from "next";
import LoaderLab from "@/components/loading/LoaderLab";

export const metadata: Metadata = {
  title: "loaders · Jayden Le",
  description: "every loading animation this site has tried on",
  robots: { index: false },
};

export default function LoadersPage() {
  return <LoaderLab />;
}
