// Placeholder illustrations, one per category, until real product photos are added.
// To use photos: put them in /public/photos and pass `photo` (e.g. "/photos/roti.jpg").
import type { CategorySlug } from "@/lib/types";

const SHADOW = '<ellipse cx="200" cy="268" rx="160" ry="14" fill="#000" opacity=".14"/>';

const ART: Record<CategorySlug, string> = {
  "hot-food":
    SHADOW +
    '<ellipse cx="200" cy="228" rx="150" ry="42" fill="#FFFFFF"/><ellipse cx="200" cy="222" rx="120" ry="30" fill="#F1ECE3"/><path d="M98 218C120 150 280 150 302 218C250 236 150 236 98 218Z" fill="#E7B46A"/><path d="M118 214C140 168 260 168 282 214" fill="none" stroke="#C98A3B" stroke-width="5"/><circle cx="165" cy="204" r="9" fill="#D96C2B"/><circle cx="208" cy="196" r="8" fill="#F0A33A"/><circle cx="240" cy="206" r="9" fill="#D96C2B"/><circle cx="190" cy="212" r="6" fill="#6FA85B"/><circle cx="226" cy="214" r="5" fill="#6FA85B"/><g fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity=".8"><path d="M160 140c-14-16 14-30 0-48"/><path d="M200 128c-14-16 14-30 0-48"/><path d="M240 140c-14-16 14-30 0-48"/></g><path d="M296 170h86l-8-24h-70z" fill="#EADFCB"/><rect x="300" y="170" width="78" height="66" rx="6" fill="#F7F1E5"/><rect x="318" y="192" width="42" height="8" rx="4" fill="#D96C2B"/>',
  groceries:
    SHADOW +
    '<rect x="122" y="56" width="74" height="90" rx="32" fill="#E2A75E"/><path d="M138 80q10-8 20 0M154 74q10-8 20 0M146 98q10-8 20 0" stroke="#B9783A" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M206 64h48v110h-48z" fill="#FFFFFF"/><path d="M206 64l24-24 24 24z" fill="#DCE7F3"/><rect x="206" y="92" width="48" height="30" fill="#2563EB"/><circle cx="262" cy="104" r="24" fill="#4CAF50"/><circle cx="244" cy="94" r="16" fill="#66BB6A"/><path d="M106 110h162l14 152H92z" fill="#C89B62"/><path d="M106 110h162l-4 18H110z" fill="#A97B45"/><rect x="138" y="170" width="98" height="44" rx="8" fill="#A97B45" opacity=".55"/><rect x="284" y="222" width="104" height="38" rx="8" fill="#9CA3AF"/><ellipse cx="302" cy="218" rx="12" ry="15" fill="#FFF7E8"/><ellipse cx="326" cy="218" rx="12" ry="15" fill="#FDE9CC"/><ellipse cx="350" cy="218" rx="12" ry="15" fill="#FFF7E8"/><ellipse cx="372" cy="218" rx="11" ry="14" fill="#FDE9CC"/>',
  drinks:
    SHADOW +
    '<rect x="126" y="60" width="28" height="30" rx="6" fill="#2563EB"/><rect x="108" y="86" width="64" height="176" rx="24" fill="#BFE3FF"/><rect x="108" y="150" width="64" height="46" fill="#2563EB"/><rect x="118" y="98" width="8" height="150" rx="4" fill="#FFFFFF" opacity=".7"/><rect x="216" y="54" width="36" height="16" rx="4" fill="#F59E0B"/><path d="M220 70h28v32c22 14 28 30 28 50v98a12 12 0 0 1-12 12h-60a12 12 0 0 1-12-12V152c0-20 6-36 28-50z" fill="#C2410C"/><rect x="192" y="162" width="84" height="42" fill="#FFFFFF"/><rect x="202" y="176" width="64" height="12" rx="6" fill="#C2410C"/><path d="M296 150h76l-9 112h-58z" fill="#E0F2FE"/><path d="M302 168h64l-7 90h-50z" fill="#F97316" opacity=".55"/><rect x="310" y="176" width="24" height="24" rx="5" fill="#FFFFFF" opacity=".9" transform="rotate(-14 322 188)"/><rect x="334" y="190" width="22" height="22" rx="5" fill="#FFFFFF" opacity=".9" transform="rotate(10 345 201)"/><path d="M354 112l-14 110" stroke="#FFC93C" stroke-width="7" stroke-linecap="round"/>',
  pharmacy:
    SHADOW +
    '<rect x="92" y="86" width="108" height="34" rx="8" fill="#FFFFFF"/><rect x="100" y="114" width="92" height="148" rx="12" fill="#F59E0B"/><rect x="112" y="150" width="68" height="70" rx="8" fill="#FFFFFF"/><path d="M140 166h12v14h14v12h-14v14h-12v-14h-14v-12h14z" fill="#DC2626"/><g transform="rotate(-8 270 214)"><rect x="210" y="176" width="124" height="80" rx="10" fill="#E5E7EB"/><g fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"><ellipse cx="236" cy="198" rx="12" ry="9"/><ellipse cx="270" cy="198" rx="12" ry="9"/><ellipse cx="304" cy="198" rx="12" ry="9"/><ellipse cx="236" cy="232" rx="12" ry="9"/><ellipse cx="270" cy="232" rx="12" ry="9"/></g></g><path d="M322 96q14-34 28 0z" fill="#F9A8D4"/><rect x="316" y="96" width="40" height="18" rx="4" fill="#F472B6"/><rect x="312" y="112" width="48" height="106" rx="16" fill="#FCE7F3"/><path d="M322 140h18M322 160h18M322 180h18" stroke="#F472B6" stroke-width="3"/>',
  "phone-topup":
    SHADOW +
    '<rect x="140" y="34" width="132" height="234" rx="24" fill="#111827"/><rect x="151" y="52" width="110" height="200" rx="12" fill="#FFF6E3"/><circle cx="206" cy="104" r="24" fill="#FFC93C"/><path d="M194 104l9 9 16-17" stroke="#0B1D3A" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="206" y="160" text-anchor="middle" font-family="Archivo,Inter,sans-serif" font-weight="800" font-size="30" fill="#0B1D3A">EC$ 20</text><text x="206" y="184" text-anchor="middle" font-family="Inter,sans-serif" font-size="14" fill="#56607A">Credit added</text><g fill="#FFC93C"><rect x="82" y="150" width="12" height="20" rx="3"/><rect x="100" y="134" width="12" height="36" rx="3"/><rect x="118" y="116" width="12" height="54" rx="3"/></g><path d="M206 268c0 20 116 22 116-28" stroke="#374151" stroke-width="7" fill="none"/><rect x="298" y="190" width="48" height="52" rx="10" fill="#F9FAFB" stroke="#9CA3AF" stroke-width="3"/><path d="M312 190v-16M332 190v-16" stroke="#6B7280" stroke-width="6" stroke-linecap="round"/>',
  household:
    SHADOW +
    '<circle cx="150" cy="116" r="84" fill="#FDE68A" opacity=".3"/><circle cx="150" cy="116" r="56" fill="#FDE68A"/><path d="M138 132q12-24 24 0" stroke="#D97706" stroke-width="4" fill="none"/><rect x="128" y="166" width="44" height="40" rx="6" fill="#9CA3AF"/><path d="M128 178h44M128 192h44" stroke="#6B7280" stroke-width="3"/><g transform="rotate(-6 256 200)"><rect x="232" y="146" width="44" height="112" rx="9" fill="#111827"/><rect x="232" y="146" width="44" height="34" rx="9" fill="#F59E0B"/><rect x="246" y="136" width="16" height="12" rx="3" fill="#9CA3AF"/></g><g transform="rotate(8 318 204)"><rect x="296" y="150" width="44" height="112" rx="9" fill="#111827"/><rect x="296" y="150" width="44" height="34" rx="9" fill="#FFC93C"/><rect x="310" y="140" width="16" height="12" rx="3" fill="#9CA3AF"/></g><rect x="70" y="244" width="130" height="12" rx="6" fill="#6B7280"/><rect x="50" y="238" width="44" height="24" rx="10" fill="#DC2626"/>',
  services:
    '<rect x="0" y="256" width="400" height="44" fill="#374151"/><path d="M20 278h40M100 278h40M180 278h40M260 278h40M340 278h40" stroke="#FFC93C" stroke-width="5"/><path d="M330 46a30 30 0 1 0 30 40a24 24 0 0 1-30-40z" fill="#FFC93C"/><circle cx="90" cy="60" r="3" fill="#FFC93C"/><circle cx="200" cy="40" r="2.5" fill="#FFC93C"/><circle cx="260" cy="86" r="2" fill="#FFC93C"/><path d="M344 214l56-18v44z" fill="#FEF3C7" opacity=".75"/><path d="M66 238q8-56 66-62h104q42 0 70 38l26 6q16 4 16 18v12H66z" fill="#FFF6E3"/><path d="M142 184h74v32h-96q4-30 22-32z" fill="#BFD7F2"/><path d="M228 184h12q28 2 46 32h-58z" fill="#BFD7F2"/><rect x="66" y="230" width="282" height="12" fill="#FFC93C"/><circle cx="128" cy="246" r="24" fill="#111827"/><circle cx="128" cy="246" r="9" fill="#9CA3AF"/><circle cx="292" cy="246" r="24" fill="#111827"/><circle cx="292" cy="246" r="9" fill="#9CA3AF"/>',
};

export function CategoryArt({ category, label, photo }: { category: CategorySlug; label: string; photo?: string }) {
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt={label} className="h-full w-full object-cover" />;
  }
  return (
    <svg
      viewBox="0 0 400 300"
      role="img"
      aria-label={label}
      className="h-full w-full"
      // Static strings defined in this file only; never user input.
      dangerouslySetInnerHTML={{ __html: ART[category] }}
    />
  );
}
