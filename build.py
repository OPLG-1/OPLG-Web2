#!/usr/bin/env python3
"""Tiny static-site builder for the OPLG International website.

Usage:  python build.py

Reads the page bodies in src/pages/*.html, wraps them in the shared layout
(header, navigation, footer) defined below and writes finished, standalone
HTML files into the repository root, which GitHub Pages serves directly.

Page files start with a small header block:

    <!--
    title: Page title
    description: One-sentence description for search engines
    nav: about            (which navigation entry is highlighted)
    -->

Shortcuts available inside pages:
    [[arr]]                              arrow icon
    [[img name | alt text | sizes]]      responsive <img> for assets/img/name.webp
"""
import html
import re
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / 'src' / 'pages'
IMG = ROOT / 'assets' / 'img'
SITE = 'OPLG International'
VERSION = '1'

try:
    from PIL import Image
except Exception:  # Pillow is optional: without it, width/height attributes are skipped
    Image = None

ARR = ('<svg class="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" '
       'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg>')

NAV = [
    ('about', 'about.html', 'About'),
    ('activities', 'activities.html', 'Activities'),
    ('events', 'events.html', 'Events'),
    ('stories', 'stories.html', 'Stories'),
    ('membership', 'membership.html', 'Membership'),
]


def size(path):
    if Image is None or not path.exists():
        return None
    with Image.open(path) as im:
        return im.size


def img(match):
    parts = [p.strip() for p in match.group(1).split('|')]
    name, alt = parts[0], parts[1] if len(parts) > 1 else ''
    sizes = parts[2] if len(parts) > 2 and parts[2] else '(max-width: 860px) 100vw, 50vw'
    eager = len(parts) > 3 and parts[3] == 'eager'
    big, small = IMG / f'{name}.webp', IMG / f'{name}-sm.webp'
    dim = size(big)
    attrs = [f'src="assets/img/{name}.webp"']
    if small.exists() and dim:
        attrs.append(f'srcset="assets/img/{name}-sm.webp {size(small)[0]}w, assets/img/{name}.webp {dim[0]}w"')
        attrs.append(f'sizes="{sizes}"')
    if dim:
        attrs.append(f'width="{dim[0]}" height="{dim[1]}"')
    attrs.append(f'alt="{html.escape(alt, quote=True)}"')
    attrs.append('decoding="async"' + ('' if eager else ' loading="lazy"'))
    if len(parts) > 4 and parts[4]:
        attrs.append(parts[4])  # raw extra attributes, e.g. data-parallax
    return '<img ' + ' '.join(attrs) + '>'


def layout(meta, body):
    title = meta.get('title', SITE)
    full_title = title if SITE in title else f'{title} — {SITE}'
    desc = html.escape(meta.get('description', ''), quote=True)
    current = meta.get('nav', '')
    here = ' aria-current="page"'
    nav = '\n'.join(
        f'      <a href="{href}"{here if key == current else ""}><span data-t="{label}">{label}</span></a>'
        for key, href, label in NAV)
    menu = '\n'.join(
        f'      <li><a href="{href}"><span><small>0{i}</small> {label}</span></a></li>'
        for i, (href, label) in enumerate(
            [('index.html', 'Home')] + [(h, l) for _, h, l in NAV] + [('code-of-conduct.html', 'Code of Conduct')], 1))
    word = ''.join('<span>OPLG International</span><span>Solidarity · Empathy · Respect · Vision · Excellence</span>' for _ in range(2))
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(full_title)}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#f5f0e6">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{SITE}">
<meta property="og:title" content="{html.escape(full_title, quote=True)}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="assets/img/group-alps-sm.webp">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.png" type="image/png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preload" href="assets/fonts/instrument-serif-normal-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/hanken-grotesk-normal-300-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/css/main.css?v={VERSION}">
<script>document.documentElement.classList.add('js')</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="curtain" aria-hidden="true"><div class="curtain__panel"></div><img class="curtain__mark" src="assets/img/mark.png" alt="" width="72" height="72"></div>
<div class="progress" aria-hidden="true"><span></span></div>
<div class="cursor" aria-hidden="true"><span class="cursor__ring"><em></em></span></div>

<header class="site-header" data-header>
  <a class="brand" href="index.html" aria-label="{SITE} — home"><img src="assets/img/logo.png" alt="{SITE}" width="720" height="211"></a>
  <nav class="nav" aria-label="Primary">
{nav}
  </nav>
  <a class="btn btn--sm" href="membership.html" data-magnetic>Become a member {ARR}</a>
  <button class="burger" type="button" aria-expanded="false" aria-controls="menu"><i>Menu</i><b></b></button>
</header>

<div class="menu" id="menu">
  <ul class="menu__links">
{menu}
  </ul>
  <div class="menu__foot"><a href="mailto:info@oplg.org">info@oplg.org</a><a href="https://www.linkedin.com/groups/8762147/" target="_blank" rel="noopener">LinkedIn ↗</a><a href="https://ai-cme.org/" target="_blank" rel="noopener">ai-cme.org ↗</a><span>Geneva · Switzerland</span></div>
</div>

<main id="main">
{body.strip()}
</main>

<footer class="site-footer" id="contact">
  <div class="container">
    <div class="footer__cta">
      <div>
        <p class="eyebrow" data-reveal>Contact us</p>
        <blockquote class="mt-m" data-split>When we build bridges, <em>new horizons unfold.</em></blockquote>
        <cite data-reveal>Masayo Kondo Rossier — President</cite>
      </div>
      <div data-reveal>
        <a class="footer__mail" href="mailto:info@oplg.org" data-cursor="Write">info@oplg.org</a>
        <div class="gap-row mt-m">
          <a class="btn btn--amber" href="membership.html" data-magnetic>Become a member {ARR}</a>
          <a class="btn btn--ghost-light" href="https://www.linkedin.com/groups/8762147/" target="_blank" rel="noopener">LinkedIn ↗</a>
        </div>
      </div>
    </div>
    <div class="footer__grid">
      <div>
        <img class="footer__logo" src="assets/img/logo-light.png" alt="{SITE}" width="720" height="211" loading="lazy">
        <p>An international, non-profit association under Swiss law. Empowering individuals and organizations through collaborative efforts in preparedness and response.</p>
      </div>
      <div>
        <h4>Explore</h4>
        <ul>
          <li><a href="about.html">About &amp; Board</a></li>
          <li><a href="activities.html">Activities</a></li>
          <li><a href="events.html">Events</a></li>
          <li><a href="stories.html">Latest stories</a></li>
        </ul>
      </div>
      <div>
        <h4>Community</h4>
        <ul>
          <li><a href="membership.html">Membership</a></li>
          <li><a href="code-of-conduct.html">Code of Conduct</a></li>
          <li><a href="https://ai-cme.org/" target="_blank" rel="noopener">AI-CME ↗</a></li>
          <li><a href="https://www.linkedin.com/groups/8762147/" target="_blank" rel="noopener">LinkedIn group ↗</a></li>
        </ul>
      </div>
      <div>
        <h4>Support us</h4>
        <p class="footer__bank">Account name: OPLG<br>IBAN: CH52 0900 0000 1668 2834 6<br>BIC: POFICHBEXXX</p>
      </div>
    </div>
  </div>
  <div class="footer__word marquee" aria-hidden="true"><div class="marquee__track" style="--speed:46s">{word}</div></div>
  <div class="container footer__base">
    <span>© <span data-year>2026</span> OPLG International — Association under Swiss law</span>
    <span><a href="https://drive.google.com/file/d/1GeROdqaf4Vx0B0S4tP4JUwLixm7MMoyd/view" target="_blank" rel="noopener">Disclaimer</a> · <a href="code-of-conduct.html">Code of Conduct</a> · Geneva, CH</span>
  </div>
</footer>

<script src="assets/js/main.js?v={VERSION}" defer></script>
</body>
</html>
'''


def build():
    for src in sorted(SRC.glob('*.html')):
        text = src.read_text(encoding='utf-8')
        meta = {}
        m = re.match(r'\s*<!--(.*?)-->', text, re.S)
        if m:
            for line in m.group(1).strip().splitlines():
                if ':' in line:
                    k, v = line.split(':', 1)
                    meta[k.strip()] = v.strip()
            text = text[m.end():]
        text = text.replace('[[arr]]', ARR)
        text = re.sub(r'\[\[img\s+(.*?)\]\]', img, text, flags=re.S)
        out = ROOT / src.name
        out.write_text(layout(meta, text), encoding='utf-8', newline='\n')
        print('built', out.name)


if __name__ == '__main__':
    build()
