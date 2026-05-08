# runvelo.io site

One-page marketing site + quiz page for Velo.

## Local preview
Open `index.html` directly in a browser, or run `npx serve .` from this folder.

## Deploy to Vercel
1. Push this folder to a GitHub repo.
2. Vercel → New Project → Import the repo.
3. Framework preset: **Other**. Build command: empty. Output directory: `.`. Click Deploy.
4. Project Settings → Domains → Add `runvelo.io` and `www.runvelo.io`.
5. Add the two DNS records Vercel shows at your domain registrar.

## Files
- `index.html` — homepage
- `quiz.html` — 3-question quiz
- `app.js` — quiz state machine, video modal, scroll motion
- `styles.css` — design tokens, layout, responsive
- `velo-video-linkedin-nosite.html` — embedded video for the hero modal
- `og-image.html` — template page used to produce `assets/og-image.png`
- `assets/` — OG image, audio file (used by the embedded video)
- `sitemap.xml` / `robots.txt` — SEO essentials

## OG image
Open `og-image.html` in a browser, screenshot the cream canvas at exactly 1200×630, save as `assets/og-image.png`. The page also embeds inline instructions for both manual and Playwright capture.
