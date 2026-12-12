import { PostError } from "@/lib/blog/files";
import { refuseOtherMachines } from "@/lib/blog/local";
import { renamePhoto } from "@/lib/blog/renames";
import { readJsonObject } from "@/lib/jsonBody";

/** Renames a photo from the editor at /write. `npm run dev` only. */
export async function POST(request: Request) {
  const refused = refuseOtherMachines(request);
  if (refused) return refused;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  try {
    return Response.json({ src: renamePhoto(String(body.src), String(body.name)) });
  } catch (err) {
    if (err instanceof PostError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    console.error("renaming a photo failed:", err);
    return Response.json(
      { error: "couldn't rename the photo; see the terminal" },
      { status: 500 },
    );
  }
}
