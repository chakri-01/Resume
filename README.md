# ResumeHealth V2 — Build. Analyze. Improve. Get Hired.

**Created & owned by B.chakraphanidhar** — [chakraphanidharbellani@gmail.com](mailto:chakraphanidharbellani@gmail.com) · Live at [resumehealth.vercel.app](https://resumehealth.vercel.app/) · Code at [github.com/chakri-01/Resume](https://github.com/chakri-01/Resume).

ResumeHealth is a free, privacy-first AI career platform built on a zero-build static frontend with optional serverless helpers. Everything that worked in V1 (20 resume designs, live editor, photo upload, auto-save, Word/PDF/HTML/TXT exports, feedback gate, About panel, splash) is still here — now joined by ten new tools and a modern green + navy design with light and dark modes.

## The ten new tools

| # | Tool | Route | What it does |
|---|------|-------|--------------|
| 1 | **AI Resume Analyzer** | `#/analyzer` | Upload a PDF, DOCX or TXT resume (or use the builder / pasted text). Text is extracted in the browser, then scored for grammar and spelling signals, formatting, skills, education, experience, missing sections and length. Shows a score ring, category bars, prioritized issues, recommendations and a printable report. Optional AI review when an AI provider is configured. |
| 2 | **ATS Compatibility Checker** | `#/ats` | Checks standard section headings, parseable structure, contact details, date formats, bullet usage, tables/graphics red flags and keyword coverage for a target role. Gives an **estimated** ATS score and clearly states that it is an estimate, not a guarantee. |
| 3 | **Job Description Matcher** | `#/matcher` | Paste a job description and compare it against your resume: match score, matched skills, missing keywords, seniority and title fit, with copy-ready suggestions. |
| 4 | **Cover Letter Generator** | `#/cover-letter` | Builds a tailored letter from your resume, the job description, company, role and style (professional, enthusiastic, concise, career-change and more), then lets you edit it and export to PDF (print), DOCX or TXT. Optional AI rewrite when configured. |
| 5 | **Interview Preparation** | `#/interview` | HR and technical question banks (Java, Python, SQL, HTML, CSS, JavaScript, React, DBMS, DSA) plus role-based sets. Practice with model answers, a mock interview mode, answer evaluation and progress tracking. |
| 6 | **Portfolio Website Generator** | `#/portfolio` | Turn your resume into a one-page responsive portfolio with designs, accent colours, fonts and taglines. Download a standalone HTML file, or publish a shareable public URL (`/portfolio.html?s=…`) when Supabase is configured. |
| 7 | **Skill Gap Analyzer** | `#/skills` | Pick a target role, see missing skills, get beginner → intermediate → advanced roadmaps with curated resources, tick off skills you have learned and watch charts and readiness update. |
| 8 | **Jobs & Internships Portal** | `#/jobs` | Live listings only, fetched server-side from public feeds (Remotive, Arbeitnow, Jobicy). Search, filter by category/type/remote/location, bookmark roles, and open the original apply link. When every source is unreachable it says so instead of showing fake jobs. |
| 9 | **Personal Career Dashboard** | `#/dashboard` | Register / sign in, edit your profile, keep multiple resumes with version history, save cover letters, bookmark jobs, track applications through a pipeline, and review interview and skill progress. Works in **local mode** (this browser) out of the box; switches to **cloud mode** when Supabase is configured. |
| 10 | **Premium Template Marketplace** | `#/templates` | All 20 builder designs as free templates plus 6 premium designs, filterable by fresher/experienced, IT/non-IT, modern/minimal/professional/creative. Live preview, font/accent/alignment customisation, and "Use in builder" applies the design and overrides to the Resume Builder (live preview, HTML and DOCX exports all respect them). Premium templates unlock only when payments are configured. |

## Main navigation

Home (`#top`) · Resume Builder (`#editor`) · AI Tools ▾ (Analyzer, ATS Checker, Job Matcher, Cover Letter, Interview Prep, Portfolio Generator, Skill Gap Analyzer) · Templates (`#/templates`) · Jobs & Internships (`#/jobs`) · My Dashboard (`#/dashboard`) · About · theme toggle · Open editor. On mobile the same twelve destinations live in a slide-in drawer.

## Design

- Green + deep navy palette (`#0f8a5f` / `#0b1f2a`) with warm neutrals, CSS custom properties in `v2/v2.css` (`--v2-*`) and refreshed V1 tokens in `styles.css`.
- Light and dark modes. The theme is stored in `localStorage` (`rh-theme`) and applied before first paint by a tiny inline script so there is no flash.
- Responsive from 320 px phones up to wide desktops; reduced-motion support; visible focus styles; skip link; semantic landmarks and ARIA on dialogs, tabs and toasts.
- Loading, empty, error and success states for every tool, plus toast notifications.
- Footer with About, Contact, Privacy Policy (`privacy.html`), Terms of Use (`terms.html`), feedback and GitHub links.

## Architecture

Zero-build vanilla JS SPA. No bundler, no npm runtime dependencies.

```
index.html            landing page + V1 builder + 10 V2 view mounts + script/style load order
app.js                V1 builder (20 designs, state, exports, feedback) + ResumeHealthApp bridge
styles.css            V1 styling, green/navy palette, dark-mode overrides
v2/core.js            RH2 namespace: DOM helpers, icons, store, api(), health(), theme, modal, toast, router
v2/extract.js         in-browser PDF / DOCX / TXT text extraction (no libraries, zip inflate via DecompressionStream)
v2/data.js            role skills, interview question banks, roadmaps, resources, stopwords
v2/engine.js          deterministic analysis engine: parsing, scoring, ATS, matcher, resume source widget
v2/analyze.js         analyzer + ATS + matcher logic and report rendering
v2/author.js          cover letter drafting + HTML/DOCX/TXT/print export helpers
v2/gap.js             skill gap engine (roles, roadmaps, resources, charts)
v2/dashboard.js       auth + data layer (local mode or Supabase REST) + progress storage
v2/dashview.js        dashboard UI (tabs, resumes/versions, cover letters, applications, etc.)
v2/jobs.js            live jobs portal view
v2/templates.js       template marketplace + premium entitlement checks
v2/tools.js           analyzer, ATS, matcher views (+ shared UI helpers for tools2)
v2/tools2.js          cover letter, interview, portfolio, skill gap views
v2/portfolio-view.js  renderer for the public portfolio page
v2/portfolio-render.js portfolio HTML renderer shared by the generator and public page
v2/boot.js            splash hand-off, drawer, nav dropdown, route cleanup
v2/v2.css             V2 design system + header/nav/drawer
v2/v2-pages.css       per-tool page layouts
portfolio.html        public portfolio page (/portfolio.html?s=<slug>)
privacy.html          Privacy Policy
terms.html            Terms of Use
api/_lib.js           shared server helpers (json/fail, fetch with timeout, rate limiting, validation, Supabase REST)
api/health.js         GET /api/health — reports which optional integrations are configured (never returns secrets)
api/ai.js             POST /api/ai — server-side AI proxy (OpenAI / Groq / Gemini / OpenRouter)
api/jobs.js           GET /api/jobs — live job aggregation with cache and stale fallback
api/portfolio.js      GET/POST /api/portfolio — publish and read public portfolios via Supabase
api/checkout.js       POST /api/checkout — Stripe Checkout session for premium templates
api/entitlement.js    GET/POST /api/entitlement — signed unlock tokens after payment verification
scripts/dev-server.js local static + /api/* server with .env loading (no dependencies)
scripts/smoke-api.js  API smoke test (npm run test:api)
supabase/schema.sql   tables, triggers and Row Level Security policies
.env.example          every optional environment variable, documented
vercel.json           security headers + asset caching
```

### Frontend script load order (important)

`index.html` loads: `app.js` → `v2/core.js` → `v2/extract.js` → `v2/data.js` → `v2/engine.js` → `v2/analyze.js` → `v2/author.js` → `v2/gap.js` → `v2/dashboard.js` → `v2/dashview.js` → `v2/jobs.js` → `v2/templates.js` → `v2/tools.js` → `v2/portfolio-render.js` → `v2/tools2.js` → `v2/boot.js`. Stylesheets: `styles.css` → `v2/v2.css` → `v2/v2-pages.css`.

### How local vs configured features are labelled

Nothing is faked:

| Feature | Without configuration | With configuration |
|---------|-----------------------|--------------------|
| Analyzer / Matcher / Cover letter | "Local engine" — real deterministic rules run in the browser | AI buttons appear and call `/api/ai`; output is labelled as AI |
| Accounts & dashboard | Local mode in this browser, clearly labelled | Supabase Auth + Postgres with RLS, cloud sync |
| Public portfolio URL | Download HTML only; publish explains that cloud storage is not configured | `/api/portfolio` saves to Supabase and returns a shareable URL |
| Premium templates | Preview and customise; unlock explains payments are not configured | Stripe Checkout → signed entitlement token unlocks the template |
| Jobs portal | Live feeds work with no keys | Same; optional caching |

`GET /api/health` reports exactly what is configured, and `RH2.health()` drives the UI badges.

## Environment variables (all optional)

Copy `.env.example` to `.env` for local development and add the same keys in **Vercel → Project → Settings → Environment Variables**. They are read only by the serverless functions — never put them in frontend files.

| Variable | Purpose |
|----------|---------|
| `AI_PROVIDER` | `openai`, `groq`, `gemini` or `openrouter` (optional; otherwise inferred from whichever key exists) |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | OpenAI key and model (default `gpt-4o-mini`) |
| `GROQ_API_KEY` / `GROQ_MODEL` | Groq key and model (default `llama-3.3-70b-versatile`) |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Google Gemini key and model (default `gemini-2.0-flash`) |
| `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | OpenRouter key and model |
| `AI_MODEL` | Optional shared model override |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Supabase project URL and anon key (public by design; protected by RLS) |
| `STRIPE_SECRET_KEY` | Stripe secret key for premium template checkout |
| `ENTITLEMENT_SECRET` | Long random string used to sign/verify premium unlock tokens |
| `PREMIUM_PRICE_CENTS` | Premium template price in cents (default `499`) |
| `PREMIUM_CURRENCY` | Three-letter currency code (default `usd`) |
| `PREMIUM_PRODUCT_NAME` | Product name shown on Stripe Checkout |
| `PUBLIC_SITE_URL` | Base URL used in portfolio share links and Stripe return URLs (default `https://resumehealth.vercel.app`) |
| `PORT` | Local dev server port (default `5500`) |

## Database setup (Supabase)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the whole of `supabase/schema.sql`, and run it. It creates:
   - `profiles` (auto-created on sign-up via trigger) — owner-only RLS;
   - `workspace_items` (resumes, cover letters, saved jobs, applications, interview progress, skill progress, profile) — owner-only RLS;
   - `portfolios` (public read by slug, owner-only update/delete);
   - indexes and an `updated_at` trigger.
3. In **Project Settings → API**, copy the Project URL and `anon` public key into `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
4. In **Authentication → URL Configuration**, add your site URL and `https://<your-domain>/**` to the redirect allow-list (and `http://localhost:5500/**` for local dev).
5. Restart the dev server or redeploy. `/api/health` will report `supabase.configured: true`, and My Dashboard will offer real email/password accounts instead of local mode.

If you skip this, everything still works: the dashboard runs in local mode and says so.

## Payments setup (Stripe, optional)

1. In the Stripe Dashboard create a product/price (or let checkout use `PREMIUM_PRICE_CENTS` / `PREMIUM_CURRENCY`).
2. Set `STRIPE_SECRET_KEY` and a long random `ENTITLEMENT_SECRET` (for example `openssl rand -hex 32`).
3. Optional: set `PUBLIC_SITE_URL` so Stripe redirects back to the right origin.
4. `/api/checkout` creates a Checkout Session; after payment the browser calls `/api/entitlement` with the session id, the server verifies with Stripe that the session is paid, and returns an HMAC-signed token stored locally to unlock that template.

Without these variables `/api/checkout` and `/api/entitlement` return `503 PAYMENTS_NOT_CONFIGURED` and the UI says payments are not configured. **No payment is ever simulated.**

## AI setup (optional)

Pick one provider and set its key (and optionally the provider/model):

- OpenAI: `OPENAI_API_KEY=sk-...`
- Groq: `GROQ_API_KEY=gsk_...`
- Gemini: `GEMINI_API_KEY=AIza...`
- OpenRouter: `OPENROUTER_API_KEY=sk-or-...`

The browser only calls `/api/ai` with a `messages` array (`[{ role: "system" | "user" | "assistant", content: "..." }]`, max 8 messages / 24,000 characters, at least one `user` message). The function validates the request, picks the provider, calls it server-side and returns `{ ok, text, provider, model }`. Errors come back as `AI_PROVIDER_ERROR` (502); a missing key returns `503 AI_NOT_CONFIGURED` and the UI hides/disables the AI buttons accordingly. Without any key every tool still works on the local deterministic engine.

## Jobs portal

`GET /api/jobs` merges live listings from **Remotive**, **Arbeitnow** and **Jobicy**, normalises them, caches results briefly in memory and keeps a stale cache as a fallback. If every source fails it returns `502 JOBS_UNAVAILABLE` and the UI shows an honest error with a retry button — no invented or sample jobs are ever displayed. Apply buttons always point to the original listing URL.

## Local development

Requires Node.js 18+ (no `npm install` needed — there are zero dependencies).

```bash
# from the project root
npm run dev            # or: node scripts/dev-server.js
# open http://localhost:5500
```

The dev server loads `.env` (if present), serves the static site, routes `/api/<name>` to `api/<name>.js`, and refuses to serve dotfiles, `api/`, `scripts/` and `supabase/`.

Run the API smoke tests against a running server:

```bash
npm run test:api       # in another terminal, with the dev server running
```

On Windows PowerShell where `npm` may be blocked by the execution policy, run `node scripts/dev-server.js` and `node scripts/smoke-api.js` directly.

Useful quick checks:

- `GET /api/health` — configuration summary.
- `GET /api/jobs?q=developer&remote=true` — live listings.
- `POST /api/ai` with `{ "messages": [{ "role": "user", "content": "..." }] }` — AI proxy (503 `AI_NOT_CONFIGURED` until a key is set).
- `GET /api/portfolio?s=<slug>` / `POST /api/portfolio` with `{ "data": { ... } }` — public portfolios (503 `DB_NOT_CONFIGURED` until Supabase is set).
- `POST /api/checkout` / `GET /api/entitlement` — premium unlocks (503 until Stripe + secret are set).

## Deploying to Vercel

1. Push this repository to GitHub (already at `chakri-01/Resume`).
2. In Vercel, **Add New → Project → Import** the repo. Framework preset: **Other**. Build command: none. Output directory: leave empty / `.`. `vercel.json` adds security headers and asset caching.
3. `index.html`, `privacy.html`, `terms.html`, `portfolio.html` and `assets/` are served statically; every file in `api/` becomes a serverless function automatically (`/api/health`, `/api/ai`, `/api/jobs`, `/api/portfolio`, `/api/checkout`, `/api/entitlement`). Node runtime, zero npm dependencies.
4. Add any optional environment variables under **Settings → Environment Variables** (Production and Preview), then redeploy.
5. Verify after deploy: `https://<domain>/api/health` returns `ok: true` and correctly reports configured integrations; `https://<domain>/#/jobs` loads live listings; `https://<domain>/privacy.html` and `/terms.html` load.

Any static host can serve the frontend, but the serverless API routes (AI proxy, jobs, portfolio publishing, payments) require a Node host such as Vercel.

## V1 features preserved

- **20 resume designs** — 10 fresher (Fresher Clean, Classic, Minimal, Sidebar, Tech, Hackathon, Creative, Photo, Photo Sidebar, Photo Executive) and 10 experienced (Modern, Classic, Minimal, Sidebar, Executive, Creative, Modern Photo, Classic Photo, Sidebar Photo, Executive Photo).
- **Fresher weighting** — Fresher mode leads with Internships, Hackathons & Achievements and Projects, visible in the live preview and the Resume health score.
- **Editor** — live preview, health meter, photo upload with square crop, mode switch, examples (Aarav Mehta / Alex Morgan), auto-save under `resumehealth-v1` (with migration from older keys).
- **Exports** — Word (.docx), Print / Save as PDF, HTML, TXT. Design overrides from the marketplace are carried into the live preview, HTML and DOCX.
- **Feedback gate** — the builder asks for a star rating and a short note before every download; the note is saved in `resumehealth-feedback-v1` and delivered through FormSubmit (one-time activation email required). V2 tools export without this gate.
- **About the owner** — About panel in header, drawer and footer with a direct email link.
- **Blank templates** — `assets/templates/*.docx` and `assets/Unlimited-Resume-Template.*` remain linked from the V1 Templates section (distinct from `#/templates`, the marketplace).

## Privacy & terms

- `privacy.html` explains what stays in the browser, what is sent to optional AI/Supabase/Stripe/Jobs providers, and your choices.
- `terms.html` covers acceptable use, estimates vs guarantees (scores and ATS results are estimates, not guarantees of employment), premium unlocks and liability.

## Notes

- To change the owner email, update `OWNER_EMAIL` in `app.js` and the matching `mailto:` links, meta tags and legal pages.
- Regenerate blank Word templates with `python scripts/generate_blank_docx.py` (Python standard library only).
- Fonts are self-hosted in `assets/fonts/` (Inter for UI/body, Newsreader for display headings in V1), so the site renders identically offline.

---

Designed & owned by **B.chakraphanidhar** — Build. Analyze. Improve. Get Hired.
