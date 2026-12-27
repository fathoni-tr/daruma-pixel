// The names are repeated from engine.js, so they can be listed without building it. A test keeps them equal.
export const tiers = {
  extra: ['frontflip', 'turn', 'highjump', 'pause', 'roll'],
  rare: ['skid', 'tornado', 'spindash', 'dizzy'],
  epic: ['blue', 'green', 'pink', 'astro', 'orange', 'ninja', 'purple', 'mikan'],
  legend: ['gold', 'ghost'],
}

/** What the daruma can keep on, and the moves drawn for it. Costumes have no back, so nothing here turns around. */
export const costumes: Record<string, string[]> = {
  astro: ['frontflip', 'highjump', 'pause'],
  blue: ['frontflip', 'highjump', 'pause', 'roll'],
  green: ['highjump', 'pause'],
  ghost: [],
  pink: ['frontflip', 'highjump', 'pause'],
  ninja: ['frontflip', 'highjump', 'pause'],
  purple: ['frontflip', 'highjump', 'pause', 'roll'],
  gold: ['frontflip', 'highjump'],
  orange: [],
  mikan: [],
}

/** Deals all cards before any comes back, and never the same one twice in a row. */
function bag(cards: string[], rand: () => number) {
  let left: string[] = []
  let last = ''
  return () => {
    if (!left.length) left = [...cards]
    let i = Math.floor(rand() * left.length)
    if (left[i] === last) i = (i + 1) % left.length
    return (last = left.splice(i, 1)[0])
  }
}

/**
 * The endless order of moves. A round lasts about 22 seconds: a rare move comes up every half minute or so,
 * a change of costume every three minutes, and gold and the ghost about once an hour each.
 */
export function* routine(rand = Math.random): Generator<string, never> {
  const extra = bag(tiers.extra, rand), rare = bag(tiers.rare, rand), epic = bag(tiers.epic, rand), legend = bag(tiers.legend, rand)
  for (let round = 1; ; round++) {
    const rareAt = rand() < 0.75 ? Math.floor(rand() * tiers.extra.length) : -1
    for (let i = 0; i < tiers.extra.length; i++) {
      for (let n = 1 + Math.floor(rand() * 4); n; n--) yield 'hop'
      yield extra()
      if (i === rareAt) {
        yield 'hop'
        yield rare()
      }
    }
    if (round % 8 === 4) {
      yield 'hop'
      yield round % 80 === 76 ? legend() : epic()
    }
  }
}

/** The same for a daruma in costume, which it keeps on, or for a list of moves picked by the page. */
export function* dressed(moves: string[], rand = Math.random): Generator<string, never> {
  const extra = moves.length ? bag(moves, rand) : undefined
  for (;;) {
    for (let n = 1 + Math.floor(rand() * 4); n; n--) yield 'hop'
    if (extra) yield extra()
  }
}
