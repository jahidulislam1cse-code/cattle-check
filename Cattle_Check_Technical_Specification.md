# Cattle Check
## Proof-of-Concept System Design, Implementation, Deployment & Maintenance Specification

**Document version:** 1.0 (design baseline)  
**Date:** 10 October 2026  
**Project:** Cattle Check — Smart Cattle Health & Behavior Monitoring  
**Institutional context:** ULAB cattle smart collar proof of concept  
**Status:** Architecture agreed; hardware interfaces, dataset mapping, ML validation, and email-sender eligibility still require verification

> **Core constraint:** This is a research prototype. Cloud hosting and software must operate using genuinely available no-cost plans, without requiring paid infrastructure or automatic pay-as-you-go upgrades. Service eligibility, quotas, and deployment support must be verified before launch. No model output is a veterinary diagnosis.

---

## 1. Executive summary

Cattle Check is a cloud-only monitoring platform paired with a small wearable collar built around the **Seeed Studio XIAO ESP32-S3**. The collar collects measurements, processes motion, performs a **lightweight on-device behavior classification**, updates an OLED, and uploads summarized telemetry over Wi-Fi. A Vercel-hosted API validates and stores readings in Firebase Firestore. A small Python model hosted as a Vercel Function performs **advanced, experimental health-risk inference** from validated and compatible data. A responsive React dashboard presents device status, telemetry, behavior, trends, alerts, research predictions, and reports.

The initial demonstration covers **one cow and one collar** while allowing multiple cattle/farms in the data model. Three roles exist: **Admin, Farmer, Veterinarian**. Alerts appear in the dashboard, browser push (Firebase Cloud Messaging), and email when a genuinely usable no-cost sender is configured.

**Out of scope:** GPS, GSM/SMS, geofencing, anti-theft/location maps, a locally hosted website, a separately operated PC/Raspberry Pi server, paid load balancers, dedicated queues, Kubernetes, and claims of confirmed disease diagnosis.

### 1.1 Locked choices

| Area | Choice |
|---|---|
| Product name | **Cattle Check** |
| Dashboard look | **Style C: Balanced Professional** — dark navy sidebar, light content cards, teal/green and blue highlights; responsive; optional dark mode |
| Collar board | **XIAO ESP32-S3**; exact revision and available flash/PSRAM confirmed in firmware setup |
| Motion sensor | **MPU6050** (accelerometer/gyroscope) |
| Other sensor candidates | DS18B20, BME280, MAX30102 — final wiring/field support and reliability **to be verified** |
| Display | Small I²C OLED showing readings, activity, and connection state |
| Connectivity | Wi-Fi + HTTPS; no local dashboard, GPS or GSM |
| Embedded inference | Small behavior classifier on ESP32 |
| Cloud inference | Validated compact Python model on Vercel Functions, subject to size/runtime limits |
| Frontend | React + TypeScript + Vite; Tailwind CSS + shadcn/ui; Recharts |
| JS runtime/tooling | **Bun**; deployed backend uses Vercel's Bun runtime when supported |
| API | Hono + Zod (single modular application) |
| Hosting | **Vercel Hobby** (non-commercial eligibility must be checked) |
| Database and identity | **Firebase Spark: Firestore + Firebase Authentication** |
| Push | Firebase Cloud Messaging (FCM), HTTPS and permission dependent |
| Email | Pluggable provider with verified usable no-cost sender; feature remains disabled until tested |
| Roles | Admin, Farmer, Veterinarian with scoped authorization |
| Intended cost | **0 recurring cloud/software expense for small PoC usage**, subject to free quotas and terms |

### 1.2 Non-negotiable constraints

- No paid cloud service is required to demonstrate core sensor ingestion, authentication, data display, and edge behavior inference.
- Never silently activate a paid tier or purchase a custom domain.
- Keep a usable demo even when Python inference is unavailable: show telemetry, behavior, and **ML unavailable** status.
- Only display values the physical sensors actually measure; no fabricated rumen pH, core body temperature, GPS, medical diagnosis, or battery percentage.
- Security checks happen **server-side** and in Firestore rules, not merely through hidden UI elements.
- Data freshness and experimental/uncertain status are always visible.

---

## 2. Architecture

```mermaid
flowchart TD
    A["XIAO ESP32-S3 collar\nSensors + embedded behavior ML + OLED"]
    W["Wi-Fi + HTTPS\nAuthenticated summaries"]
    H["Vercel Bun Function\nHono API, auth, validation"]
    F[("Firebase Spark\nFirestore + Authentication")]
    P["Vercel Python Function\nValidated health-risk inference"]
    U["React / Vite / TypeScript dashboard\nVercel Hosting"]
    N["Alert delivery\nFirestore + FCM + Email provider"]
    A --> W --> H
    H --> F
    H -->|"periodic requested evaluation"| P
    P -->|"prediction result via trusted API"| H
    H --> N
    N --> F
    F <--> U
```

### 2.1 Separation of responsibilities

**Collar firmware:** sample sensors; filter motion; generate rolling motion features; run small model if validated; aggregate 60-second telemetry; manage OLED and Wi-Fi; buffer a bounded backlog and retry with exponential backoff.

**Bun/Hono backend:** authenticate each device or human; enforce role and farm/cow ownership; validate schema and range; deduplicate uploads; write immutable telemetry; update current snapshots; request ML evaluation at controlled times; create alert incidents; attempt notification delivery with recorded results.

**Python inference function:** load a versioned trained model and its preprocessing; accept only server-authenticated, schema-validated feature vectors; return model status/version, prediction, and confidence only when calibrated and meaningful.

**Firebase:** identity management, authoritative Firestore documents, user-scoped real-time read access, FCM device tokens, alert/event history.

**React website:** sign-in, role-specific UI, real-time snapshots, historical charts, research ML insights, cattle registration, veterinary notes, alert acknowledgment, exports. It **never stores server secrets**.

### 2.2 No always-on server

Vercel Functions run on demand. The frontend is hosted as static output. An ESP32 upload triggers API work; a model evaluation is explicitly triggered every eligible window rather than relying on a permanently running process. Do not start background promises after the HTTP response and assume they will finish.

### 2.3 Free plan limitations

- Vercel Hobby has personal/non-commercial use conditions and bounded function/compute usage. Confirm that a university demonstration qualifies.
- Vercel Hobby cron jobs are **once daily** with limited timing precision. **A three-minute cloud-side offline push/email detector is not included in this zero-cost design.** The dashboard itself can identify stale status immediately when opened; a daily digest is optional.
- Firestore Spark has free daily read/write quotas and storage limits. No automatic paid TTL cleanup, point-in-time recovery, or managed backups in this design.
- Python function bundle size, cold starts, memory and runtime may rule out heavy libraries/models. Benchmark a compact artifact before committing.
- Browser push requires HTTPS, a supported browser, notification permission, and a service worker. Email requires a verified sender/provider; neither is guaranteed delivery.
- Loss of Wi-Fi means **no new remote data or cloud alerts** until reconnection. The collar may still sample and display data locally.

---

## 3. Product and dashboard UX

### 3.1 Visual design

- Brand: **Cattle Check**; subtitle: **Smart Cattle Health Monitoring**.
- Default: dark navy navigation, near-white main background, white cards, teal/green primary actions, blue graph accents, yellow warning, red critical error.
- Typography: modern sans-serif; high-contrast and accessible; clear units and timestamps.
- Layout: fixed/collapsible left sidebar on desktop, compact drawer on mobile; responsive cards; readable charts; skeleton/loading and empty states.
- Theme: light default, optional dark mode. Charts remain usable under both themes.
- No GPS maps, SMS controls, geofencing features, or local-server administration pages.

### 3.2 Pages

| Page | Elements | Important interactions |
|---|---|---|
| Overview | Farm and selected cow, current behavior, temperature/environment, device freshness, alert summary, last 24-hour activity | Select cow, jump to alerts/live chart, view stale/missing flags |
| Cattle | Searchable cattle cards/table, tag/ID, collar ID, management status | Admin: register/edit/assign; farmer/vet: permitted records only |
| Live Monitoring | Latest sensor readings, behavior and confidence, upload time, connectivity, quality flags | Select time range; no fabricated "live" label on stale data |
| Activity & Rumination | Rest/walk/grazing/rumination research classes, history, activity minutes and model version | Compare day and baseline; display "Unvalidated" when unsupported |
| ML Insights | Experimental risk indicators (environmental heat stress, general anomaly; SARA/Ketosis only if model/data support), model version, missing-input explanation | View evidence/features and "Insufficient Data" states |
| Analytics | Time-series charts, daily/hourly aggregates, comparisons, date filters | Download CSV/PDF; lazy loading/pagination |
| Alerts | Incident list, severity, reading time, delivery statuses, resolution and notes | Acknowledge, filter, resolve per authorization |
| Veterinary Notes | Cow observations and follow-up history | Authorized vet/admin add notes; other roles read only if allowed |
| Devices | Collar assignment, firmware/model versions, Wi-Fi RSSI, last upload, sensor quality | Admin: register/revoke/rotate device credential |
| Settings | Account settings, theme, notification preferences; admin limits and membership management | Permissioned edits, explicit confirmation |

### 3.3 Common status labels

`Online` means a server reading arrived recently, **not** that cellular/GPS is active. `Stale` after 3 minutes without an upload (configurable); `Offline` can be displayed in the UI after a longer window or using the same threshold. `Insufficient Data`, `Not Validated`, `Model Unavailable`, and `No Confirmed Diagnosis` prevent misleading interpretations.

**Example:** If the last record is 8 minutes old, show "Last received 8 min ago · Stale" and retain the last values, but never show them as current readings.

---

## 4. Identity, roles, and permissions

### 4.1 Roles

| Action | Admin | Farmer | Veterinarian |
|---|---:|---:|---:|
| View authorized cattle + sensor data | Yes | Assigned cattle | Assigned cattle |
| View history, ML output, and reports | Yes | Assigned cattle | Assigned cattle |
| View/acknowledge authorized alerts | Yes | Assigned cattle | Assigned cattle |
| Add veterinary observations | Yes | No | Assigned cattle |
| Register/edit cattle and assign collars | Yes | No | No |
| Register/revoke devices and change thresholds | Yes | No | No |
| Invite, assign, or revoke users | Yes | No | No |
| Manage account notification preferences | Yes | Yes | Yes |

### 4.2 Registration

- Firebase Authentication using Email/Password for PoC (no SMS or paid phone sign-in).
- One initial Admin is provisioned manually through a trusted bootstrap script, **never via a public "make me admin" endpoint**.
- Admin invites Farmers and Veterinarians and assigns a farm plus individual cattle IDs.
- Role/membership truth is held in Firestore and verified on every privileged backend operation. Optionally mirror coarse roles into custom claims, but do not rely on potentially stale client claims alone.
- Revocation takes effect server-side at once; Firebase tokens should be revoked on compromise when appropriate.
- Encourage MFA for Admin and Veterinarian where the chosen free method is available.

### 4.3 Tenant isolation

A Farm A member cannot read Farm B records. Farmer/Veterinarian accounts may only read cattle IDs listed in their current membership assignment. The UI must load assigned cattle IDs and query only those document paths (Firestore rules are **not** automatic filters).

---

## 5. Sensor and firmware contract

### 5.1 Readings

| Field | Source | Unit | Availability |
|---|---|---|---|
| accelerometer XYZ, gyroscope XYZ | MPU6050 | m/s², degrees/s after calibration | Confirmed choice |
| motion intensity, variance and frequency features | Derived from MPU6050 | Document exact definitions | Planned |
| `behavior.label`, `behavior.confidence` | Embedded classifier | enum, 0..1 | Only after model trained/validated |
| `neck_temperature_c` | DS18B20 contact sensor | °C | Pending sensor mounting/validation |
| `ambient_temperature_c`, `relative_humidity_percent` | BME280 candidate | °C, % | Pending finalized sensor |
| `heart_rate_bpm`, `signal_quality` | MAX30102 candidate | BPM, enum | Experimental; disable unless reliable on animal |
| `battery_voltage_v` / `battery_percent` | Separate battery sensing design | V / % | Do not show charge percent without calibrated hardware |
| `wifi_rssi_dbm`, `firmware_version`, `model_version` | ESP32 | dBm, string | Planned |

No rumen-pH sensor is part of the agreed collar. Neck-contact temperature cannot be labeled "core" or "rumen" temperature. Rumination time is an **estimated classification-based quantity**, not a sensor reading. Use null when unavailable; never silently fill synthetic values in production.

### 5.2 Starting schedule (adjust after performance/battery tests)

- MPU6050 sampling: 25–50 Hz into bounded RAM windows.
- Behavior inference: every 5–10 seconds, if the model fits resources and produces validated classes.
- OLED update: approximately every 1–2 seconds.
- Telemetry upload: compact one-minute summaries (1,440 records/day/collar).
- Cloud health evaluation: request every 10–15 minutes, after adequate valid history exists.
- Wi-Fi unavailable: bounded queue in non-volatile storage, reconnect with exponential backoff and random jitter.
- On reconnect: replay oldest valid records first with original collection time (if clock synchronized) and idempotent identifiers.

### 5.3 Power and safety

The previously discussed **removable 18650 battery arrangement** and MP1584 regulator must be reviewed against the XIAO board's allowable input and the actual cell configuration. Do not connect a multi-cell pack directly to a single-cell battery input. Use an appropriate protected battery system and separately rated external charger, with qualified supervision for assembly and testing. The dashboard only reports battery percentage if calibrated measurement hardware exists.

### 5.4 Offline timestamps

An ESP32 without a reliable real-time clock may not know UTC after a cold reboot with no internet. Include `time_valid=false` and monotonic `uptime_ms` in records when absolute time is unknown; mark them "timestamp unverified" and use server receipt time for an approximate ordering until synchronization.

---

## 6. ML responsibilities and data quality

### 6.1 Embedded behavior model

Input: labeled MPU6050 windows, motion statistics, optionally gyro features. Candidate labels: `resting`, `walking`, `grazing`, and **ruminating only if genuinely distinguishable** using field-collected ground-truth labels. Do not claim a measured daily rumination number solely from untested IMU motion data.

Train externally in Python, evaluate by **animal/session-disjoint splits** to avoid leakage, export a small model (e.g., compact decision tree or quantized classifier) compatible with XIAO resource limits. Store `behavior_model_version`, window length, preprocessing version, per-class evaluation results, and inference timing.

### 6.2 Cloud health model

Train Python models on features actually available from the collar and historical summaries. Separate experimental problems:

1. **Environmental heat-stress indicator:** measured ambient temperature/humidity and validated formulas or model. Do not turn it into a veterinary diagnosis.
2. **Behavior anomaly:** deviation from validated activity/rumination baseline, where enough history exists.
3. **SARA / Ketosis risk:** **disabled until compatible labeled clinical data and required features are available**, with proper evaluation. No assumption that the old CSV matches the new hardware.

Proposed training/evaluation: CSV schema audit → units, missing values, label definitions → per-cow/time split → preprocessing pipeline → baseline (e.g., logistic regression or small tree) → optional XGBoost/Random Forest if model fits Vercel → metrics including class-wise precision, recall, F1, calibration and confusion matrix → version and archive artifact.

**Crucial:** Project materials mention an existing rumen-health dataset and research report, but the live sensor-to-dataset feature mapping and ground-truth provenance are **not yet verified**. Treat claimed clinical accuracy figures as unvalidated for this prototype. Dataset analysis is a required milestone before enabling predictions.

### 6.3 Prediction semantics

Store `result_label`, `model_version`, `features_version`, `evaluated_at`, `data_window`, `valid_input_count`, `quality_flags`, `status` (`ready | insufficient_data | not_validated | unavailable`) and optional `confidence` only when meaningful and calibrated. Show a persistent note: "Experimental research indicator. Consult a veterinarian for health concerns."

### 6.4 No unnecessary ML workload

Use a precomputed, compact feature vector; do **not** transmit raw 25–50 Hz streams to Firestore or re-run Python inference on each upload. If the Python function is too large or slow, keep basic metrics working and report the ML service as unavailable until optimized.

---

## 7. Firestore data model

```text
users/{uid}
farms/{farmId}
farms/{farmId}/members/{uid}
farms/{farmId}/cattle/{cowId}
farms/{farmId}/cattle/{cowId}/telemetry/{recordId}
farms/{farmId}/cattle/{cowId}/predictions/{predictionId}
farms/{farmId}/cattle/{cowId}/alerts/{alertId}
farms/{farmId}/cattle/{cowId}/veterinaryNotes/{noteId}
farms/{farmId}/cattle/{cowId}/dailySummaries/{yyyyMMdd}
farms/{farmId}/cattle/{cowId}/latest/state
devices/{deviceId}
notificationPreferences/{uid}
notificationTokens/{uid}/tokens/{tokenId}
auditLogs/{eventId}
```

### 7.1 Representative documents

`farms/{farmId}/members/{uid}`:

```json
{
  "role": "veterinarian",
  "assignedCowIds": ["COW001"],
  "active": true,
  "joinedAt": "server timestamp"
}
```

`devices/{deviceId}` (trusted server writes only):

```json
{
  "farmId": "FARM001",
  "cowId": "COW001",
  "status": "active",
  "credentialHash": "[secure hash; never return to browser]",
  "firmwareVersion": "0.1.0",
  "behaviorModelVersion": "behavior-v1",
  "lastSeenAt": "server timestamp",
  "createdAt": "server timestamp"
}
```

`telemetry/{recordId}`:

```json
{
  "deviceId": "COLLAR001",
  "cowId": "COW001",
  "farmId": "FARM001",
  "bootId": "random-session-id",
  "sequence": 1542,
  "collectedAt": "2026-10-10T08:30:00Z",
  "receivedAt": "server timestamp",
  "timeValid": true,
  "sensors": {
    "neckTemperatureC": null,
    "ambientTemperatureC": null,
    "humidityPercent": null,
    "heartRateBpm": null,
    "motionIntensity": 0.35
  },
  "behavior": {
    "label": "resting",
    "confidence": 0.91,
    "modelVersion": "behavior-v1"
  },
  "device": { "wifiRssiDbm": -65, "batteryPercent": null },
  "qualityFlags": ["example_data_only"],
  "schemaVersion": 1
}
```

**All values in this example are illustrative.** A live firmware build must omit the `example_data_only` flag and never synthesize unsupported measurements.

### 7.2 Query patterns and indexes

- Display Overview from `latest/state`, not by scanning telemetry.
- Query the selected cow's telemetry ordered by `receivedAt` or trusted `collectedAt` with bounded limits; pagination for older data.
- For 7-day/30-day graphs, use `dailySummaries` / hourly aggregation, not thousands of raw document listeners.
- Alerts query by cow, status and occurrence time; keep appropriate composite indexes in `firestore.indexes.json`.
- Avoid needless indexing of always-increasing raw timestamp fields in large collections when not needed; Firestore indexing choices must follow actual query patterns.
- In Spark, cleanup must use an **authorized manual/scripted retention workflow**; Firestore TTL deletion is a paid-plan feature and must not be required.

### 7.3 Expected PoC write volume

At 1 upload/minute: **1,440 telemetry documents/day**, plus up to **1,440 latest-state updates/day**, plus limited predictions, daily summaries, alerts and device health updates. The total is expected to be below the published Firestore 20,000 free writes/day for one collar if client behavior remains efficient; also monitor reads, storage, and bandwidth.

---

## 8. API design (Bun + Hono, all JSON over HTTPS)

Prefix endpoints with `/api/v1`. Actual route mapping in Vercel must be smoke-tested with the selected Bun/Hono adapter and Python function; keep the public URL paths stable.

| Method | Route | Caller | Behavior |
|---|---|---|---|
| GET | `/api/v1/health` | Public (minimal) | Service health, no secrets |
| POST | `/api/v1/device/telemetry` | Authenticated collar | Validate and upsert idempotent telemetry |
| POST | `/api/v1/device/evaluate` | Authenticated collar | Request evaluation for an eligible, already-stored time window |
| GET | `/api/v1/me` | Signed-in user | Return role + farm assignments |
| POST | `/api/v1/cattle` | Admin | Register cow |
| PATCH | `/api/v1/cattle/:cowId` | Admin | Update cow metadata |
| POST | `/api/v1/devices` | Admin | Provision device credential |
| POST | `/api/v1/devices/:deviceId/revoke` | Admin | Revoke device |
| POST | `/api/v1/invitations` | Admin | Invite Farmer/Veterinarian |
| POST | `/api/v1/cattle/:cowId/vet-notes` | Vet/Admin assigned | Add observation |
| PATCH | `/api/v1/alerts/:alertId` | Authorized roles | Acknowledge/resolve incident |
| POST | `/api/v1/notifications/token` | Signed-in user | Register FCM token |
| PATCH | `/api/v1/notifications/preferences` | Signed-in user | Configure channels |
| GET | `/api/v1/reports/:cowId` | Authorized roles | Filtered bounded CSV/summary export |
| POST | `/api/predict` | Backend only | Private Python ML inference; not browser-accessible |

### 8.1 Device authentication (simple and PoC-appropriate)

- Each collar gets an unpredictable **unique random device token**, provisioned by Admin through a secure method. Its hash is stored on the server; its cleartext remains only on the physical device during normal operation.
- Send the token in the HTTPS `Authorization` header, alongside `X-Device-ID`. Never put credentials in URL query strings or logs.
- Verify token hash, active/revoked status, and bound `farmId/cowId` on the server before writing.
- Construct deterministic record ID from `(deviceId, bootId, sequence)`; write once, treat duplicate retransmissions as acknowledged and don't retrigger alerts.
- Rate-limit request size and frequency per device; implement bounded retries with jitter on ESP32.
- A stronger future design can use HMAC signatures, credential rotation, secure firmware provisioning, and flash encryption; these are optional hardening, not a reason to block the PoC.

### 8.2 Ingestion transactional behavior

1. Verify device token and assignment.
2. Validate JSON version, numeric ranges, enum values, timestamp validity, payload size and sequence.
3. Generate deterministic `recordId`; if record exists, respond success with `duplicate=true`.
4. Atomically create telemetry and update latest state **only when the incoming sample is not older than the stored latest trusted sample**.
5. Persist alert incidents from validated readings; let notification delivery failure be non-fatal to telemetry.
6. Return acknowledgment with `recordId`, server time, accepted status, and optional `nextEvaluationDue`.

Server responses: `200/201` accepted; `200` duplicate; `400` invalid schema; `401/403` invalid or revoked device; `413` too large; `429` rate limited; `503` temporary service failure. Only temporary failures should cause automatic retry; credentials/schemas should surface a device warning.

### 8.3 ML execution without paid queues

When the ESP32 finishes a normal upload and a 10–15 minute window is due, it may make a separate authenticated `/api/v1/device/evaluate` request. That endpoint reads bounded features from Firestore, calls the **private** Python inference function with a backend-to-backend secret, and persists the result. A failed evaluation leaves telemetry intact and is retried at the next eligible upload. Use an idempotent prediction ID by `cowId + windowStart + modelVersion`; cap catch-up work after reconnection.

This avoids continuously running services and Vercel Hobby cron limitations. It does **not** provide background prediction when no new device activity occurs; the website must show stale/unavailable status honestly.

---

## 9. Notification engine

All three channels are selected:

| Severity | Dashboard incident | Browser push | Email |
|---|---|---|---|
| Info | Yes | Optional (off default) | No |
| Warning | Yes | Yes (if subscribed) | Optional (off default) |
| High-priority research indicator | Yes | Yes (if subscribed) | Yes (if sender configured) |

### 9.1 Incident lifecycle

`open → acknowledged → resolved`, with created time, latest occurrence, cow/device, severity, evidence/quality flags, owner, dedup key, and notification delivery states. Use 30-minute cooldown per recurring condition, configurable by Admin. Escalation may bypass cooldown. Store a single incident per continuing event, not an email for every uploaded record.

### 9.2 Delivery behavior

- **Dashboard:** Firestore alerts collection, immediate for currently connected website users.
- **Push:** FCM on HTTPS with user consent and a registered service worker; token is tied to a particular authorized user and revocable.
- **Email:** send through configured provider only after domain/sender verification and free-plan eligibility; capture error and disable gracefully if unavailable.
- **Reliability:** save the alert before delivery; perform a bounded awaited send when a trigger is received; store `pending/sent/failed` outcomes. On subsequent eligible uploads or explicit Admin retry, retry unsent notifications with limit/backoff. Do not launch unsupervised post-response background tasks.
- **Offline detection:** the dashboard computes stale status from `lastSeenAt`. Because Hobby cron is daily, **do not promise instant cloud push/email when a collar silently disappears**. A daily health digest may be added, or the requirement revisited if a genuinely free scheduler becomes available.
- Notifications must not present research risk scores as definitive diagnoses.

---

## 10. Security specification

### 10.1 Human authentication and authorization

- Firebase ID token sent as `Authorization: Bearer ...` to human API endpoints; verify using Firebase Admin SDK on each protected request.
- Confirm active membership and authorized `cowId` for every data access or mutation; never trust user-submitted `role`, `farmId`, `uid`, or cow assignment as proof.
- Only Admin can invite users, register/revoke devices, edit thresholds, and assign cattle.
- Maintain an append-only audit log for role/assignment/device changes and veterinary edits; redact secrets and health-note contents from general logs.
- Restrict administrative bootstrap scripts to local trusted execution.

### 10.2 Firestore rules strategy

- Default deny. Authorized client reads only for assigned cattle and their subcollections.
- Client writes of telemetry, ML predictions, incidents, device credentials, role assignments, and audit logs: **deny**. Those actions go through privileged API endpoints.
- Farmers/Vets fetch explicitly assigned cow documents; Firestore rules aren't row-level filters on unscoped queries.
- Document/readability rules and server permission checks must be tested in the emulator against cross-farm and cross-cow access.
- Firebase Admin SDK bypasses Firestore security rules; API checks and service account protections are essential.

### 10.3 Browser and API security

- HTTPS-only API, bounded JSON payloads, Zod validation, reasonable timeouts, server-side rate limits, strict trusted origins for browser traffic, and security headers (CSP, `X-Content-Type-Options`, referrer policy, frame restrictions).
- React escapes displayed text; never render untrusted veterinary notes or device names as raw HTML.
- Do not rely on CORS as authorization. Token checks apply regardless of origin.
- Avoid sensitive tokens in `localStorage`; use Firebase's established session mechanisms and handle sign-out/token invalidation.
- Environment secrets in Vercel project settings only; never use a `VITE_` prefix for private credentials or commit `.env.local`.
- Avoid detailed failure data on public `/health`; no credentials in stack traces or monitoring logs.

### 10.4 Interservice protection

- `api/predict` must validate a backend-only shared secret or comparable server-to-server authorization. Never place this in client JavaScript.
- Minimize exposure of the internal inference endpoint and restrict allowed inputs/model sizes. If Vercel routing cannot make it private, enforce strong authorization for every invocation.
- Store Firebase Admin service-account credentials in Vercel's private encrypted environment settings, not repository or ESP32 firmware. Rotate immediately if leaked.

### 10.5 Security acceptance tests

- Anonymous requests cannot read telemetry or create users.
- Farmer A cannot access Farmer B's cattle even with a guessed document ID.
- Vet cannot edit device configuration or another cow's notes.
- Revoked device upload gets 403.
- Replaying the same device record does not add writes/alerts.
- Malformed, oversized, negative, out-of-range and missing sensor fields are rejected or flagged.
- Browser push token removal on sign-out/revocation.
- Email/API keys never appear in built JavaScript or API JSON responses.

---

## 11. Scalability and reliability without needless complexity

### 11.1 Expected load

| Collars | Minute summaries/day | Average uploads/sec | Note |
|---:|---:|---:|---|
| 1 | 1,440 | 0.017 | Target demo |
| 5 | 7,200 | 0.083 | Useful load test |
| 10 | 14,400 | 0.167 | Approaches free write allowance once latest-state updates are included |
| 100 | 144,000 | 1.67 | Out of free-tier design scope |

No external load balancer: Vercel routes function requests on managed infrastructure. API handlers are stateless, and concurrency/load are bounded by Hobby quotas. Randomize ESP32 upload timing; retry transient failures with backoff and jitter. Limits are enforced to avoid runaway usage. Do not claim support for 100+ collars under Spark without redesign.

### 11.2 Failure cases

| Failure | Behavior |
|---|---|
| Wi-Fi lost | OLED continues; bounded local records; cloud status becomes stale |
| Vercel API fails | Collar retries transient errors with exponential backoff; queue remains bounded |
| Firestore temporarily fails | Return retryable error; don't falsely acknowledge persistence |
| Python ML fails/cold starts | Telemetry succeeds; prediction marked unavailable/pending |
| Push/email fails | Incident remains; store delivery failure; later bounded retry |
| Old queued records arrive after new | Preserve collection time; don't overwrite newest snapshot |
| Firestore quota reached | Stop nonessential reads/writes, show degradation; no paid upgrade |
| Admin removes user's access | All subsequent reads/writes forbidden by backend/rules |

### 11.3 Retention/backups

Keep minute-level records for an initial configurable period (e.g., 30–90 days **if storage permits**); use daily aggregates for longer trends. Because Spark does not support managed TTL cleanup for free, implement restricted manual/scripted cleanup after exporting needed data. Back up important demo records periodically with encrypted, access-restricted JSON/CSV exports; test restoration into an isolated test project. Do not keep private data in public GitHub repositories.

---

## 12. Repository structure

```text
cattle-check/
├── api/
│   ├── index.ts                    # Hono / Bun entrypoint (route mapping tested on Vercel)
│   └── predict.py                  # Private Python inference function
├── server/
│   ├── auth/                       # Firebase user verification and RBAC
│   ├── devices/                    # Device credentials, provisioning, revocation
│   ├── telemetry/                  # Schemas, idempotency, history, latest state
│   ├── ml/                         # Evaluation orchestration and feature mapping
│   ├── alerts/                     # Incident rules, deduplication, delivery
│   ├── notifications/              # FCM + email adapter
│   ├── firebase/                   # Admin initialization
│   └── shared/                     # Contracts and validators
├── src/
│   ├── components/                 # Reusable Style C UI widgets
│   ├── layouts/                    # Role-specific navigation
│   ├── pages/                      # Overview, Cattle, ML, Alerts, etc.
│   ├── hooks/
│   ├── services/                   # Firebase client and API client
│   ├── auth/
│   ├── types/
│   └── main.tsx
├── public/
│   └── firebase-messaging-sw.js
├── ml/
│   ├── training/                   # Python training/evaluation scripts
│   ├── models/                     # Versioned small inference artifact
│   ├── feature_schema.json
│   └── README.md
├── firmware/
│   └── xiao-esp32s3/               # C++ firmware and model files
├── tests/
│   ├── api/
│   ├── rules/
│   ├── e2e/
│   └── fixtures/
├── firestore.rules
├── firestore.indexes.json
├── vercel.json
├── pyproject.toml                 # or requirements.txt for deployed Python
├── package.json
├── bun.lock
├── .env.example
├── .gitignore
├── README.md
└── docs/
    └── Cattle_Check_Technical_Specification.md
```

**Note:** Deployment of both Vite static output and Hono/Python Functions within one Vercel project must be proven using a tiny end-to-end spike before building every feature. Confirm API rewrites and Python dependency bundling in the actual deployed preview environment. If routing cannot coexist cleanly, use **two free Vercel projects in the same repository** (frontend and API), but still no dedicated server or paid service. This is an operational fallback, not a request for additional microservices.

---

## 13. Environment configuration

Frontend **public** variables (Vite embeds them in browser bundles; Firebase web configuration is public by design):

```dotenv
VITE_FIREBASE_API_KEY=YOUR_FIREBASE_WEB_CONFIG
VITE_FIREBASE_AUTH_DOMAIN=YOUR_PROJECT.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=YOUR_PROJECT
VITE_FIREBASE_APP_ID=YOUR_WEB_APP_ID
VITE_FIREBASE_MESSAGING_SENDER_ID=YOUR_SENDER_ID
VITE_FIREBASE_VAPID_KEY=YOUR_PUBLIC_VAPID_KEY
VITE_API_BASE_URL=/api/v1
```

Private **server-only** variables (do not prefix with `VITE_`):

```dotenv
FIREBASE_PROJECT_ID=YOUR_PROJECT
FIREBASE_CLIENT_EMAIL=SERVICE_ACCOUNT_EMAIL
FIREBASE_PRIVATE_KEY=PRIVATE_KEY_STORED_SECURELY
ML_INTERNAL_TOKEN=LONG_RANDOM_SERVER_SECRET
EMAIL_API_KEY=SET_ONLY_IF_PROVIDER_WORKS
EMAIL_FROM=VERIFIED_SENDER_ONLY
APP_ENV=production
```

- Keep `.env.local`, service-account JSON, private model datasets and firmware secrets out of Git.
- Never copy private variables into frontend code, public docs or browser console logs.
- Firebase Admin init in Bun requires compatibility smoke tests. Use a single initialized Admin instance per warm function, handling cold starts correctly.
- If email cannot be configured on a genuinely free sender, disable external email while preserving the notification adapter and dashboard alerts; surface that limitation in the UI.

---

## 14. Local development and deployment

### 14.1 Prerequisites

- Git and a GitHub account.
- Bun installed on development computer.
- Vercel Hobby account (confirm non-commercial educational eligibility).
- Firebase Spark project; Firestore, Email/Password Auth, Cloud Messaging.
- Python available locally or through Google Colab for model training.
- Arduino IDE/PlatformIO and XIAO ESP32-S3 board support for firmware.

### 14.2 Initialize the project

```bash
bun create vite cattle-check --template react-ts
cd cattle-check
bun install
bun add firebase hono zod recharts lucide-react
bun add -d tailwindcss @tailwindcss/vite typescript
bun run dev
```

Initialize Tailwind/shadcn according to their installed-version instructions. Add backend function entrypoints, secure Firebase Admin initialization and Python model handler. Test locally with `vercel dev` (or `bunx vercel dev`) in addition to the Vite development server, because Vite alone does not serve Vercel Functions.

### 14.3 Vercel Bun runtime

Minimum applicable `vercel.json` setting for Vercel Bun runtime:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "bunVersion": "1.x"
}
```

Configure routing/rewrites for the final Hono entrypoint and Python function **only after** testing the exact project layout; do not introduce a broad SPA rewrite that swallows `/api/` routes. Project build command: `bun run build`; Vite output: `dist`. Confirm the deployment's Functions list contains both expected backend entrypoints.

### 14.4 Set up Firebase

1. Create a Firebase project; explicitly remain on **Spark**.
2. Enable Email/Password Firebase Authentication.
3. Create the **single free Firestore database** in a suitable region.
4. Add the web app, configure client keys and authorized sign-in domain for `*.vercel.app` deployment URL actually used.
5. Define strict `firestore.rules`; test in emulator with Admin, Farmer, Vet, unauthorized user.
6. Bootstrap one Admin account through trusted tooling.
7. Configure FCM web push and service worker on HTTPS; ask for browser permission only after user interaction.
8. Record quotas in a lightweight Admin diagnostics page (or periodically check the Firebase Console).

### 14.5 Deploy on Vercel

1. Push private repository to GitHub.
2. Import into Vercel Hobby.
3. Set build command and `dist` output; verify Bun runtime setting.
4. Add public Firebase config and **private** server credentials in the respective environment scopes.
5. Deploy a preview; verify `/api/v1/health`, a secured API call, Python ML health endpoint auth rejection, static SPA routing, login and Firestore access.
6. Merge tested change to main for production deploy. Configure GitHub integration for automatic previews.
7. Verify FCM on deployed HTTPS domain and provider email sender if available.

### 14.6 Provision the collar

1. Build firmware and test sensor readings/OLED without network.
2. Provision a unique device credential securely; create the matching Admin-side device registration.
3. Configure allowed Wi-Fi SSID/connection behavior and API endpoint.
4. Test normal telemetry upload, duplicate transmission, invalid token, network outage and reconnect.
5. Validate sample sensor readings against known references; deploy small embedded classifier only after evaluation.
6. Verify cloud ML only when the feature schema and quality checks pass.

---

## 15. Testing and acceptance criteria

### 15.1 Functional tests

- [ ] Admin login, Farmer login, Vet login.
- [ ] Admin registers cow and associates collar.
- [ ] Farmer sees **only assigned cattle**.
- [ ] Vet sees **only assigned cattle** and can add observation.
- [ ] ESP32 sends genuine telemetry and receives acknowledgment.
- [ ] Latest value and chart update in web dashboard with clear timestamp.
- [ ] Wi-Fi loss yields stale status, OLED continues, buffer retries on return.
- [ ] Duplicate upload does not duplicate telemetry/alerts.
- [ ] Cloud ML records model version; missing/incompatible inputs show "Insufficient Data".
- [ ] Dashboard incident creates and can be acknowledged.
- [ ] Push works with user permission on supported browser.
- [ ] Email works when free sender confirmed; otherwise UI indicates unavailable, not success.
- [ ] CSV export works on only authorized cattle.

### 15.2 Security tests

- [ ] Anonymous caller cannot see private Firestore records.
- [ ] Cross-farm/cross-cow access is rejected.
- [ ] Role escalation from client fields is rejected.
- [ ] Device with revoked key is rejected.
- [ ] Python endpoint rejects unauthenticated public requests.
- [ ] Input validation and rate/size limits cover invalid payloads.
- [ ] Production JavaScript contains no private keys.

### 15.3 Reliability and cost tests

- [ ] ESP32 handles 10-minute and 60-minute Wi-Fi outage (within buffer capacity).
- [ ] ML function failure does not block ordinary telemetry storage.
- [ ] Repeated upload bursts from 1 and simulated 5 devices remain responsive on free limits.
- [ ] Firestore read/write quota and Vercel Function resource usage are checked after representative run.
- [ ] Backup export and sample restore tested.
- [ ] Browser clearly distinguishes measured values, inferred behavior, and unvalidated clinical research risk.

### 15.4 Minimum demonstration walkthrough

Admin creates cow → provisions collar → collar sends telemetry → Farmer signs in and sees live behavior/sensor trends → Veterinarian views same assigned cow and adds note → dashboard shows an experimental/sample alert → browser push/email (when configured) works → disconnect Wi-Fi → stale label appears → reconnect → buffered records arrive → verify timestamps and no duplicates.

---

## 16. Maintenance plan

**Daily during demonstration:** check last upload, stale status, device Wi-Fi, sensor quality, active alerts, and ML availability.

**Weekly:** inspect Vercel and Firebase usage, failed request logs, push/email delivery failures, user access, and model prediction quality; patch obvious broken behavior.

**Monthly (if project remains active):** export and securely back up important records; review dependencies and security advisories; run rules/access tests; rotate compromised device secrets; review storage, indexes and stale records; check model drift against newly labeled examples.

**Release workflow:** feature branch → GitHub pull request → Vercel preview → tests/security review → merge to main → production deploy → health check. Preserve working firmware/model versions so regression rollback is possible. Update firmware over USB initially; no OTA infrastructure is required for PoC.

**Operational principle:** whenever a no-cost quota/feature becomes unavailable, reduce polling or disable a noncritical feature gracefully—do **not** activate a paid plan without explicit project-owner approval.

---

## 17. Implementation milestones

1. **Foundation:** Initialize Bun/Vite/Hono, Firebase Spark, repo, Vercel preview; verify one TS endpoint and one Python endpoint deploy.
2. **UI + roles:** Style C pages with simulated readings; Auth, Admin/Farmer/Vet authorization; Firestore rules test.
3. **Telemetry:** Admin device provisioning, ESP32 secure upload, current state, history, charts and stale-data handling.
4. **Embedded ML:** Capture labeled motion, validate behavior model, export to ESP32, version all outputs.
5. **Cloud ML:** Audit real CSV columns and clinical label provenance, train/evaluate model, deploy compact Python inference and quality checks.
6. **Alerts:** Deduplicated incidents, browser FCM, email if sender genuinely free and verified, exportable reports.
7. **Hardening:** Outage/retry tests, cross-tenant authorization tests, quota check, secure backups, defense/demo walkthrough.

---

## 18. Open verification items (must be resolved during build)

1. Final physical sensor list: DS18B20, BME280, MAX30102 mounting/measurement reliability and data schema availability.
2. Exact XIAO ESP32-S3 variant, memory available and firmware model footprint.
3. Safe protected removable battery supply, external charging arrangement and optional battery measurement.
4. Actual training CSV files/column names/labels, their provenance and feature compatibility with collar outputs.
5. Vercel one-project Vite + Hono Bun + Python routing and runtime compatibility in real preview deployment.
6. Python model size/cold start within Vercel Hobby free limits.
7. Free email sender eligibility without a paid custom domain (or documented disabled state).
8. Vercel Hobby non-commercial/educational usage eligibility and ongoing quotas.
9. Firebase Cloud Messaging browser support on target test devices and required service worker configuration.

These items do **not** change the product name or agreed design. They prevent the document from claiming untested features as guaranteed.

---

## 19. Authoritative setup references (verify latest terms before deployment)

- Vercel Hobby: https://vercel.com/docs/plans/hobby
- Vercel Bun runtime: https://vercel.com/docs/functions/runtimes/bun
- Vercel Python runtime: https://vercel.com/docs/functions/runtimes/python
- Hono on Vercel: https://vercel.com/docs/frameworks/backend/hono
- Vercel Hobby cron restrictions: https://vercel.com/docs/cron-jobs/manage-cron-jobs
- Firebase Spark and Blaze distinction: https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- Firestore quota/pricing: https://firebase.google.com/docs/firestore/pricing
- Firebase Admin SDK: https://firebase.google.com/docs/admin/setup
- FCM for web: https://firebase.google.com/docs/cloud-messaging/web/get-started
- Firestore Security Rules: https://firebase.google.com/docs/firestore/security/get-started

---

**Final design statement:** Cattle Check is a **simple, cloud-only, research-oriented smart collar proof of concept**. It intentionally uses one React website, one modular Bun/Hono backend, one small Python inference function, Firebase Spark, and XIAO ESP32-S3 firmware. It prioritizes correct data, honest ML limitations, tenant isolation, recoverability, and zero recurring cloud/software charges within verifiable free-plan allowances.
