# Cattle Check

Cattle Check is a research cattle monitoring dashboard with Firebase Authentication, Firestore-backed farm records, and a role-checked Hono API. The current farm contains **seeded sample data**. No physical collar, validated behavior model, or clinical inference is connected; the interface does not present sample readings as veterinary diagnoses.

## Structure

- `src/App.tsx` holds dashboard state; `src/pages/`, `src/components/`, and `src/styles/` hold the screens, shared UI, and styles.
- `src/lib/firebase.ts` handles Firebase client sign-in; `src/lib/api.ts` calls the authenticated API.
- `api/index.ts` is the Vercel entry point. `server/app.ts` defines routes, `server/auth.ts` checks membership, and `server/workspace.ts` reads and writes farm records.
- `api/predict.py` remains a protected, unavailable research inference endpoint.
- `scripts/seed-demo.mjs` seeds labeled sample records; `scripts/provision-accounts.mjs` creates the three farm memberships; `scripts/smoke-accounts.mjs` exercises login and role permissions.

## Run locally

Use Node 22+ and copy `.env.example` to `.env`. Set Firebase web configuration and private Admin credentials in `.env`; it is ignored by Git.

```sh
npm install
npm run dev
```

The dashboard runs on `http://127.0.0.1:5173/` and the API runs on `http://127.0.0.1:8787/`. Vite proxies `/api/v1` to the API. All farm pages require Firebase sign-in; there is no browser-only demo mode or role selector. The UI refreshes Firestore data through the API every two minutes, and device status can be refreshed manually.

```sh
npm run build
npm test
python3 -m unittest discover -s tests -p 'test_*.py'
npm run format:check
```

## Seed and provision

Run `node --env-file=.env scripts/seed-demo.mjs` for a dry run, then add `--apply` to seed `DEMO_FARM` once. The script creates 81 labeled sample documents and does not overwrite an existing farm.

Set `CATTLE_ACCOUNT_PASSWORD_SUFFIX` only in a private local environment when running `node --env-file=.env scripts/provision-accounts.mjs --apply`. The provisioning script creates `admin@cattlecheck.com`, `farmer@cattlecheck.com`, and `veterinarian@cattlecheck.com`, assigning Admin to the farm and Farmer/Veterinarian to the three seeded cattle. It does not reset existing passwords or overwrite conflicting memberships. Change the initial passwords after handoff.

With both the API and dashboard running, `node --env-file=.env scripts/smoke-accounts.mjs` tests each account and role. This script temporarily creates a cattle record and veterinary note and acknowledges an alert, then cleans up or restores each change. It requires the same private password suffix.

The deployed Firestore rules currently deny all direct client access. The API verifies Firebase ID tokens and checks active farm membership and cattle assignments on each request. The Admin SDK is kept server-side.

## Current limits

Seeded readings and behavior labels are illustrative. The device telemetry and evaluation endpoints still reject unprovisioned devices; collar firmware, push/email notifications, and validated ML inference are not enabled. Firebase web keys are public identifiers, while private Admin credentials must stay outside `VITE_` variables and must never be committed.

See [Cattle_Check_Technical_Specification.md](./Cattle_Check_Technical_Specification.md) for the larger research design and acceptance criteria.
