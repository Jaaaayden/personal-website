import { describe, expect, it } from "vitest";
import { MAX_BODY_BYTES, readJsonObject } from "../jsonBody";

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body,
    // Node needs this to send a stream as a request body.
    ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
  } as RequestInit);

const status = async (request: Request) => {
  const result = await readJsonObject(request);
  return result instanceof Response ? result.status : 200;
};

/** A body of `bytes` bytes sent in chunks, with no declared length. */
const stream = (bytes: number) => {
  const chunk = new Uint8Array(8 * 1024).fill(0x20); // spaces: valid JSON padding
  let sent = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent >= bytes) return controller.close();
      const next = chunk.subarray(0, Math.min(chunk.length, bytes - sent));
      sent += next.length;
      controller.enqueue(next);
    },
  });
};

describe("readJsonObject", () => {
  it("returns a JSON object body", async () => {
    expect(await readJsonObject(post('{"name":"Ada"}'))).toEqual({ name: "Ada" });
  });

  it("refuses anything that isn't declared as JSON", async () => {
    const request = new Request("http://localhost/api/test", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: '{"name":"Ada"}',
    });
    expect(await status(request)).toBe(415);
  });

  it("refuses JSON that isn't an object, and text that isn't JSON", async () => {
    expect(await status(post("[1,2]"))).toBe(400);
    expect(await status(post("null"))).toBe(400);
    expect(await status(post("{oops"))).toBe(400);
  });

  it("accepts a body right at the size cap", async () => {
    const padding = " ".repeat(MAX_BODY_BYTES - 2);
    expect(await status(post(`{${padding}}`))).toBe(200);
  });

  it("refuses a body one byte over the cap", async () => {
    const padding = " ".repeat(MAX_BODY_BYTES - 1);
    expect(await status(post(`{${padding}}`))).toBe(413);
  });

  it("refuses on the declared length alone, without reading the body", async () => {
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled++;
        controller.enqueue(new Uint8Array(1024));
      },
    });
    const request = post(body, { "Content-Length": String(50 * 1024 * 1024) });
    expect(await status(request)).toBe(413);
    // The stream fills its first buffer on creation; nothing more is asked for.
    expect(pulled).toBeLessThanOrEqual(1);
  });

  it("stops reading a body that turns out bigger than it declared", async () => {
    expect(await status(post(stream(5 * 1024 * 1024)))).toBe(413);
  });
});
