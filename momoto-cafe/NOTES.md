# Momoto Café website — guide, plan and handoff

Status: **DEMO (2026-12-03)**: online on GitHub Pages for the owner's review, with `noindex` so
Google doesn't list it. Facts still to confirm are marked `TODO(owner)` in the code (§6).

### Changelog
- **2026-12-03 (e)** — Menu cover and index in ONE screen (side by side on computers, stacked on phones; sizes follow the
  screen height, tested down to 1366×650 and 375×667). Category tracking rewritten (main.js §6 setupScrollSpy): a tapped
  category stays current until the visitor scrolls by hand; otherwise the column under the mouse, then the left one.
  Fixes "Ensaladas lights up Wraps". The current category shows a gold dot, gold rule and icon; tapping one spotlights it
  (others fade/blur ~2.6 s, its line and icon redraw, dishes rise in).
- **2026-12-03 (d)** — Menu cover is a full screen again (MENÚ + logo + hours + scroll line); the index and a
  "Descargar en PDF" pill button got their own dark section with more space. Fixed "para tomar/comer" touching the group titles.
- **2026-12-03 (c)** — Menu as a **two-column spread** on computers/tablets: related categories
  side by side (caliente | helado, matcha | smoothies, mocktails | cocktails…); `"con_anterior": true`
  in menu.json stacks a short category under the previous one to balance the columns. Scrolling
  on desktop went from 12.7 to 6.3 screens (laptop 15.8 → 7.9). Phones stay one column.
- **2026-12-03 (b)** — Hero shows the **real logo, assembling itself** (name blurs in, line draws,
  "Café" is written). Manifesto is a **pinned scroll sequence**: each phrase lights up in turn.
  **Menu rebuilt minimalist, adapted from their printed menu**: dark cover (MENÚ + logo + index),
  drinks on cream paper / food on charcoal (the page colour changes as you scroll), thin titles
  with a rule and a self-drawing line icon per category, only name · description · price. Removed
  photos, carousel, search and filters. References: their PDF, and the restraint of minimalist
  specialty brands (Blue Bottle, Sey, Ceremony): white space, few typefaces, one accent colour.
- **2026-12-03** — Videos compressed with ffmpeg (27 MB → 6 MB). Onyx-style "Bienvenidos a Momoto"
  letter-by-letter welcome. New menu (favourites carousel, filters, numbered chapters with photos,
  dotted price leaders). New **Nosotros** page (story, name, origin, methods, workshops, timeline).
  "Sucursales" → **Ubicaciones** with a switchable map. Header "Café" → **Nosotros**. Floating
  WhatsApp button with a chat-style panel. Git repository + GitHub Pages deploy.
- **2026-12-02** — Paused (another developer, GitHub DeykenP, had a Momoto site). Backup zip made.
- **2026-12-01** — Prototype v2 with the café's real photos, videos, logo and menu.

Preview it: from the `REA` folder run `node tools/serve.cjs` and open http://localhost:8080
(phones on the same Wi-Fi: `http://<your PC's IP>:8080`). Double-clicking `index.html` also
works, but the menu page needs the preview server (browsers block data files opened from disk).

---

## 1. What we built and why

| Decision | Why |
|---|---|
| **Black + gold, Raleway + script** | Gold `#c7bb95` measured from the logo; Raleway is the font of the logo and printed menu; the script ("Mrs Saint Delafield") echoes "Café" in the logo and the script words in their reels ("detalles"). |
| **Copy from their own reels** | "Si llueve. Si está soleado…", "Ir por un café, un plan de todos los días", "El buen café también está en los detalles", "El café no siempre se trata de energía…" — the brand's real voice. |
| **Phones: full-screen vertical videos** | All 11 videos are 720×1280 reels. On phones (most visitors, from Instagram/WhatsApp) they fill the screen like Stories. |
| **Computers: photo background + "reel card"** | A vertical video stretched to a wide screen would be cropped to ⅓ and blurry. Desktop shows the landscape-cropped photo behind, and the reel in a phone-shaped card. |
| **Menu from `data/menu.json`** | All 91 items / 18 favourites from the PDF, typos fixed, searchable. One file to edit → later editable from a login form (see §5). |
| **Videos load only when reached** | Nothing downloads until its section is on screen, and only on the device that shows it. |
| **No framework, no server, no database** | Nothing to update or hack; free hosting; anyone who knows HTML can maintain it. |

What we reused from Onyx (techniques only): fixed crossfading background "stage", letter-by-letter
headline blur-in, scroll reveals, header that turns solid on scroll, sticky menu categories.

## 2. Files

```
REA/
├── momoto-cafe/                ← THE WEBSITE (this folder is what gets published)
│   ├── index.html              Home
│   ├── menu.html               Menu page (filled from data/menu.json)
│   ├── nosotros.html           About page (story, origin, methods, workshops)
│   ├── data/menu.json          ★ The menu: items, prices, favourites, notes
│   ├── css/styles.css          Design (brand colors/fonts at the top)
│   ├── js/main.js              Behaviour (commented, ~250 lines)
│   ├── assets/img|video|brand  Web-ready media (generated, don't edit by hand)
│   ├── assets/menu-…pdf        Printable menu (download link)
│   ├── _headers                Cloudflare caching/security rules
│   └── NOTES.md                This guide
├── momoto-media-originales/    The owner's original photos/videos/logo/PDF (never published)
├── tools/prepare-media.cjs     Rebuilds assets/ from the originals (crops, WebP, logos, icons)
├── tools/compress-videos.cjs   ffmpeg: compresses the 5 site videos (called by prepare-media)
├── tools/serve.cjs             Local preview server
└── research/ONYX-ANALYSIS.md   How the reference site was built (local only, not in the repo)
```

**Changing a photo:** put the new original in `momoto-media-originales/`, change its name in the
`STAGE` / `GALLERY` / `VIDEOS` lists at the top of `tools/prepare-media.cjs`, run
`node tools/prepare-media.cjs`. Each background has a focus point (0–1 across, 0–1 down) that
decides the crop.

## 3. The 6 techniques to learn (in `js/main.js` + `css/styles.css`)

1. **Design tokens** — `:root { --gold: … }` at the top of the CSS. Change once, applies everywhere.
2. **The stage** — every section background is stacked full-screen behind the page; only the
   layer with `.is-active` is visible (opacity crossfade 1.2 s + slow zoom).
3. **IntersectionObserver** — the browser tells us when a section crosses the middle of the
   screen → switch background, play that video, reveal text. No heavy scroll math.
4. **Letter split** — `data-split` headings become one `<span>` per letter with an index `--i`;
   CSS delays each by `--i × 28 ms` → the blur-in wave.
5. **Responsive media** — `<picture>` serves the wide crop to computers and the tall crop to
   phones; `.on-phone` / `.on-computer` decide which video exists; `data-src` delays downloads.
6. **Data-driven menu** (`icono` = which line drawing; drawings live in ICONS in main.js §6) — JS reads `menu.json` and builds the HTML with `textContent` (safe:
   a typo in the file can't break or inject anything). Each section has `intro` and an optional
   `imagen`; items with `"favorito": true` also appear in the carousel.
7. **WhatsApp panel** — the green button is a plain `wa.me` link; JS turns it into a chat panel
   whose options open WhatsApp with a pre-written message. Number + options: top of §8 in main.js.
8. **Lazy map** — the Google map (heavy) loads only near the Ubicaciones section; each card's
   `data-map` is the search the map shows. Dark look = CSS `filter: invert() hue-rotate()`.

**Why "Ubicaciones" and not "Sucursales":** visitors look for *where it is*, not for the business
structure. "Ubicaciones" says that plainly; each card answers the next questions at a glance
(address, today's hours, "Cómo llegar" that opens the route in Google Maps on the phone).

## 4. Hosting and domain — lowest cost

**Demo now:** GitHub Pages (free), deployed automatically by `.github/workflows/pages.yml` on
every push. For launch, either keep GitHub Pages with the custom domain, or move to Cloudflare
Pages as planned below. Remove the `noindex` meta tags at launch.

| | Recommended | Cost |
|---|---|---|
| Hosting | **Cloudflare Pages** (static sites, global CDN, HTTPS) | **US$0** |
| Domain | **`momotocafenic.com`** via **Cloudflare Registrar** (sold at cost, no markup on renewal) | **~US$10–11 / year** |
| Email | Cloudflare Email Routing: `hola@momotocafenic.com` → the owner's Gmail | US$0 |
| Code storage | GitHub (private repository) | US$0 |
| Editing panel | Pages CMS (see §5) | US$0 |
| **Total** | | **≈ US$10–11 / year** |

Domain check done 2026-12-01 (registry lookups): `momotocafe.com` is **taken** (registered since
2012 by someone else, live site). **Available:** `momotocafenic.com` (matches @momotocafenic —
best choice), `cafemomoto.com`, `momotocafe.net`, `momoto.cafe`, `momoto.coffee`. `.com.ni` could
not be checked automatically (NIC.ni has no public lookup) and is usually pricier.
Re-check right before buying. The domain must be bought **in the café's name and account**.

For comparison: WordPress hosting ≈ US$4–15/month + premium theme/plugins, plus updates and
security patches forever; GoDaddy-style domains renew at ~US$20–25/year.

**Must test after the first deploy:** videos on a real **iPhone**. iPhone Safari needs the
server to answer "byte-range" requests. Our local server does; Cloudflare's behaviour for large
static MP4s must be checked on a real device. If iPhones don't play them, the fix is a small
Cloudflare Function (or hosting the 5 videos elsewhere) — about an hour of work.

## 5. Access, ownership and "WordPress-like" editing — the plan

**Principle: the café owns everything; you are the admin they invite.** Never hold the domain or
accounts in your own name — it protects them and makes you easier to trust and hire.

| Account (created with the café's email) | Owner | You | Staff |
|---|---|---|---|
| Cloudflare (domain, hosting, email) | Owner (Super Admin) | Administrator member | — |
| GitHub organization `momotocafe` (the code) | Owner | Admin / maintainer | — |
| Pages CMS (editing panel) | Can edit | Can edit + configure | Manager can edit menu/hours |

How day-to-day editing works (next phase, ~half a day of setup):
1. Owner or manager opens **app.pagescms.org**, logs in (GitHub account, free).
2. Sees forms: *Menú → Espresso bar → Latte → Precio 110*. Edits, presses **Guardar**.
3. Cloudflare publishes the change automatically in ~1 minute.

Why this beats a WordPress login for this café:
- **Mistakes are reversible:** every save is a version; Cloudflare can roll back to any previous
  deploy in one click.
- **Design stays safe:** editors change content, not layout. Design changes/bugs go to you.
- **Nothing to patch:** no plugins, no PHP, no database to get hacked.
- **You can work remotely:** you get notified of every change and can fix in minutes.

Choose WordPress only if the owner insists on dragging blocks around themselves — at the cost of
monthly hosting, slower pages, and rebuilding this design as a theme.

**Your business model (suggested):** a one-time setup fee for design + launch, then an optional
monthly maintenance plan (menu/price updates, seasonal campaigns, new photos, monitoring). If
they ever want to leave, they remove you from the accounts — nothing breaks. Write this down in
a one-page agreement.

## 6. Questions for the owner (blocking launch)

- [ ] **Another website exists:** GitHub user `DeykenP` built a Momoto Café site between
      2026-11-18 and 11-26 (live at momoto-gamma.vercel.app). Is someone else already working
      on this for them? Decide before buying a domain.
- [ ] **WhatsApp number** — public listings show **8656 8304** (also 8284 4208, 8466 6656).
      The site currently links 8656 8304 (footer). Confirm.
- [ ] **Locations:** the site now shows Batahola (L–D 8–8), **Plaza Natura (L–S 8–6)** and
      **Distrito Diseño (L–S 9–6, contiguo al Parque Japonés 75 vrs norte)**. The two bold hours come
      from another public site (unverified). Correct?
- [ ] **Nosotros page facts:** opening year **2020** (TN8 Jan 2024 said "4 años en el mercado"),
      the name = the motmot / guardabarranco, workshops "since 2023", years Plaza Natura and
      Distrito opened, coffee altitude (hidden on the bag card), founders' names (optional).
- [ ] **Brewing methods** (V60, Chemex, prensa francesa, chorreado nica — from a 2024 TN8
      interview): still offered?
- [ ] **Coffee origin / farms** and the **meaning of the name "Momoto"** (the bird?) — for an
      "Origen" section later.
- [ ] **Prices** are from "MENU BATAHOLA 2026". Same at all branches? (PedidosYa shows higher.)
- [ ] **Desserts:** the PDF says "pregunta por nuestros postres" — list them on the site?
- [ ] Typos to fix in their printed PDF: ESPRESO, DOPIO, HUELO, ESPECIES, AFFOGATTO,
      ACOMPANADO, MOZARELLA, ARANDANOS (no accent).

## 7. Next steps (a few days)

| Day | Work |
|---|---|
| 1 ✅ | Prototype with real content; media pipeline; menu data; this plan |
| 2 | Owner review → answers to §6; design tweaks; **compress videos** (28 MB → ~6–8 MB; needs ffmpeg, which requires your OK to install) |
| 3 | Café creates accounts (Cloudflare, GitHub); push the site; deploy to `momoto-cafe.pages.dev`; test on real iPhone + Android |
| 4 | Buy `momotocafenic.com`, connect it, email forwarding; set up Pages CMS + 20-min training for the owner; add the link to Instagram/Facebook bio and Google Maps profiles |

## 8. Para el dueño (resumen en español)

> Su sitio web son archivos simples, sin servidor ni base de datos: no hay nada que se dañe ni
> que haya que actualizar. El hospedaje es gratis (Cloudflare) y el dominio cuesta unos
> US$10–11 al año, a nombre de Momoto. Las cuentas son suyas; nosotros tenemos acceso de
> administrador para el diseño y cualquier problema. Usted o su encargado pueden cambiar
> precios, productos y horarios desde un panel con usuario y contraseña, y cada cambio se
> publica solo en un minuto. Si algo sale mal, se regresa a la versión anterior con un clic.
