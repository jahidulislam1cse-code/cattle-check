# Bun, Docker and Vercel deployment

## Local development

Use Bun **1.3.14** and Python **3.12**. Keep `package-lock.json` and `tsx` for rollback until the replacement deployment has been verified.

```sh
bun install --frozen-lockfile
cp .env.example .env
# Configure matching Firebase browser/Admin values and a private ML_INTERNAL_TOKEN.
python3.12 -m venv .venv
# Activate .venv using your shell, then:
python -m pip install -r requirements.txt
bun run dev:ml
# In a second terminal:
bun run dev
```

Vite serves `http://127.0.0.1:5173` and proxies `/api/v1` to the Hono backend on port 8787. Set `ML_PREDICT_URL=http://127.0.0.1:8788/api/predict` for the local Python handler. `PYTHON` can select the virtual environment interpreter. `bun run build` checks frontend, backend and scripts, then builds `dist/`. `bun run start` serves that production build and the API together. Local binding defaults to `127.0.0.1`; set `HOST` only when a network listener is needed.

```sh
bun run test
bun run test:python
bun run check:requirements
bun run format:check
```

Vitest remains the test runner, launched by `bun run test` using **Node 22**. Bun 1.3.14 with Vitest 2.1.9 loses the named Zod export unless inlined, and its existing module mocks still fail to intercept authentication/model imports after inlining. Node is therefore required only for this test-tool fallback; security tests are retained unchanged. Do not substitute `bun test`, which has different mocking semantics. Node 22 with `tsx` also remains the legacy diagnostic fallback (`node --env-file=.env --import tsx backend/src/server.ts`); it is not needed in production images. The pinned Firebase CLI runs through `bun x` with Node 22 (its native `re2` addon is incompatible with Bun 1.3.14), requires Java 21+, and targets only `demo-cattle-check`. See [isolated pipeline verification](cloud-pipeline.md).

## Docker Compose

After completing `.env`, run from the repository root:

```sh
docker compose up --build -d
docker compose ps
docker compose logs --tail=100 app ai
```

Open `http://127.0.0.1:8787` (`APP_PORT` changes the host port). Compose requires nonempty Firebase browser/Admin configuration and `ML_INTERNAL_TOKEN` before it starts. It never provisions accounts or seeds data. Firebase stays external. The app waits for AI health, serves built assets with SPA fallback, and preserves JSON API 404 responses. It forwards `/api/predict` with the caller's authorization; it never supplies the backend token for an anonymous caller. The AI service has no published port. Its health endpoint checks that the trusted artifact loads with the expected feature/class metadata. This is a runtime check, not clinical validation.

Both images use multiple stages, non-root users, health checks, read-only runtime filesystems, dropped capabilities, temporary `/tmp`, and restart policies. The frontend image contains production dependencies, built assets and backend source; TypeScript is executed by Bun without a development server. The Python image uses Python 3.12 with binary wheels and Uvicorn. `.dockerignore` allows only the sources needed for builds, excluding environment files, credentials, emulator snapshots, firmware and training data. No service account files are mounted or embedded.

Browser `VITE_*` settings are public build arguments. Rebuild after changing them. Server secrets are runtime environment values; avoid printing expanded `docker compose config` output with real credentials. Compose overrides `ML_PREDICT_URL` with `http://ai:8788/api/predict`. `ML_MODEL_VERSION`, `ANALYSIS_FARM_ID`, `CRON_SECRET` and optional `ALLOWED_ORIGINS` are forwarded from `.env`. `NODE_ENV` and `APP_ENV` are production inside the app image. Docker does not run Vercel's daily cron automatically; the protected periodic endpoint remains available to an existing scheduler or an authorized operator.

Check `/api/v1/health` for application liveness, then sign in to verify real Firebase access. Health deliberately reports storage as `unverified` until an authenticated database operation succeeds. `docker compose exec ai python -c 'from ai.cloud.inference import load_artifact; print(load_artifact()["model_version"])'` confirms artifact loading without generating or storing a prediction.

To stop: `docker compose down`. To roll back: retain the prior verified image/deployment and its matching model/dependency version, restore the previous application revision in a separate reviewed change, then rebuild. Never reset Firebase or remove its data for rollback. Do not prune images or remove legacy lockfiles until remote acceptance passes.

## Vercel native deployment

Keep one project rooted at `.` with Vite as its framework. `vercel.json` uses `bun install --frozen-lockfile`, `bun run check:requirements && bun run build`, `bunVersion: "1.x"`, and `dist` output. Vercel currently maps `1.x` to Bun 1.3.14; its separate 1.4 line has breaking changes and is intentionally not selected. The discoverable `api/index.ts` entry still exports the Hono fetch handler; `api/predict.py` remains a discoverable Python handler. `.python-version` pins Python 3.12.

The root `tsconfig.json` explicitly declares its module settings and strict null checking. Vercel applies module defaults before resolving `extends`; inheriting every compiler option can therefore disable strict checking and make Zod's required fields appear optional during function compilation. `bun run typecheck:vercel` compiles the API with that preprocessing behavior, and runs as part of the normal build. It does not replace a real remote deployment build.

The root `requirements.txt` contains only direct exact package specifications, fixing the nested `-r` parse failure. It is identical to `ai/cloud/requirements.txt`, including transitive runtime pins. Docker and Vercel install the same root manifest. `bun run check:requirements` rejects drift and nested references before a Vercel build. Keep both copies synchronized after any model/runtime replacement.

Set the matching `VITE_FIREBASE_*`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `ML_INTERNAL_TOKEN`, `ML_MODEL_VERSION`, `CRON_SECRET` and `ANALYSIS_FARM_ID` in the Vercel project. Set `ML_PREDICT_URL=https://your-domain/api/predict` to the same deployment's Python function. The private key supports literal `\n`. Never prefix credentials with `VITE_`. Never enable emulator variables in production. Vite substitutes browser variables at build time. Firebase Email/Password authentication and the deployed authorized domain must already be configured.

Routing preserves `/api/v1/*` to the Hono function, the separate `/api/predict` Python function, and frontend SPA fallback excluding API paths. Python bundling includes `backend/ml`, `ai/cloud` and the existing model. `maxDuration` stays at 60 seconds. The existing daily `17 0 * * *` UTC cron remains unchanged, analyzing at most three configured-farm cows. Hobby permits daily cron, with invocation timing anywhere in the scheduled hour; it does not provide unattended hourly analysis.

### Container deployment decision, reviewed 20 October 2026

Current official documentation lists **Container Runtime and Services in beta on all plans**, with private service bindings and Functions pricing/limits. It supports custom images; it does not describe executing this repository's Compose file as-is. A container deployment would need separately configured Vercel Services, private bindings, build context/routing validation and project-level availability checks. Those have not been verified for this project. The mandatory guardrail against replacing working configuration with unverified experimental settings therefore keeps the native function configuration active. No paid service, billing change, cloud migration, push or deployment is performed.

Official references: [Container Runtime](https://vercel.com/docs/functions/runtimes/container), [Services](https://vercel.com/docs/services), [Bun runtime](https://vercel.com/docs/functions/runtimes/bun), [Python runtime and dependencies](https://vercel.com/docs/functions/runtimes/python), [Hobby cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing).

## Remote acceptance and troubleshooting

A local frontend build or JSON/schema validation is not a Vercel deployment build. A linked Vercel project, authorized access and matching preview secrets are needed for `vercel build` and a reviewed preview. Production deployment requires explicit approval. Keep the previous successful deployment available for rollback.

Verify anonymous telemetry/evaluation/periodic requests return 401, Python requests without the internal token return 401, invalid authenticated features return 422, and valid features execute the real model. Then verify Email/Password login, all three roles, assigned cattle, device uploads, historical/live monitoring, inference deduplication and saved predictions. Refresh a frontend route; unknown API paths must return JSON 404. Run synthetic operations only against isolated local `demo-*` emulators.

For `PYTHON_REQUIREMENTS_PARSE_ERROR`, ensure the deployed root manifest is this direct pinned file and re-run the parity check. For AI startup failure, inspect AI logs for missing/incompatible trusted artifacts or unavailable pinned wheels; never synthesize a fallback prediction. For unhealthy Docker app, check the internal AI hostname, runtime token and public build configuration. On WSL, enable Docker Desktop integration or use a working Docker Desktop CLI. Keep OS-specific `node_modules` separate; run frozen installation in each environment rather than reusing Windows native binaries in Linux.

## Model replacement

Only install artifacts from a trusted training run. Do not retrain during migration. Replace the model and metadata together, preserve all nine feature positions and four class mappings, set a new matching `ML_MODEL_VERSION`, synchronize the two pinned runtime manifests, and run requirements checks, Python real-artifact tests, image builds and isolated pipeline verification. Retain the previous artifact and matching requirements for rollback. See [AI documentation](../ai/README.md) and [migration verification](migration-verification.md) for actual results and limitations.
