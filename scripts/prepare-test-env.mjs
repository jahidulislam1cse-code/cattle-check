import { existsSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
if (existsSync('.env.test')) {
  console.log('.env.test already exists; preserved.')
  process.exit(0)
}
const secret = () => randomBytes(24).toString('base64url')
writeFileSync(
  '.env.test',
  `FIREBASE_PROJECT_ID=demo-cattle-check
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
VITE_FIREBASE_PROJECT_ID=demo-cattle-check
VITE_FIREBASE_API_KEY=emulator-only
VITE_FIREBASE_AUTH_DOMAIN=localhost
VITE_FIREBASE_APP_ID=emulator-only
VITE_API_BASE_URL=/api/v1
VITE_USE_FIREBASE_EMULATORS=true
ML_PREDICT_URL=http://127.0.0.1:8788/api/predict
ML_INTERNAL_TOKEN=${secret()}
ML_MODEL_VERSION=cloud-synthetic-1
CRON_SECRET=${secret()}
ANALYSIS_FARM_ID=integration-test
TEST_DEVICE_SECRET=${secret()}
TEST_ADMIN_EMAIL=admin@cattle.test
TEST_ADMIN_PASSWORD=${secret()}
PORT=8787
`,
  { mode: 0o600, flag: 'wx' },
)
console.log(
  'Created private .env.test for isolated local emulators. Login credentials are in that file.',
)
