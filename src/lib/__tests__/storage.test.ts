import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A stand-in for Vercel Blob, so tests never reach the internet. It records every call.
const blob = vi.hoisted(() => ({ files: new Map<string, Buffer>(), calls: [] as { fn: string; key: string; opts?: unknown }[] }));
vi.mock("@vercel/blob", () => ({
  put: async (key: string, body: Buffer, opts: unknown) => {
    blob.calls.push({ fn: "put", key, opts });
    blob.files.set(key, body);
  },
  get: async (key: string, opts: unknown) => {
    blob.calls.push({ fn: "get", key, opts });
    const b = blob.files.get(key);
    return b ? { statusCode: 200, stream: new Response(new Uint8Array(b)).body } : null;
  },
  del: async (key: string) => {
    blob.calls.push({ fn: "del", key });
    blob.files.delete(key);
  },
}));

import { deleteImage, mediaName, readImage, saveImage } from "../storage";
import { photoStoreConnected } from "../env";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1, 2, 3]);
const png = () => new File([PNG], "shop.png", { type: "image/png" });
const clear = () =>
  ["VERCEL", "VERCEL_ENV", "DATABASE_URL", "TURSO_DATABASE_URL", "PREVIEW_HAS_OWN_DATABASE", "PREVIEW_TURSO_DATABASE_URL", "BLOB_READ_WRITE_TOKEN", "BLOB_STORE_ID"].forEach((k) => vi.stubEnv(k, ""));
const live = () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("TURSO_DATABASE_URL", "libsql://afta10-live.turso.io");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "dummy");
};

beforeEach(() => {
  clear();
  blob.files.clear();
  blob.calls.length = 0;
});
afterEach(() => vi.unstubAllEnvs());

describe("which photo store is used", () => {
  it("is the permanent store on the live site once it is connected", () => {
    live();
    expect(photoStoreConnected()).toBe(true);
  });
  it("is never the live store on preview links, even when the key is there", () => {
    live();
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(photoStoreConnected()).toBe(false);
    vi.stubEnv("PREVIEW_TURSO_DATABASE_URL", "libsql://afta10-preview.turso.io"); // even with the shared test database
    expect(photoStoreConnected()).toBe(false);
  });
  it("is temporary while the live site has no permanent database", () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "dummy");
    expect(photoStoreConnected()).toBe(false);
  });
});

describe("pictures in the permanent store", () => {
  it("are saved privately, read back, and deleted when replaced", async () => {
    live();
    const saved = await saveImage(png());
    if (!("path" in saved)) throw new Error(saved.error);
    const name = mediaName(saved.path)!;
    expect(blob.calls[0]).toMatchObject({ fn: "put", key: `uploads/${name}`, opts: { access: "private", contentType: "image/png" } });

    const read = await readImage(name);
    expect(read?.type).toBe("image/png");
    expect(new Uint8Array(read!.bytes)).toEqual(PNG);
    expect(blob.calls[1]).toMatchObject({ fn: "get", opts: { access: "private" } });

    await deleteImage(saved.path);
    expect(blob.files.size).toBe(0);
    expect(await readImage(name)).toBeNull();
  });
  it("still refuses files that are not real pictures, before anything is stored", async () => {
    live();
    const fake = new File([new TextEncoder().encode("<script>alert(1)</script>")], "x.png", { type: "image/png" });
    expect(await saveImage(fake)).toEqual({ error: "Use a JPEG, PNG or WebP picture." });
    expect(blob.calls).toHaveLength(0);
  });
});

describe("pictures on disk (your computer)", () => {
  it("round-trip and are deleted from disk", async () => {
    const saved = await saveImage(png());
    if (!("path" in saved)) throw new Error(saved.error);
    const name = mediaName(saved.path)!;
    expect((await readImage(name))?.bytes.length).toBe(PNG.length);
    await deleteImage(saved.path);
    expect(await readImage(name)).toBeNull();
    expect(blob.calls).toHaveLength(0);
  });
});

describe("deleting only touches pictures the app created", () => {
  it("ignores empty, outside and tricky paths", async () => {
    live();
    for (const p of [null, undefined, "", "/brand/logo.png", "/media/../../etc/passwd", "https://example.com/a.png"]) await deleteImage(p);
    expect(blob.calls).toHaveLength(0);
  });
});
