import ts from 'typescript'
import { resolve } from 'node:path'

const configPath = resolve('tsconfig.json')
const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile)
if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, '\n'))

// Vercel applies these defaults before TypeScript resolves `extends`:
// https://github.com/vercel/vercel/blob/main/packages/node/src/typescript.ts
config.compilerOptions ??= {}
if (config.compilerOptions.module === undefined) {
  config.compilerOptions.module = 'NodeNext'
  config.compilerOptions.moduleResolution = 'NodeNext'
  config.compilerOptions.strict = false
}
const parsed = ts.parseJsonConfigFileContent(config, ts.sys, process.cwd(), undefined, configPath)
const program = ts.createProgram([resolve('api/index.ts')], {
  ...parsed.options,
  noEmit: true,
})
const diagnostics = [...parsed.errors, ...program.getSemanticDiagnostics()]
if (diagnostics.length) {
  console.error(
    ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCurrentDirectory: ts.sys.getCurrentDirectory,
      getCanonicalFileName: (name) => name,
      getNewLine: () => ts.sys.newLine,
    }),
  )
  process.exit(1)
}
console.log('Vercel function TypeScript configuration and API types: OK')
process.exit(0)
