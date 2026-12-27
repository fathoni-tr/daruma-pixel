// @ts-nocheck
// Every pose, costume and move, as frames of 30 ms. A frame is drawn as SVG the moment it is needed.
import { costumes } from './director.ts'
import { N, PAL, daruma, lit, range } from './sprite.js'

// Dust and other effects take their colours from the page.
const C = { dot: 'var(--dot)', paper: 'var(--text)' }

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Solid pixel sprite. rows: strings, pal: char -> hex. Each colour becomes one traced outline.
export function sprite(rows, pal) {
  const at = (x, y) => rows[y]?.[x]
  const edges = {}
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x]
      if (!pal[c]) continue
      const e = (edges[c] ??= new Map())
      const add = (a, b, p, q) => {
        const k = a + ',' + b
        if (!e.has(k)) e.set(k, [])
        e.get(k).push([p, q])
      }
      if (at(x, y - 1) !== c) add(x, y, x + 1, y)
      if (at(x + 1, y) !== c) add(x + 1, y, x + 1, y + 1)
      if (at(x, y + 1) !== c) add(x + 1, y + 1, x, y + 1)
      if (at(x - 1, y) !== c) add(x, y + 1, x, y)
    }
  })
  return Object.entries(edges).map(([c, e]) => {
    let path = ''
    for (const [start, ends] of e)
      while (ends.length) {
        let [x, y] = start.split(',').map(Number), axis = '', len = 0
        path += `M${x} ${y}`
        for (let next = ends.pop(); next; next = e.get(x + ',' + y)?.pop()) {
          const a = next[0] === x ? 'v' : 'h', n = next[0] - x + next[1] - y
          if (a === axis) len += n
          else {
            if (axis) path += axis + len
            axis = a
            len = n
          }
          ;[x, y] = next
        }
        path += axis + len + 'z'
      }
    return `<path fill="${pal[c]}" d="${path}"/>`
  }).join('')
}

const RAD = Math.PI / 180
const mod = (n, m) => ((n % m) + m) % m

const SPRITE = Object.fromEntries(Object.keys(PAL).map((k) => [k, `var(--${k})`]))
const solid = (c) => Object.fromEntries(Object.keys(PAL).map((k) => [k, c]))
export const SKINS = {
  blue: { R: '#2f9be6', r: '#1f71b0', o: '#124a78' },
  pink: { R: '#ee66a6', r: '#bd3f7c', o: '#7f2350' },
  purple: { R: '#9a62e0', r: '#7040ae', o: '#46237a' },
  green: { R: '#45b873', r: '#2c864f', o: '#185230' },
  gold: { R: '#f6c62f', r: '#d29a14', o: '#8a5a08', Y: '#ca1a1d' },
  // The pale edge keeps black apart from the background.
  black: { R: '#2a2a33', r: '#1f1f26', o: '#77778a', Y: '#55555f' },
  orange: { R: '#f0801f', r: '#c05f12', o: '#7d3a08', Y: '#ffcf7a' },
  // A lilac white with red seams for the space suit, and a blue white for the ghost.
  astro: { R: '#eceaf0', r: '#b9b5cc', o: '#6a6794', Y: '#ca1a1d' },
  spirit: { R: '#e0f0fb', r: '#c6e0f2', A: '#a4d0ee', B: '#7dbbe4', o: '#4f8fbd', Y: '#8fc3e4',
    // The face too, so nothing black or orange is left on it.
    W: '#f4faff', K: '#3b7cab', O: '#93c9ea', P: '#1f5580', C: '#3b7cab', G: '#b4d8ee' },
  white: { R: '#f2eee6', r: '#d2ccc0', o: '#857d70' },
  flash: solid('#e6f6ff'),
  ghost1: solid('#6b4399'), ghost2: solid('#462d66'), ghost3: solid('#2c2040'),
}

/**
 * Builds all moves. `sky` is how far above the road counts as out of sight, in sprite pixels.
 * `prefix` starts the ids of the drawings, so several darumas can share a page.
 */
export function createEngine({ sky: SKY = 380, prefix = 'd' } = {}) {
  // Other faces, all made from the front view.
  const paint = (rows, fn) => rows.map((r, y) => [...r].map((c, x) => fn(c, x, y) ?? c).join(''))
  const inEye = (x, y) => y > 10 && y < 16 && ((x > 7 && x < 14) || (x > 21 && x < 28))
  const lookLeft = (rows) => paint(rows, (c, x, y) => (y < 12 || y > 14 || x < 8 || x > 13 ? c : x < 11 ? 'P' : 'W'))
  const blink = (rows) => paint(rows, (c, x, y) => (inEye(x, y) && 'WP'.includes(c) ? (y === 13 ? 'K' : 'O') : c))

  const mirror = (x) => Math.min(x, 35 - x)
  const dizzy = (rows) => paint(rows, (c, x, y) => {
    const i = mirror(x) - 8, j = y - 11
    return i < 0 || i > 5 || j < 0 || j > 4 || !'WP'.includes(c) ? c : i === j || i + j === 4 ? 'P' : 'W'
  })
  const wide = (rows) => paint(rows, (c, x, y) => {
    if (x > 15 && x < 20 && y > 17 && y < 22) return 'C'
    return inEye(x, y) && 'WP'.includes(c) ? (y > 11 && y < 14 && mirror(x) > 9 && mirror(x) < 12 ? 'P' : 'W') : c
  })
  const glow = (rows) => paint(rows, (c, x, y) => (inEye(x, y) && 'WP'.includes(c) ? 'L' : c))
  // Draws a line around the face, for bodies that are as light as the face itself.
  const LINED = ['astro', 'spirit']
  const lined = (rows) => paint(rows, (c, x, y) => ('RrY'.includes(c) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => /[WKPOCGL]/.test(rows[y + j]?.[x + i] ?? '')) ? 'o' : c))
  // The ghost turns blue towards its foot. The bands meet in a checkered row.
  const misty = (x, y) => {
    const d = y + (x + y) % 2 * 2
    return d > 31 ? 'B' : d > 25 ? 'A' : lit(x, y)
  }
  // Drawn instead of the face when it spins too fast to follow.
  const smear = range(N, (y) => range(N, (x) => {
    const r = Math.hypot(x - 17.5, y - 17.5), a = mod(Math.atan2(y - 17.5, x - 17.5) / RAD, 360)
    if (r > 17.6) return '.'
    if (r > 16.4) return 'o'
    if (Math.abs(r - 12) < 1.4 && a < 150) return 'W'
    if (Math.abs(r - 12) < 1 && a > 190 && a < 310) return 'Y'
    if (Math.abs(r - 6) < 1 && a > 90 && a < 260) return 'W'
    return 'R'
  }).join(''))

  // A Santa hat that leans to one side, seen from the front, from the back, and on top of the space helmet.
  function santa() {
    const hat = (dir, up) => {
      const at = (x, y) => {
        y += up
        if (dir < 0) x = 35 - x
        if (Math.hypot(x - 32, y + 5) < 3.6) return x + y > 28 ? 'v' : 'V'
        // Rounded ends, and a wavy lower edge like fur.
        if (y > -3 && y < 3 + (x % 4 < 2 ? 1 : 0) && Math.abs(x - 17.5) < (y === -2 || y > 1 ? 12.5 : 13.5)) return y > 1 ? 'v' : 'V'
        const t = (-3 - y) / 11, middle = 17.5 + 5 * t * t, wide = 11.5 * (1 - t) ** 0.75 + 1.5
        if (t >= 0 && t <= 1 && Math.abs(x - middle) < wide) return x - middle > wide * 0.35 ? 'u' : 'U'
        // The tip hangs over to the side.
        const s = (x - 21) / 11
        return s >= 0 && s <= 1 && Math.abs(y + 13.5 - 6 * s * s) < 2.4 - s * 0.6 ? 'u' : null
      }
      return range(BIG, (j) => range(BIG, (i) => {
        const x = i - 18, y = j - 18, c = at(x, y)
        if (c) return c
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => at(x + a, y + b) ?? '.').join('')
        // The fur has an edge too, or it would vanish on a white page.
        return /[Uu]/.test(near) ? 'e' : /[Vv]/.test(near) ? 'k' : '.'
      }).join(''))
    }
    return { santa: hat(1, 0), santaBack: hat(-1, 0), santaHigh: hat(1, 6) }
  }
  const FELT = { U: '#d8232a', u: '#a81319', e: '#5e080c', V: '#ffffff', v: '#cfdbe6', k: '#7d8fa1' }

  // Things to wear, on a canvas of their own that is centred on the body, which starts at (18, 18).
  const BIG = 72
  const wearable = (fn) => range(BIG, (y) => range(BIG, (x) => fn(mirror(x - 18), y - 18, x - 18) ?? '.').join(''))
  const headband = (c, edge) => wearable((m, y) => (y < 2 || y > 4 || m < (y < 3 ? 8 : y < 4 ? 6 : 5) ? null : y === 4 ? edge : c))
  const WEAR = {
    glasses: wearable((m, y, x) => {
      const lens = (n) => m >= 5 - n && m <= 15 + n && y >= 10 - n && y <= 17 + n && !((m < 6 || m > 14) && (y < 10 || y > 16)) && !(y > 16 && (m < 7 || m > 13))
      if (lens(0)) {
        const g = (x > 17 ? x - 20 : x - 5) + y - 10
        return y > 10 && y < 16 && (g === 6 || g === 7 || g === 9) ? 'W' : 'P'
      }
      if ((y === 12 || y === 13) && m > 0) return 'P'
      // A white rim keeps the black lenses apart from the black brows.
      return lens(1) ? 'W' : null
    }),
    // A clear glass dome on a white collar, with a small ear piece and a short antenna on each side.
    helmet: wearable((m, y, x) => {
      const r = Math.hypot(x - 17.5, y - 13.5), a = Math.atan2(y - 13.5, x - 17.5) / RAD
      if (m < -2 && m > -6 && y > 9 && y < 18) return y === 10 || y === 17 ? 'q' : y > 12 && y < 15 ? 'N' : 'X'
      if (m === -4 && y > 2 && y < 10) return 'q'
      if (m < -2 && m > -6 && y > -1 && y < 3) return 'C'
      if (y > 22 && y < 27) return m < 0 ? null : y === 23 || y === 26 || m === 0 ? 'q' : 'X'
      if (y > 22) return null
      if (r > 19.4 && r < 20.9) return a > -160 && a < -110 ? 'W' : 'H'
      return r > 16.6 && r < 17.9 && a > -152 && a < -128 ? 'W' : null
    }),
    lamp: wearable((m, y) => (m < -2 && m > -6 && y > -1 && y < 3 ? 'N' : null)),
    // The white triangle that ghosts wear on their forehead.
    cloth: wearable((m, y) => {
      const d = 17.5 - m, w = (y + 7) * 0.75
      if (y >= -6 && y < 6 && d < w) return d > w - 1.6 || y > 4 ? 'o' : 'W'
      return y > 0 && y < 5 && m > (y < 3 ? 6 : 4) ? (y % 3 === 1 ? 'o' : 'W') : null
    }),
    // Behind the body, so only the tips show.
    ears: wearable((m, y) => {
      const w = (y + 8) * 0.55, d = m - 7
      if (y < -8 || y > 9 || d < -w * 0.7 || d > w) return null
      return d < -w * 0.7 + 1.3 || d > w - 1.3 || y < -6 ? 'o' : y > -4 && d > -w * 0.7 + 2.5 && d < w - 2.5 ? 'W' : 'R'
    }),
    // With a hat on, only the tips show, and they poke through it.
    tips: wearable((m, y) => {
      const w = (y + 13) * 0.55, d = m - 6
      if (y < -13 || y > -3 || d < -w * 0.7 || d > w) return null
      return d < -w * 0.7 + 1.3 || d > w - 1.3 || y < -11 ? 'o' : y > -9 && d > -w * 0.7 + 2.5 && d < w - 2.5 ? 'W' : 'R'
    }),
    band: headband('L', 'O'),
    sash: headband('N', 'C'),
    // Hides everything below the eyes.
    mask: wearable((m, y) => (y < (m > 13 ? 14 : 16) || y > 22 || m < (y > 20 ? 2 : 1) ? null : y === 19 && m > 5 ? 'r' : 'M')),
    // Only the grip and guard show above the shoulder.
    katana: wearable((m, y, x) => {
      const along = x - 25 - (y + 2) * -0.8, d = Math.abs(along)
      if (y < -13 || y > 8) return null
      if (y > -5 && y < -2) return d < 5 ? 'O' : null
      return d < 2 ? (y < -4 ? (mod(y, 3) ? 'w' : 'M') : 'M') : null
    }),
    ...santa(),
    open: wearable((m, y) => {
      const top = -15 + ((17.5 - m) / 22) ** 2 * 9
      if (m > 16 && y >= -17 && y < 2) return y < -14 ? 'O' : y > -7 ? 'O' : (y - top) % 5 < 1 ? 'O' : 'W'
      if (m < -4 || y < top || y > -6) return null
      return y > -7.5 || Math.abs(m - 10) < 1 || Math.abs(m - 2) < 1 ? 'O' : y > top + 4 ? 'w' : 'W'
    }),
    closed: wearable((m, y) => {
      const d = 17.5 - m
      if (y < -17 || y > 1) return null
      if (d < 1) return 'O'
      return y > -15 && y < -2 && d < 1 + (y + 15) * 0.25 ? (y === -3 ? 'O' : d < 2 ? 'W' : 'w') : null
    }),
  }
  const BEHIND = ['ears', 'open', 'closed', 'katana']
  const OUTFIT = { ninja: ['katana', 'sash', 'mask'], astro: ['helmet', 'lamp'] }

  // Turns the body around its upright axis. At 180 degrees only the red back and its gold folds show.
  function facing(rows, yaw) {
    if (!yaw) return rows
    return rows.map((row, y) => {
      const l = row.search(/[^.]/), w = 17.5 - l
      return [...row].map((c, x) => {
        const dx = x - 17.5
        if (c === '.' || Math.abs(dx) > w - 1.2 || y < 1 || y > 34) return c
        const a = Math.asin(dx / w) - yaw * RAD, front = Math.cos(a) > 0
        const red = lit(x, y)
        // Never sample the dark outline, or it would smear across the body.
        const from = w * Math.sin(a) * (front ? 1 : -1)
        if (Math.abs(from) > w - 2.5) return red
        const src = row[Math.round(17.5 + from)]
        return !src || 'Rr.'.includes(src) || (!front && y < 24) ? red : src
      }).join('')
    })
  }

  // Turns the sprite and redraws it on its own pixel grid, so edges stay square.
  const S = 52
  function turned(rows, deg, squash, size = S, scale = 1, shade = lit) {
    const half = rows.length / 2, body = size === S, pad = (S - N) / 2
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD)
    const at = (x, y) => {
      const X = x - size / 2, Y = y - size / 2
      // Squash: shorter by that many pixels, and half as much wider.
      const u = (c * X + s * Y) / (1 + squash / N / 2) / scale, v = (c * Y - s * X) / (1 - squash / N) / scale
      return rows[Math.floor(v + half)]?.[Math.floor(u + half)] ?? '.'
    }
    const out = range(size, (y) => range(size, (x) => {
      // The colour that covers most of this pixel. In a draw, the one that was met first.
      const met = []
      for (const i of [0.17, 0.5, 0.83]) for (const j of [0.17, 0.5, 0.83]) {
        const c = at(x + i, y + j)
        met.push(body && c === 'r' ? 'R' : c)
      }
      let top = met[0], most = 0
      if (met.some((k) => k !== top)) for (const k of new Set(met)) {
        const n = met.filter((m) => m === k).length
        if (n > most) [top, most] = [k, n]
      }
      // Shaded after turning, so the shadow stays on the side away from the light.
      return body && top === 'R' ? shade(x - pad, y - pad) : top
    }).join(''))
    // Rows of empty space below the lowest pixel: the sprite is dropped by this much to touch the ground.
    let gap = 0
    while (gap < size && !/[^.]/.test(out[size - 1 - gap])) gap++
    // When it shrinks it stays centred, because that only happens in the air.
    return { out, gap: scale < 1 ? pad : gap }
  }

  // Everything is tied to the road, which moves one cell (two sprite pixels) every STEP seconds.
  // While the daruma touches the ground it is carried back with the road, never sliding on it;
  // in the air it makes up that distance. Every move starts with a landing at x = 3 and ends in
  // the air just before the next one, so moves can follow each other in any order.
  const STEP = 0.06
  // [lean, squash, face, distance moved forward over the road]
  const LANDING = [[-6, 3], [-4, 5], [0, 5], [4, 3], [8, 1], [10, 0]]
  const times = (n, pose) => Array(n).fill(pose)

  function hop({ ground = LANDING, air = 18, height = 15, spin = 0, from = 3, to = 3, yaw = [0, 0] } = {}) {
    const x = (i) => from - 2 * Math.floor(i / 2) + Math.round(ground[i][3] ?? 0)
    const turning = yaw[0] !== yaw[1]
    return [
      ...ground.map(([deg, squash, face = ''], i) => ({ deg, squash, face, yaw: yaw[0], x: x(i), lift: 0, age: i, at: from })),
      ...range(air, (i) => {
        const t = (i + 1) / (air + 1), x0 = x(ground.length - 1)
        return {
          // Turns use 24 degree steps to keep the number of drawn poses small.
          deg: spin ? Math.round((10 + (spin - 16) * t) / 24) * 24 : turning ? 0 : Math.round((10 - 16 * t) / 2) * 2,
          squash: 0, face: '', yaw: Math.round((yaw[0] + (yaw[1] - yaw[0]) * t) / 30) * 30,
          x: Math.round(x0 + (to - x0) * t), lift: 4 * height * t * (1 - t), age: ground.length + i, at: from,
        }
      }),
    ]
  }

  // Lengths must be multiples of SLOT frames.
  const SLOT = 12
  const PAUSE = [
    [-6, 3], [-4, 5], [0, 3], [0, 0], ...times(5, [0, 0]), ...times(2, [0, 0, 'blink']), ...times(8, [0, 0, 'left']),
    ...times(2, [0, 0]), [0, 3], [0, 5], [0, 5], [4, 5], [4, 3], [8, 1], [10, 0],
  ]
  // One full forward turn along the road. GIRTH is the distance the body covers in that turn, in
  // sprite pixels, so it rolls over the ground instead of spinning on the spot.
  // Each of the 30 poses lasts two frames and changes together with the road.
  const GIRTH = 113, ROLLING = 60
  const ROLL = [
    [-6, 3], [-4, 5], [0, 5], [0, 3], ...times(10, [0, 0]), ...times(3, [0, 0, 'blink']), ...times(11, [0, 0]), [0, 3], [0, 5], [0, 5], [4, 5], [8, 3], [10, 0],
    ...range(ROLLING, (i) => Math.floor(i / 2) + 1).map((n) => [n * 12, 0, '', (GIRTH * n) / 30]),
    ...[...times(2, [12, 0]), ...times(3, [0, 0]), ...times(2, [0, 5]), [4, 5], [8, 1], [10, 0]].map(([d, s]) => [d, s, '', GIRTH]),
  ]
  const chase = hop({ from: -8 })
  const HOP = hop()
  const EXTRAS = {
    frontflip: hop({ air: 30, height: 25, spin: 360 }),
    // Shows its back for one hop, then turns to the front again.
    turn: [...hop({ yaw: [0, 180] }), ...hop({ yaw: [180, 360] })],
    highjump: hop({ air: 30, height: 30 }),
    // Stops, drifts back with the road, looks around, then catches up.
    pause: [...hop({ ground: PAUSE, air: 20, height: 18, to: -8 }), ...chase],
    // Drifts back, rolls forward along the road, then hops back into place.
    roll: hop({ ground: ROLL, air: 16, height: 14 }),
  }

  // ---------------------------------------------------------------- rare moves

  /** An effect that is only drawn once a frame shows it, because it is large. */
  const later = (key, make) => ({ key, make })
  // Effects are plain pixels in the sprite canvas. Cells are [x, y, width, height].
  const bits = (cells, fill = C.paper) =>
    `<path fill="${fill}" d="${cells.map(([x, y, w = 1, h = 1]) => `M${Math.round(x)} ${Math.round(y)}h${w}v${h}h-${w}z`).join('')}"/>`
  const star = (x, y, r = 2) => [[x - r, y, 2 * r + 1, 1], [x, y - r, 1, 2 * r + 1], ...(r > 2 ? [[x - 1, y - 1, 3, 3]] : [])]
  // Stops short of the words, which end at x = -20.
  const wind = (x, i, lift = 0) => bits(range(5, (k) => {
    const from = x - 8 - ((i * 5 + k * 11) % 24), left = Math.max(-20, Math.round(from))
    return [left, 20 + k * 7 - lift, Math.round(from + 10 + (k % 3) * 5) - left, 1]
  }).filter(([, , w]) => w > 0))
  // Streaks that circle the body and hug its round outline; the far side is hidden. Repeats every 9 frames.
  const gust = (i) => bits(range(12, (k) => {
    // Narrow and thin at the head and the foot, wide and two pixels thick at the belly.
    const y = 15 + k * 3.1, r = 27 * Math.sqrt(1 - ((y - 32.5) / 18.5) ** 2), near = ((i / 9) * Math.PI + k * 1.9) % Math.PI
    const w = Math.round(3 + r * 0.45 * Math.sin(near))
    return [26 - r * Math.cos(near) - w / 2, y + 2 * Math.sin(near), w, k > 2 && k < 9 ? 2 : 1]
  }))
  // Dust thrown backwards from the point (x, 52) for as long as it lasts; i is the frame.
  const spray = (x, i, power = 1) => bits(range(16, (k) => {
    const age = (i + k) % 8, v = 1 + ((k * 7) % 5) / 3
    return [x - age * v * 1.6, 50 - power * (age * (0.5 + ((k * 3) % 4) / 3) - 0.09 * age * age), age < 5 ? 2 : 1, age < 5 ? 2 : 1]
  }).filter(([, y]) => y < 51))

  const withFx = (frames, fn) => frames.map((f, i) => ({ ...f, ...fn(i, f) }))
  const hold = (n, fn) => range(n, (i) => ({ deg: 0, squash: 0, face: '', yaw: 0, x: 3, lift: 0, age: 99, at: 3, ...fn(i) }))
  // the same move with a sound on one of its frames. The sounds are in cues.ts.
  const heard = (frames, at, cue) => frames.map((f, i) => (i === at ? { ...f, cue } : f))
  const looks = (frames, skin, wear) => frames.map((f) => ({ ...f, skin, wear }))

  const RARE = {
    // Hops ahead, freezes on landing, and stares while the road carries it back.
    // Nothing may drift past x = -36, or it would cover the words.
    skid: [
      ...hop({ air: 30, height: 18, to: 22 }),
      ...withFx(hop({ from: 22, ground: [[-6, 3], [0, 5], ...range(44, (i) => [0, 0, i > 25 && i < 29 ? 'blink' : 'wide']), [0, 5], [10, 0]], air: 24, height: 18 }),
        (i, f) => (i > 1 && i < 46 ? { stamp: [bits([[25, 0, 3, 8], [25, 10, 3, 3]]), f.x, i < 4 ? 3 : i < 6 ? 1 : 0] } : {})),
    ],
    // Spins around its upright axis, wrapped in streaks of wind.
    tornado: withFx(hop({ air: 54, height: 13, yaw: [0, 1440] }), (i, f) => {
      if (i < 4) return {}
      const x = f.x + (i < 6 ? 0 : Math.round(14 * Math.sin(((i - 5) / 55) * Math.PI)))
      return { x, stamp: [gust(i % 9), x, -Math.round(f.lift)] }
    }),
    // Winds up on the spot, shoots out of the frame, then stands on the road until it is carried back to its place.
    spindash: [
      ...hop().slice(0, 4),
      ...hold(24, (i) => ({ x: 0, ...(i < 12 ? { deg: Math.round((i * 8 + i * i * 2) / 24) * 24 } : { deg: (i % 4) * 90, face: 'smear' }), stamp: [spray(0, i % 8, i < 8 ? 0.6 : i < 16 ? 1.1 : 1.7), 16] })),
      ...hold(12, (i) => {
        const x = Math.round(0.56 * (i + 1) ** 2)
        return { x, deg: (i % 4) * 90, face: 'smear', fx: wind(x, i), stamp: [spray(0, i % 8, 1.7), x + 14] }
      }),
      // About a second of empty road before it comes back into view.
      ...hold(32, () => ({ hide: true })),
      ...hop({ from: 74, ground: [...range(68, (i) => [0, 0, i > 36 && i < 40 ? 'blink' : '']), [0, 3], [0, 5], [4, 3], [10, 0]], air: 24, height: 18 }),
    ],
    // Spins forward, then sits dazed with crosses for eyes while the road carries it back.
    dizzy: [
      ...hop({ air: 30, height: 18, yaw: [0, 720], to: 22 }),
      ...withFx(hop({ from: 22, ground: [[-6, 3], [0, 5], ...times(44, [0, 0, 'dizzy']), [0, 5], [10, 0]], air: 24, height: 18 }), (i, f) => (i > 1 && i < 46
        ? { fx: bits([0, 1, 2].flatMap((k) => star(Math.round(f.x + 26 + 15 * Math.cos(i * 0.2 + k * 2.1)), Math.round(10 + 3 * Math.sin(i * 0.2 + k * 2.1)))), PAL.L) } : {})),
    ],
  }

  // The look (colour and accessories) only changes in the air. This stops the build when a move breaks
  // that rule, or does not start and end in plain red. A new frame field that alters the look belongs in lookOf.
  const lookOf = (f) => JSON.stringify([f.skin, f.mix || 0, f.wear, f.wearAlpha ?? 1, f.tuck || 0, f.wipe, f.parasol, f.gap !== undefined, f.alpha ?? 1, !!f.shell])
  function checkLook(name, move) {
    const plain = { lift: 0 }
    let last = plain
    for (const [i, f] of [...move, plain].entries()) {
      if (f.hide) continue
      if (lookOf(f) !== lookOf(last) && !(f.lift > 0 && last.lift > 0)) throw new Error(`${name}: the look changes on the ground at frame ${i}`)
      last = f
    }
  }

  const ease = (t) => {
    const u = Math.min(1, Math.max(0, t))
    return u * u * (3 - 2 * u)
  }
  // Every change of look happens in this jump: up, floating at the top while it changes, then down with
  // the gravity of a plain hop. `fn` gets h, which is 0 when it reaches the top; it lands at h = hang + 13.
  // It lands in its usual place, so a plain hop can follow. With the default hang it lasts 60 frames.
  const HANG = 28, CLIMB = 14, TOP = 24
  // `fall` is how long it takes to come down.
  const soar = (fn, hang = HANG, fall = CLIMB) => {
    const air = hang + CLIMB + fall - 2
    const base = [...HOP.slice(0, LANDING.length), ...range(air, (r) => {
      const n = r + 1, left = air + 1 - n, up = Math.min(1, n / CLIMB, left / fall)
      return {
        squash: 0, face: '', yaw: 0, age: LANDING.length + r, at: 3, x: Math.round(-1 + (4 * n) / (air + 1)),
        deg: 2 * Math.round(n < CLIMB ? 5 * (1 - ease(n / CLIMB)) : -3 * (1 - ease(left / fall))),
        lift: TOP * (1 - (1 - up) ** 2) + (up < 1 ? 0 : 2 * Math.sin((Math.PI * (n - CLIMB)) / (hang - 1)) ** 2),
      }
    })]
    return withFx(base, (i, f) => fn(i - LANDING.length - CLIMB + 1, f))
  }
  const clamp = (n) => Math.min(100, Math.max(0, n))
  const disc = (r) => bits(range(2 * r + 1, (j) => {
    const w = Math.floor(Math.sqrt(r * r + r * 0.6 - (j - r) ** 2))
    return [-w, j - r, 2 * w + 1, 1]
  }), C.dot)
  const heart = bits([[-2, 0, 2, 1], [1, 0, 2, 1], [-3, 1, 7, 2], [-2, 3, 5, 1], [-1, 4, 3, 1], [0, 5]], '#ee66a6')
  // An upright beam opens over the body, covers the change, and closes again. The body never moves.
  const beam = (h, f, before, after, [edge, mid]) => {
    const w = 2 * Math.round(21 * ease((h - 1) / 8) * (1 - ease((h - 14) / 9))), at = f.x + 26
    const pillar = (n, fill) => (n > 0 ? bits([[at - n, -SKY, 2 * n, SKY + 52]], fill) : '')
    return {
      ...(h < 11 ? before : after),
      fx: w > 0 ? bits([[at - w / 2 - 4, -SKY, 1, SKY + 52], [at + w / 2 + 3, -SKY, 1, SKY + 52]], edge) + pillar(w / 2, edge) + pillar(w / 2 - 6, mid) + pillar(Math.min(5, w / 2 - 12), '#e8e6df') : '',
    }
  }
  const BLUE = { skin: 'blue', wear: 'glasses' }
  // Shakes itself like a cat. `pink` is how much of the colour is on, `tuck` how far the ears are inside the head.
  const shake = (h, f, pink, tuck) => ({
    skin: 'pink', mix: 100 - pink, wear: 'ears', tuck: Math.max(0, Math.round(tuck)),
    ...(h > 0 && h < 26 && { deg: 2 * Math.round(3 * Math.sin((h * Math.PI) / 5) * Math.sin((h * Math.PI) / 26)) }),
    marks: [0, 1, 2].filter((k) => h > k * 6 && h < 14 + k * 6).map((k) => [heart, f.x + [2, 48, 12][k], 20 - TOP - (h - k * 6)]),
  })
  // Rolls up in a little smoke. `black` is how much of the colour is on. Unrolls before it falls.
  const rollUp = (h, black) => ({
    ...(h > -10 && { skin: 'black', mix: 100 - black }),
    ...(h < -9 ? {} : h < 20 ? { deg: ((h + 12) % 4) * 90, face: 'smear' } : h < 24 ? { deg: [216, 264, 312, 336][h - 20] } : {}),
    marks: range(7, (k) => [h + 10 - k * 3, k]).filter(([age]) => age >= 0 && age < 12).map(([age, k]) => [disc([3, 5, 6, 5, 3, 1][Math.floor(age / 2)]), [8, 42, 22, 4, 46, 14, 34][k] - age, [44, 42, 40, 30, 28, 20, 26][k] - Math.min(16, k * 5) - age]),
  })
  // Darts ahead at the top, leaning into it, and comes down there: it lands at x = AHEAD.
  const AHEAD = 21
  const darting = (h, f) => ({
    x: Math.round(f.x + (AHEAD - 3) * ease((h - 2) / 10)),
    deg: h > 2 && h < 12 ? 2 * Math.round(5 * Math.sin((Math.PI * (h - 2)) / 10)) : f.deg,
    fx: h > 2 && h < 13 ? wind(f.x + 18 * ease((h - 2) / 10) - 14, h, f.lift) : '',
  })
  const burst = (x, y, age, fill = PAL.L) => bits([[-1, -1], [1, -1], [-1, 0.4], [1, 0.4], [0, -1.4]].flatMap(([dx, dy]) => star(Math.round(x + dx * (8 + age * 4)), Math.round(y + dy * (4 + age * 3)), age < 3 ? 2 : 1)), fill)
  // A cosmic vortex: a dark core inside blue rings, a white-hot ring, and a soft pink rim.
  // The rings turn by a third, and the waves in the outline by a whole round, in VORTEX steps.
  const VORTEX = 6
  const hole = (size, turn) => later(`hole ${size} ${turn}`, () => sprite(range(81, (j) => range(81, (i) => {
    const x = (i - 40) / size, y = (j - 40) / size, d = Math.hypot(x, y), a = mod(Math.atan2(y, x) / RAD - (turn * 120) / VORTEX, 120)
    // A few long waves of different length bend the rings, more and more towards the outside.
    const at = Math.atan2(y, x), t = (turn / VORTEX) * 2 * Math.PI
    const wave = Math.sin(2 * at - t) + 0.8 * Math.sin(3 * at + t + 1) + 0.4 * Math.sin(5 * at - t + 2)
    const e = d - wave * 1.3 * ease((d - 9) / 12)
    if (d < 8) return 'k'
    if (d < 9) return 'u'
    if (e < 11.5) return a > 20 && a < 48 && e > 10 ? 'b' : 'n'
    if (e < 14) return a > 70 && a < 100 && e > 12.8 ? 'c' : 'b'
    if (e < 16.5) return a < 30 && e < 15.3 ? 'w' : 'c'
    if (e < 18.5) return 'w'
    if (e < 21) return 'p'
    return e < 23.4 ? 'm' : e < 24.6 ? 'u' : '.'
  }).join('')), { k: '#070a1c', u: '#4b2f6b', n: '#24408f', b: '#2f73d8', c: '#74c2ff', w: '#f8ecff', p: '#ffa3b8', m: '#c4569c' }))
  // The vortex opens above it as it leaves the road and pulls it in while it is still rising. It comes out in its
  // other look, already falling: there is no moment in which it hangs still. `fall` must match the one of soar.
  const PORTAL = 28, OUT = 15, GROW = 18
  const portal = (h, f, before, after, fall = CLIMB) => {
    const size = Math.round(10 * ease((h + 13) / 11) * (1 - ease((h - OUT - 11) / 13))) / 10
    const k = h < OUT ? (h + 9) / 21 : (OUT + GROW - h) / GROW, t = (h - OUT) / (PORTAL - 1 + fall - OUT)
    return {
      ...(h < OUT ? before : after), hide: h > 11 && h < OUT,
      ...(k > 0 && { scale: Math.max(0.08, +(1 - Math.min(1, k) ** 1.5).toFixed(2)), deg: Math.round((k * k * 360) / 24) * 24 }),
      ...(h >= OUT && { lift: TOP * (1 - 0.6 * t - 0.4 * t * t) }),
      back: size > 0 ? [[hole(size, mod(Math.floor(h / 3), VORTEX)), 27 - 40, 34 - TOP - 40]] : [],
    }
  }
  const ASTRO = { skin: 'astro', wear: 'astro' }
  // The skin cracks and falls off in pieces, from the head down. Each entry is the middle of one piece.
  const CHIPS = [[17, 1], [8, 4], [28, 4], [2, 11], [34, 12], [1, 20], [35, 21], [5, 28], [30, 28], [13, 32], [22, 32]]
  const chipAt = (x, y) => {
    const far = CHIPS.map(([i, j]) => Math.hypot(x - i, y - j) + (((x >> 1) * 3 + (y >> 1) * 5) % 4) * 0.7)
    return far.indexOf(Math.min(...far))
  }
  // It puffs up, presses itself flat, and trembles like that while the skin comes off. At OPEN it springs up.
  const FLAT = 8, OPEN = 42
  const peel = (h, f) => {
    const off = (k) => h - 20 - k * 2, gone = CHIPS.filter((_, k) => off(k) >= 0).length
    const body = {
      x: f.x + (h > 2 && h < OPEN - 2 && h % 4 < 2 ? 1 : 0), deg: h > -8 && h < 64 ? 0 : f.deg, face: h > -2 && h < OPEN ? 'blink' : '',
      ...(h > -8 && h < 1 && { scale: +(1 + 0.08 * Math.sin((Math.PI * (h + 8)) / 9)).toFixed(2) }),
      squash: h < 1 ? 0 : Math.round(FLAT * Math.min(1, h / 5) * (1 - ease((h - OPEN + 3) / 3))),
    }
    if (h < 7) return body
    return {
      ...body, skin: 'orange',
      ...(gone < CHIPS.length && { shell: [gone, Math.min(1, Math.ceil((h - 6) / 3) / 4)] }),
      chips: CHIPS.flatMap(([cx, cy], k) => {
        const t = off(k), side = k ? Math.sign(cx - 17.5) * Math.max(0.6, Math.abs(cx - 17.5) / 17.5) : -1
        return t < 0 || t > 26 ? [] : [[k, f.x + Math.round((side * 0.9 + (k % 2 ? 0.2 : -0.2)) * t), Math.round(12 - TOP - (cy < 10 ? 0.9 : cy < 25 ? 0 : -0.9) * t + 0.13 * t * t)]]
      }),
    }
  }
  // Light for the fusion. The glow sits behind the body.
  const LIGHT = { a: '#fff3d6', b: '#ffc45e', c: '#f0801f' }
  const ball = (r) => later(`ball ${r}`, () => sprite(range(2 * r + 1, (j) => range(2 * r + 1, (i) => {
    const d = Math.hypot(i - r, j - r) / (r + 0.4)
    return d < 0.5 ? 'a' : d < 0.8 ? 'b' : d < 1 ? 'c' : '.'
  }).join('')), LIGHT))
  const glowing = (r) => later(`glowing ${r}`, () => sprite(range(71, (j) => range(71, (i) => {
    const d = Math.hypot(i - 35, j - 35)
    return d < r - 5 ? 'b' : d < r - 2 ? 'c' : d < r + 2 && (i + j) % 2 ? 'c' : '.'
  }).join('')), LIGHT))
  // Every colour goes back to red in its own way. All of these last 60 frames, except purple.
  const REVERT = {
    blue: soar((h, f) => beam(h, f, BLUE, {}, ['#ca1a1d', '#ee6a5c'])),
    // The colour comes off and the ears slip into the head.
    pink: soar((h, f) => (h > 25 ? {} : shake(h, f, 100 - clamp(h * 4), (h - 8) * 0.8))),
    // Shoots out of its purple shell in mid-air. The shell fades while the wind takes the headband.
    // It lands ahead and takes two more hops to get back in place.
    purple: [...soar((h, f) => {
      if (h < 3) return { skin: 'purple', wear: 'band' }
      const k = h - 3, w = h % 4 < 2 ? 1 : -1
      return {
        ...darting(h, f), ...(k < 9 && { skin: 'purple', mix: clamp((k + 1) * 11) }),
        ghosts: k < 14 ? [[-Math.floor(k / 2), k < 5 ? 'purple' : 'ghost' + Math.floor((k - 2) / 3 > 3 ? 3 : (k - 2) / 3)]] : [],
        marks: k < 14 ? [[bits([[16, -w, 5, 2], [9, 0, 8, 2], [4, w, 6, 2], [0, 0, 5, 2]].slice(0, 4 - Math.floor(k / 4)), PAL.L), 6 - Math.round(k * 1.9), -2 - Math.round(5 * Math.sin(k / 5))]] : [],
      }
    }), ...hop({ from: AHEAD, to: 12 }), ...hop({ from: 12 })],
    // Tips the umbrella forward in mid-air to hide behind it. The umbrella fades before it comes down red.
    green: soar((h, f) => {
      const tip = [[0.35, 12], [0.5, 16], [0.7, 20], [0.85, 24], [1, 28]][Math.min(4, Math.floor((h + 4) / 2), Math.floor((19 - h) / 2))]
      return {
        ...(h < 8 && { skin: 'green' }),
        ...(h < -4 ? { wear: h < -10 ? 'closed' : 'open' } : h < 20 ? { parasol: tip } : h < 28 ? { wear: 'open', wearAlpha: h < 22 ? 1 : (28 - h) / 7 } : {}),
        ...(h > 23 && h < 30 && { fx: burst(f.x + 26, 6 - f.lift, h - 24) }),
      }
    }),
    ninja: soar((h) => (h < -9 ? { skin: 'black', wear: 'ninja' } : h > 23 ? {} : rollUp(h, 100 - clamp((h + 6) * 4)))),
    // The gold peels off from the bottom up in mid-air and flies away as sparks.
    gold: soar((h, f) => {
      if (h < 0) return { skin: 'gold' }
      const cut = 38 - h * 1.4, y = 8 + cut - Math.round(f.lift)
      if (cut < 7) return h < 29 ? { fx: burst(f.x + 26, 8 - f.lift, h - 23) } : {}
      return { wipe: { from: -20, to: cut, skin: 'gold' }, fx: bits([[f.x + 6, y, 40, 1], ...range(12, (k) => [f.x + 6 + ((k * 13) % 40), y - ((h * 2 + k * k * 5) % 22), k % 3 ? 1 : 2, k % 3 ? 1 : 2])], PAL.L) }
    }),
    astro: soar((h, f) => portal(h, f, ASTRO, {}), PORTAL),
  }
  // A paper umbrella seen from above, squashed as it tips over.
  const parasol = (h) => sprite(range(56, (y) => range(56, (x) => {
    const dx = x - 27.5, dy = (y - 27.5) / h, r = Math.hypot(dx, dy), a = mod(Math.atan2(dy, dx) / RAD, 30) - 15
    if (r > 25) return '.'
    return r > 23 || r < 3 || Math.abs(r - 13) < 0.7 ? 'O' : Math.abs(r * Math.sin(a * RAD)) < 0.7 ? 'w' : 'W'
  }).join('')), SPRITE)
  // Between its two changes it makes 6 to 8 hops, gold makes 10. Lengthen the move rather than drop hops.
  const costume = (enter, skin, wear, hops) => [...enter, ...looks(hops, skin, wear), ...REVERT[wear === 'ninja' ? wear : skin]]

  // `high` is what is heard in the high jumps.
  const breezy = heard(HOP, 6, 'hop')
  const stroll = (high, low = breezy) => [low, low, heard(EXTRAS.highjump, 6, high), low, low, heard(EXTRAS.highjump, 6, high), low].flat()

  // Changes colour while it darts ahead, lands there, and works its way back over the next hops.
  const dash = soar((h, f) => (h < 3 ? {} : {
    ...darting(h, f), skin: 'purple', mix: clamp(100 - (h - 2) * 10), ...(h > 6 && { wear: 'band' }),
    ghosts: h < 15 ? [3, 2, 1].map((n) => [darting(h - n * 2, f).x - n, 'ghost' + n]) : [],
  }))
  const home = [hop({ from: AHEAD, to: 12 }), hop({ from: 12 }), ...times(4, HOP)].flatMap((f) => heard(f, 6, 'flap'))
  // Crouches, leaps out of the top of the frame, leaves it empty for a moment, and sinks back down green under an umbrella.
  const CROUCH = [[-6, 3], [-4, 5], [0, 5], [0, 5], [0, 5], [0, 5], [0, 3], [0, 0]]
  // it sinks from above the screen, so the way down is longer.
  // Even, like every move, or the feet would slip on the road afterwards.
  const DOWN = 2 * Math.round((35 * SKY) / 160)
  const drop = hold(30 + DOWN, (i) => {
    if (i < 8) return { deg: CROUCH[i][0], squash: CROUCH[i][1], x: 3 - 2 * Math.floor(i / 2), age: i }
    if (i < 22) {
      const n = i - 7, lift = SKY * (n / 14) ** 1.5
      return { x: -3, at: -3, age: n - 1, lift, squash: n < 11 ? -4 : 0, fx: bits([12, 20, 31, 39].map((x, k) => [x - 3, 54 - lift, 1, Math.min(lift - 2, 10 + ((k * 7) % 12))]).filter(([, , , len]) => len > 1)) }
    }
    if (i < 30) return { hide: true }
    const k = i - 30 - DOWN + 35, lift = SKY * (1 - (i - 29) / DOWN)
    return {
      lift, x: 3 + Math.round(4 * Math.sin((k * Math.PI) / 17)), deg: 2 * Math.round(2 * Math.sin((k * Math.PI) / 17) * (k < 26 ? 1 : 0) - 3 * ease((k - 25) / 8)),
      skin: 'green', wear: lift > 5 ? 'open' : 'closed',
    }
  })
  const glide = heard(hop({ air: 30, height: 20 }), 8, 'sail')
  /** Green, with an umbrella that opens in every jump. Only the high ones are heard: with every hop it got tiring. */
  const shaded = (frames) => frames.map((f) => ({ ...f, skin: 'green', wear: f.lift > 5 ? 'open' : 'closed' }))
  const umbrella = shaded([HOP, glide, HOP, HOP, glide, HOP].flat())

  // Throws stars, and rolls into a black ball for its flips.
  const shuriken = (i) => bits(i % 2 ? [[-3, 0, 7, 1], [0, -3, 1, 7], [-1, -1, 3, 3]] : [[-2, -2, 2, 2], [1, -2, 2, 2], [-2, 1, 2, 2], [1, 1, 2, 2], [-1, -1, 3, 3]])
  const thrower = withFx(heard(HOP, 8, 'throw'), (i, f) => (i < 8 ? {} : { stamp: [shuriken(i), f.x + 40 + (i - 8) * 6, 20] }))
  const ballFlip = heard(EXTRAS.frontflip, 8, 'whirl').map((f, i) => (i > 7 && i < 33 ? { ...f, deg: (i % 4) * 90, face: 'smear', bare: true } : { ...f, deg: i > 5 ? 0 : f.deg }))
  // Rolls up red, unrolls black, and then the gear shows.
  const ninjaIn = soar((h) => (h < 24 ? rollUp(h, clamp((h + 6) * 4)) : { skin: 'black', wear: 'ninja', wearAlpha: Math.min(1, (h - 23) / 4) }))
  const ninjaMove = costume(ninjaIn, 'black', 'ninja', [thrower, ballFlip, thrower, thrower, ballFlip, thrower, thrower].flat()).map((f) => (f.bare ? { ...f, wear: undefined } : f))

  // A mikan drops on its head in mid-air and bobs along. Then it is tossed up, and as it falls the daruma
  // jumps to meet it: the header shoots it out of the frame.
  // `gap` is the space between the head and the fruit; `fruit` places it freely in the air.
  const TOSS = 250, HEADER = 286
  const mikan = withFx([...times(10, HOP).flat(), ...hop({ air: 30, height: 14 }), ...EXTRAS.highjump], (i, f) => {
    if (i < 24) return i < 15 ? {} : { gap: Math.max(0, 21 - i) * 9 }
    if (i < TOSS) return { gap: i < TOSS - 10 ? 6 * Math.sin(Math.PI * Math.min(1, Math.max(0, f.age - 7) / 16) ** 1.3) : 0 }
    // Heights above a head that stands on the road: 8 when it leaves, 16 when they meet.
    const u = (i - TOSS) / (HEADER - TOSS), up = i <= HEADER ? 8 + 8 * u + 96 * u * (1 - u) : 16 + 40 * (i - HEADER)
    const hit = i - HEADER, spark = 4 + hit * 4
    return {
      ...(up < SKY && { fruit: [24, 9 - Math.round(up)] }),
      ...(hit >= 0 && hit < 4 && { fx: bits([[28 - spark - 5, 0, 5, 1], [29 + spark, 0, 5, 1], [28 - spark - 2, -4 - hit, 2, 2], [29 + spark, -4 - hit, 2, 2]]) }),
    }
  })

  // At the top of its jump it opens in the middle like a matryoshka. Two small ones jump out, a big and a little
  // one, and drop to the road while it closes and comes down further right. They follow half a beat behind.
  // At the end they fly back into it as light, and it fades to red.
  const START = 24, SPLIT_HANG = HANG + 36, SHUT = OPEN + 17
  const FAMILY = [hop({ from: START, to: 13 }), hop({ from: 13 }), HOP, EXTRAS.turn, HOP, HOP, HOP, HOP].flat(), JOIN = FAMILY.length, LEAP = [JOIN + 18, JOIN + 24]
  const drift = (h) => Math.round((START - 3) * ease((h - OPEN + 6) / 38))
  const split = soar((h, f) => {
    const x = f.x + drift(h), k = h - OPEN, shut = h - SHUT
    // How far the lid is off.
    const up = k < 0 || shut >= 0 ? 0 : shut < -4 ? 1 - (1 - Math.min(1, (k + 1) / 3)) ** 2 : 1 - ((shut + 5) / 5) ** 2
    return {
      ...peel(h, { ...f, x }), ...(up > 0 && { cup: [Math.round(12 * up), -Math.round(13 * up), 4 * Math.round(5 * up)] }),
      fx: shut >= 0 && shut < 4 ? burst(x + 26, 38 - f.lift, shut, LIGHT.b) : '',
    }
  }, SPLIT_HANG)
  // One small daruma at frame t, counted from the first landing of the big one: [which, x, height, squashed].
  const HOME = [-6, -18]
  const mini = (t, j) => {
    const out = OPEN + 2 + j * 4, pop = out + LANDING.length + CLIMB - 1 - split.length, land = j * 6 - 12
    // It also starts further right, and gets to its place in two hops.
    const at = (n) => HOME[j] + ([15, 7][n] ?? 0)
    if (t < pop || t >= LEAP[j]) return null
    if (t < land) {
      const u = (t - pop) / (land - pop), from = 2 + drift(out) + [18, 20][j]
      return [j, Math.round(from + (at(0) - from) * u), Math.round(31 * (1 - u) + 92 * u * (1 - u)), false]
    }
    const n = Math.floor((t - land) / 24), p = (t - land) % 24, u = (p - 5) / 19
    return p < 6 ? [j, at(n) - 2 * Math.floor(p / 2), 0, p < 4] : [j, Math.round(at(n) - 4 + (at(n + 1) - at(n) + 4) * u), Math.round(4 * [11, 8][j] * u * (1 - u)), false]
  }
  // The small ones shoot up into the body as light. From the last hit on, orange turns evenly into red.
  const HITS = [11, 16], RED = 38
  const fusion = soar((h, f) => {
    const centre = [f.x + 26, 34 - Math.round(f.lift)], last = h - HITS[1]
    const balls = [0, 1].flatMap((j) => range(4, (k) => {
      const from = LEAP[j] - JOIN - LANDING.length - CLIMB + 1, u = (h - k * 1.2 - from) / (HITS[j] - from), r = [6, 4][j] - k
      if (u < 0 || h >= HITS[j]) return null
      const x = HOME[j] + [3, 1][j], y = 46
      return [ball(r), Math.round(x + (centre[0] - x) * u) - r, Math.round(y + (centre[1] - y) * u ** 1.6 - 14 * u * (1 - u)) - r]
    })).filter(Boolean).reverse()
    const glow = h < HITS[0] ? 0 : last < 0 ? 21 + Math.floor((h - HITS[0]) / 2) : 27 - Math.round((last / (RED - HITS[1])) * 11)
    return {
      ...(h < RED && { skin: 'orange', mix: Math.round(clamp((last / (RED - HITS[1])) * 100)) }),
      face: h >= HITS[0] && last < 6 ? 'blink' : '', marks: balls,
      back: glow > 16 ? [[glowing(glow), centre[0] - 35, centre[1] - 35]] : [],
    }
  }, HANG + 12)
  const minis = (t) => ({ minis: [1, 0].map((j) => mini(t, j)).filter(Boolean) })
  const family = [
    ...split.map((f, i) => ({ ...f, ...minis(i - split.length) })),
    ...withFx(looks(FAMILY, 'orange'), minis),
    ...fusion.map((f, i) => ({ ...(i < 20 && { skin: 'orange' }), ...f, ...minis(JOIN + i) })),
  ]

  // How a costume goes on. The moon hop drifts very far and lands softly, as if it weighs almost nothing.
  const ENTER = {
    blue: soar((h, f) => beam(h, f, {}, BLUE, ['#2f9be6', '#86c6f2'])),
    astro: soar((h, f) => portal(h, f, {}, ASTRO, 38), PORTAL, 38),
  }
  const MOON = hop({ ground: [[-6, 1], [-4, 2], [0, 2], [4, 1], [8, 0], [10, 0]], air: 90, height: 29 })
  const EPIC = {
    blue: costume(ENTER.blue, 'blue', 'glasses', stroll('cool', heard(HOP, 6, 'stride'))),
    green: [...drop, ...umbrella, ...REVERT.green],
    pink: costume(soar((h, f) => (h < 0 ? {} : shake(h, f, clamp(h * 4), (17 - h) * 0.8))), 'pink', 'ears', stroll('mew')),
    astro: costume(ENTER.astro, 'astro', 'astro', times(3, heard(MOON, 6, 'moon')).flat()),
    orange: family,
    ninja: ninjaMove,
    purple: costume(dash, 'purple', 'band', home),
    mikan,
  }

  const sparkle = (i, f) => ({ fx: (f.fx ?? '') + bits([0, 1, 2].flatMap((k) => {
    const age = (i + k * 7) % 20
    return age > 11 ? [] : star(f.x + [2, 48, 10][k] - Math.floor(age / 2), 14 + ((k * 11 + Math.floor((i + k * 7) / 20) * 7) % 30) - Math.round(f.lift / 2), age < 3 || age > 8 ? 1 : 3)
  }), PAL.L) })
  const FLIP = heard(EXTRAS.frontflip, 6, 'shimmer')
  const GOLD = [
    // Charges up at the top of its jump: trembles, energy rises around it, and gold fills it from the bottom up.
    ...soar((h, f) => {
      const cut = 38 - (h - 24) * 0.8, filling = h > 23 && cut >= 7, x = f.x + (h > 8 && h < 62 && h % 4 < 2 ? 1 : 0)
      const energy = h > -10 && h < 63 ? range(Math.min(12, 2 + Math.floor((h + 10) / 4)), (k) => [3 + ((k * 17) % 53) - 2, 46 - (((h + 10) * 2 + k * 13) % 54), 1, 4 + (k % 3) * 3]) : []
      if (filling) energy.push([x + 6, 8 + cut - Math.round(f.lift), 40, 1])
      return {
        x, face: h > -4 && h < 68 ? 'glow' : '', ...(h > 23 && { skin: 'gold' }), ...(filling && { wipe: { from: -20, to: cut, skin: '' } }),
        fx: (energy.length ? bits(energy, PAL.L) : '') + (h > 62 && h < 69 ? burst(x + 26, 8 - f.lift, h - 63) : ''),
      }
    }, HANG + 48),
    ...looks(withFx([HOP, HOP, FLIP, HOP, HOP, EXTRAS.highjump, HOP, FLIP, HOP, HOP].flat(), (i, f) => ({ ...sparkle(i, f), ...(i % 20 === 0 && !f.cue && { cue: 'ting' }) })), 'gold'),
    ...REVERT.gold,
    ...EXTRAS.highjump,
  ]

  // Hitodama: a ghost flame. The tail sways between two drawings.
  const flame = (rows) => [rows, rows.map((r, y) => (y < rows.length / 4 ? '.' + r.slice(0, -1) : r))].map((r) => sprite(r, { e: '#dff4ff', f: '#5ab9ea', h: '#a9dcf5', d: '#17425f' }))
  const SOUL = flame([
    '..........e....', '........eee....', '......eeffe....', '....eeffffe....', '....efffffe....', '....eeffffee...', '....effffffe...',
    '...efffffffe...', '..efffffffffe..', '.eefffddfffffe.', '.efffdffffffee.', 'eeffdfffdddffe.', 'effdfffdfffdfe.', 'effdfffffffdfe.',
    'efffdffffffdfe.', 'eefffddddddfee.', '.eehhhhhhhhee..', '..eeehhhheee...', '....eeeeee.....',
  ])
  const WISP = flame(['......e..', '....eee..', '..eefe...', '..effe...', '..efffe..', '.effffee.', 'effddffe.', 'efdffdfe.', 'efdfddfe.', 'effdfffe.', '.eehhee..', '...ee....'])
  const sway = (pair, i) => pair[Math.floor(i / 6) % 2]
  // Two small flames circle the ghost. `r` is how far out they are, from 0 to 1.
  const orbit = (i, f, r) => {
    const orbs = r > 0.1 ? [0, 1].map((k) => {
      const a = (i / 96 + k / 2) * 2 * Math.PI
      return [Math.sin(a) < 0, [sway(WISP, i + k * 3), Math.round(f.x + 22 + r * 27 * Math.cos(a)), Math.round(31 - f.lift + r * 7 * Math.sin(a) + Math.sin(i / 9 + k * 2))]]
    }) : []
    return { back: orbs.filter(([b]) => b).map(([, o]) => o), marks: orbs.filter(([b]) => !b).map(([, o]) => o) }
  }
  const HIT = 26, HAUNT = 72, FLOAT = 288
  // A flame drifts in and possesses it at the top of its jump. It then floats and never touches the road,
  // until the soul leaves through its head and the empty body turns red again and falls.
  const GHOST = [
    ...soar((h, f) => {
      const x = h < -13 ? f.x : Math.round(-1 + 4 * ease((h + 13) / 30)), u = (h + 19) / (HIT + 19)
      if (h < HIT) return { x, face: h > 8 ? 'wide' : '', marks: [[sway(SOUL, h + 19), Math.round(88 + (x + 28 - 88) * u), Math.round(1 + 5 * Math.sin(u * 9) * (1 - u))]] }
      const flash = h < HIT + 2
      return {
        x, skin: flash ? 'flash' : 'spirit', face: h < HIT + 8 ? 'wide' : '',
        ...(h > HIT + 5 && { wear: 'cloth', wearAlpha: Math.min(1, (h - HIT - 5) / 6) }),
        ...orbit(h + 19, { ...f, x }, ease((h - HIT - 3) / 16)),
        fx: h < HIT + 6 ? burst(x + 26, 10, h - HIT, '#dff4ff') : '',
      }
    }, HANG + 36).slice(0, HAUNT),
    ...looks(hold(FLOAT, (i) => {
      const a = (i / 144) * 2 * Math.PI, lift = 17 + 7 * Math.cos(2 * a), x = 3 + Math.round(5 * Math.sin(a))
      const dim = [84, 208].map((from) => (i > from && i < from + 48 ? Math.sin(((i - from) / 24) * Math.PI) ** 2 : 0))
      return { x, lift, deg: 2 * Math.round(2.4 * Math.sin(a + 0.9) - 1.9 * (1 - ease(i / 20)) - 1.9 * ease((i - 268) / 20)), face: i % 96 > 60 && i % 96 < 65 ? 'blink' : '', alpha: 1 - 0.6 * Math.max(...dim), ...orbit(i + HAUNT, { x, lift }, 1) }
    }), 'spirit', 'cloth'),
    ...hold(120, (i) => {
      const n = i - 105, down = 24 - 16 * ease((i - 4) / 26), lift = n > 0 ? 8 + 1.96 * n - 0.166 * n * n : down + Math.sin(Math.max(0, i - 30) / 8) * (n > -10 ? -n / 10 : 1)
      const x = 3 + (i < 9 && i % 4 < 2 ? 1 : 0), mix = clamp((i - 52) * 3.2), crown = 17 - Math.round(lift), limp = ease((i - 10) / 14) * (1 - ease((i - 82) / 10))
      const up = ease((i - 24) / 34), away = Math.max(0, i - 72), bottom = Math.round(crown + 19 - 24 * up - 0.05 * away * away)
      // The thread between the soul and the head. It lets go of the head first.
      const thread = i > 34 && i < 72 ? range(Math.max(0, crown + 3 - bottom - Math.round(10 * ease((i - 58) / 12))), (k) => [x + 24 + Math.round(1.5 * Math.sin(k / 2 + i / 4)), bottom - 1 + k, k > 5 ? 2 : 4, 1]) : []
      const around = i < 18 ? orbit(i + HAUNT + FLOAT, { x, lift }, 1 - ease(i / 18)) : {}
      return {
        x, lift, deg: 2 * Math.round(4 * limp), squash: Math.round(3 * limp), face: i < 10 ? 'wide' : i < 92 ? 'blink' : i < 104 ? 'wide' : '',
        ...(mix < 100 && { skin: 'spirit', mix, alpha: 1 - 0.5 * Math.sin((Math.PI * mix) / 100) }), ...(i < 70 && { wear: 'cloth', wearAlpha: Math.min(1, (70 - i) / 16) }),
        ...around,
        back: [...(around.back ?? []), ...(thread.length ? [[bits(thread, '#a9dcf5'), 0]] : []), ...(i > 24 && bottom > -SKY ? [[sway(SOUL, i), x + 19 + Math.round(0.03 * away * away), bottom - 19]] : [])],
      }
    }),
  ]

  // The small ones, big and little, each standing and squashed.
  const MINI = [
    ['....ooooooo....', '..ooRRRRRRRoo..', '.oRRRRRRRRRRRo.', '.oRWWWWWWWWWRo.', 'oRWKKKWWWKKKWRo', 'oRWOKKKWKKKOWRo', 'oRWOPWOWOWPOWRo', 'oRWOWWOWOWWOWRo', 'oRWWOOWGWOOWWro', 'oRRWWWWWWWWWRro', 'oRRRWCCCCCWRrro', 'oRRYRRRRRRRYrro', '.oRYRRYRYRRYro.', '.ooRRYRRRYRroo.', '...ooooooooo...'],
    ['....ooooooooo....', '..ooRRRRRRRRRoo..', '.oRRWWWWWWWWWRRo.', 'oRRWKKKWWWKKKWRRo', 'oRWOKKKKWKKKKOWRo', 'oRWOPWWOWOWWPOWRo', 'oRWWOOOWGWOOOWWro', 'oRRWWWCCCCCWWWRro', 'oRRYRRRRRRRRRYrro', '.oRRYRRYRYRRYRro.', '...ooooooooooo...'],
    ['...ooooo...', '..oRRRRRo..', '.oRWWWWWRo.', '.oWKWWWKWo.', 'oRWPWWWPWRo', 'oRWWWCWWWRo', 'oRRWWWWWRro', 'oRRRRRRRrro', '.oRYRRRYro.', '.oRRRRrrro.', '..ooooooo..'],
    ['...ooooooo...', '.ooRRWWWRRoo.', 'oRRWKWWWKWRRo', 'oRWWPWWWPWWRo', 'oRRWWWCWWWRro', 'oRRRWWWWWRrro', '.oRYRRRRRYro.', '..ooooooooo..'],
  ]
  const MIKAN = ['...gg....', '..g.h....', '.aaaaaaa.', 'aabaaaaaa', 'aabaaaaaa', 'aaaaaaaac', 'aaaaaaacc', '.aaaaccc.']

  function mascot() {
    const front = daruma()
    const faces = { '': front, left: lookLeft(front), blink: blink(front), wide: wide(front), dizzy: dizzy(front), glow: glow(front), smear }
    // The two halves of the body when it opens, with a wooden rim that curves towards the viewer.
    const seam = (x) => 23 + 3.2 * Math.sqrt(Math.max(0, 1 - ((x - 17.5) / 17.5) ** 2))
    const CUT = {
      hollow: range(N, (y) => range(N, (x) => {
        const r = Math.hypot((x - 17.5) / 17.6, (y - 23) / 3.6)
        return r > 1 ? '.' : r > 0.86 ? 'E' : 'D'
      }).join('')),
      lower: paint(front, (c, x, y) => (c === '.' || y < seam(x) ? '.' : y < seam(x) + 1.4 ? 'E' : c)),
      lid: paint(front, (c, x, y) => (y > seam(x) ? '.' : c !== '.' && y > seam(x) - 1.2 ? 'E' : c)),
    }
    const defs = new Map()
    const drawing = (key, make) => {
      if (!defs.has(key)) {
        // Made first, because making one drawing can add another, and that one takes the next id.
        const made = make()
        defs.set(key, { id: prefix + defs.size, ...made })
      }
      return defs.get(key)
    }
    const pose = ({ deg, squash, face, yaw, scale = 1, skin, mix = 0 }, pale = false) => {
      deg = mod(deg, 360)
      yaw = mod(yaw, 360)
      const line = skin && mix < 60 ? LINED.includes(skin) : pale, mist = skin === 'spirit'
      return drawing([deg, squash, face, yaw, scale, line, mist].join(), () => {
        const { out, gap } = turned(facing(line ? lined(faces[face]) : faces[face], yaw), deg, squash, S, scale, mist ? misty : lit)
        return { gap, out, svg: sprite(out, SPRITE) }
      })
    }
    const worn = (name, { deg, squash, scale = 1 }) => drawing([name, deg, squash, scale].join(), () => ({ svg: sprite(turned(WEAR[name], deg, squash, BIG, scale).out, SPRITE) }))
    /** The hat, without the rows that would be under the road when it rolls over its head. */
    const hatOf = ({ deg, squash, scale = 1, yaw = 0, wear }, rows) => {
      const name = wear === 'astro' ? 'santaHigh' : mod(yaw, 360) > 90 && mod(yaw, 360) < 270 ? 'santaBack' : 'santa'
      return drawing([name, mod(deg, 360), squash, scale, Math.min(BIG, rows)].join(), () => ({ svg: sprite(turned(WEAR[name], deg, squash, BIG, scale).out.slice(0, Math.max(0, rows)), FELT) }))
    }
    // Pieces of skin: the ones still on the body, or a single one. The first `crack` part of the seams is drawn.
    const skinOf = (n, crack, single) => drawing(['skin', n, crack, single].join(), () => {
      const pad = (S - N) / 2, { out } = pose({ deg: 0, face: '', yaw: 0, squash: FLAT })
      return { svg: sprite(paint(out, (c, x, y) => {
        const i = x - pad, j = y - pad, k = chipAt(i, j)
        if (!'RroY'.includes(c) || (single ? k !== n : k < n)) return '.'
        return j < crack * N && (chipAt(i + 1, j) !== k || chipAt(i, j + 1) !== k) ? 'o' : c
      }), SPRITE) }
    })
    // Dust kicked up on landing. It belongs to the road, so it drifts back at road speed.
    const rand = rng(77)
    const dust = range(12, (i) => ({ side: i % 2 ? 1 : -1, v: 0.3 + rand() * 0.8, up: 0.7 + rand() * 0.9, life: 7 + rand() * 7, big: rand() < 0.35 ? 2 : 1 }))
    const puff = (age) => {
      const cells = []
      for (const p of dust) {
        const x = Math.round(S / 2 + p.side * (11 + p.v * age)) - 2 * Math.floor(age / 2)
        const y = Math.round(S - 2 - p.up * age + 0.11 * age * age), n = age < 5 ? p.big : 1
        if (age < p.life && y < S) cells.push([x, y, n, n])
      }
      return bits(cells)
    }
    const draw = (f, dx = 0, hat = false, pale = false) => {
      const use = (id, x, y, skin, mix) => `<use href="#${id}"${x + dx ? ` x="${x + dx}"` : ''}${y ? ` y="${y}"` : ''}${skin ? ` class="dp-${skin}"` : ''}${mix ? ` style="--mix:${mix}%"` : ''}/>`
      // Effects that many frames share are drawn once and placed with use.
      const stamp = (svg, x, y = 0) => use(drawing(svg.key ?? svg, () => ({ svg: svg.make?.() ?? svg })).id, x, y)
      let out = (f.back ?? []).map((b) => stamp(...b)).join('')
      // Opened in the middle: the hollow, whoever is still inside, the lower half in front of them, and the lid.
      const half = (part, deg) => drawing(part + deg, () => ({ svg: sprite(turned(CUT[part], deg, 0).out, SPRITE) })).id
      if (f.cup) out += use(half('hollow', 0), f.x, 8 - Math.round(f.lift), f.skin)
      for (const [j, x, lift, flat] of f.minis ?? []) {
        const rows = MINI[j * 2 + flat]
        out += use(drawing('mini' + j + flat, () => ({ svg: sprite(rows, SPRITE) })).id, x - (flat ? 1 : 0), S - rows.length - lift, 'orange')
      }
      if (f.cup) out += use(half('lower', 0), f.x, 8 - Math.round(f.lift), f.skin) + use(half('lid', f.cup[2]), f.x + f.cup[0], 8 - Math.round(f.lift) + f.cup[1], f.skin)
      if (f.cup && hat) out += use(hatOf({ deg: f.cup[2], squash: 0 }, BIG).id, f.x + f.cup[0] - 10, 8 - Math.round(f.lift) + f.cup[1] - 10)
      if (!f.cup && !f.hide) {
        const p = pose(f, pale), y = p.gap - Math.round(f.lift), pad = (BIG - S) / 2
        const layers = f.wear ? (OUTFIT[f.wear] ?? [f.wear]).filter((n) => n !== 'lamp' || f.age % 24 < 14) : []
        const put = (behind, skin, mix) => layers.filter((n) => BEHIND.includes(n) === behind).map((n) => use(worn(n, f).id, f.x - pad, y - pad + (f.tuck ?? 0), skin, mix)).join('')
        const faint = (alpha, svg) => ((alpha ?? 1) < 1 && svg ? `<g opacity="${+alpha.toFixed(2)}">${svg}</g>` : svg)
        const figure = (skin, mix) => faint(f.wearAlpha, put(true, skin, mix)) + use(p.id, f.x, y, skin, mix) + faint(f.wearAlpha, put(false, skin, mix))
        for (const [x, skin] of f.ghosts ?? []) out += use(p.id, x, y, skin)
        // The loose ends of the headband flap in the wind.
        const tails = { band: PAL.L, sash: PAL.N, ninja: PAL.N }[f.wear]
        if (tails && !(f.wearAlpha < 0.5)) {
          const w = f.age % 6 < 3 ? 1 : -1
          out += stamp(bits([[9, 0, 5, 2], [4, w, 5, 2], [-1, 0, 5, 2], [8, 3, 5, 2], [4, 4 - w, 4, 2]], tails), f.x, 20 + f.squash - Math.round(f.lift))
        }
        // The open umbrella hides the whole body.
        if (f.parasol?.[0] !== 1) out += faint(f.alpha, figure(f.skin, f.mix))
        if (f.shell) out += use(skinOf(...f.shell).id, f.x, y)
        // Part of the old colour, clipped to a band of rows.
        if (f.wipe) {
          const { from, to, skin } = f.wipe, box = [f.x + dx - pad, Math.round(y + from), BIG, Math.round(to - from)]
          out += `<svg x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" viewBox="${box.join(' ')}">${use(p.id, f.x, y, skin)}</svg>`
        }
        if (hat) out += faint(f.alpha, use(hatOf(f, S - y + pad).id, f.x - pad, y - pad))
        if (hat && f.wear === 'ears') out += use(worn('tips', f).id, f.x - pad, y - pad + (f.tuck ?? 0), f.skin, f.mix)
        if (f.parasol) out += use(drawing('parasol' + f.parasol[0], () => ({ svg: parasol(f.parasol[0]) })).id, f.x - 2, f.parasol[1] - 28 - Math.round(f.lift))
      }
      for (const [k, x, y] of f.chips ?? []) if (y < S) out += use(skinOf(k, 1, true).id, x, y)
      const orange = (x, y) => use(drawing('mikan', () => ({ svg: sprite(MIKAN, { a: '#f08a1d', b: '#ffc06a', c: '#b85f0c', g: '#45b873', h: '#6b4a1e' }) })).id, x, y)
      // The hat lifts the fruit, and everything that happens to it.
      const crown = hat ? 13 : 0
      if (f.fruit) out += orange(f.fruit[0], f.fruit[1] - crown)
      if (f.gap !== undefined) {
        // Sits on the highest pixel of the body right below it.
        const p = pose(f), x = 26 + Math.round(17 * Math.sin(f.deg * RAD)), lean = Math.round(crown * Math.sin(f.deg * RAD)), top = p.out.findIndex((row) => row[x] !== '.')
        out += orange(f.x + x - 4 + lean, p.gap - Math.round(f.lift) + top - 7 - crown - Math.round(f.gap))
      }
      if (f.age < 14) out += stamp(puff(f.age), f.at)
      if (f.stamp) out += stamp(...f.stamp)
      for (const mark of f.marks ?? []) out += stamp(...mark)
      return out + (f.fx ? `<g transform="translate(${dx} ${f.fruit ? -crown : 0})">${f.fx}</g>` : '')
    }
    return { draw, defs }
  }

  // what is heard, at the frame in which it happens. The sounds are in cues.ts.
  // In a jump that floats, frame 19 is the one with h = 0.
  const cue = (move, cues) => {
    for (const [i, name] of Object.entries(cues)) {
      // One frame can only be heard once.
      if (move[i].cue) throw new Error(`${name} covers ${move[i].cue} at frame ${i}`)
      move[i].cue = name
    }
  }
  cue(ENTER.blue, { 20: 'beam-in' })
  cue(REVERT.blue, { 20: 'beam-out' })
  cue(EPIC.pink, { 20: 'meow-in' })
  cue(REVERT.pink, { 20: 'meow-out' })
  cue(ENTER.astro, { 7: 'portal-in' })
  cue(REVERT.astro, { 7: 'portal-out' })
  cue(EPIC.green, { 8: 'leap', 60: 'umbrella', [drop.length - 3]: 'fold' })
  cue(REVERT.green, { 12: 'umbrella', 43: 'sparkle' })
  cue(EPIC.ninja, { 10: 'smoke', 43: 'steel' })
  cue(REVERT.ninja, { 10: 'smoke' })
  cue(EPIC.purple, { 22: 'dash' })
  cue(REVERT.purple, { 6: 'flap', 22: 'flutter' })
  cue(EPIC.orange, { ...Object.fromEntries(CHIPS.map((_, k) => [39 + 2 * k, 'crack'])), 61: 'pop', 78: 'clack' })
  {
    const joined = split.length + FAMILY.length
    cue(EPIC.orange, { [joined + 18]: 'zip', [joined + 24]: 'zip', [joined + 35]: 'merge' })
  }
  // The small ones knock on the road, once every hop, until they leap.
  for (const [j, name] of ['tok', 'tik'].entries())
    for (let t = j * 6 - 12; t < LEAP[0]; t += 24) cue(EPIC.orange, { [split.length + t]: name })
  cue(EPIC.mikan, { 21: 'plop', [TOSS]: 'toss', [HEADER]: 'header' })
  for (let i = 48; i < TOSS; i += 24) cue(EPIC.mikan, { [i]: 'bob' })
  cue(EPIC.green, { 72: 'sink' })
  cue(GHOST, { [HAUNT]: 'float' })
  cue(GOLD, { 9: 'charge', 81: 'gold' })
  cue(REVERT.gold, { 19: 'shed', 42: 'sparkle' })
  cue(GHOST, { 0: 'haunt', 45: 'possess', [HAUNT + FLOAT + 10]: 'leave' })

  // the end of the skid without its jump ahead, because a fright has to show at once. Not dealt by the director.
  const STARTLE = withFx(hop({ ground: [[-6, 3], [0, 5], ...range(28, (i) => [0, 0, i > 17 && i < 21 ? 'blink' : 'wide']), [0, 5], [10, 0]], air: 28, height: 18 }),
    (i, f) => (i > 1 && i < 30 ? { stamp: [bits([[25, 0, 3, 8], [25, 10, 3, 3]]), f.x, i < 4 ? 3 : i < 6 ? 1 : 0] } : {}))

  // the same hop with its eyes on the text to the left, and once with a blink in the air.
  const twins = (frames) => {
    const glance = frames.map((f) => ({ ...f, face: f.face || 'left' }))
    return { glance, wink: glance.map((f, i) => (i > 9 && i < 14 ? { ...f, face: 'blink' } : f)) }
  }
  const moves = { hop: HOP, ...twins(HOP), startle: STARTLE, ...EXTRAS, ...RARE, ...EPIC, gold: GOLD, ghost: GHOST }
  for (const [name, move] of Object.entries(moves)) checkLook(name, move)
  // costumes that stay on while a page is open, cut into putting on, wearing and taking off.
  const DRESSED = {
    astro: { in: ENTER.astro, hop: looks(MOON, 'astro', 'astro'), out: REVERT.astro },
    blue: { in: ENTER.blue, hop: looks(HOP, 'blue', 'glasses'), out: REVERT.blue },
    green: { in: drop.slice(0, -2), hop: shaded(HOP), out: REVERT.green },
    ghost: { in: GHOST.slice(0, HAUNT), hop: GHOST.slice(HAUNT, HAUNT + FLOAT), out: GHOST.slice(HAUNT + FLOAT) },
    pink: { in: EPIC.pink.slice(0, -REVERT.pink.length - stroll().length), hop: looks(HOP, 'pink', 'ears'), out: REVERT.pink },
    ninja: { in: EPIC.ninja.slice(0, ninjaIn.length), hop: looks(thrower, 'black', 'ninja'), out: REVERT.ninja },
    // It lands ahead, so the two hops that bring it back belong to putting it on.
    purple: { in: EPIC.purple.slice(0, dash.length + 2 * HOP.length), hop: looks(HOP, 'purple', 'band'), out: REVERT.purple },
    // The two small ones hop along in their own rhythm, which is that of a plain hop.
    orange: { in: family.slice(0, split.length + 2 * HOP.length), hop: family.slice(split.length + 2 * HOP.length, split.length + 3 * HOP.length), out: family.slice(split.length + JOIN) },
    // Ten hops with the fruit on its head, and then it is tossed up.
    mikan: { in: mikan.slice(0, HOP.length), hop: mikan.slice(HOP.length, 2 * HOP.length), out: mikan.slice(10 * HOP.length) },
    gold: { in: GOLD.slice(0, soar(() => ({}), HANG + 48).length), hop: looks(withFx(HOP, sparkle), 'gold'), out: REVERT.gold },
  }
  // How a plain move looks in a costume that is more than a colour and something to wear.
  const DRESS = {
    green: shaded,
    ninja: (frames) => (frames === EXTRAS.frontflip ? ballFlip : frames).map((f) => ({ ...f, skin: 'black', wear: f.bare ? undefined : 'ninja' })),
    mikan: (frames) => frames.map((f) => ({ ...f, gap: 0 })),
    gold: (frames) => looks(withFx(frames, sparkle), 'gold'),
  }
  // What is heard at every take-off, and at the high jump. The same as on the plain daruma while it wears one for a moment.
  const WORN = { astro: ['moon', 'moon'], blue: ['stride', 'cool'], green: [undefined, 'sail'], pink: ['hop', 'mew'], purple: ['flap', 'flap'], gold: [undefined, 'shimmer'] }
  const takeoffs = (frames, cue) => frames.map((f, i) => (cue && f.lift > 0 && !frames[i - 1].lift ? { ...f, cue } : f))
  for (const [name, extras] of Object.entries(costumes)) {
    const { in: on, out } = DRESSED[name], [low, high] = WORN[name] ?? [], hop = takeoffs(DRESSED[name].hop, low), { skin, wear } = hop[0]
    const dress = DRESS[name] ?? ((frames) => looks(frames, skin, wear))
    // A ghost never stands on the road, and the small ones cannot follow another rhythm.
    const parts = { hop, ...twins(hop), ...(!['ghost', 'orange'].includes(name) && { startle: takeoffs(dress(STARTLE), low) }), ...Object.fromEntries(extras.map((move) => [move, takeoffs(dress(EXTRAS[move]), move === 'highjump' ? high : low)])) }
    checkLook(name, [...on, ...Object.values(parts).flat(), ...out])
    for (const [part, move] of Object.entries({ in: on, ...parts, out })) moves[`${name}-${part}`] = move
  }
  const tiers = { extra: Object.keys(EXTRAS), rare: Object.keys(RARE), epic: Object.keys(EPIC), legend: ['gold', 'ghost'] }

  return { moves, tiers, ...mascot() }
}
