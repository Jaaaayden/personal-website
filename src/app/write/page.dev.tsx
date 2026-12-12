import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Writer from "@/components/blog/Writer";
import { fileName } from "@/lib/blog/compose";
import { listPostFiles } from "@/lib/blog/files";
import { isThisMachine } from "@/lib/blog/local";

export const metadata: Metadata = { title: "write · Jayden Le" };

/** Today on this machine's clock, as YYYY-MM-DD. */
function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The blog editor. Exists under `npm run dev` only (see next.config.ts). */
export default async function WritePage(props: {
  searchParams: Promise<{ post?: string | string[] }>;
}) {
  if (!isThisMachine((await headers()).get("host"))) notFound(); // has drafts
  const { post } = await props.searchParams;
  return (
    <Writer
      initialFiles={listPostFiles()}
      initialFile={typeof post === "string" ? fileName(post, false) : null}
      today={today()}
    />
  );
}
