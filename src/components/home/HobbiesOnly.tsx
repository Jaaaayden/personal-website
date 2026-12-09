"use client";

import { useSearchParams } from "next/navigation";

/**
 * Renders children only on the hobbies tab. Must be used inside a
 * <Suspense> boundary (useSearchParams requirement).
 */
export default function HobbiesOnly({
  children,
}: {
  children: React.ReactNode;
}) {
  return useSearchParams().get("tab") === "hobbies" ? <>{children}</> : null;
}
