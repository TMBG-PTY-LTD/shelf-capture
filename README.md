# Shelf Price Capture

Camera page for TMBG store staff to photograph tile price tickets for the shelf price audit.
Hosted on GitHub Pages so the iPad can use the live camera; photos are saved to Google Drive
by the Apps Script web app in `apps-script/Code.gs` (with `Index.html` as its fallback page).

- `index.html` – the capture page. Set `API_URL` to the Apps Script deployment URL ending in `/exec`.
- `manifest.json`, `icon-*.png` – home-screen app settings.
- `apps-script/Code.gs` – copy of the Apps Script backend (Drive upload, PIN check, `doPost` for this page).
