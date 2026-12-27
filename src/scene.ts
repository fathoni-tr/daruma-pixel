// Everything around the daruma: road, Christmas trees and snow. Each layer is a tile that repeats and moves by whole pixels,
// so the browser can move it with a transform and the SVG file with a CSS animation.
import { ROAD, type Decor } from './look.ts'

/** Moves `by` pixels every `every` frames, and starts over after `size`. Down when it is on the y axis, left on the x axis. */
export interface Drift { axis: 'x' | 'y'; size: number; by: number; every: number }
export interface Layer { name: string; front: boolean; body: string; width: number; height: number; drifts: Drift[]; opacity: number }

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const list = <T>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i))

/** Dots on the lattice of the road, one cell is two pixels. Sizes: 1 small, 2 large, 3 a light. */
const dotted = (cells: [x: number, y: number, size: number][]) => {
  const paths = ['', '', '']
  for (const [x, y, size] of cells) paths[size - 1] += `M${x * 2 + 1} ${y * 2 + 1}h.01`
  return `<g fill="none" stroke="var(--dot)" stroke-linecap="round">${paths.map((d, i) => (d ? `<path stroke-width="${[0.6, 1.12, 1.8][i]}" d="${d}"/>` : '')).join('')}</g>`
}

/** A fir of `tiers` steps with a star and lights, as dots. The left side catches the light. (0, 0) is the foot of its trunk. */
function fir(tiers: number, seed: number) {
  const rand = rng(seed), tier = 6, tall = tiers * tier + 2, cells: [number, number, number][] = []
  const lights: [number, number][] = []
  for (let t = 0; t < tiers; t++) for (let y = 0; y < tier; y++) {
    const reach = Math.round(t * 1.5 + y * 0.9), row = t * tier + y - tall
    for (let x = -reach; x <= reach; x++) {
      const inside = Math.abs(x) < reach && y < tier - 1
      if (inside && y > 1 && rand() < 0.16 && lights.every(([a, b]) => Math.hypot(a - x, b - row) > 3)) {
        lights.push([x, row])
        cells.push([x, row, 3])
      } else cells.push([x, row, inside ? 1 : x <= 0 || y === tier - 1 ? 2 : 1])
    }
  }
  for (const x of [-1, 0, 1]) cells.push([x, -2, 1], [x, -1, 1])
  // The star.
  cells.push([0, -tall - 1, 3], [-1, -tall - 1, 2], [1, -tall - 1, 2], [0, -tall - 2, 2])
  return cells
}

/** Repeats a tile often enough that the scene stays full while it moves by up to one tile. */
function cover(id: string, tile: string, width: number, height: number, size: [number, number]) {
  const nx = Math.ceil(width / size[0]) + 1, ny = size[1] ? Math.ceil(height / size[1]) + 1 : 1
  return `<g id="${id}">${tile}</g>` + list(nx * ny - 1, (i) => `<use href="#${id}" x="${((i + 1) % nx) * size[0]}" y="${Math.floor((i + 1) / nx) * size[1]}"/>`).join('')
}

/** `ground` is the row the daruma stands on. The colour comes from --dot. */
export function layers({ width, height, ground, road, decor, prefix }: { width: number; height: number; ground: number; road: boolean; decor: Decor; prefix: string }): Layer[] {
  const out: Layer[] = []
  const add = (name: string, tile: string, size: [number, number], drifts: Drift[], front = false, opacity = 1) =>
    out.push({ name, front, opacity, drifts, width: width + size[0], height: height + size[1], body: cover(prefix + name, tile, width, height, size) })

  if (decor.trees) {
    // The far ones are smaller, paler and slower. All move by whole cells.
    const forest = (name: string, size: number, trees: [tiers: number, x: number, seed: number][], every: number, opacity: number) =>
      add(name, trees.map(([tiers, x, seed]) => `<g transform="translate(${x} ${ground})">${dotted(fir(tiers, seed))}</g>`).join(''), [size, 0], [{ axis: 'x', size, by: 2, every }], false, opacity)
    forest('far', 260, [[2, 30, 3], [2, 112, 8], [3, 196, 5]], 14, 0.45)
    forest('near', 340, [[4, 50, 21], [3, 230, 34]], 6, 0.9)
  }

  if (road) {
    // The road moves one cell of two pixels every two frames, exactly as the moves of the daruma expect.
    const cells = 100, rand = rng(5), dots: [number, number, number][] = []
    const gaps = list(8, (i) => Math.floor(((i + rand() * 0.8) * cells) / 8))
    const puddles = list(5, (i) => [Math.floor(((i + rand() * 0.8) * cells) / 5), 2 + (i % 2), 7 + Math.floor(rand() * 8)])
    for (let y = 0; y < ROAD / 2; y++) for (let x = 0; x < cells; x++) {
      // Gaps in the top row show the speed; an unbroken row would look still.
      const large = y === 0 ? !gaps.some((a) => x >= a && x < a + 3) : puddles.some(([a, b, n]) => y === b && x >= a && x < a + n) || rand() < 0.02
      dots.push([x, y, large ? 2 : 1])
    }
    add('road', `<g transform="translate(0 ${ground})">${dotted(dots)}</g>`, [cells * 2, 0], [{ axis: 'x', size: cells * 2, by: 2, every: 2 }])
  }

  if (decor.snow) {
    // Three sheets of dots. The nearest falls fastest, has the largest flakes, and passes in front of the daruma.
    for (const [name, wide, amount, fall, drift] of [['snow3', 0.7, 16, 3, 7], ['snow2', 1.12, 13, 2, 5], ['snow1', 2, 7, 1, 3]] as const) {
      const rand = rng(name.charCodeAt(4)), w = 160, h = 120
      const flakes = list(Math.max(1, Math.round(amount * decor.snow)), () => `M${1 + Math.floor(rand() * (w - 2))} ${1 + Math.floor(rand() * (h - 2))}h.01`).join('')
      add(name, `<path fill="none" stroke="var(--dot)" stroke-linecap="round" stroke-width="${wide}" d="${flakes}"/>`, [w, h], [{ axis: 'y', size: h, by: 1, every: fall }, { axis: 'x', size: w, by: 1, every: drift }], name === 'snow1')
    }
  }
  return out
}

/** Where a layer is at a frame, in sprite pixels. */
export function offset({ drifts }: Layer, frame: number): [number, number] {
  const at = [0, 0]
  for (const { axis, size, by, every } of drifts) {
    const moved = (Math.floor(frame / every) * by) % size
    if (axis === 'x') at[0] = -moved
    else at[1] = moved - size
  }
  return at as [number, number]
}
