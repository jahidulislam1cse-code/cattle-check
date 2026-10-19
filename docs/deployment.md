# Deploy to Vercel

Deploy the frontend and backend as **one Vercel project** from the repository root. The root `api/` directory exposes the functions, and `vercel.json` configures the frontend build and routing. This follows Vercel's [Vite function setup](https://vercel.com/docs/frameworks/frontend/vite), [Node function entry points](https://vercel.com/docs/functions/runtimes/node-js), and [Python function entry points](https://vercel.com/docs/functions/runtimes/python).

## Project settings

| Setting | Value |
| --- | --- |
| Root Directory | `.` (repository root) |
| Framework Preset | Vite |
| Node.js Version | 22.x |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

The commands and output directory are committed in `vercel.json`. The Node version is set in `package.json`. Import the repository into Vercel and configure its environment variables before deploying. The same project serves the UI and API, so the frontend uses the relative `/api/v1` path.

## Environment variables

Set these for Production and any Preview environment that should connect to Firebase. Use the same Firebase project for the matching browser and Admin credentials.

| Variable | Purpose |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase browser app API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase browser auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Browser Firebase project ID |
| `VITE_FIREBASE_APP_ID` | Browser Firebase app ID |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Browser Firebase sender ID, if configured |
| `VITE_API_BASE_URL` | `/api/v1` |
| `FIREBASE_PROJECT_ID` | Admin SDK project ID |
| `FIREBASE_CLIENT_EMAIL` | Service account email |
| `FIREBASE_PRIVATE_KEY` | Service account PEM private key; literal `\n` sequences are supported |
| `ML_PREDICT_URL` | Server-only URL of `/api/predict` on this deployment or a configured Python service |
| `ML_INTERNAL_TOKEN` | Secret used by callers of the protected Python endpoint |
| `ALLOWED_ORIGINS` | Optional comma-separated origins for requests from a separate website |

`PORT` and `API_PROXY_TARGET` are local development settings. Optional email and VAPID settings in `.env.example` belong to future notification integrations. Browser configuration is public; Admin keys and internal tokens remain server-only. `.env` files are excluded from Git and deployment uploads.

Vite substitutes `VITE_*` variables during the build, so redeploy after changing them. Keep Firebase Email/Password sign in enabled and the Firestore database accessible to the service account. Review Authentication → Settings → Authorized domains for the deployed domain if using auth redirects or email action links; Firebase documents this in its [authentication troubleshooting guide](https://firebase.google.com/docs/auth/faq-and-troubleshooting).

## Routing

- `/api/v1/*` is rewritten to the shared Node function in `api/index.ts`. Its MVC modules are included from `backend/src/` and use explicit TypeScript extensions for Node's ESM loader.
- `/api/predict` is discovered as a Python function from `api/predict.py`. Vercel bundles the imported backend module with the handler.
- Frontend navigation falls back to `dist/index.html`.
- The frontend fallback excludes `/api` paths, so missing API URLs do not return the dashboard HTML.

Shared controllers, models, and middleware stay outside `api/` so they do not become separate functions. The production entry point does not start a listening server.

## Verify the deployed application

1. Open `/api/v1/health`; expect JSON with `status: "ok"`. Its `storage` value is deliberately `unverified` until an authenticated database operation succeeds.
2. Open the dashboard and sign in with an existing farm account.
3. Confirm workspace data loads and role permissions work; Farmer and Veterinarian accounts see only their assigned cattle.
4. Refresh a frontend URL and confirm it loads the app.
5. Verify anonymous `/api/v1/me` returns 401 and unknown `/api/v1` routes return JSON 404.

Local build and tests validate the code and function entry points. A remote deployment additionally depends on the Vercel project environment and Firebase configuration. No account provisioning or seeding runs during the build.


## Cloud model

Paste the trusted `health_model.joblib` into `ai/cloud/models/` and replace `ai/cloud/requirements.txt` with the dependencies from the same training run before deployment. Root `requirements.txt` includes those dependencies, and `vercel.json` includes the shared Python inference module and artifacts. Model size, native Python libraries and deployment limits must be checked on the chosen hosting plan; the trained synthetic artifact is included; live Vercel deployment remains separate. See [the AI integration guide](../ai/README.md) for input coverage, authentication and replacement contracts.

See [cloud pipeline operations](cloud-pipeline.md) for the deployed model, required secrets, daily cron, raw telemetry upload budget and isolated emulator verification.
