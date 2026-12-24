// Background colours vendors can choose for their store and products.
// Each is a soft tint (behind the product photo) plus a strong accent from the same family,
// so every store still sits comfortably inside the Afta 10 night-blue and yellow scheme.
export interface Swatch {
  key: string;
  name: string;
  /** light background behind product pictures */
  tint: string;
  /** stronger colour for the store banner; white text must read on it */
  accent: string;
}

export const PALETTE: Swatch[] = [
  { key: "night", name: "Afta night blue", tint: "#E3E9F4", accent: "#0B1D3A" },
  { key: "sun", name: "Sun yellow", tint: "#FFF4D6", accent: "#7A5300" },
  { key: "purple", name: "Purple", tint: "#EFE7FB", accent: "#4A2C82" },
  { key: "blue", name: "Blue", tint: "#E0ECFB", accent: "#1B4A86" },
  { key: "teal", name: "Teal", tint: "#DDF3F2", accent: "#0E4F56" },
  { key: "green", name: "Green", tint: "#E3F4E9", accent: "#1E5A3A" },
  { key: "brown", name: "Brown", tint: "#F1E6DA", accent: "#5C3A1E" },
  { key: "orange", name: "Orange", tint: "#FDE7D9", accent: "#8A3B12" },
  { key: "red", name: "Red", tint: "#FBE3E1", accent: "#8E1F1A" },
  { key: "pink", name: "Pink", tint: "#FBE7F0", accent: "#8A1F55" },
  { key: "grey", name: "Soft grey", tint: "#ECEAF2", accent: "#37324F" },
];

export const swatch = (key: string | null | undefined): Swatch => PALETTE.find((s) => s.key === key) ?? PALETTE[0];
export const isSwatchKey = (key: string) => PALETTE.some((s) => s.key === key);
