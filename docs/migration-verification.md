# Migration verification — 20 October 2026

Changes stay on `dev`. No push or deployment was performed. No production Firebase data was written. Existing uncommitted changes were preserved. Firmware files, trained model files/metadata and `package-lock.json` were checked against their initial SHA-256 hashes and remained unchanged.

## Baseline

- Initially, this WSL environment had no working Linux Bun or Node executable. Windows-installed dependencies lacked Linux Rollup, preventing Vite/Vitest startup. Docker's Linux wrapper was unavailable, but the Windows Docker Desktop CLI reached its Linux engine.
- A temporary Linux Bun and isolated Python 3.12 environment were installed for verification. The original eight Python tests passed, including the actual trained model and protected Vercel Python handler.
- Initial TypeScript checks passed. The initial Vite/Vitest checks could not complete until Linux dependencies were installed with Bun.

## Completed checks

| Check                                  | Actual result                                                                                                                                                                                                                                                                                      |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bun 1.3.14 frozen installation         | Passed; `bun.lock` generated from the existing npm lock, then frozen installation verified. Legacy lock retained.                                                                                                                                                                                  |
| Production frontend build              | Passed locally under Bun and inside Docker; all three TypeScript projects checked. Existing bundle-size warning remains (main JS about 765 kB).                                                                                                                                                    |
| JavaScript/TypeScript regression suite | 40 tests passed across four files, through `bun run test` using the documented Node 22 fallback.                                                                                                                                                                                                   |
| Python 3.12 suite                      | 12 tests passed, including real ASGI HTTP requests, actual artifact inference, validation, authentication, missing-artifact behavior and Vercel handler discovery.                                                                                                                                 |
| Requirements parity                    | Passed; both runtime manifests contain identical directly parseable exact package pins, including transitive dependencies.                                                                                                                                                                         |
| Formatting of migration files          | Passed using Prettier. Whole-repository formatting flags pre-existing CRLF formatting in untouched source/configuration files; these were preserved. Python has no existing formatter configured.                                                                                                  |
| Docker images                          | Both multi-stage images built successfully. Python binary-wheel installation and `pip check` passed.                                                                                                                                                                                               |
| Compose startup                        | Both services became healthy with `up -d --wait`; app published only on loopback, AI had no host port. Latest rebuilt images also checked.                                                                                                                                                         |
| Production HTTP routing                | Root and nested SPA navigation returned HTML 200; missing assets and unknown API routes returned 404.                                                                                                                                                                                              |
| Unauthorized endpoint protection       | Health 200; telemetry, evaluation and periodic analysis 401; Python GET 405, missing/wrong token 401, invalid authorized features 422, actual authorized inference 200.                                                                                                                            |
| Firebase emulator pipeline under Bun   | 2,160 records ingested, five real model predictions persisted, three experimental alerts. Repeat seed stored zero additional records and detected 2,160 duplicates. Aggregation, null inputs, model cache, provenance, Firebase Email/Password sign-in and authorized dashboard API output passed. |
| Service regression checks under Bun    | Offline/unclocked telemetry, bad credentials, future timestamps, authorized cron, single inference under concurrent calls and late-data invalidation/missing-data behavior passed; process exited 0.                                                                                               |
| Authenticated Docker + emulators       | Admin workspace/live monitoring/evaluation returned 200; authenticated duplicate telemetry and cron returned 200; Farmer administration/unassigned evaluation returned 403. Assigned Veterinarian evaluation returned 200; administration and unassigned evaluation returned 403.                  |
| Vercel configuration                   | Configuration instance validated with the live official JSON schema. Entrypoints, model inclusion, Python 3.12 selection, rewrites and existing daily cron retained.                                                                                                                               |

## Compatibility findings

Bun 1.3.14 runs Vite/TypeScript, Hono's existing Node adapter, Firebase Admin's real emulator pipeline, the seed scripts and the application HTTP runtime. React and API source behavior remain unchanged.

Vitest 2.1.9 under Bun failed to expose Zod's named export when externalized. Inlining Zod resolved that error, but existing module mocks still failed to intercept authorization/model imports. The suite therefore runs on Node 22 through Bun's package script. No security assertions or production authentication code were weakened. The test-only inline workaround was removed.

Firebase CLI 15.34.0's native `re2` addon failed under Bun. The launcher uses Bun to obtain/launch the CLI with its normal Node shebang, and checks that real Node 22+ is available. Java 21 is also required. On a machine that previously installed the addon under Bun, rebuild/reinstall that CLI cache with Node installed first. Neither fallback requires Node in the production Docker app image.

The Google SDK emitted nonfatal metadata-lookup warnings in the local emulator environment. Real authenticated Firestore operations and all assertions still completed. The one-shot service verifier terminates Firestore and exits explicitly after all checks/writes complete, because Bun otherwise retained SDK HTTP/gRPC handles after reporting success.

## Isolation and cleanup

Fresh emulators used `demo-cattle-check`, temporary configuration and separate in-memory data. Existing `.emulator-data` snapshots were not imported, reset or exported. Docker used private temporary demo-only environment values; an ephemeral Compose override connected it to those emulators through `host.docker.internal`. Production credentials were not used for these checks. Temporary containers, override/environment files and test processes were removed after verification; built images were retained.

## Unverified and remote acceptance

No local browser DevTools session was available, so interactive browser login, responsive visual behavior and browser automation were not exercised. The unchanged UI was built and its authenticated workspace/live API was verified. Physical sensors, firmware execution, real-cattle validity and notification delivery were not tested.

No linked Vercel project configuration was available. A real Vercel build/deployment, actual Python bundle behavior/size, live Firebase IAM and production quota usage remain unverified. The local Vercel-compatible source/build path and schema check do not establish remote deployment success. No production deployment is authorized by this migration.

Current Vercel documentation supports Container Runtime and Services in beta on all plans, but this project's container/service availability, private bindings, build roots and routing were not verified. The existing native deployment remains active under the guardrail against unverified experimental replacement; Docker Compose remains the verified local runtime. See [deployment instructions](deployment.md) for official references and rollback.

## Vercel TypeScript follow-up

The reported remote function build reached Python dependency installation, then reported TS2345 in staff/device creation: Zod fields were inferred as optional. Local backend strict checks passed. Reproducing Vercel's `fixConfig` defaults before resolving the root configuration's `extends` produced the same two errors: with no direct root `module`, the builder supplies NodeNext and disables `strict` before inherited settings are read.

The root configuration now explicitly declares module resolution, strict mode and strict null checking. `scripts/check-vercel-types.mjs` checks the API types after that preprocessing, and `typecheck:vercel` runs within the normal production build. This preserves the schemas, controller/model types and runtime validation. A fresh remote Vercel build remains required; the bundle-size message is a nonfatal warning and its threshold is unchanged.

Follow-up validation passed: frozen Bun installation, all three TypeScript projects, the new Vercel-style API compilation check, the full frontend production build, all 40 JavaScript/TypeScript regression tests, and formatting checks for the changed files. The production build still emits its existing nonfatal chunk-size warning. No remote deployment or push was performed.
