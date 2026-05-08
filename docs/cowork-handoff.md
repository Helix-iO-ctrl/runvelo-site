# Velo · runvelo.io DNS cutover

DNS work blocking Hayden's LinkedIn launch. Newsletter backend is already wired (Beehiiv) — see Notes at the bottom.

## Context (what's already done — don't re-do)

- Marketing site lives at https://github.com/Helix-iO-ctrl/runvelo-site (public repo, `main` branch)
- Deployed to Vercel project `runvelo-site` under team `helix-io-ctrls-projects`
- Vercel project ID: `prj_C4nDfpqRkfhuNlcqcqAcrpX97Vo6`
- Vercel team ID: `team_omRwGqeVj5Ncv5ESY1AF0oPP`
- Current live URL: https://runvelo-site.vercel.app (working, production)
- GitHub repo is connected to Vercel — pushes to `main` auto-deploy
- Custom domains `runvelo.io` and `www.runvelo.io` are already attached to the Vercel project. They're just not resolving yet.
- Newsletter signup is wired to Beehiiv via iframe embed (form ID `4a4258ca-5d08-4e22-98c2-d1df4c0a7bef`). No backend code needed.
- DNS registrar is **GoDaddy**. Current nameservers are GoDaddy's default (`ns01.domaincontrol.com` / `ns02.domaincontrol.com`). **Do not change nameservers** — keep them at GoDaddy and just edit DNS records.

---

## Task — Cut DNS over to Vercel + Beehiiv

In **GoDaddy → My Products → runvelo.io → DNS → Manage DNS**, set the following records.

### Records to add (or update if they already exist)

| Type  | Name         | Value                                                         | TTL    | Purpose                       |
|-------|--------------|---------------------------------------------------------------|--------|-------------------------------|
| A     | `@`          | `76.76.21.21`                                                  | 1 Hour | Marketing site (Vercel)       |
| CNAME | `www`        | `cname.vercel-dns.com`                                         | 1 Hour | www → marketing site          |
| CNAME | `newsletter` | (whatever Beehiiv's custom-domain dashboard tells you to use) | 1 Hour | Beehiiv hosted newsletter     |

For the `newsletter` subdomain: log in to Beehiiv → Settings → Custom Domain. It will show a CNAME target unique to the publication (something like `target.beehiiv.com`). Use that exact value.

### Before adding the apex/www records, delete these (GoDaddy puts them there by default)

- The existing `A` record on `@` (usually points to GoDaddy's parking IP — `Parked` or similar). **Must be removed** or the new A record will conflict.
- Any existing `CNAME` on `www` (often points to `@` by default). **Must be removed.**

Leave alone: existing MX records, TXT records, the SOA record, the NS records.

### Verification (run after saving — give it 5–60 min to propagate)

```bash
# Apex should return 76.76.21.21
dig +short runvelo.io A

# www should return Vercel's CNAME chain
dig +short www.runvelo.io CNAME

# Newsletter subdomain should return Beehiiv's target
dig +short newsletter.runvelo.io CNAME

# All three should return HTTP/2 200 (or 3xx redirect)
curl -sI https://runvelo.io | head -3
curl -sI https://www.runvelo.io | head -3
curl -sI https://newsletter.runvelo.io | head -3
```

If after 60 minutes `dig` doesn't return the expected values, the GoDaddy save didn't go through — log back in and re-check the records.

Vercel auto-issues SSL for `runvelo.io` and `www.runvelo.io` as soon as those records resolve. Beehiiv handles SSL for `newsletter.runvelo.io`. Both will email when verified.

---

## Done = these four things

1. `https://runvelo.io` resolves and shows the site, padlocked SSL active
2. `https://www.runvelo.io` redirects to `https://runvelo.io` (Vercel does this automatically once both domains resolve)
3. `https://newsletter.runvelo.io` resolves to the Beehiiv-hosted newsletter page
4. A test signup from the homepage form (the Beehiiv iframe between FAQs and Final CTA) lands in Beehiiv as expected

When all four are green, ping Hayden — he's holding the LinkedIn launch on this.

---

## Notes — newsletter backend (already done)

The newsletter signup forms on the homepage (between FAQs and Final CTA) and on the quiz DIY result page are now Beehiiv iframe embeds pointing at form ID `4a4258ca-5d08-4e22-98c2-d1df4c0a7bef`. No `data-endpoint` to wire up, no Vercel Function to build. The publication is "Velo Notes."

The legacy `attachNewsletterHandler` JS in `app.js` is dormant (no `[data-newsletter]` forms remain on the page) but left in place in case we ever want to swap back to a custom form. Safe to ignore for this task.

If you ever need to change the newsletter form (different copy, different fields), do it in Beehiiv's form editor — the iframe will pick it up automatically.
