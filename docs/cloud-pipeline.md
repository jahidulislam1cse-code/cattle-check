# Cloud pipeline and isolated testing

Work stays on `dev`. Nothing here deploys, pushes, resets live accounts or writes synthetic data into the production Firebase project.

## Installed model

`ai/cloud/models/health_model.joblib` is a trained Random Forest (48 trees, max depth 12). `metadata.json` records the nine feature names, four classes, library versions, fixed generation seed, split, confusion matrix and held-out report. The supplied run used 36,000 generated hourly scenarios: 28,850 training rows, 7,150 held-out rows from disjoint simulated cow identities, macro F1 **0.8503909671**. These are synthetic scenario metrics, not veterinary or real-cattle accuracy. Cloud labels are NORMAL, HEAT_LOAD, LOW_ACTIVITY and RESTLESS; the model is not a disease detector.

Use Bun 1.3.14 for application scripts and Python 3.12 (`.python-version`), preferably a private virtual environment:

```sh
python -m pip install -r ai/requirements-cloud-training.txt
python ai/train_cloud.py
python -m unittest discover -s backend/tests -p 'test_*.py'
```

Training writes the model and metadata without retaining generated CSVs. Inference executes `predict_proba` from the actual artifact; there are no predefined prediction results. Deployment installs only `requirements.txt` → `ai/cloud/requirements.txt`, excluding pandas and training libraries. Only install trusted joblib artifacts from your own training runs. The original edge/full-model notebook and training tools remain available independently.

To replace a model, paste the matching `health_model.joblib`, `metadata.json` and deployment requirements into `ai/cloud/`, set `ML_MODEL_VERSION` to its `model_version`, and redeploy. Train replacements with `python ai/train_cloud.py --version your-new-version`. Keep root `requirements.txt` identical to `ai/cloud/requirements.txt` and run `bun run check:requirements`. Use a new version for every changed artifact so cached analyses cannot be confused. The required feature order is checked in `ai/cloud/inference.py`; classes must be the four named patterns with matching numeric estimator class order. Scores must be finite probabilities summing to one. Missing/incompatible models return 503.

## Complete local test environment

Requires Node 22, Python 3.12 with the runtime requirements, Java 21+, and network access for the first Firebase CLI/emulator download.

```sh
bun install --frozen-lockfile
bun run test:env
bun run emulators
```

In separate terminals, with your virtual environment activated for the Python command:

```sh
bun run dev:test:ml
bun run dev:test:api
bun run dev:test:web
```

Then:

```sh
bun run seed:test --apply
bun run test:pipeline
bun run test:services
```

Open http://127.0.0.1:5173 and use `TEST_ADMIN_EMAIL` / `TEST_ADMIN_PASSWORD` from the private `.env.test`. This file is ignored by Git and Vercel, uses generated secrets, and is never overwritten by `test:env`. Set `PYTHON` there if your interpreter is named differently.

The seed is explicitly restricted to local `demo-*` Auth and Firestore emulators. It creates one cow in `integration-test`, six complete hours of 10-second interval telemetry (2,160 records), a test account and a credential-hashed synthetic collar. It submits the firmware JSON through the actual Hono ingestion route, preserves absent optical/pressure readings, and executes five hourly cloud analyses. Behavior inputs are generated scenario labels, not measured cattle behavior. Sensor and prediction provenance remain separate. A fixed anchor and boot/sequence IDs make reruns idempotent and resumable. The saved test timeline stays historical after time advances; to create a new current timeline, stop the emulators and archive `.emulator-data` before starting and seeding again; successful results are cached. `bun run emulators` automatically imports an existing `.emulator-data` snapshot and exports it on a graceful shutdown. This private local snapshot is excluded from Git and Vercel. The launcher honors JAVA_HOME and detects an already-installed Adoptium JDK 21+ on Windows.

`test:pipeline` verifies reseed duplicates, Firestore counts, null handling, duration coverage, actual Python inference, cached predictions, experimental alert deduplication, Firebase emulator sign-in and farm/cow role permissions, and dashboard workspace/live API output. `test:services` additionally checks nonduplicate offline/unclocked uploads, bad credentials, future timestamps, the authorized periodic route, concurrent inference deduplication and late-data cache invalidation. Browser navigation can be checked using `scripts/smoke-ui.mjs` with a DevTools session and the test login settings.

## Ingestion, aggregation and alerts

Both existing firmware snake_case JSON and legacy dashboard camelCase JSON are accepted. Device IDs must match registrations and the firmware body. Uploads use `X-Device-ID` plus a one-time registration credential in `Authorization: Bearer ...`. Revocation is checked in the storage transaction. The device registration controls whether source data is SYNTHETIC; callers cannot turn generated records into device measurements with a request flag.

Every boot/sequence record has a stable ID. Duplicate uploads do not alter readings or hourly revisions. Clock-invalid records remain stored but cannot enter hourly inference. Future times beyond five minutes are rejected. Offline records retain their collection time, and old/duplicate/unclocked backlogs cannot replace a newer clocked latest state. The UI distinguishes collection time, receipt time, and stale data.

Observed duration intervals end at the firmware timestamp. Exact hour-boundary samples belong to the preceding hour. Aggregation sorts offline uploads, rejects overlapping/negative/impossible durations, weights sensor averages by observed seconds, requires 59–60 minutes per hour and consistent device/model/provenance, and compares the two preceding complete UTC hours. Zero baseline activity, missing sensors and incomplete observations produce unavailable results. Old firmware without duration counters contributes at most its actual five-second reported window, never an assumed ten seconds of behavior.

A five-minute grace period allows ordinary buffered uploads. Per-hour revisions invalidate cached results when late records arrive. Predictions use stable cow/window/model identities and transactional 60-second leases; transient failures cool down for five minutes. Both features and actual model scores are stored. The latest successful result drives the dashboard; hourly results supply history. Signals above 0.65 for a non-NORMAL pattern create one experimental alert per cow/hour. Reanalysis updates the signal while preserving acknowledgement/resolution; corrected data that no longer crosses the threshold resolves the signal. Alert scores are uncalibrated model scores, not clinical risk probabilities. No email or push delivery is claimed.

## Deployment and free-tier budget

Deploy the root project to Vercel and install Firestore rules/index configuration with Firebase CLI after reviewing the target project. No Firebase Functions or paid scheduler is required. Browser Firestore access is denied; all reads/writes pass through member- or device-authorized APIs. Python uses the protected `/api/predict` function; only the backend has `ML_INTERNAL_TOKEN`. The model and Python modules are explicitly bundled. Set:

- Existing Firebase browser variables (`VITE_FIREBASE_*`) and private Admin variables (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`).
- `ML_PREDICT_URL=https://your-domain/api/predict`, a random `ML_INTERNAL_TOKEN`, and `ML_MODEL_VERSION=cloud-synthetic-1` on the backend/Python project.
- `CRON_SECRET` and `ANALYSIS_FARM_ID` for daily analysis. Vercel sends the cron secret as a bearer token.
- Never set emulator variables or `VITE_USE_FIREBASE_EMULATORS=true` in production.

Vercel Hobby permits daily cron scheduling; this project runs at 00:17 UTC and analyzes at most three configured-farm cows. An open Monitoring page also requests the latest completed hour every five minutes; leases and cached results prevent duplicate inference. Selected-cow latest data refreshes every 30 seconds using only two data documents, while full history/alerts refresh every five minutes. Hidden tabs pause polling. There is no claim of unattended hourly analysis on Hobby or guaranteed instant alerts.

Firestore's free allowance is 50,000 document reads / 20,000 writes per day. An accepted telemetry interval costs approximately five reads and four writes (raw reading, latest, device and hour revision). **10-second uploads alone exceed the free write allowance for one continuously connected collar.** Configure firmware uploads at least every 60 seconds, while still accumulating actual five-second behavior windows. The default budget targets a small pilot: one collar, one active browser, 60-second uploads. More collars/users, aggressive reseeding, retries, membership reads, long retention or other project workloads require recalculating quota. The six-hour seed stays below the daily free write allowance; it is run against unbilled local emulators anyway. No raw records are silently discarded to mask quota pressure. Review retention before a long-running deployment.

Official constraints: [Vercel Hobby cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing), [Firestore free quotas](https://firebase.google.com/docs/firestore/quotas), [Python deployment/runtime limits](https://vercel.com/docs/functions/runtimes/python), [Firebase emulator setup](https://firebase.google.com/docs/emulator-suite/install_and_configure).

Local/emulator tests do not verify live Firebase IAM, deployed Vercel environment/bundle behavior, production quota consumption, or real sensor/model accuracy. Firmware and physical tests are separate.
