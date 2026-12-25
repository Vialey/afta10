import "server-only";
// Picture uploads. Files are checked by their actual bytes (not just the name), given a random
// name, and served by /media/[name], which decides who may see them (see that route).
//
// Where pictures are kept:
// - Live site with a photo store connected (Vercel Blob, private): pictures are permanent.
// - Everywhere else: a folder on disk. On your computer that is ./storage/uploads; on Vercel previews and
//   test mode it is /tmp, which Vercel empties whenever it starts a new server.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { photoStoreConnected, scratchDir } from "./env";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type ImageKind = "jpg" | "png" | "webp";

export function sniffImage(bytes: Uint8Array): ImageKind | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

export const CONTENT_TYPES: Record<ImageKind, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

const SAFE_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;
const typeOf = (name: string) => CONTENT_TYPES[name.split(".").pop() as ImageKind];

/** Where the bytes live. Two versions: a folder on disk, or the private Vercel Blob store. */
interface PictureStore {
  write(name: string, bytes: Uint8Array): Promise<void>;
  read(name: string): Promise<Buffer | null>;
  remove(name: string): Promise<void>;
}

const diskStore = (): PictureStore => {
  const dir = scratchDir() ? path.join(scratchDir()!, "afta10-uploads") : path.join(process.cwd(), "storage", "uploads");
  return {
    async write(name, bytes) {
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, name), bytes);
    },
    async read(name) {
      return readFile(path.join(dir, name)).catch(() => null);
    },
    async remove(name) {
      await unlink(path.join(dir, name)).catch(() => undefined);
    },
  };
};

// The Blob store is private: nobody can open a picture by its Blob address. Every picture is fetched here,
// on the server, and only handed out by /media/[name] after its visibility check.
const blobStore = (): PictureStore => {
  const key = (name: string) => `uploads/${name}`;
  return {
    async write(name, bytes) {
      const { put } = await import("@vercel/blob");
      await put(key(name), Buffer.from(bytes), { access: "private", contentType: typeOf(name), addRandomSuffix: false });
    },
    async read(name) {
      const { get } = await import("@vercel/blob");
      const result = await get(key(name), { access: "private" });
      if (!result || result.statusCode !== 200) return null;
      return Buffer.from(await new Response(result.stream).arrayBuffer());
    },
    async remove(name) {
      const { del } = await import("@vercel/blob");
      await del(key(name));
    },
  };
};

const store = (): PictureStore => (photoStoreConnected() ? blobStore() : diskStore());

/** A short reason for the log. Never the full error, which can carry request details. */
const errorCode = (e: unknown) => (e instanceof Error ? e.name : "unknown error");

/** Saves an uploaded picture. Returns its public path, or an error message. */
export async function saveImage(file: File): Promise<{ path: string } | { error: string }> {
  if (!file || file.size === 0) return { error: "Choose a picture." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "Pictures must be 5 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return { error: "Use a JPEG, PNG or WebP picture." };
  const name = `${randomUUID()}.${kind}`;
  try {
    await store().write(name, bytes);
  } catch (e) {
    console.error(`[photos] Could not save a picture: ${errorCode(e)}`);
    return { error: "We couldn't save the picture just now. Please try again in a minute." };
  }
  return { path: `/media/${name}` };
}

export async function readImage(name: string): Promise<{ bytes: Buffer; type: string } | null> {
  if (!SAFE_NAME.test(name)) return null;
  try {
    const bytes = await store().read(name);
    return bytes ? { bytes, type: typeOf(name) } : null;
  } catch (e) {
    console.error(`[photos] Could not read a picture: ${errorCode(e)}`);
    return null;
  }
}

/** The file name inside a "/media/<name>" path, or null for anything the app did not create. */
export function mediaName(picturePath: string | null | undefined): string | null {
  const name = picturePath?.startsWith("/media/") ? picturePath.slice("/media/".length) : null;
  return name && SAFE_NAME.test(name) ? name : null;
}

/**
 * Deletes a picture that was replaced, so old files do not pile up in storage. Never fails the
 * vendor's save: if deleting goes wrong, the old file just stays.
 */
export async function deleteImage(picturePath: string | null | undefined): Promise<void> {
  const name = mediaName(picturePath);
  if (!name) return;
  try {
    await store().remove(name);
  } catch (e) {
    console.error(`[photos] Could not delete an old picture: ${errorCode(e)}`);
  }
}
