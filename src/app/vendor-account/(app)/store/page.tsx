import { loadVendor } from "@/lib/vendor";
import { StoreLookForm } from "./StoreLookForm";

export const metadata = { title: "Store look" };

export default async function StoreLookPage() {
  const { profile } = await loadVendor();
  return (
    <div className="max-w-3xl">
      <h2 className="mb-1 text-2xl font-bold">Store look</h2>
      <p className="mb-4 text-mute">
        Choose the colour of your store banner and the default background behind your product pictures. Each product can also have its own colour.
      </p>
      <StoreLookForm storeColor={profile.storeColor} logoPath={profile.logoPath} />
      <section className="mt-6 rounded-xl border border-line bg-white p-5 text-sm">
        <h3 className="mb-2 text-base font-bold">Business details</h3>
        <p>
          <b>{profile.businessName}</b>
        </p>
        <p>
          {profile.addressLine}, {profile.area}
        </p>
        <p className="mt-2 text-mute">Customers see only your business name and {profile.area}. To change your address or legal name, contact Afta 10 support so we can check your ID again.</p>
      </section>
    </div>
  );
}
