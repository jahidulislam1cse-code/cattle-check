import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const root = readFileSync('requirements.txt', 'utf8').trim()
const cloud = readFileSync('ai/cloud/requirements.txt', 'utf8').trim()
assert.equal(root, cloud, 'Root and cloud runtime requirements must stay identical')
for (const line of root.split(/\r?\n/)) {
  assert.match(line, /^[a-zA-Z0-9_.-]+==[^\s;]+$/, `Expected a direct pinned package: ${line}`)
}
console.log('Python runtime requirements are directly parseable and synchronized.')
