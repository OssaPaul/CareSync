# CareSync — Agent Instructions

## Project Overview
React + TypeScript SPA for family care management (medications, appointments, vitals, documents) deployed on **Cloudflare Workers** with Supabase backend and Brevo email.

- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router (hash-based via Worker SPA fallback)
- **Backend**: Cloudflare Worker (`src/worker.ts`) — handles `/api/*` routes + daily subscription cron
- **Database**: Supabase (PostgreSQL) — auth, households, patients, clinical data
- **Email**: Brevo (transactional + marketing lists)
- **Mobile**: Capacitor (Android build in `android/`)

## Key Commands
```bash
npm run dev          # Vite dev server (HMR)
npm run build        # tsc -b && vite build (outputs to ./dist)
npm run preview      # build + wrangler dev (local Worker preview)
npm run deploy       # build + wrangler deploy (production)
```

## Architecture Notes
- **Single Worker entry**: `src/worker.ts` exports `{ fetch, scheduled }`
- **SPA routing**: Worker serves `./dist` assets, falls back to `index.html` for client routes (see `wrangler.jsonc` assets config). Client uses hash-based React Router.
- **Cron trigger**: Daily at 13:00 UTC (`0 13 * * *`) runs both `runDailySubscriptionControl` (subscription lifecycle: trial → grace → active → past_due) and `runAppointmentReminders48h` (48h appointment reminders with formula links)
- **Auth**: Supabase Auth (email/password), sessions persisted in browser
- **Roles**: `admin` | `caregiver` | `viewer` (controls UI permissions via `useHouseholdContext`)
- **Vite plugin**: `@cloudflare/vite-plugin` enables Worker dev preview with asset binding

## Environment Variables
Required in `.env` (client) and Worker secrets (server):
| Variable | Purpose |
|----------|---------|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key (client) |
| `SUPABASE_URL` | Supabase project URL (Worker) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (Worker, admin access) |
| `BREVO_API_KEY` | Brevo API key (Worker, email sending) |

Worker secrets set via: `wrangler secret put <NAME>`

## Data Model Highlights
- **Households** → members (roles) → patients (active/inactive)
- **Patients** → pathologies, medications, appointments, care logs, clinical documents
- **Subscriptions**: `household_subscriptions` table tracks plan, status, billing cycle, grace periods
- **Payments**: `subscription_payments` table stores payment proofs (pending verification)
- **Clinical docs**: `clinical_records_and_documents` table includes formulas (`category=formula_medica`) for appointment reminders
- **Plans**: Familiar (2 patients, $20k COP), Cuidador (5 patients, $30k), Premium (unlimited, $50k)

## Worker API Endpoints
| Route | Method | Purpose |
|-------|--------|---------|
| `/api/lead` | POST | Capture lead from promo page, create Brevo contact + send welcome email |
| `/api/subscription` | GET | Query household subscription + active patient count + recommended plan |
| `/api/subscription/report-payment` | POST | Record payment proof (pending verification) |

Cron jobs (daily 13:00 UTC): `runDailySubscriptionControl` + `runAppointmentReminders48h`

## Testing / Verification
No formal test suite. Verify manually:
- `npm run dev` → check console for Supabase connection
- `npm run preview` → test Worker routes locally (`http://localhost:8788/api/...`)
- `wrangler tail` → view Worker logs in production

## Common Gotchas
- **Dual TypeScript configs**: `tsconfig.app.json` (client) + `tsconfig.node.json` (Worker) referenced from root `tsconfig.json`
- **Import alias**: `@/*` maps to `src/*` (see `tsconfig.app.json`)
- **Worker env**: `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` / `BREVO_API_KEY` must be set as Worker secrets, not in `.env`
- **Capacitor**: Android build in `android/` — run `npx cap sync` after `npm run build` before opening Android Studio
- **SPA fallback**: Worker `not_found_handling: "single-page-application"` serves `index.html` for unknown routes

## File Structure
```
src/
├── worker.ts           # Cloudflare Worker (API + cron)
├── main.tsx            # React entry
├── App.tsx             # Root component, tab nav, auth gating
├── hooks/
│   └── useHouseholdContext.ts  # Core state: auth, households, patients, roles
├── lib/supabase.ts     # Supabase client (client-side)
├── pages/              # Page components (Today, Medications, Appointments, CareLog, Vault, PatientProfile, Login, Promo)
├── components/         # Feature components (vault, medications, layout, help, dashboard, care-log, appointments)
├── types/caresync.ts   # Shared TypeScript types
└── constants/          # Field help content
```

## Deployment
1. Set Worker secrets: `wrangler secret put SUPABASE_URL` etc.
2. `npm run deploy` — builds to `./dist` and deploys Worker + assets
3. Custom domain: `caresync.paulossa1961.workers.dev` (configured in Cloudflare dashboard)