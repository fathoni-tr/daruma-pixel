// Builds the playground into site/, ready for any static host.
import { cpSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
rmSync('site', { recursive: true, force: true })
// demo/build is the unminified copy of the dev server.
cpSync('demo', 'site', { recursive: true, filter: (path) => !/[\\/]build$/.test(path) })
await build({ entryPoints: ['src/index.ts'], bundle: true, format: 'esm', target: 'es2022', minify: true, outdir: 'site/build', logLevel: 'info' })
