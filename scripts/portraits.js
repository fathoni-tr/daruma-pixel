// Draws the mini darumas of the playground into demo/portraits.js. Run it again after a change here or to the skins.
import { writeFileSync } from 'node:fs'
import { SKINS, sprite } from '../src/engine.js'
import { PAL } from '../src/sprite.js'

const BODY = [
  '....ooooooo....', '..ooRRRRRRRoo..', '.oRRRRRRRRRRRo.', '.oRWWWWWWWWWRo.', 'oRWKKKWWWKKKWRo', 'oRWOKKKWKKKOWRo', 'oRWOPWOWOWPOWRo', 'oRWOWWOWOWWOWRo',
  'oRWWOOWGWOOWWro', 'oRRWWWWWWWWWRro', 'oRRRWCCCCCWRrro', 'oRRYRRRRRRRYrro', '.oRYRRYRYRRYro.', '..oRYRRRRRYro..', '...ooooooooo...',
]
const KID = ['.oooo.', 'oRRRRo', 'oWPPWo', 'oWWWWo', 'oRRRro', '.oooo.']
// Room around the body for what it wears.
const LEFT = 4, TOP = 7, WIDE = 23, TALL = 22
const EXTRA = { a: '#f08a1d', b: '#ffc06a', g: '#45b873' }

/** What each costume adds, drawn over the body with (0, 0) in its corner. */
const WEAR = {
  astro: (put) => {
    for (let y = -6; y < 12; y++) for (let x = -4; x < 19; x++) if (Math.abs(Math.hypot(x - 7, y - 4.5) - 9.4) < 0.55 && y < 9) put(x, y, 'H')
    put(3, -2, 'W'); put(2, -1, 'W')
    for (const x of [-3, -2, 16, 17]) for (const y of [4, 5, 6]) put(x, y, y === 5 ? 'N' : 'X')
    for (let x = 1; x < 14; x++) put(x, 11, x % 2 ? 'q' : 'X')
  },
  blue: (put) => {
    for (let y = 5; y < 9; y++) for (const from of [2, 8]) for (let x = from; x < from + 5; x++) put(x, y, 'P')
    for (let x = 0; x < 15; x++) put(x, 5, 'P')
    for (const from of [3, 9]) { put(from + 1, 6, 'W'); put(from, 7, 'W') }
  },
  green: (put) => {
    for (let y = -3; y < 1; y++) put(7, y, 'O')
    for (let x = 4; x < 11; x++) put(x, -6, x === 7 ? 'O' : 'W')
    for (let x = 1; x < 14; x++) put(x, -5, x % 3 === 1 ? 'O' : 'W')
    for (let x = -2; x < 17; x++) put(x, -4, 'O')
    put(7, -7, 'O')
  },
  ghost: (put) => {
    for (let y = -4; y < 2; y++) for (let x = 7 - Math.ceil((y + 4) / 1.6); x <= 7 + Math.ceil((y + 4) / 1.6); x++) put(x, y, y === 1 || Math.abs(x - 7) === Math.ceil((y + 4) / 1.6) ? 'o' : 'X')
  },
  pink: (put) => {
    for (const [side, from] of [[1, 1], [-1, 13]]) ['o...', 'oo..', 'oRo.', 'oWRo', 'oWRR'].forEach((row, j) => [...row].forEach((c, i) => c !== '.' && put(from + side * i, j - 3, c)))
  },
  ninja: (put) => {
    for (let x = 1; x < 14; x++) put(x, 3, 'N')
    for (const [x, y] of [[0, 3], [-1, 3], [-2, 4], [-3, 4], [-1, 5], [-2, 6]]) put(x, y, 'N')
    for (let y = 8; y < 12; y++) for (let x = 2; x < 13; x++) put(x, y, y === 8 ? 'q' : 'M')
    for (let i = 0; i < 4; i++) { put(12 + i, 0 - i, i % 2 ? 'q' : 'w'); put(13 + i, 0 - i, i % 2 ? 'q' : 'w') }
    put(11, 0, 'O'); put(12, 1, 'O'); put(13, 1, 'O')
  },
  purple: (put) => {
    for (let x = 1; x < 14; x++) put(x, 2, 'L')
    for (const [x, y] of [[0, 2], [-1, 2], [-2, 1], [-3, 1], [-1, 4], [-2, 4], [-3, 5], [0, 3]]) put(x, y, 'L')
  },
  orange: (put) => {
    for (const from of [-4, 13]) KID.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && put(from + i, 9 + j, c)))
  },
  mikan: (put) => {
    ['...g...', '.aabaa.', 'aabaaaa', '.aaaaa.'].forEach((row, j) => [...row].forEach((c, i) => c !== '.' && put(4 + i, j - 4, c)))
  },
}

function mini(colors, wear, whole) {
  const rows = Array.from({ length: TALL }, (_, y) => Array.from({ length: WIDE }, (_, x) => BODY[y - TOP]?.[x - LEFT] ?? '.'))
  WEAR[wear]?.((x, y, c) => { if (rows[y + TOP]?.[x + LEFT]) rows[y + TOP][x + LEFT] = c })
  const [x, y, w, h] = whole ? [0, 0, WIDE, TALL] : [LEFT, TOP, 15, 15]
  return `<svg viewBox="${x} ${y} ${w} ${h}" style="--w:${w};--h:${h}" shape-rendering="crispEdges" aria-hidden="true">${sprite(rows.map((row) => row.join('')), { ...PAL, ...EXTRA, ...colors })}</svg>`
}
const skins = ['red', 'blue', 'pink', 'purple', 'green', 'gold', 'black', 'white', 'orange']
const costumes = { none: 'red', astro: 'astro', blue: 'blue', green: 'green', ghost: 'spirit', pink: 'pink', ninja: 'black', purple: 'purple', gold: 'gold', orange: 'orange', mikan: 'red' }
const all = {
  skins: Object.fromEntries(skins.map((skin) => [skin, mini(SKINS[skin])])),
  costumes: Object.fromEntries(Object.entries(costumes).map(([name, skin]) => [name, mini(SKINS[skin], name, true)])),
}
writeFileSync(new URL('../demo/portraits.js', import.meta.url), `// Written by scripts/portraits.js.\nexport default ${JSON.stringify(all, null, 1)}\n`)
