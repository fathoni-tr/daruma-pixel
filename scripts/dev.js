// Serves the playground on http://localhost:5178/demo/ and rebuilds the core on every change.
import { fileURLToPath } from 'node:url'
import { context } from 'esbuild'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const ctx = await context({ entryPoints: ['src/index.ts', 'src/svg.ts'], bundle: true, format: 'esm', target: 'es2022', splitting: true, outdir: 'demo/build', logLevel: 'info' })
await ctx.watch()
const { port } = await ctx.serve({ servedir: '.', port: Number(process.env.PORT) || 5178 })
console.log(`http://localhost:${port}/demo/`)
