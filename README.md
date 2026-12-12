# OPLG International — website

Static website of the Operational Planning & Logistics Group (OPLG) International.
Plain HTML, CSS and JavaScript — no framework, no external requests (fonts are self-hosted), so it runs on GitHub Pages as it is.

## Publish on GitHub Pages

1. Push this folder to the `main` branch of the repository.
2. In the repository: **Settings → Pages → Build and deployment → Deploy from a branch**, branch `main`, folder `/ (root)`.
3. The site appears at `https://<user>.github.io/OPLG-Web2/` after a minute or two.

All links are relative, so the site works under a project path and under a custom domain alike. `.nojekyll` tells GitHub Pages to serve the files untouched.

## Structure

```
index.html, about.html, …      generated pages (what GitHub Pages serves)
src/pages/*.html                page content — edit these
build.py                        wraps every page in the shared header / footer
assets/css/main.css             all styles
assets/js/main.js               all motion and interaction
assets/img/                     photos (WebP, two sizes each), portraits, illustrations
assets/fonts/                   Instrument Serif, Hanken Grotesk, DM Mono (SIL OFL)
```

## Editing content

Edit the files in `src/pages/`, then rebuild:

```
python build.py
```

Python 3.9+ is enough; with Pillow installed (`pip install pillow`) image sizes and `srcset` are filled in automatically.

Two shortcuts are available in page sources:

- `[[arr]]` — the arrow icon
- `[[img name | alt text | sizes | eager | extra attributes]]` — a responsive image for `assets/img/name.webp` (and `name-sm.webp`)

The header navigation and the footer live in `build.py`.

### Typical changes

- **New story** — copy an `<article class="story">` block in `src/pages/stories.html`, give it a new `id`, and (optionally) add a card on the home page.
- **New event** — add a `.row` to the calendar in `src/pages/events.html`. `data-date="YYYY-MM-DD"` (last day of the event) makes the row label itself “Upcoming” or “Past” automatically.
- **New board member** — add a `.bio` block in `src/pages/about.html` and a `.person` card in the slider on the home page; portraits are 640 × 800 px WebP in `assets/img/people/`.
- **New photo** — export it as WebP in two widths (`name.webp` ≤ 1920 px, `name-sm.webp` ≤ 900 px) into `assets/img/`.

## Preview locally

```
python -m http.server 8765
```

Then open <http://localhost:8765>.

## Motion

Animations respect `prefers-reduced-motion`; without JavaScript every page still shows its full content.
