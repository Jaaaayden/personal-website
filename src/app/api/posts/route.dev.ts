import { listPostFiles, PostError, savePost } from "@/lib/blog/files";
import { refuseOtherMachines } from "@/lib/blog/local";
import { settleRenames } from "@/lib/blog/renames";
import { readJsonObject } from "@/lib/jsonBody";

/** Far past any real post; the 64KB the public forms get is not. */
const MAX_POST_BYTES = 5 * 1024 * 1024;

/** Saves one post from the editor at /write. Exists under `npm run dev` only. */
export async function POST(request: Request) {
  const refused = refuseOtherMachines(request);
  if (refused) return refused;
  const body = await readJsonObject(request, MAX_POST_BYTES);
  if (body instanceof Response) return body;

  const text = (key: string) => {
    const value = body[key];
    return typeof value === "string" ? value : "";
  };
  try {
    const file = savePost(
      {
        slug: text("slug"),
        title: text("title"),
        date: text("date"),
        summary: text("summary"),
        tags: text("tags"),
        body: text("body"),
      },
      body.draft !== false,
      text("from")
        ? { file: text("from"), version: Number(body.version) }
        : null,
    );
    try {
      settleRenames();
    } catch (err) {
      // The post is saved by now; a leftover photo is no reason to say it isn't.
      console.error("tidying renamed photos failed:", err);
    }
    return Response.json({ file, files: listPostFiles() });
  } catch (err) {
    if (err instanceof PostError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    console.error("saving a post failed:", err);
    return Response.json(
      { error: "couldn't write the file; see the terminal" },
      { status: 500 },
    );
  }
}
