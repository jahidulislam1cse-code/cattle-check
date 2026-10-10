# Cattle Check

Cattle Check is a research herd dashboard using Firebase Authentication, Firestore, and a role checked Hono API. The seeded farm contains **sample readings**. No physical collar or validated veterinary model is connected.

## Project layout

- `src/App.tsx` selects pages and handles record actions. `src/hooks/useFarmWorkspace.ts` manages sign in state and farm refreshes. `src/components/WorkspaceLayout.tsx` owns navigation and the top bar.
- `src/pages/` holds the Overview, Cattle, Monitoring, Alerts, Notes, Devices, Team, and Settings screens. `src/styles/` holds shared, page, login, and admin styles.
- `server/routes/` holds API routes. `server/auth.ts` checks farm membership, `server/workspace.ts` handles farm records, `server/staff.ts` handles accounts, and `server/devices.ts` handles collar credentials and uploads. `api/index.ts` is the Vercel entry point.
- `scripts/seed-demo.mjs` seeds sample records. `scripts/provision-accounts.mjs` provisions the original three accounts. `scripts/smoke-accounts.mjs`, `scripts/smoke-admin.mjs`, and `scripts/smoke-ui.mjs` verify the running system.

## Run locally

Use Node 22+ and copy `.env.example` to `.env`. Fill in Firebase web settings and private Admin credentials. Keep `.env` out of Git.

```sh
npm install
npm run dev
```

The web app runs at `http://127.0.0.1:5173/` and the API at `http://127.0.0.1:8787/`. Vite proxies `/api/v1` to the API. For a different local API port, set `PORT` for the API and `API_PROXY_TARGET` for Vite. All farm pages require Firebase sign in.

```sh
npm run build
npm test
python3 -m unittest discover -s tests -p 'test_*.py'
npm run format:check
```

## Farm operations

Admin can add cattle, create Farmer and Veterinarian accounts, assign cattle, disable account access, register collars, and revoke collars. Team creation returns a randomly generated temporary password once. Share it securely and have the user change it in Settings. Settings also supports display name editing, password change, reset email, dark mode, and sign out.

A registered collar receives an ID and one time credential. Send readings to `POST /api/v1/device/telemetry` with `X-Device-ID` and `Authorization: Bearer <credential>`. The telemetry JSON contract is in `server/telemetry.ts`. Revoking a collar immediately rejects later uploads. The server stores only a hash of the device credential and checks farm and cattle scope on every user request. Firestore client rules deny direct access.

To seed a fresh farm, run `node --env-file=.env scripts/seed-demo.mjs` for a dry run, then add `--apply`. The seed script does not overwrite an existing farm. The original three accounts can be provisioned using `scripts/provision-accounts.mjs --apply` with a private `CATTLE_ACCOUNT_PASSWORD_SUFFIX` environment variable. It does not reset existing passwords.

With the API running, `scripts/smoke-accounts.mjs` checks existing roles. `scripts/smoke-admin.mjs` creates temporary Farmer and Veterinarian accounts, a cow, and a device; verifies assignment, upload, and revocation; then deletes those temporary records. `scripts/smoke-ui.mjs` uses a local Edge DevTools session to check sign in, navigation, and forms. These scripts require the private account password suffix and should be run only against a test farm.

## Current limits

The seeded readings and behavior labels are illustrative. Device registration and telemetry ingestion work, but physical firmware integration, push and email notifications, and validated ML inference are not included. The model endpoint remains unavailable until a validated model is configured. Firebase web keys are public identifiers; Admin credentials must stay server side and outside `VITE_` variables.

See [Cattle_Check_Technical_Specification.md](./Cattle_Check_Technical_Specification.md) for the larger research design.
