const tabs = await (await fetch('http://127.0.0.1:9222/json')).json()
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
  if (!suffix) throw new Error('Set CATTLE_ACCOUNT_PASSWORD_SUFFIX')
  const fill = (selector, value) =>
    `(()=>{const el=document.querySelector(${JSON.stringify(selector)});const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`
  await evaluate(fill('input[type=email]', 'admin@cattlecheck.com'))
  await evaluate(fill('input[type=password]', `admin${suffix}`))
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
    `Array.from(document.querySelectorAll('.nav-item')).find(el=>el.textContent.trim()===${JSON.stringify(page)})?.click()`,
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
  "Array.from(document.querySelectorAll('.nav-item')).find(el=>el.textContent.trim()==='Team').click()",
)
await waitFor("document.querySelector('.admin-form select') !== null")
if (!(await evaluate("Boolean(document.querySelector('input[type=email]'))")))
  throw new Error('Team account form missing')
await evaluate(
  "Array.from(document.querySelectorAll('.nav-item')).find(el=>el.textContent.trim()==='Devices').click()",
)
await waitFor("document.querySelector('.admin-form select') !== null")
if (errors.length) throw new Error(`Browser exceptions: ${errors.join('; ')}`)
console.log('Admin UI navigation, forms, and browser exceptions: OK')
socket.close()
