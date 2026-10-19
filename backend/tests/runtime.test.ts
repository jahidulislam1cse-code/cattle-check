import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRuntimeApp } from '../src/runtime.ts'

const root = mkdtempSync(join(tmpdir(), 'cattle-check-static-'))
const app = createRuntimeApp(root)
beforeAll(() => {
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>Cattle Check</title>')
  writeFileSync(join(root, 'asset.js'), 'console.log("asset")')
})
afterAll(() => rmSync(root, { recursive: true, force: true }))

describe('production HTTP routing', () => {
  it('serves the dashboard on direct navigation and refresh', async () => {
    for (const path of ['/', '/monitoring', '/cattle/example']) {
      const response = await app.request(path)
      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Type')).toContain('text/html')
      expect(await response.text()).toContain('Cattle Check')
    }
  })

  it('serves assets and returns 404 for missing assets', async () => {
    const response = await app.request('/asset.js')
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('console.log')
    expect((await app.request('/missing.js')).status).toBe(404)
  })

  it('keeps health and unknown API responses separate from SPA fallback', async () => {
    expect((await app.request('/api/v1/health')).status).toBe(200)
    for (const path of ['/api', '/api/missing', '/api/v1/missing']) {
      const response = await app.request(path)
      expect(response.status).toBe(404)
      expect(response.headers.get('Content-Type')).toContain('application/json')
    }
  })

  it('preserves authentication on telemetry, evaluation, and periodic analysis', async () => {
    for (const [method, path] of [
      ['POST', '/api/v1/device/telemetry'],
      ['POST', '/api/v1/device/evaluate/test-cow'],
      ['GET', '/api/v1/analysis/periodic'],
    ]) {
      expect((await app.request(path, { method })).status).toBe(401)
    }
  })

  it('rejects oversized inference requests before forwarding', async () => {
    const response = await app.request('/api/predict', { method: 'POST', body: 'x'.repeat(8193) })
    expect(response.status).toBe(413)
  })

  it('preserves the Python method restriction', async () => {
    expect((await app.request('/api/predict')).status).toBe(405)
  })
})
