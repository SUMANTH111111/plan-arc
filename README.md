# PLAN ARC

Plan your home, explore to-scale 2D/3D floor plans, fix building problems, and connect with approved architects, masons, electricians, and plumbers.

![PLAN ARC preview](./docs/social-preview.png)

**Live Demo:** https://sumanth111111.github.io/plan-arc/

## Features

- **Design my home (`#/design`)**: Plot calculator, 4 layout options, exact room schedule, to-scale 2D SVG draft floor plan + print-to-PDF, lazy-loaded 3D view, AI style presets, 3 concept pictures, Site Check (up to 3 land photos), 12+ reference house & interior ideas, and private architect PDF requests.
- **3D Studio (`#/studio`)**: Full-page interactive editor with real walls, open door gaps, framed windows, stairs, recognizable furniture, floor/roof toggles, top view & walk-through cameras, overlap/setback checks, undo/redo, AI prompt editing (full-house + shared-wall resizing + room replacement), and private cloud saves.
- **Fix a problem (`#/fix`)**: Snap & Find (in-browser camera or photo upload with consent and immediate safety warnings for gas/sparks/burning smell/collapse) plus direct Plumber, Electrician, and Mason search.
- **My Project (`#/projects`)**: Construction stages, diary notes, private progress photos, budget vs expenses tracker, and approximate material estimator.
- **Providers & Requests**: Available-today filter, work photos + YouTube/Drive links, in-app job requests, written quotes, ratings after completion, demo agreements, and no-show reporting.
- **Languages**: Switch between **English**, **తెలుగు (Telugu)**, and **தமிழ் (Tamil)**.

## Tech Stack

- **Frontend**: React 18, Vite 6, React Router (`HashRouter`), Three.js (lazy-loaded), plain CSS
- **Backend**: Supabase (Auth, Postgres with RLS, Storage, Edge Functions)
- **AI Providers** (via Supabase Edge Functions with login checks & daily limits): Groq, Google Gemini, Cloudflare Workers AI
- **Hosting**: GitHub Pages

## Install & Run Locally

```bash
git clone https://github.com/SUMANTH111111/plan-arc.git
cd plan-arc
npm install
cp .env.example .env.local
# Add your VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local
npm run dev
```

Build for production:

```bash
npm run build
```

## Database & Edge Functions Setup

- Run SQL migrations once in **Supabase Dashboard → SQL Editor**:
  - `supabase/migrations/v3_projects.sql`
  - `supabase/migrations/v4_drawings.sql`
  - `supabase/migrations/v5_studio_and_chat.sql`
- Deploy Edge Functions with `npx supabase functions deploy` (API keys live only in Supabase Edge Function secrets: `GROQ_API_KEY`, `GEMINI_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`).

## Topics

`react` · `vite` · `supabase` · `threejs` · `architecture` · `floor-plan` · `construction` · `india`
