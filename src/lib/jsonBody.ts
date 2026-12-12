/**
 * The largest request body the API will read. The suggestion box's fields
 * add up to about 22KB at their limits, so nothing legitimate comes close.
 * Caddy enforces the same cap in front of the app (see Caddyfile); this one
 * holds when the app is reached any other way.
 */
export const MAX_BODY_BYTES = 64 * 1024;

const tooLarge = () =>
  Response.json({ error: "request too large" }, { status: 413 });

/**
 * Reads a body as text, giving up as soon as it passes the cap, so an
 * oversized upload is never held in memory. Returns null when it is too big.
 */
async function readCapped(
  request: Request,
  maxBytes: number,
): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

/** Parses a JSON-object request body, or returns the error response to send.
 *  Requiring application/json forces a CORS preflight (which fails, since we
 *  send no CORS headers), so other sites can't make their visitors' browsers
 *  post here — a text/plain body would skip the preflight entirely. */
export async function readJsonObject(
  request: Request,
  maxBytes: number = MAX_BODY_BYTES
): Promise<Record<string, unknown> | Response> {
  const type = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!type.startsWith("application/json")) {
    return Response.json({ error: "invalid request" }, { status: 415 });
  }

  // The declared length is checked first so an honest oversized request is
  // refused without reading any of it; the capped read covers the rest.
  if (Number(request.headers.get("content-length")) > maxBytes) {
    return tooLarge();
  }
  const text = await readCapped(request, maxBytes);
  if (text === null) return tooLarge();

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  // Valid JSON can still be null, a number, or an array.
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return body as Record<string, unknown>;
}
