import "server-only";
// Picture uploads. Files are checked by their actual bytes (not just the name), given a random
// name, and saved under ./storage/uploads (not in /public). They are served by /media/[name].
// Before going live, swap this for cloud storage (e.g. S3, Cloudflare R2, Vercel Blob).
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { scratchDir } from "./env";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
// On Vercel only /tmp is writable (and temporary), so previews keep pictures there.
const DIR = scratchDir() ? path.join(scratchDir()!, "afta10-uploads") : path.join(process.cwd(), "storage", "uploads");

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

/** Saves an uploaded picture. Returns its public path, or an error message. */
export async function saveImage(file: File): Promise<{ path: string } | { error: string }> {
  if (!file || file.size === 0) return { error: "Choose a picture." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "Pictures must be 5 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return { error: "Use a JPEG, PNG or WebP picture." };
  const name = `${randomUUID()}.${kind}`;
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, name), bytes);
  return { path: `/media/${name}` };
}

const SAFE_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

export async function readImage(name: string): Promise<{ bytes: Buffer; type: string } | null> {
  if (!SAFE_NAME.test(name)) return null;
  try {
    const bytes = await readFile(path.join(DIR, name));
    return { bytes, type: CONTENT_TYPES[name.split(".").pop() as ImageKind] };
  } catch {
    return null;
  }
}
