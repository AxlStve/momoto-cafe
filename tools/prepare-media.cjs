/* =========================================================
   prepare-media.cjs — turns the café's original photos/videos into
   light web files for the site. Re-run it whenever photos change.

   Needs: Node.js + Microsoft Edge + the playwright-core package
   (already present inside the global rea-agents install, or run
   `npm i -g playwright-core` and set PLAYWRIGHT_CORE=playwright-core).

   Usage (from the REA folder):
     node tools/prepare-media.cjs

   Reads:  momoto-media-originales/   (untouched originals)
   Writes: momoto-cafe/assets/img/    (WebP photos, posters)
           momoto-cafe/assets/brand/  (transparent logos, icons, share image)
           momoto-cafe/assets/video/  (compressed videos + posters, see compress-videos.cjs)

   How it works: Edge draws each image on an HTML <canvas>, crops it
   around a focus point (fx, fy from 0 to 1), scales it and exports WebP.
   ========================================================= */
const fs = require("fs");
const path = require("path");
// Needs playwright-core: "npm i playwright-core", or set PLAYWRIGHT_CORE to its folder.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "momoto-media-originales");
const SITE = path.join(ROOT, "momoto-cafe", "assets");
const GOLD = "#c7bb95";   // measured from Momoto_logo.jpg
const CREAM = "#f3eee6";

/* ---- What to produce. Edit this list to change photos. ---- */
// Full-screen backgrounds: wide (desktop 1920×1080) and tall (phone 1080×1920) versions.
const STAGE = [
  { name: "hero",      wide: ["momotopic15.jpeg", 0.68, 0.55] },          // phone uses the hero video
  { name: "intro",     wide: ["momotolocation3.jpeg", 0.5, 0.5],  tall: ["momotopic17.jpeg", 0.5, 0.45] },
  { name: "espresso",  wide: ["momotopic9.jpeg", 0.45, 0.5],      tall: ["momotopic6.jpeg", 0.5, 0.55] },
  { name: "frios",     wide: ["momotopic5.jpeg", 0.5, 0.52],      tall: ["momotopic16.jpeg", 0.5, 0.4] },
  { name: "cocina",    wide: ["momotopic7.jpeg", 0.5, 0.6],       tall: ["momotopic10.jpeg", 0.5, 0.5] },
  { name: "detalles",  wide: ["momotopic13.jpeg", 0.5, 0.5],      tall: ["momotopic12.jpeg", 0.5, 0.5] },
];
// Instagram-style strip, 4:5.
const GALLERY = [
  ["momotopic2.jpeg", 0.5, 0.4], ["momotopic14.jpeg", 0.5, 0.6], ["momotopic11.jpeg", 0.5, 0.5],
  ["momotopic1.jpeg", 0.5, 0.5], ["momotopic8.jpeg", 0.5, 0.5], ["momotoLocation2.jpeg", 0.5, 0.45],
  ["momotopic12.jpeg", 0.5, 0.55], ["momotopic4.jpeg", 0.45, 0.5],
];
// Menu + "Nosotros" images: [output name, original, fx (for a video: the second), fy, width, height].
const PAGES = [
  ["about-hero",      "momotopic17.jpeg",          0.5, 0.42, 1600, 1000],
  ["about-historia",  "momotopic6.jpeg",           0.5, 0.5,  800, 1000],
  ["about-origen",    "momotopic10.jpeg",          0.5, 0.52, 800, 1000],
  ["about-espacio",   "momotolocation3.jpeg",      0.5, 0.55, 1600, 1000],
  ["about-espresso",  "momotopic2.jpeg",           0.5, 0.4,  720, 900],
  ["about-v60",       "coffepreparation.mp4",      8.7, 0,     720, 900],
  ["about-aeropress", "Promvid4.mp4",              14, 0,     720, 900],
  ["about-filtrado",  "momotopic12.jpeg",          0.5, 0.45, 720, 900],
  ["about-trabajo",   "promvidworklocation.mp4",   5, 0,      720, 900],
];

// Videos: the list lives in compress-videos.cjs (original, site name, length, poster time).
const { VIDEOS, compressVideos } = require("./compress-videos.cjs");

const read64 = f => fs.readFileSync(path.join(SRC, f)).toString("base64");
const save = (rel, dataUrl) => {
  const file = path.join(SITE, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(dataUrl.split(",")[1], "base64"));
  return `${rel} ${(fs.statSync(file).size / 1024).toFixed(0)} KB`;
};

// Runs inside Edge: crop around focus point and export.
async function crop({ data, mime, fx, fy, w, h, type, q }) {
  let src;
  if (mime.startsWith("video")) {
    const blob = await (await fetch(`data:${mime};base64,${data}`)).blob();
    src = document.createElement("video"); src.muted = true; src.src = URL.createObjectURL(blob);
    await new Promise(r => (src.onloadeddata = r));
    src.currentTime = fx; await new Promise(r => (src.onseeked = r)); // for videos fx = time
    fx = 0.5; fy = 0.5;
  } else {
    src = new Image(); src.src = `data:${mime};base64,${data}`; await src.decode();
  }
  const W = src.videoWidth || src.naturalWidth, H = src.videoHeight || src.naturalHeight;
  const ta = w / h; let sw, sh;
  if (W / H > ta) { sh = H; sw = H * ta; } else { sw = W; sh = W / ta; }
  const sx = Math.min(Math.max(fx * W - sw / 2, 0), W - sw);
  const sy = Math.min(Math.max(fy * H - sh / 2, 0), H - sh);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high";
  x.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
  return c.toDataURL(type, q);
}

// Runs inside Edge: black-background logo -> colored logo with real transparency, trimmed.
async function logo({ data, color }) {
  const img = new Image(); img.src = `data:image/jpeg;base64,${data}`; await img.decode();
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const x = c.getContext("2d"); x.drawImage(img, 0, 0);
  const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  let minX = c.width, minY = c.height, maxX = 0, maxY = 0;
  for (let i = 0; i < d.length; i += 4) {
    const p0 = i / 4, ex = p0 % c.width, ey = (p0 / c.width) | 0;
    const edge = ex < c.width * 0.03 || ex > c.width * 0.97 || ey < c.height * 0.03 || ey > c.height * 0.97;
    // brightness -> opacity; the outer 3% is ignored (the original file has a grey line on its right edge)
    const a = edge ? 0 : Math.min(1, Math.max(d[i], d[i + 1], d[i + 2]) / 200);
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a < 0.05 ? 0 : a * 255;
    if (a >= 0.05) { const p = i / 4, px = p % c.width, py = (p / c.width) | 0;
      minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py); }
  }
  x.putImageData(id, 0, 0);
  const pad = 8, out = document.createElement("canvas");
  out.width = maxX - minX + pad * 2; out.height = maxY - minY + pad * 2;
  out.getContext("2d").drawImage(c, minX - pad, minY - pad, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}

(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage();
  await page.setContent(`<link href="https://fonts.googleapis.com/css2?family=Raleway:wght@600&display=swap" rel="stylesheet">`);
  const log = [];
  const img = (f, fx, fy, w, h, q = 0.8) =>
    page.evaluate(crop, { data: read64(f), mime: "image/jpeg", fx, fy, w, h, type: "image/webp", q });

  for (const s of STAGE) {
    log.push(save(`img/${s.name}-wide.webp`, await img(...s.wide, 1920, 1080, 0.78)));
    if (s.tall) log.push(save(`img/${s.name}-tall.webp`, await img(...s.tall, 1080, 1920, 0.78)));
  }
  for (const [i, g] of GALLERY.entries()) log.push(save(`img/galeria-${i + 1}.webp`, await img(...g, 800, 1000, 0.8)));
  for (const [name, file, fx, fy, w, h] of PAGES) {
    const mime = file.endsWith(".mp4") ? "video/mp4" : "image/jpeg";
    log.push(save(`img/${name}.webp`, await page.evaluate(crop,
      { data: read64(file), mime, fx, fy, w, h, type: "image/webp", q: 0.8 })));
  }

  log.push(...compressVideos());   // ffmpeg: no audio, 30 fps, H.264, trimmed
  for (const [file, name, , t] of VIDEOS) {
    log.push(save(`video/${name}-poster.webp`, await page.evaluate(crop,
      { data: read64(file), mime: "video/mp4", fx: t, fy: 0, w: 720, h: 1280, type: "image/webp", q: 0.75 })));
  }

  // Printable menu for download.
  fs.copyFileSync(path.join(SRC, "MENU BATAHOLA 2026.pdf"), path.join(SITE, "menu-momoto-batahola-2026.pdf"));
  log.push("menu-momoto-batahola-2026.pdf copied");

  const logoData = read64("Momoto_logo.jpg");
  const gold = await page.evaluate(logo, { data: logoData, color: GOLD });
  log.push(save("brand/logo-gold.png", gold));
  log.push(save("brand/logo-cream.png", await page.evaluate(logo, { data: logoData, color: CREAM })));

  // Icons: gold "M" (Raleway) on black.
  for (const [file, size] of [["brand/favicon-32.png", 32], ["brand/apple-touch-icon.png", 180], ["brand/icon-512.png", 512]]) {
    log.push(save(file, await page.evaluate(async ({ size, GOLD }) => {
      await document.fonts.load(`600 ${size}px Raleway`);
      const c = document.createElement("canvas"); c.width = c.height = size;
      const x = c.getContext("2d"); x.fillStyle = "#0d0d0d"; x.fillRect(0, 0, size, size);
      x.fillStyle = GOLD; x.font = `600 ${size * 0.62}px Raleway`; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText("M", size / 2, size * 0.54);
      return c.toDataURL("image/png");
    }, { size, GOLD })));
  }

  // Share image (WhatsApp/Facebook preview) 1200×630: hero photo + logo.
  const heroShare = await img("momotopic15.jpeg", 0.68, 0.55, 1200, 630, 0.9);
  log.push(save("brand/og.jpg", await page.evaluate(async ({ bg, logo }) => {
    const load = src => { const i = new Image(); i.src = src; return i.decode().then(() => i); };
    const [b, l] = await Promise.all([load(bg), load(logo)]);
    const c = document.createElement("canvas"); c.width = 1200; c.height = 630;
    const x = c.getContext("2d"); x.drawImage(b, 0, 0);
    const gr = x.createLinearGradient(0, 0, 1200, 0); gr.addColorStop(0, "rgba(13,13,13,.92)"); gr.addColorStop(0.7, "rgba(13,13,13,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 1200, 630);
    const lw = 460, lh = lw * l.height / l.width; x.drawImage(l, 80, (630 - lh) / 2, lw, lh);
    return c.toDataURL("image/jpeg", 0.85);
  }, { bg: heroShare, logo: gold })));

  await browser.close();
  console.log(log.join("\n"));
})().catch(e => { console.error(e); process.exit(1); });
