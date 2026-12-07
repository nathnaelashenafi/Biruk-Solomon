// Builds the link-preview card (public/og-image.jpg, 1200x630) from public/biruk.png.
// Run: npm run og      (re-run whenever you change the photo)
import sharp from "sharp";
import { existsSync } from "node:fs";

const W = 1200;
const H = 630;
const SRC = "public/biruk.png";
const OUT = "public/og-image.jpg";

if (!existsSync(SRC)) {
  console.error(`Missing ${SRC}. Put Biruk's photo there first.`);
  process.exit(1);
}

// Crop away empty/transparent margins, then fit the photo into the right half.
const photo = await sharp(SRC)
  .trim({ threshold: 10 })
  .resize({ height: 600, width: 560, fit: "inside" })
  .toBuffer({ resolveWithObject: true });

const left = W - 40 - photo.info.width;
const top = H - photo.info.height;

const FONT = "'Anton','Impact','Arial Black','DejaVu Sans',sans-serif";
const BODY = "'Inter','Helvetica','Arial','DejaVu Sans',sans-serif";

const background = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="glow" cx="78%" cy="55%" r="55%">
      <stop offset="0" stop-color="#f5b700" stop-opacity="0.38"/>
      <stop offset="1" stop-color="#f5b700" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#070707"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <rect x="64" y="150" width="84" height="8" fill="#f5b700"/>
  <text x="64" y="270" font-family="${FONT}" font-size="104" font-weight="700" fill="#f4f1e8" letter-spacing="2">BIRUK</text>
  <text x="64" y="378" font-family="${FONT}" font-size="104" font-weight="700" fill="none" stroke="#f4f1e8" stroke-width="2.5" letter-spacing="2">SOLOMON</text>
  <text x="64" y="448" font-family="${BODY}" font-size="30" font-weight="700" fill="#f5b700" letter-spacing="5">VIDEO EDITOR / VIDEOGRAPHER</text>
  <text x="64" y="500" font-family="${BODY}" font-size="26" fill="#f4f1e8" fill-opacity="0.75">Addis Ababa, Ethiopia</text>
  <text x="64" y="580" font-family="${BODY}" font-size="24" fill="#f4f1e8" fill-opacity="0.55">biruk-solomon.vercel.app</text>
</svg>`);

await sharp(background)
  .composite([{ input: photo.data, left, top }])
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(OUT);

console.log(`Wrote ${OUT}`);
