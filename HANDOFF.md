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
