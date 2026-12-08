// Renders the "CMR" monogram into the favicon, Apple touch icon and PWA icons.
// Run after changing the mark: node scripts/generate-icons.mjs
import { writeFile } from "node:fs/promises";
import { createElement as h } from "react";
import { ImageResponse } from "next/dist/compiled/@vercel/og/index.node.js";

// Same paths as MONOGRAM in src/components/Logo.tsx (viewBox 40×32).
const BRACKET = "M12 8C6 8 4.5 12 4.5 16s1.5 8 7.5 8";
const LETTERS = "M15.5 24V8l6 8.5L27.5 8v16M27.5 8H32a4 4 0 0 1 0 8h-4.5m3.2 0 4.8 8";
const INK = "#0c0f15";
const PAPER = "#e6e9ef";
const ACCENT = "#2fb8a6";

/** The mark on an ink tile; `pad` is the share of the tile left empty around it (maskable icons need ~20%). */
function svg(pad, rounded) {
  const size = 100;
  const inner = size * (1 - pad * 2);
  const scale = inner / 40;
  const x = (size - 40 * scale) / 2;
  const y = (size - 32 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${rounded ? 22 : 0}" fill="${INK}"/>
  <g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)})" fill="none" stroke-width="${pad < 0.12 ? 3.2 : 2.6}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${BRACKET}" stroke="${ACCENT}"/>
    <path d="${LETTERS}" stroke="${PAPER}"/>
  </g>
</svg>`;
}

async function png(file, px, pad, rounded) {
  const src = `data:image/svg+xml;base64,${Buffer.from(svg(pad, rounded)).toString("base64")}`;
  const res = new ImageResponse(h("img", { src, width: px, height: px }), { width: px, height: px });
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  console.log("wrote", file);
}

await writeFile("src/app/icon.svg", svg(0.14, true) + "\n");
console.log("wrote src/app/icon.svg");
await png("public/icon-192.png", 192, 0.14, true);
await png("public/icon-512.png", 512, 0.14, true);
await png("public/icon-maskable-512.png", 512, 0.24, false);
await png("src/app/apple-icon.png", 180, 0.16, false);

// favicon.ico with a single embedded 32×32 PNG (supported by every current browser).
{
  const src = `data:image/svg+xml;base64,${Buffer.from(svg(0.1, true)).toString("base64")}`;
  const img = Buffer.from(await new ImageResponse(h("img", { src, width: 32, height: 32 }), { width: 32, height: 32 }).arrayBuffer());
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0); // reserved
  head.writeUInt16LE(1, 2); // icon
  head.writeUInt16LE(1, 4); // one image
  head.writeUInt8(32, 6);
  head.writeUInt8(32, 7);
  head.writeUInt8(0, 8);
  head.writeUInt8(0, 9);
  head.writeUInt16LE(1, 10); // planes
  head.writeUInt16LE(32, 12); // bits per pixel
  head.writeUInt32LE(img.length, 14);
  head.writeUInt32LE(22, 18); // offset
  await writeFile("src/app/favicon.ico", Buffer.concat([head, img]));
  console.log("wrote src/app/favicon.ico");
}
