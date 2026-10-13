# Application architecture

The project uses MVC for the API and React for its view layer. Folder changes preserve the `/api/v1` URL contract and Firebase collection layout.

| Layer | Folder | Responsibility |
| --- | --- | --- |
| View | `frontend/src/pages` and `components` | Render farm records and collect user input |
| Client state | `frontend/src/hooks` and `lib` | Sign in, request the API, and refresh displayed data |
| Routes | `backend/src/routes` | Map HTTP methods and URLs to middleware and controllers |
| Middleware | `backend/src/middleware` | Verify membership, check permissions, validate input, set headers, and map errors |
| Controllers | `backend/src/controllers` | Read validated inputs, call model operations, and return HTTP responses |
| Models | `backend/src/models` | Read/write Firestore and enforce domain constraints |
| Services | `backend/src/services` | Orchestrate token verification and membership lookup |
| Configuration | `backend/src/config` | Initialize the server-only Firebase Admin SDK |
| Validation | `backend/src/validators` | Define resource and telemetry schemas |
| Deployment adapters | `api` | Export Vercel function handlers |

## Request handling

User requests go through `requireMember`, optional role/cattle permission middleware, path/body validation, and a controller. The middleware stores the verified membership and validated input in the Hono request context. Controllers call model functions using those values. Known domain failures map to their existing HTTP status codes in the error handler; unexpected storage failures return a generic 503 response.

Device telemetry uses `requireDeviceCredentials` instead of a user session. The device model verifies the credential hash and active registration inside the telemetry transaction, handles duplicate uploads, and updates the latest reading.

`backend/src/app.ts` composes the application without opening a port. `backend/src/server.ts` starts the local Node server. `api/index.ts` exports a native Web Request handler for Vercel. `api/predict.py` exports the Python handler implemented in `backend/ml/predict.py`.

## Adding a feature

1. Add its request schema to `validators`.
2. Add the data operation and domain rules to `models`; use a service when an operation needs orchestration across models or external providers.
3. Add the HTTP handler to `controllers`.
4. Connect its route and required middleware in `routes`.
5. Build its React view in `frontend/src/pages` and call the existing authenticated API client.
6. Add regression coverage where authorization, persistence, or API behavior changes.

Frontend code imports Firebase's browser SDK only. Backend code imports Firebase Admin. Root tooling installs both through one lockfile, with independent TypeScript configurations checking each source tree.
