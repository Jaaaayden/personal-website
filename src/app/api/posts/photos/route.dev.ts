import { PostError } from "@/lib/blog/files";
import { refuseOtherMachines } from "@/lib/blog/local";
import { savePhoto } from "@/lib/blog/photos";

const MAX_BYTES = 50 * 1024 * 1024;

/**
 * Saves one photo from the editor at /write: the file itself is the body and
 * ?name= is what it was called. Exists under `npm run dev` only. Requiring an
 * image content type forces a CORS preflight, which fails, so other sites
 * can't post here (a form upload would skip it).
 */
export async function POST(request: Request) {
  const refused = refuseOtherMachines(request);
  if (refused) return refused;
  if (!request.headers.get("content-type")?.startsWith("image/")) {
    return Response.json({ error: "that isn't a photo" }, { status: 415 });
  }
  if (Number(request.headers.get("content-length")) > MAX_BYTES) {
    return Response.json({ error: "that photo is over 50MB" }, { status: 413 });
  }
  const name = new URL(request.url).searchParams.get("name") || "photo";
  try {
    const photo = new Uint8Array(await request.arrayBuffer());
    return Response.json({ src: await savePhoto(photo, name) });
  } catch (err) {
    if (err instanceof PostError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    console.error("saving a photo failed:", err);
    return Response.json(
      { error: "couldn't write the photo; see the terminal" },
      { status: 500 },
    );
  }
}
