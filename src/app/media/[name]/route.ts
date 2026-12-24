import { eq, or } from "drizzle-orm";
import { db, products, users, vendorProfiles } from "@/db";
import { currentUser } from "@/lib/auth/session";
import { readImage } from "@/lib/storage";

// Serves uploaded pictures. Only names the app itself created are accepted, and a picture is only
// public once it belongs to an approved, active vendor. Until then only its owner and staff see it.
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const file = await readImage(name);
  if (!file) return new Response("Not found", { status: 404 });

  const pathName = `/media/${name}`;
  const owners = await db
    .select({ id: users.id, status: users.status, approval: vendorProfiles.approval })
    .from(users)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, users.id))
    .leftJoin(products, eq(products.vendorId, users.id))
    .where(or(eq(products.photoPath, pathName), eq(vendorProfiles.logoPath, pathName)))
    .all();
  const isPublic = owners.some((o) => o.status === "active" && o.approval === "approved");
  if (!isPublic) {
    const viewer = await currentUser();
    const allowed = viewer && (viewer.role === "master" || viewer.role === "admin" || owners.some((o) => o.id === viewer.id));
    if (!allowed) return new Response("Not found", { status: 404 });
  }

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.type,
      // Approved pictures can be cached by browsers; private ones must not be shared by caches.
      "Cache-Control": isPublic ? "public, max-age=86400" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
