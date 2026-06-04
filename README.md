# Cerise

A study-portal front-end with an integrated web proxy (Ultraviolet + a bare server).
Landing page shows for a few seconds, a popup offers to continue, and the portal
lets you open sites through your own domain.

## Run locally

```bash
npm install
npm start
```

Open http://localhost:8080

## Rename the site

Edit `public/brand.js` — change `name`, `tagline`, and `introSeconds`.

---

## Hosting

A general web proxy needs an always-on Node server with WebSocket support, so it
**cannot run on Netlify alone.** Two options:

### Option A — Everything on Render (recommended, one domain)
1. Push this folder to a GitHub repo.
2. Go to [render.com](https://render.com) → **New → Web Service** → connect the repo.
3. Render auto-detects `render.yaml`. Build: `npm install`, Start: `npm start`.
4. You get a URL like `https://cerise.onrender.com` — the full site + proxy.

> Note: Render's free tier sleeps after inactivity and takes ~30s to wake.

### Option B — Landing on Netlify, proxy on Render
1. Deploy the proxy to Render (Option A) → note the URL.
2. On Netlify, deploy just the `public/` folder as a static site.
3. In `public/index.html`, change the Continue button target from `/portal.html`
   to your Render URL's portal (e.g. `https://cerise.onrender.com/portal.html`).

This keeps a clean Netlify domain for the landing page while the proxy runs on Render.

---

## Notes / reality check
- A web filter blocks by **domain**, not by what your page says. Once your domain
  gets reported/categorized it will be blocked too — you'd then need a new domain.
- This circumvents your network's content filter, which usually violates a school's
  acceptable-use policy. Use responsibly and at your own risk.
