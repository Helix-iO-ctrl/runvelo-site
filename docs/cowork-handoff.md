# runvelo.io — Cowork handoff & operations

State of the system after the v1 launch cutover (May 8, 2026). Read this first before changing anything DNS, newsletter, or domain related.

---

## Site infrastructure

- **Repo:** `https://github.com/Helix-iO-ctrl/runvelo-site` (public, `main` branch)
- **Hosting:** Vercel project `runvelo-site` under team `helix-io-ctrls-projects`
  - Project ID: `prj_C4nDfpqRkfhuNlcqcqAcrpX97Vo6`
  - Team ID: `team_omRwGqeVj5Ncv5ESY1AF0oPP`
- **Live URLs:**
  - `https://runvelo.io` — apex, primary
  - `https://www.runvelo.io` — auto-redirects to apex (Vercel handles)
  - `https://runvelo-site.vercel.app` — Vercel's default preview URL, also live
- **Pushes to `main` auto-deploy** via Vercel's GitHub integration.

---

## Domain & DNS

- **Registrar:** GoDaddy
- **Nameservers:** GoDaddy default (`ns01.domaincontrol.com` / `ns02.domaincontrol.com`) — DO NOT change to Vercel's nameservers. DNS records are managed at GoDaddy directly.
- **Forwarding:** None. (Previously `runvelo.io → runvelo.ai`. Removed during v1 cutover.)

### Live DNS records

| Type | Name | Value | TTL | Purpose |
|---|---|---|---|---|
| A | `@` | `76.76.21.21` | 1h | Vercel apex |
| CNAME | `www` | `cname.vercel-dns.com` | 1h | Vercel www |
| CNAME | `newsletter` | `cname.beehiiv.com` | 1h | Beehiiv newsletter archive |
| TXT | `_beehiiv-authentication-9df32` | `0234da97d29c4b7269c7090ac5157dda63429be7` | 1h | Beehiiv ownership |
| NS | `@` | `ns01.domaincontrol.com` / `ns02.domaincontrol.com` | 1h | GoDaddy NS (system, locked) |
| CNAME | `_domainconnect` | `_domainconnect.gd.domaincontrol.com` | 1h | GoDaddy domain-connect (leave alone) |
| TXT | `_dmarc` | `v=DMARC1; p=quarantine; …` | 1h | DMARC policy (leave alone) |
| SOA | `@` | (default) | 1h | Locked, can't edit |

### Verifying DNS

```bash
dig +short runvelo.io A                                       # → 76.76.21.21
dig +short www.runvelo.io CNAME                               # → cname.vercel-dns.com.
dig +short newsletter.runvelo.io CNAME                        # → cname.beehiiv.com.
dig +short TXT _beehiiv-authentication-9df32.runvelo.io       # → "0234..."
curl -sI https://runvelo.io | head -3                         # HTTP/2 200 once SSL issues
```

### GoDaddy OTP-per-save quirk

GoDaddy treats every DNS save as a separate sensitive action requiring a fresh email OTP, even though the OTPs are nominally "valid for 60 minutes." When making multiple record changes, **batch them through "Add New Record" + "Add More Records"** before clicking Save — that bundles multiple new records under a single OTP. Edits to existing records each require their own OTP. Plan accordingly when doing bulk DNS changes.

---

## Newsletter — Velo Notes

**This was originally scoped as a Resend Audiences + Vercel Function build. Velo runs on Beehiiv instead.** Subscribers go directly to Beehiiv via embedded iframe; no custom backend.

- **Platform:** Beehiiv (Launch plan, free up to 2,500 subscribers)
- **Publication name:** Velo Notes
- **Sender:** Hayden Barnes — reply-to `hayden.barnes044@gmail.com`
- **Beehiiv subdomain:** `velo-notes.beehiiv.com`
- **Custom domain:** `newsletter.runvelo.io` (Beehiiv auto-verifies via the TXT and CNAME above; status pending propagation)
- **Subscribe form ID:** `4a4258ca-5d08-4e22-98c2-d1df4c0a7bef`
- **Embed URL:** `https://subscribe-forms.beehiiv.com/4a4258ca-5d08-4e22-98c2-d1df4c0a7bef`
- **Form configuration:** Title and Subtitle ON (form shows "Velo Notes" + the description). Success message: *"You're in. Check your inbox to confirm — first issue lands next month."* Double opt-in via Beehiiv's default confirmation email.

### Wired up where

| Surface | Source ID | Implementation |
|---|---|---|
| Homepage `#newsletter` section | `homepage` | `<iframe class="newsletter-embed">` in `index.html` |
| Quiz DIY-result page | `quiz_diy` | iframe injected via `resultDIY()` in `app.js` |

The original `[data-newsletter]` form pattern + `attachNewsletterHandler` + mailto fallback in `app.js` are dormant code — they remain for backward compatibility but aren't bound to any DOM in production. If you ever want to swap Beehiiv for a custom backend (Resend Audiences, Supabase + Resend, etc.), the path is: replace the iframes with the original form HTML, then set `data-endpoint="https://your-endpoint"` on each form, and the existing JS does the rest. The `// TODO[cowork]: ...` comment in `app.js` near line 114 marks the legacy spot.

### Welcome email

Beehiiv's automation feature (multi-step welcome sequences) is paid (Scale plan, ~$42/mo). For v1, the **default Beehiiv confirmation email** serves as the welcome — visitors enter their email in the iframe, get a "please confirm" email, click confirm, and they're subscribed. The first newsletter issue effectively serves as the content-welcome.

Upgrade to Scale for a custom welcome later when subscriber count justifies it.

---

## Monthly newsletter automation

A skill + scheduled task drafts the issue and emails Hayden each month.

- **Skill location:** `/Users/haydenbarnes/Downloads/Velo Parent/Velo/.skills/monthly-newsletter/SKILL.md`
- **Scheduled task ID:** `velo-monthly-newsletter`
- **Schedule:** Cron `0 9 23 * *` — 9am local time on the 23rd of each month
- **Next run:** Saturday May 23
- **Output:** Markdown drafts saved to `/snapshots/newsletter-drafts/velo-notes-YYYY-MM.md`, with email also sent to `hayden.barnes044@gmail.com` via Gmail MCP for review-by-reply

### How a monthly issue ships

1. The 23rd at 9am: scheduled task fires, runs the skill
2. Skill researches the past 30 days of AI news, drafts the four-section format in Hayden's voice, generates three subject line options, saves the draft, emails Hayden a copy
3. Hayden reviews in his inbox, replies with edits or "ship it"
4. Hayden later opens Cowork and says either:
   - **"ship the newsletter"** — skill reads his "ship it" reply, marks the draft `approved`, outputs clean markdown for paste-into-Beehiiv
   - **"apply newsletter feedback"** — skill reads his reply with notes, applies edits, re-emails the revised draft
5. Hayden manually pastes the approved markdown into Beehiiv and schedules the send for the first Tuesday

The actual send-from-Beehiiv step stays manual for v1. Auto-send via Beehiiv API + reply parsing is a v2 candidate after the first 6 issues have stabilized voice and rhythm.

---

## Cal.com booking

- **Event URL:** `https://cal.com/veloai/30min` — "Discovery Call"
- **Duration:** 30 minutes (matches the slug; do not increase)
- **Custom booking questions** (all optional):
  1. What does your business do?
  2. Number of employees (Just me / 2–5 / 6–10 / 11–15 / 16+)
  3. What's your biggest challenge right now?
- **Replaces** the older `book.html` flow that lived at the project root. That flow is preserved but no longer linked from runvelo.io.

All "Book a Call" CTAs on runvelo.io point to this URL with audience-specific UTM params (`utm_source=runvelo&utm_medium=[hero|midpage|audience_*|final|quiz_*]&utm_campaign=v1_launch`).

---

## Done = these three things

1. `https://runvelo.io` resolves and shows the site, padlocked SSL active *(SSL pending Vercel auto-issue, ~5–30 min after DNS cutover)*
2. `https://www.runvelo.io` redirects to `https://runvelo.io` *(Vercel does this automatically; same SSL window)*
3. A test signup from the homepage newsletter form lands in Beehiiv *(via iframe; check Beehiiv → Subscribers)*

When all three are green, the LinkedIn launch is unblocked.

---

## Where things live

- Site source: `runvelo-site/` in this repo
- Brand voice memory: `feedback_brand_voice.md` in Hayden's Cowork memory
- Positioning brief: `outputs/velo-positioning-brief.md` (in active session — copy to repo if it should persist)
- Newsletter drafts: `/snapshots/newsletter-drafts/velo-notes-YYYY-MM.md` in the Velo project
- Newsletter skill: `.skills/monthly-newsletter/SKILL.md` in the Velo project
- Scheduled task: Cowork → Scheduled → `velo-monthly-newsletter`

---

## What this doc is NOT

- Not the brief that was originally written before cutover. That brief assumed Resend Audiences + a custom Vercel Function backend; reality is Beehiiv via iframe.
- Not a step-by-step setup guide — the system is already set up. This doc tells you the current state and where to look. For the original brief that walked through the cutover, see git history.

---

## Last updated

May 8, 2026 — DNS cutover from GoDaddy parking → Vercel + Beehiiv (this session).
