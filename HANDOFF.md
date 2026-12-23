# PLAN ARC — Handoff (Short File Map)

## Stack & Live Link
- **Frontend**: React 18 + Vite 6 + `HashRouter` + Three.js (lazy-loaded) + plain CSS
- **Backend**: Supabase Auth, Postgres RLS, Private/Public Storage, Edge Functions (secrets already set in Supabase)
- **Live**: https://sumanth111111.github.io/plan-arc/

## File Map
### Pages (`src/pages/`)
- `HomePage.jsx` — 2-card entry (**Design my home** / **Fix a problem**) with dot-house hero
- `DesignPage.jsx` — 1280px sticky-sidebar workspace with tabs: Overview (4 layouts + exact room table + buildable PDF request), 2D Plan, 3D & Style, AI Tools, House Ideas
- `StudioPage.jsx` — Full-page **3D Studio** (`#/studio`): add/move/resize/rotate/delete, undo/redo, roof toggle, top/walk-through camera, overlap & setback checks, Groq prompt editing, private save
- `FixPage.jsx` — Snap & Find (camera/upload + consent + safety warning) + manual Plumber/Electrician/Mason links
- `ProjectsPage.jsx` — Stages, diary, private photos, budget tracker, material estimate
- `SearchPage.jsx`, `RequestsPage.jsx`, `ProviderPage.jsx`, `AdminPage.jsx`, `PlanDetailPage.jsx`, `LandingPage.jsx`, `AuthPage.jsx`

### Core Libraries & Components
- `src/lib/houseModel.js` — Single source of truth for Table, 2D SVG, 3D View, and PDF (road-facing main door, passage access, bath door, Vastu notes, 4 variants)
- `src/lib/studioModel.js` — 3D Studio items, overlap/setback validator, and action executor
- `src/lib/materialEstimate.js`, `src/lib/photos.js`, `src/lib/supabase.js`, `src/lib/phone.js`, `src/lib/normalize.js`
- `src/components/FloorPlan2D.jsx` (to-scale SVG + print PDF), `House3DView.jsx` (lazy Three.js), `StudioCanvas.jsx` (lazy Three.js), `ChatHelper.jsx` (floating EN/TE/TA helper), `DotHouseHero.jsx`, `Header.jsx`, `BottomNav.jsx`
- `src/context/LanguageContext.jsx` + `src/text/translations.js` + `src/text/en.js`

### Supabase Edge Functions (`supabase/functions/`)
- `_shared/textAi.ts` — Shared ordered fallback: Groq (`openai/gpt-oss-20b`, `reasoning_effort: low`) → Gemini (`gemini-3.5-flash-lite`) → Cloudflare (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`), 10s timeout, strict validation, privacy-safe logging
- `explain-plan`, `snap-find`, `concept-images`, `site-check`, `transcribe-voice`, `style-house`, `render-preview` (`flux-1-schnell`), `studio-prompt`, `chat-helper` (separate daily limit via `ai_chat_usage`, last 6 messages + feature summary)

### SQL Migrations to Run Once in Supabase SQL Editor
- `supabase/migrations/v3_projects.sql`
- `supabase/migrations/v4_drawings.sql`
- `supabase/migrations/v5_studio_and_chat.sql`
