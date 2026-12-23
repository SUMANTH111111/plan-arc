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
