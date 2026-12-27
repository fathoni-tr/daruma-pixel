// @ts-nocheck
// The front view of the daruma, on a 36 by 36 grid. The moves are in engine.js.
export const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, n))

export const PAL = {
  o: '#7c0909', r: '#a3080c', R: '#ca1a1d', K: '#141412', W: '#f4f1e8', w: '#cfc9ba',
  O: '#d98a16', P: '#000000', C: '#8f1230', G: '#a49a9c', Y: '#d98a16', L: '#ffd94a',
  N: '#ca1a1d', M: '#3d3d4a', H: '#9fd8ee',
  // The two lower bands of the body. They only differ from the rest in the ghost.
  A: '#a3080c', B: '#a3080c',
  // Space suit: white parts and their edge. Wood: the cut rim and the hollow.
  X: '#f3f1f4', q: '#6a6794', E: '#ffdca0', D: '#47200a',
}

// Left half of the face; the right half is its mirror.
const FACE = [
  '....WWWWWWWWWW',
  '..WKKKKWWWWWWW',
  '.WKKKKKKKWWWWW',
  '.WKKKKKKKKKWWW',
  'WWKKKOOOKKKKWW',
  'WWKKOOOOOOKKKW',
  'WWKOOWWWWOOKKW',
  'WWKOWWWPPPOOWW',
  'WWOOWWWPPPWOWW',
  'WWOOWWWPPPWOWG',
  'WKKOOWWWWWOOGG',
  'KKKKOOOOOOOCGG',
  'KKWKKWOOOWCCGG',
  'KKWKKWWWWWWWWW',
  '.KKWKKWWWCCCCC',
  '..KKWKKWCCWWWW',
  '....WWWWWWWWWW',
]

// Lit from the upper left, like the rest of the world. x and y count from the sprite's corner.
export const lit = (x, y) => (-0.6 * ((x - 17.5) / 18) - 0.55 * ((y - 18) / 18) > -0.42 ? 'R' : 'r')

export const N = 36
// Half the width of the body at row y.
const half = (y) => 17.9 * (1 - Math.abs((y - 18.5) / 18.6) ** 2.6) ** (1 / 2.6)
export function daruma(outline = true) {
  const rows = range(N, (y) => range(N, (x) => {
    const dx = x - 17.5, w = half(y)
    if (!(Math.abs(dx) < w)) return '.'
    if (Math.abs(dx) > w - 1.2 || y < 1 || y > 34) return outline ? 'o' : lit(x, y)
    return lit(x, y)
  }))
  FACE.forEach((h, j) => [...h, ...[...h].reverse()].forEach((c, i) => {
    if (c !== '.') rows[j + 5][i + 4] = c
  }))
  // Robe: gold folds on both sides of the belly.
  for (let y = 24; y < 34; y++)
    for (const [c, k] of [[5, 0.42], [9, 0.3], [13, 0.14]]) {
      const x = Math.round(c + (y - 24) * k)
      for (const i of [x, 35 - x]) if ('Rr'.includes(rows[y][i])) rows[y][i] = c === 9 ? 'o' : 'Y'
    }
  return rows.map((r) => r.join(''))
}
