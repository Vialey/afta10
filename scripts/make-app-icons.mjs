// Draws the Afta 10 clock icon (from the logo) at the sizes phones need. Run: node scripts/make-app-icons.mjs
// "maskable" icons keep the clock inside the middle 80%, because Android may cut them into a circle or squircle.
import sharp from "sharp";
const clock = (scale) => `
  <g transform="translate(128 128) scale(${scale}) translate(-128 -128)">
    <circle cx="128" cy="128" r="95" fill="none" stroke="#FFC93C" stroke-width="34"/>
    <line x1="80" y1="99" x2="126" y2="126" stroke="#FFF6E3" stroke-width="16" stroke-linecap="round"/>
    <circle cx="127" cy="126" r="12" fill="#FFC93C"/>
    <mask id="m"><rect width="256" height="256" fill="#fff"/><circle cx="150" cy="80" r="17" fill="#000"/></mask>
    <circle cx="160" cy="90" r="18" fill="#FFC93C" mask="url(#m)"/>
  </g>`;
const svg = (scale) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="#0B1D3A"/>${clock(scale)}</svg>`);
const out = [
  ["public/app/icon-192.png", 192, 1],
  ["public/app/icon-512.png", 512, 1],
  ["public/app/icon-maskable-512.png", 512, 0.72],
  ["src/app/apple-icon.png", 180, 0.86],
];
for (const [file, size, scale] of out) await sharp(svg(scale)).resize(size, size).png().toFile(file);
console.log("made", out.map((o) => o[0]).join(", "));
