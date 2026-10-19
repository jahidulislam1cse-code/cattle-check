const tabs = await (
  await fetch(`${process.env.CATTLE_CDP_URL || 'http://127.0.0.1:9222'}/json`)
).json()
const target = tabs.find(
  (tab) => tab.type === 'page' && tab.url.includes(process.env.CATTLE_UI_URL || '5173'),
)
if (!target) throw new Error('Dashboard tab not found')
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  socket.onopen = resolve
  socket.onerror = reject
})
let id = 0
const pending = new Map()
const errors = []
socket.onmessage = (event) => {
  const data = JSON.parse(event.data)
  if (data.method === 'Runtime.exceptionThrown') errors.push(data.params.exceptionDetails.text)
  if (data.id && pending.has(data.id)) {
    const { resolve, reject } = pending.get(data.id)
    pending.delete(data.id)
    data.error ? reject(new Error(data.error.message)) : resolve(data.result)
  }
}
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const next = ++id
    const timer = setTimeout(() => {
      pending.delete(next)
      reject(new Error(`DevTools timeout: ${method}`))
    }, 10000)
    pending.set(next, {
      resolve: (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      reject: (error) => {
        clearTimeout(timer)
        reject(error)
      },
    })
    socket.send(JSON.stringify({ id: next, method, params }))
  })
const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  })
  if (result.exceptionDetails)
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text)
  return result.result.value
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function waitFor(expression, timeout = 15000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    if (await evaluate(expression)) return
    await pause(300)
  }
  throw new Error(`Timed out: ${expression}`)
}
await send('Runtime.enable')
await send('Page.enable')
if (!(await evaluate("document.querySelector('.sidebar-nav') !== null"))) {
  await waitFor("document.querySelector('.login-card') !== null")
  console.log(
    'Login rendered with',
    await evaluate("document.querySelectorAll('.login-features span').length"),
    'feature summaries',
  )
  const suffix = process.env.CATTLE_ACCOUNT_PASSWORD_SUFFIX
  const testLogin =
    process.env.FIREBASE_PROJECT_ID?.startsWith('demo-') &&
    process.env.TEST_ADMIN_EMAIL &&
    process.env.TEST_ADMIN_PASSWORD
  if (!suffix && !testLogin)
    throw new Error('Set CATTLE_ACCOUNT_PASSWORD_SUFFIX or load the isolated .env.test login')
  const fill = (selector, value) =>
    `(()=>{const el=document.querySelector(${JSON.stringify(selector)});const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`
  await evaluate(
    fill('input[type=email]', testLogin ? process.env.TEST_ADMIN_EMAIL : 'admin@cattlecheck.com'),
  )
  await evaluate(
    fill('input[type=password]', testLogin ? process.env.TEST_ADMIN_PASSWORD : `admin${suffix}`),
  )
  await evaluate("document.querySelector('.login-card button[type=submit]').click()")
}
await waitFor("document.querySelector('.sidebar-nav') !== null", 30000)
for (const page of [
  'Overview',
  'Cattle',
  'Live Monitoring',
  'Alerts',
  'Veterinary Notes',
  'Devices',
  'Team',
  'Settings',
]) {
  await evaluate(
    `Array.from(document.querySelectorAll('.nav-item')).find(el=>el.querySelector('span')?.textContent.trim()===${JSON.stringify(page)})?.click()`,
  )
  await waitFor(
    `document.querySelector('.breadcrumb strong')?.textContent === ${JSON.stringify(page)}`,
  )
  await pause(300)
  const heading = await evaluate("document.querySelector('.page-heading h1')?.textContent")
  const hasError = await evaluate("Boolean(document.querySelector('[role=alert]'))")
  if (hasError) throw new Error(`${page} showed an error`)
  console.log(`${page}: ${heading}`)
}
if (!(await evaluate("Boolean(document.querySelector('input[autocomplete=current-password]'))")))
  throw new Error('Settings password control missing')
await evaluate(
  "Array.from(document.querySelectorAll('.nav-item')).find(el=>el.querySelector('span')?.textContent.trim()==='Team').click()",
)
await waitFor("document.querySelector('.admin-form select') !== null")
if (!(await evaluate("Boolean(document.querySelector('input[type=email]'))")))
  throw new Error('Team account form missing')
await evaluate(
  "Array.from(document.querySelectorAll('.nav-item')).find(el=>el.querySelector('span')?.textContent.trim()==='Devices').click()",
)
await waitFor("document.querySelector('.admin-form select') !== null")
if (errors.length) throw new Error(`Browser exceptions: ${errors.join('; ')}`)
if (process.env.FIREBASE_PROJECT_ID?.startsWith('demo-')) {
  await evaluate(
    "Array.from(document.querySelectorAll('.nav-item')).find(el=>el.querySelector('span')?.textContent.trim()==='Live Monitoring').click()",
  )
  await waitFor(
    "document.body.textContent.includes('Hourly temperature trends') && document.body.textContent.includes('Behavior history')",
  )
  if (
    !(await evaluate(
      "document.querySelector('.connection-badge')?.textContent.includes('Test workspace')",
    ))
  )
    throw new Error('Test workspace provenance missing')
  if (!(await evaluate("document.body.textContent.includes('Generated synthetic scenarios')")))
    throw new Error('Data source provenance missing')
  if (await evaluate('document.documentElement.scrollWidth > window.innerWidth'))
    throw new Error('Dashboard overflows desktop viewport')
  const { writeFileSync, mkdirSync } = await import('node:fs')
  mkdirSync('.test-browser', { recursive: true })
  const screenshot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
  })
  writeFileSync('.test-browser/monitoring.png', Buffer.from(screenshot.data, 'base64'))
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  })
  await pause(500)
  if (await evaluate('document.documentElement.scrollWidth > window.innerWidth'))
    throw new Error('Dashboard overflows mobile viewport')
  await send('Emulation.clearDeviceMetricsOverride')
  console.log('Stored cloud predictions, hourly charts, source details and responsive viewport: OK')
}
console.log('Admin UI navigation, forms, and browser exceptions: OK')
socket.close()
