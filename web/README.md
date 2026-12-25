# LED WallPro — Standalone Static Web / PWA

Self-contained zero-bundler web app for **Connect Media Solutions** field engineers and client quotations. Requires **no Android Gradle, Node.js, or build step** — upload directly to GitHub Pages.

## Files Included (relative `./` paths)
1. `index.html` — PWA shell & bottom navigation (`Calc`, `Pixels`, `Diagnose`, `Guide`)
2. `manifest.webmanifest` — Standalone install manifest
3. `sw.js` — Offline-first service worker
4. `styles.css` — Dark broadcast & outdoor daylight themes + 1-page A4 `@media print` quote layout
5. `js/data.js` — 20 pixel pitches, cabinets, SMPS, NovaStar controllers, structural metals, fault checklist & install guide
6. `js/engine.js` — Hardened calculator, wind-load/corrosion checks, material scoring (`SS304/316`, `Al Alloy 6061`, `Al Alloy 6063`, `Galvanized MS`, `Mild Steel`), spares kit & quote/WhatsApp builder
7. `js/app.js` — UI controller, white-label brand toggle, logo upload, `Client View` vs `Internal View`, print PDF trigger & Add to Home Screen guide
8. `icons/icon-192.svg`, `icons/icon-512.svg` — Adaptive PWA icons
9. `CNAME` — Custom domain record (`calc.connectmediasolutions.in`)

## 3 Steps to Deploy on GitHub Pages + `calc.connectmediasolutions.in`

1. **Push the `web/` folder contents to a new GitHub repo** (e.g. `led-wallpro-web`):
   ```bash
   cd web
   git init
   git add .
   git commit -m "Initial LED WallPro static PWA"
   git branch -M main
   git remote add origin https://github.com/<your-username>/led-wallpro-web.git
   git push -u origin main
   ```
2. **Enable GitHub Pages**:
   In the repo go to **Settings → Pages → Source: Deploy from a branch → Branch: `main` / `/ (root)` → Save**.
3. **Attach `calc.connectmediasolutions.in`**:
   In your DNS provider for `connectmediasolutions.in`, add a **CNAME record** with host `calc` pointing to `<your-username>.github.io`. Back in **Settings → Pages → Custom domain**, enter `calc.connectmediasolutions.in` (already pre-filled by the `CNAME` file), save, and enable **Enforce HTTPS** once DNS verifies.
