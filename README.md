# Cattle Check

Responsive research prototype for a smart cattle collar dashboard. The frontend includes a clearly labeled sample-data demo; Firebase-backed identity and persistence remain disabled until the project owner configures Firebase and trusted server credentials.

## Run locally

Requires Bun 1.x (or a compatible npm runtime).

```sh
bun install
bun run dev
```

Copy `.env.example` to `.env.local` to configure public Firebase web settings and the API base URL. Without those values, the dashboard runs in demo mode. Server-only credentials must remain outside `VITE_` variables and must never be committed.

```sh
bun run build
bun run test
python3 -m unittest discover -s tests -p 'test_*.py'
```

The Vite dev server serves the UI. Use `vercel dev` to exercise the serverless API adapters locally. `/api/v1/health` reports storage availability; the authenticated API deliberately rejects unprovisioned users/devices. No public user can grant themselves an Admin role.

## What works in this prototype

- Responsive dashboard pages for Overview, Cattle, Live Monitoring, Activity & Rumination, ML Insights, Analytics, Alerts, Veterinary Notes, Devices, and Settings.
- Demo cow selection, role preview, sample CSV export, alert acknowledge/resolve, display theme, and a stale-collar simulation.
- Sample readings are labeled throughout. They are not physical sensor data.
- API contracts validate telemetry, expose minimal health, verify Firebase ID tokens when configured, and fail closed for unprovisioned identities/devices.
- Firestore rules deny client writes and scope reads to active memberships and assigned cattle.
- The Python inference endpoint requires a private bearer secret and reports unavailable until a validated artifact is supplied.

## Not enabled

There is no Firebase project configuration, service account, provisioned account/device, physical collar, sensor-validated data, trained behavior model, compatible clinical dataset, FCM VAPID key, or verified email sender in this repository. Consequently, authentication, shared Firestore records, live ingestion, push/email delivery, and cloud predictions are not represented as working features. The admin route is intentionally nonfunctional until membership provisioning exists.

The demo role selector is only a UI preview. It is not authentication or an access-control boundary. Never use it to protect production data.

## Firebase and deployment setup

1. Create a Firebase Spark project, enable Email/Password Authentication, create Firestore, and register the web app.
2. Configure the public `VITE_FIREBASE_*` web settings and HTTPS authorized domains.
3. Configure private Firebase Admin credentials and `ML_INTERNAL_TOKEN` in Vercel settings. Keep service-account files out of this repository.
4. Provision the first Admin through trusted tooling after backend membership operations are implemented; do not expose an Admin bootstrap endpoint.
5. Deploy Firestore rules and test Admin/Farmer/Veterinarian cross-cow access with the Firebase emulator before using real records.
6. Confirm Vercel Hobby eligibility and verify Bun/Python function routing in a preview deployment. No paid plan or automatic upgrade is required by this code.
7. Configure FCM only after HTTPS and service-worker smoke tests. Leave email disabled until a free, verified sender is available.

## Hardware and research limits

The proposed XIAO ESP32-S3 and MPU6050 are design choices; this repository contains no tested firmware. DS18B20 mounting, BME280 and MAX30102 reliability, battery sensing, and exact board memory remain open verification items. SARA/ketosis inference is disabled pending provenance and feature mapping of labeled clinical data. No output is a veterinary diagnosis.

See [Cattle_Check_Technical_Specification.md](./Cattle_Check_Technical_Specification.md) for the detailed design and acceptance criteria.
