# Momoto Café — website

Website proposal for **Momoto Café**, a specialty coffee shop in Managua, Nicaragua
(Instagram [@momotocafenic](https://www.instagram.com/momotocafenic/)).
Spanish-language, mobile-first, built with plain HTML, CSS and JavaScript — no framework,
no build step, no server.

> **Status: demo for the owner's review.** Some business details (hours of two branches,
> opening year, the meaning of the name) are marked `TODO(owner)` in the code until confirmed.
> The pages carry `noindex` so search engines don't list the demo.

## Pages

| Page | What it does |
|---|---|
| `index.html` | Full-screen crossfading backgrounds (vertical reels on phones, photo + reel card on computers), letter-by-letter "Bienvenidos a Momoto" welcome, locations with a switchable dark-styled map |
| `menu.html` | Built from `data/menu.json`, adapted from the printed menu: cover + index in one screen, drinks on cream paper / food on charcoal (the page colour changes as you scroll), two-column spread on computers, a self-drawing line icon per category, sticky category bar with tap spotlight |
| `nosotros.html` | Story, the name, coffee origin (Dipilto · Finca El Cambalache · Maracaturra · Honey), brewing methods, workshops, timeline |
| All pages | Floating WhatsApp button that opens a chat-style panel with ready-made messages |

## Techniques

- **IntersectionObserver** drives most scroll effects (background switching, video play/pause, reveals, page mood, lazy map); the pinned manifesto and the two-column menu scroll-spy use a rAF-throttled scroll handler.
- **Letter split + CSS custom property `--i`** for the staggered blur-in headings.
- **Data-driven menu**: the owner edits one JSON file; JS renders it with `textContent` (no HTML injection).
- **Media pipeline** (`tools/`): photos cropped around a focus point and exported to WebP with headless Edge; videos compressed with ffmpeg (H.264, 30 fps, no audio, faststart) — 27 MB → 6 MB.
- **Progressive enhancement**: without JavaScript the content still shows and the WhatsApp button is a normal link.
- **Accessibility**: skip link, focus styles, `aria-*` on toggles, `prefers-reduced-motion` support.

## Run it locally

```bash
node tools/serve.cjs        # http://localhost:8080
```

## Rebuild media (needs the original files, not in this repo)

```bash
winget install Gyan.FFmpeg  # once
node tools/prepare-media.cjs
```

## Deploy

Every push to `main` publishes `momoto-cafe/` to GitHub Pages (`.github/workflows/pages.yml`).
Hosting and handoff plan: [`momoto-cafe/NOTES.md`](momoto-cafe/NOTES.md).

---

Designed and built with AI assistance (Claude Code).
