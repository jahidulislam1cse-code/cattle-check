import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join, delimiter } from 'node:path'

const env = { ...process.env }
// Honor JAVA_HOME; on Windows also find an already-installed Adoptium JDK 21+.
if (!env.JAVA_HOME && process.platform === 'win32') {
  const directory = join(env.ProgramFiles || 'C:/Program Files', 'Eclipse Adoptium')
  if (existsSync(directory)) {
    const candidates = readdirSync(directory)
      .filter((name) => /^jdk-(\d+)/.test(name) && Number(name.match(/^jdk-(\d+)/)[1]) >= 21)
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
    if (candidates[0]) env.JAVA_HOME = join(directory, candidates[0])
  }
}
if (env.JAVA_HOME) {
  const key = Object.keys(env).find((key) => key.toLowerCase() === 'path') || 'PATH'
  env[key] = `${join(env.JAVA_HOME, 'bin')}${delimiter}${env[key] || ''}`
}
// Firebase CLI's native re2 addon needs Node; Bun still installs and launches it.
const node = spawnSync(
  'node',
  [
    '-e',
    'if (process.versions.bun || Number(process.versions.node.split(".")[0]) < 22) process.exit(1)',
  ],
  { env, stdio: 'ignore' },
)
if (node.error || node.status !== 0)
  throw new Error(
    'Firebase emulators require Node 22+ and Java 21+; install Node before the Firebase CLI.',
  )
const args = [
  'x',
  '--package=firebase-tools@15.34.0',
  'firebase',
  'emulators:start',
  '--only',
  'auth,firestore',
  '--project',
  'demo-cattle-check',
  '--export-on-exit',
  '.emulator-data',
]
if (existsSync('.emulator-data/firebase-export-metadata.json'))
  args.push('--import', '.emulator-data')
const child = spawn(process.execPath, args, { stdio: 'inherit', env })
child.on('error', (error) => {
  console.error(error.message)
  process.exitCode = 1
})
child.on('exit', (code) => {
  process.exitCode = code ?? 1
})
