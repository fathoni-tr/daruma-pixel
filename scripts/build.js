// Builds the core, the SVG generator with its command, and the React wrapper, and copies the Svelte wrapper into dist/.
import { execFileSync } from 'node:child_process'
import { cpSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
rmSync('dist', { recursive: true, force: true })

const shared = { bundle: true, format: 'esm', target: 'es2022', minify: true, legalComments: 'none', outdir: 'dist', logLevel: 'info' }
// The engine ends up in one chunk that the website and the SVG generator share.
await build({ ...shared, entryPoints: ['src/index.ts', 'src/svg.ts'], platform: 'browser', splitting: true, chunkNames: 'engine-[hash]' })
// These import the files above instead of bundling a second copy.
const outside = (from, to) => ({ name: 'outside', setup: (b) => b.onResolve({ filter: from }, () => ({ path: to, external: true })) })
await build({ ...shared, entryPoints: ['src/cli.ts'], platform: 'node', banner: { js: '#!/usr/bin/env node' }, plugins: [outside(/^\.\/svg\.ts$/, './svg.js')] })
await build({ ...shared, entryPoints: { 'react/index': 'src/react/index.tsx' }, platform: 'browser', jsx: 'automatic', external: ['react', 'react/jsx-runtime'], banner: { js: "'use client';" }, plugins: [outside(/^\.\.\/index\.js$/, '../index.js')] })

execFileSync(process.execPath, [createRequire(import.meta.url).resolve('typescript/bin/tsc'), '-p', 'tsconfig.json'], { stdio: 'inherit' })
// Types of the inside are not part of the package.
for (const name of ['cli', 'director', 'look', 'scene', 'sound']) rmSync(`dist/${name}.d.ts`, { force: true })
// The Svelte wrapper ships as source; the Svelte compiler of the website builds it.
cpSync('src/svelte', 'dist/svelte', { recursive: true })
