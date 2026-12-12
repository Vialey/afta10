import { notFound } from "next/navigation";
import { VendorStorefront } from "@/components/VendorStorefront";
import { VENDORS, getVendor } from "@/lib/data";

export function generateStaticParams() {
  return VENDORS.map((v) => ({ id: v.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: getVendor(id)?.name ?? "Vendor" };
}

export default async function VendorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getVendor(id)) notFound();
  return <VendorStorefront vendorId={id} />;
}
