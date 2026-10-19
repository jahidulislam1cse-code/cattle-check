import { spawn } from 'node:child_process'
// Node loads the selected environment file; secrets are inherited, never printed.
const child = spawn(process.env.PYTHON || 'python', ['-m', 'backend.ml.predict'], {
  stdio: 'inherit',
  env: process.env,
})
child.on('error', (error) => {
  console.error(error.message)
  process.exitCode = 1
})
child.on('exit', (code) => {
  process.exitCode = code ?? 1
})
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal))
