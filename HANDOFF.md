# PLAN ARC — Handoff

## Stack & Deployment
- **Frontend**: React 18 + Vite 6, React Router (`HashRouter`), plain CSS (`src/styles.css`)
- **Backend**: Supabase (Auth, Postgres with RLS, Storage bucket `work-photos`)
- **Hosting**: GitHub Pages (`https://sumanth111111.github.io/plan-arc/`)

## Roles
- `user`: Home builder — browses plans, searches approved providers, sends requests, accepts/declines quotes, rates completed work.
- `client`: Service provider (architect, mason, electrician, plumber) — manages profile, availability, work photos, incoming requests, and quotes.
- `admin`: Approves providers.

## Version 2 Features Implemented
1. **Available today** (`3d8b9e5`):
   - Provider toggle in `src/pages/ProviderPage.jsx`
   - `Available today` badge and `Available today only` filter in `src/pages/SearchPage.jsx`
2. **Requests** (`abb83b9`, `6c026a1`):
   - User sends request (`user_id`, `provider_id`, `details`) with number-sharing notice; can cancel (`status: 'cancelled'`).
   - Provider sees sender name, Call, and WhatsApp on `sent`/`accepted` requests; can accept (`accepted`) and mark done (`done`).
3. **Written quotes** (`7793d96`):
   - Provider sends quote (`request_id`, `price` whole rupees, `note`).
   - User accepts (with confirmation step) or declines (`status` only). Accepted quotes are read-only.
4. **Work photos** (`eab50fa`):
   - `src/lib/photos.js` compresses JPEG/PNG/WebP images under 1 MB with unique filenames (`<providerId>/<timestamp>-<rand>.<ext>`).
   - Provider uploads up to 6 photos and deletes their own in `src/pages/ProviderPage.jsx`, with a public-visibility notice.
   - `src/pages/SearchPage.jsx` displays photos lazily (`loading="lazy"`) on provider cards.
5. **Ratings** (`4fbbc5d`):
   - User rates once (1–5 stars, optional comment max 300 chars) after request `status === 'done'` in `src/pages/RequestsPage.jsx`.
   - `src/pages/SearchPage.jsx` displays average rating and count (`★ X.X (N)`) or `"No ratings yet"`.

## Local Development
```bash
npm install
npm run dev
npm run build
```

## Version 3 AI Features
1. **Plan My Plot + Explain My Plan (Groq -> Gemini -> Manual fallback)**:
   - `src/lib/plotCalculator.js` calculates plot area, built-up area, open/setback area, and room sizes in pure JS (works without AI).
   - `supabase/functions/explain-plan/index.ts` verifies JWT, enforces 5 AI calls/user/day in `ai_usage`, and tries Groq (`GROQ_API_KEY`) -> Gemini (`GEMINI_API_KEY`) -> deterministic manual fallback in English, Telugu, or Tamil.
   - `src/pages/HomePage.jsx` displays `"AI suggestion, please verify"` and recommends top-rated approved architects.
2. **Snap & Find (Gemini)**:
   - `supabase/functions/snap-find/index.ts` verifies JWT, enforces 5 AI calls/user/day in `ai_usage`, validates image type/size (<1 MB), and calls Gemini (`GEMINI_API_KEY`) for strict JSON (`service`, `reason`, `urgent`).
   - `src/pages/HomePage.jsx` compresses photos under 1 MB, requires explicit Google data-use consent, shows an immediate local safety warning for gas/sparks/burning smell/collapse without depending on AI, and lets the user confirm or change the service before searching providers.

## Version 4 / V3 Master Build
1. **Phase 1 — Design (`c4d2723`, `cc97bc9`)**:
   - Light, spacious theme with white canvas, black pill buttons, blueprint blue (`#1B4B8F`) accent, and interactive `<canvas>` dot-house hero (`src/components/DotHouseHero.jsx`) reacting to mouse/touch.
   - Kept both paths on Home: **Design my home** (`#/design`) and **Fix a problem** (`#/fix`).
   - 12 verified free-licensed house examples + 5 interior ideas (`src/data/plans.js`) with plot size, floors, and style filters; every item records its Unsplash source and is labelled `"Reference idea"`.
2. **Phase 2 — AI (`78712e9`, `0a1f075`)**:
   - **Best way to build**: `src/lib/plotCalculator.js` computes 3 options from land size, floors, bedrooms, budget, parking, and Vastu; `explain-plan` Edge Function explains trade-offs without changing numbers (Groq → Gemini → manual fallback).
   - **3 House Concept Pictures**: `supabase/functions/concept-images/index.ts` (Cloudflare Workers AI `@cf/black-forest-labs/flux-1-schnell`), labelled `"Concept only, not a buildable design"`.
   - **Site Check**: `supabase/functions/site-check/index.ts` (Gemini Vision, up to 3 land photos < 1 MB, never stored, consent required, never calls land safe/good).
   - **Voice Requests**: `supabase/functions/transcribe-voice/index.ts` (Groq Whisper `whisper-large-v3-turbo`), consent required, editable text before sending.
   - All 5 Edge Functions enforce JWT login (`401` when logged out), strict CORS, and daily limits via `ai_usage`.
3. **Phase 3 — Projects (`d8795fd`)**:
   - SQL migration with strict owner/participant RLS: `supabase/migrations/v3_projects.sql` (`projects`, `project_stages`, `project_entries`, private bucket `project-photos`, `agreements`, `no_show_reports`). **Must be run once in Supabase SQL Editor.**
   - **My Project** (`src/pages/ProjectsPage.jsx`): stages, diary, private photos (signed URLs), expenses vs budget.
   - **Material Estimate** (`src/lib/materialEstimate.js`): pure JS thumb-rule estimator with assumptions shown and marked `"Approximate estimate"`.
   - **Digital Agreement** & **No-show reporting** (`src/pages/RequestsPage.jsx`): fixed template accepted by both then locked, paid/received confirmation, disputed status, `"Demo, not legally checked"`.
4. **Phase 4 — Telugu & Tamil**:
   - `src/text/translations.js` + `src/context/LanguageContext.jsx` + header language switcher (`EN` / `తెలుగు` / `தமிழ்`) persisted in `localStorage`.

## Version 5 — Floor Plan + 3D Master Build
1. **Unified house data model (`6e54645`)**: `src/lib/houseModel.js` generates plot, setbacks, road side, north angle, floors, rooms, walls, doors, windows, stairs, and `unfitWarnings` from one coordinate system (feet). Both 2D SVG and 3D Three.js read from this exact model.
2. **To-scale 2D SVG draft floor plan + PDF (`2a7c309`)**: `src/components/FloorPlan2D.jsx` renders rooms with dimensions, north arrow, road side bar, floor tabs, unfit warnings, and print-to-PDF labelled `"Draft for architect, not for construction"`.
3. **Lazy-loaded 3D view (`9de3282`)**: `src/components/House3DView.jsx` uses `three` + `OrbitControls` loaded via `React.lazy` only when user taps **Open 3D View** (separate chunk `House3DView-*.js`). Includes touch rotate, pinch zoom, floor selector, roof on/off, screenshot capture, capped DPR (`<= 1.5`), and automatic 2D fallback if WebGL fails.
4. **Style with AI (`f884198`)**: `supabase/functions/style-house/index.ts` (Groq) returns strict JSON validated against fixed lists (`wallColor`, `roofType`, `roofColor`, `windowStyle`, `material`). 3 options + Undo; never changes sizes.
5. **Realistic preview (`b7891c2`)**: `supabase/functions/render-preview/index.ts` sends a 3D screenshot to Cloudflare Workers AI img2img (`@cf/stabilityai/stable-diffusion-xl-base-1.0`) with consent, JWT check, daily limit, and label `"AI mood picture"`.
6. **Get buildable drawings**: `supabase/migrations/v4_drawings.sql` creates `public.plan_drawings` and private PDF bucket `buildable-drawings` (max 10 MB, PDF only) with RLS restricted to that user, that architect, and admin. UI added to `src/pages/DesignPage.jsx` and `src/pages/RequestsPage.jsx`. **Run `v4_drawings.sql` once in Supabase SQL Editor.**
