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

Use **Bun 1.3.14**, Python **3.12** for model inference, and **Node 22** for the existing Vitest suite (its module mocks are incompatible with Bun). From the repository root:

```sh
bun install --frozen-lockfile
cp .env.example .env
# Fill in Firebase web configuration and private Admin credentials in .env.
bun run dev
```

Dashboard: `http://127.0.0.1:5173/`. API: `http://127.0.0.1:8787/api/v1`. Vite loads `.env` from the root and proxies API requests. `bun run dev:web` and `bun run dev:api` run each part independently.

```sh
bun run build           # Checks both frontend and backend, then outputs dist/
bun run test                # API contracts and MVC authorization regression checks
python -m unittest discover -s backend/tests -p 'test_*.py'
bun run format:check
bun run check:requirements
```

## Deploy to Vercel

Import this repository with **Root Directory `.`**. The committed `vercel.json` selects Vite, runs `bun install --frozen-lockfile` and `bun run build`, serves `dist/`, and routes `/api/v1/*` into the Bun function. Vercel discovers the Python handler in `api/predict.py` from its `.py` entry point. Add the values from `.env.example` to the Vercel project environment before building. Follow [the deployment guide](docs/deployment.md) for the complete settings and verification steps.

## Farm operations

Admins can add cattle, create Farmer and Veterinarian accounts, assign cattle, disable account access, register collars, and revoke collars. Account creation returns a temporary password once; users can change it in Settings. Settings also supports profile editing, password reset, appearance, and sign out.

Registered collars upload to `POST /api/v1/device/telemetry` with `X-Device-ID` and `Authorization: Bearer <credential>`. The JSON contract is in `backend/src/validators/telemetry.schema.ts`. Device credentials are stored as hashes; revoked devices cannot upload. Firestore client rules deny direct database access.

Synthetic operations must use the isolated `demo-*` Firebase emulators and `.env.test` described in [cloud pipeline operations](docs/cloud-pipeline.md). Do not run legacy provisioning or smoke scripts against production data as part of development or migration.

## Docker runtime

Fill in `.env` from `.env.example` with matching Firebase browser/Admin configuration and a private `ML_INTERNAL_TOKEN`. No seeding runs at startup.

```sh
docker compose up --build -d
docker compose ps
```

Open `http://127.0.0.1:8787`. The Bun service serves the production React build, SPA routes and Hono API; the Python 3.12 service is internal and loads the existing trusted artifact before becoming healthy. Compose connects to external Firebase. Public `VITE_*` values are build arguments; server credentials enter only at runtime. Rebuild after browser configuration changes. See [runtime and deployment instructions](docs/deployment.md) for health checks, environment variables, rollback and verification limits.

## Firmware and cloud AI

See [firmware setup](firmware/CattleCheck/README.md) and [AI training/model replacement](ai/README.md). Both firmware snake_case telemetry and existing dashboard camelCase uploads are supported. The Monitoring page can request cloud pattern analysis using complete observed hourly data. Install a trusted cloud artifact and configure `ML_PREDICT_URL` and `ML_INTERNAL_TOKEN`; the trained synthetic cloud model is installed. Missing sensors, behavior coverage or models produce unavailable results. Isolated synthetic telemetry retains provenance and appears in a discreet test workspace. Real-cattle model validation, physical device testing and notification delivery remain unverified.

## Complete synthetic pipeline

See [cloud pipeline and isolated test commands](docs/cloud-pipeline.md) for model training, test credentials, seed commands, emulator verification, automatic analysis and free-tier limits. Start with `bun run test:env` and `bun run emulators`; use `.env.test` only for the isolated test services. Production credentials remain separate.
