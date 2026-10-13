const baseUrl = (process.env.CATTLE_API_BASE || 'http://127.0.0.1:8787/api/v1').replace(/\/$/)
const deviceId = process.env.COLLAR_DEVICE_ID
const credential = process.env.COLLAR_DEVICE_SECRET
const intervalSeconds = Number(process.env.COLLAR_INTERVAL_SECONDS || 10)

if (!deviceId || !credential) {
  console.error(
    'Set COLLAR_DEVICE_ID and COLLAR_DEVICE_SECRET in .env. Get the credential when registering the device; it is shown only once.',
  )
  process.exit(1)
}

if (!Number.isInteger(intervalSeconds) || intervalSeconds < 1 || intervalSeconds > 3600) {
  console.error('COLLAR_INTERVAL_SECONDS must be a whole number between 1 and 3600.')
  process.exit(1)
}

const bootId = `local-test-${crypto.randomUUID()}`
const labels = ['resting', 'walking', 'grazing', 'ruminating']
let sequence = 1
let stopping = false
let activeRequest

process.once('SIGINT', () => {
  stopping = true
  activeRequest?.abort()
  console.log('\nStopping collar simulator...')
})

function reading() {
  const variation = () => (Math.random() - 0.5) * 0.6
  return {
    schemaVersion: 1,
    bootId,
    sequence: sequence++,
    collectedAt: new Date().toISOString(),
    timeValid: true,
    sensors: {
      neckTemperatureC: Number((38.4 + variation()).toFixed(1)),
      ambientTemperatureC: Number((27.2 + variation() * 4).toFixed(1)),
      humidityPercent: 64,
      heartRateBpm: Math.round(72 + variation() * 20),
      motionIntensity: Number((18.5 + Math.random() * 5).toFixed(1)),
    },
    behavior: {
      label: labels[(sequence - 2) % labels.length],
      confidence: 0.92,
      modelVersion: 'local-test',
    },
    device: {
      wifiRssiDbm: -61,
      batteryVoltageV: 3.8,
      firmwareVersion: 'local-test',
    },
  }
}

console.log(`Simulating collar ${deviceId} every ${intervalSeconds}s. Press Ctrl+C to stop.`)
console.log('Synthetic readings are stored in Firestore for this collar’s assigned cow.')

while (!stopping) {
  activeRequest = new AbortController()
  try {
    const response = await fetch(`${baseUrl}/device/telemetry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-ID': deviceId,
        Authorization: `Bearer ${credential}`,
      },
      body: JSON.stringify(reading()),
      signal: activeRequest.signal,
    })
    const body = await response.json().catch(() => null)
    const timestamp = new Date().toLocaleTimeString()
    if (response.ok) {
      console.log(
        `[${timestamp}] HTTP ${response.status}: ${body?.status ?? 'stored'} (sequence ${sequence - 1})`,
      )
    } else {
      console.error(`[${timestamp}] HTTP ${response.status}: ${body?.error ?? 'request failed'}`)
    }
  } catch (error) {
    if (!stopping) {
      const message = error instanceof Error ? error.message : String(error)
      console.error(`Upload failed: ${message}. Retrying in ${intervalSeconds}s.`)
    }
  }
  activeRequest = undefined

  if (!stopping) {
    await new Promise((resolve) => {
      const timer = setTimeout(done, intervalSeconds * 1000)
      function done() {
        process.off('SIGINT', stopWaiting)
        resolve()
      }
      function stopWaiting() {
        clearTimeout(timer)
        done()
      }
      process.once('SIGINT', stopWaiting)
    })
  }
}

console.log('Collar simulator stopped.')
