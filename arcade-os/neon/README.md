# Arcade OS • Neon (Round 1 Prototype)

Self-contained static prototype for [jalfern/retrogames#9725](https://github.com/jalfern/retrogames/issues/9725), focused on **visual and interaction alternatives** around the unchanged Sunset Run course (`run.js`).

## Run locally

Serve this folder with any static server:

```bash
python3 -m http.server 8765 --directory arcade-os/neon
```

Then open `http://localhost:8765/` on desktop or phone. Optional `?controller=stick|ribbon|dpad|point|tilt` jumps directly to a preset (default is always `stick` / `flow`).

## What's inside

- `run.js` — exact unmodified copy of `165d04c583893d30ee084c7a97cb5a0ecf75fbf6:arcade-os/run.js`.
- `index.html`, `styles.css`, `app.js` — zero-dependency static shell with 5 selectable phone controllers (`stick`, `ribbon`, `dpad`, `point`, `tilt`), 3 visual skins (`Ghost Glass`, `Arcade Bezel`, `Minimal`), left/right handedness mirror, opacity/scale tuning, fullscreen + iPhone Web App guidance, safe-area guide toggle, and live viewport telemetry.
- `manifest.webmanifest`, `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` — relative PWA assets for iPhone Home Screen Web App and Android Chrome installability.
