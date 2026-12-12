import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as photo } from "../photos/route.dev";
import { POST } from "../route.dev";

const { savePost, savePhoto } = vi.hoisted(() => ({
  savePost: vi.fn(() => "x.md"),
  savePhoto: vi.fn(async () => "/blog-photos/a.webp"),
}));
vi.mock("@/lib/blog/photos", () => ({ savePhoto }));
vi.mock("@/lib/blog/renames", () => ({ settleRenames: () => {} }));
vi.mock("@/lib/blog/files", () => ({
  PostError: class extends Error {},
  listPostFiles: () => [],
  savePost,
}));

const post = (host: string, type = "application/json") =>
  POST(
    new Request("http://localhost:3000/api/posts", {
      method: "POST",
      headers: { host, "content-type": type },
      body: JSON.stringify({ slug: "x", title: "x", draft: false }),
    }),
  );

describe("POST /api/posts", () => {
  beforeEach(() => savePost.mockClear());

  it("saves from this machine", async () => {
    expect((await post("localhost:3000")).status).toBe(200);
    expect(savePost).toHaveBeenCalledOnce();
  });

  it("takes a post far longer than the public forms allow", async () => {
    const long = new Request("http://localhost:3000/api/posts", {
      method: "POST",
      headers: { host: "localhost:3000", "content-type": "application/json" },
      body: JSON.stringify({ slug: "x", title: "x", body: "word ".repeat(50_000) }),
    });
    expect((await POST(long)).status).toBe(200);
  });

  it("refuses other machines, rebound names and cross-site form posts", async () => {
    expect((await post("192.168.1.20:3000")).status).toBe(403);
    expect((await post("localhost.evil.com")).status).toBe(403);
    expect((await post("localhost:3000", "text/plain")).status).toBe(415);
    expect(savePost).not.toHaveBeenCalled();
  });
});

describe("POST /api/posts/photos", () => {
  const upload = (host: string, type: string) =>
    photo(
      new Request("http://localhost:3000/api/posts/photos?name=a.png", {
        method: "POST",
        headers: { host, "content-type": type },
        body: "bytes",
      }),
    );

  it("takes images from this machine only, and never a form upload", async () => {
    expect((await upload("localhost:3000", "image/png")).status).toBe(200);
    expect(savePhoto).toHaveBeenCalledOnce();
    expect((await upload("192.168.1.20:3000", "image/png")).status).toBe(403);
    expect((await upload("localhost:3000", "multipart/form-data")).status).toBe(415);
    expect(savePhoto).toHaveBeenCalledOnce();
  });
});
