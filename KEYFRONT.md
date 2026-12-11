# KeyFront Design Brief — Trial Fetch Web

Mode: fix (small, no discovery interview).

## Context scan
- Stack: static HTML/CSS/JS single-page frontend (`frontend/index.html`) + Cloudflare Worker (`worker/trial-fetch-worker.js`).
- Styling: CSS custom properties under `:root` and `[data-theme="dark"]` in `frontend/index.html`; no framework, no build step.
- Existing identity: warm paper background, ink text, pastel accents; keep it.

## Problem
The “Situs yang didukung” sheet lists Manwang and Rumanhua as if they were fully supported, but Search only exposes Baozimh, Wmanhua, HipMH, and GoodToon. Rumanhua on web still points to the dead `rumanhua.org` domain, while Manwang search is intentionally disabled because the origin blocks Cloudflare egress.

## Decision
- Keep the visible Search sources honest: active search sources only.
- Add Jjabtoon to Search/Supported because its JSON API is healthy and the worker already has series/chapter handlers.
- Label Manwang as URL-only in the supported sheet.
- Remove Rumanhua from the supported sheet until the web worker is ported to `rumanhua2.com` (Android already has that port; web chapter images still depend on a dead JS host).

## Tokens / constraints
- No new colors, fonts, dependencies, or layout system.
- Reuse existing CSS variables and classes.
- Preserve all existing routes, form fields, and data flow.
