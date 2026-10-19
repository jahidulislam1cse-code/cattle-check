# Cattle Check

React herd dashboard with Firebase Authentication, Firestore, and a Hono API organized using MVC. Frontend and backend sources are separate; one root package and lockfile install and deploy the whole application.

## Folder structure

```text
frontend/
  src/
    components/        Shared UI and layout
    pages/             Dashboard views
    hooks/             Frontend state and data loading
    lib/               API client and Firebase browser SDK
    styles/            UI styles
  index.html
  vite.config.ts
  tsconfig.json
backend/
  src/
    config/            Firebase Admin SDK configuration
    routes/            URLs, methods, and middleware order
    middleware/        Authentication, permissions, validation, errors, headers
    controllers/       HTTP request and response handlers
    models/            Firestore persistence and domain operations
    services/          Token verification and authentication orchestration
    validators/        Request schemas
    types/             Shared backend types
    utils/             Permissions and telemetry helpers
    app.ts             Application composition; no listening server
    server.ts          Local development server
  ml/                  Protected Python inference implementation
  tests/               API and Python regression tests
api/                   Thin Vercel function entry points
scripts/               Seed, account provisioning, and live smoke checks
docs/                  Architecture and Vercel deployment instructions
```

Request flow: **route → middleware → controller → model → controller response**. Authentication verifies Firebase tokens and active farm membership on each request. Device uploads use registered device credentials. The React frontend is the view layer. See [architecture](docs/architecture.md) for boundaries and [Vercel deployment](docs/deployment.md) for setup.

## Run locally

Use Node **22.x**. From the repository root:

```sh
npm ci
cp .env.example .env
# Fill in Firebase web configuration and private Admin credentials in .env.
npm run dev
```

Dashboard: `http://127.0.0.1:5173/`. API: `http://127.0.0.1:8787/api/v1`. Vite loads `.env` from the root and proxies API requests. `npm run dev:web` and `npm run dev:api` run each part independently.

```sh
npm run build           # Checks both frontend and backend, then outputs dist/
npm test                # API contracts and MVC authorization regression checks
python3 -m unittest discover -s backend/tests -p 'test_*.py'
npm run format:check
```

## Deploy to Vercel

Import this repository with **Root Directory `.`**. The committed `vercel.json` selects Vite, runs `npm ci` and `npm run build`, serves `dist/`, and routes `/api/v1/*` into the Node function. Vercel discovers the Python handler in `api/predict.py` from its `.py` entry point. Add the values from `.env.example` to the Vercel project environment before building. Follow [the deployment guide](docs/deployment.md) for the complete settings and verification steps.

## Farm operations

Admins can add cattle, create Farmer and Veterinarian accounts, assign cattle, disable account access, register collars, and revoke collars. Account creation returns a temporary password once; users can change it in Settings. Settings also supports profile editing, password reset, appearance, and sign out.

Registered collars upload to `POST /api/v1/device/telemetry` with `X-Device-ID` and `Authorization: Bearer <credential>`. The JSON contract is in `backend/src/validators/telemetry.schema.ts`. Device credentials are stored as hashes; revoked devices cannot upload. Firestore client rules deny direct database access.

To continuously simulate a collar, put its ID and one-time credential in `COLLAR_DEVICE_ID` and `COLLAR_DEVICE_SECRET` in `.env`, start the app with `npm run dev`, then run `npm run send:telemetry` in another terminal. It sends synthetic readings to Firestore every 10 seconds until you press Ctrl+C. Set `COLLAR_INTERVAL_SECONDS` in `.env` to change the interval. This creates test readings for that collar's cow.

To seed a fresh farm, run `node --env-file=.env scripts/seed-demo.mjs` for a dry run, then add `--apply`. Existing farms are not overwritten. Provision the original accounts using `scripts/provision-accounts.mjs --apply` with a private `CATTLE_ACCOUNT_PASSWORD_SUFFIX`. Existing passwords are not reset.

With the API running, `scripts/smoke-accounts.mjs` checks the existing roles. `scripts/smoke-admin.mjs` tests temporary accounts, cattle assignment, telemetry, and revocation, then deletes its temporary records. Run these only against a test farm. `scripts/smoke-ui.mjs` checks the dashboard using an Edge DevTools session on port 9222; `CATTLE_UI_URL` can select a dashboard URL or port.

## Firmware and cloud AI

See [firmware setup](firmware/CattleCheck/README.md) and [AI training/model replacement](ai/README.md). Both firmware snake_case telemetry and existing dashboard camelCase uploads are supported. The Monitoring page can request cloud pattern analysis using complete observed hourly data. Install a trusted cloud artifact and configure `ML_PREDICT_URL` and `ML_INTERNAL_TOKEN`; the trained synthetic cloud model is installed. Missing sensors, behavior coverage or models produce unavailable results. Isolated synthetic telemetry retains provenance and appears in a discreet test workspace. Real-cattle model validation, physical device testing and notification delivery remain unverified.


## Complete synthetic pipeline

See [cloud pipeline and isolated test commands](docs/cloud-pipeline.md) for model training, test credentials, seed commands, emulator verification, automatic analysis and free-tier limits. Start with `npm run test:env` and `npm run emulators`; use `.env.test` only for the isolated test services. Production credentials remain separate.
