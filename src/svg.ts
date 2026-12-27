// The same daruma as one animated SVG file: CSS only, for places without JavaScript such as a GitHub README.
import type { LookOptions, Move } from './types.js'
import { costumes } from './director.ts'
import { createEngine } from './engine.js'
import { BODY, FRAME, ROAD, TALL, decorate, palette, place } from './look.ts'
import { layers } from './scene.ts'

export type { Costume, LookOptions, Move, Season, SeasonOptions, Skin } from './types.js'

export interface SvgOptions extends LookOptions {
  /** Width of the picture in pixels. Default 840, as wide as a GitHub README. */
  width?: number
  /** Height in pixels. Default: just enough for the highest jump. */
  height?: number
  /** The moves, in this order. Then it starts over. Every move makes the file larger. */
  moves?: Move[]
  /** Colour behind it. Default: transparent. */
  background?: string
  /** Rounded corners of the background in pixels. Default 12. */
  radius?: number
  /** Title for screen readers. */
  label?: string
}

const USUAL: Move[] = ['hop', 'hop', 'frontflip', 'hop', 'hop', 'turn', 'hop', 'highjump', 'hop', 'pause', 'hop', 'tornado', 'hop', 'roll']
const share = (n: number) => `${+(n * 100).toFixed(3)}%`
const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Returns the SVG as a string. Works in Node and in the browser. */
export function renderSvg(options: SvgOptions = {}): string {
  const { size = 96, width: wide = 840, road = true, costume, background, radius = 12, color = '#8b949e', label = 'A pixel daruma hopping along a road' } = options
  for (const [key, value] of Object.entries({ size, width: wide, height: options.height ?? 1, radius: radius + 1 })) if (!(value > 0 && value < 1e5)) throw new Error(`daruma-pixel: ${key} must be a positive number`)
  // Colours end up inside a style sheet.
  for (const value of [color, background]) if (value && /[;{}<>"]/.test(value)) throw new Error(`daruma-pixel: "${value}" is not a colour`)
  if (costume && !Object.hasOwn(costumes, costume)) throw new Error(`daruma-pixel: unknown costume "${costume}". Choose from ${Object.keys(costumes).join(', ')}`)

  const px = size / BODY, look = decorate(options.season)
  const width = Math.ceil(wide / px), height = options.height ? Math.ceil(options.height / px) : TALL, ground = height - (road ? ROAD : 0)
  const { moves, draw, defs } = createEngine({ sky: Math.min(600, Math.max(80, ground + 8)) })
  const known = Object.keys(moves).filter((move) => !/-|glance|wink/.test(move) && (costume ? moves[`${costume}-${move}`] : true))
  const order = options.moves ?? (costume ? ['hop', 'hop', ...costumes[costume].flatMap((move) => [move, 'hop'])] : USUAL)
  if (!order.length) throw new Error('daruma-pixel: moves is empty')
  for (const move of order) if (!known.includes(move)) throw new Error(`daruma-pixel: "${move}" is not possible here. Choose from ${known.join(', ')}`)

  // Frames that look the same are stored once, with all the moments in which they show.
  const frames = order.flatMap((move) => moves[costume ? `${costume}-${move}` : move]).map((f) => draw(f, 0, look.hat, options.skin === 'white')), total = frames.length
  const shown = new Map<string, [from: number, to: number][]>()
  frames.forEach((frame, i) => {
    const windows = shown.get(frame) ?? []
    if (windows.at(-1)?.[1] === i) windows.at(-1)![1] = i + 1
    else windows.push([i, i + 1])
    shown.set(frame, windows)
  })
  let css = `svg{--dot:${color};--text:${color}}${palette('.d', options.skin)}.f{visibility:hidden;animation:${+(total * FRAME / 1000).toFixed(2)}s step-end infinite}`, figure = '', n = 0
  for (const [frame, windows] of shown) {
    const key = `f${n++}`, stops = windows.flatMap(([from, to]) => [`${share(from / total)}{visibility:visible}`, to < total ? `${share(to / total)}{visibility:hidden}` : ''])
    css += `@keyframes ${key}{${windows[0][0] ? '0%{visibility:hidden}' : ''}${stops.join('')}}`
    figure += `<g class="f${n === 1 ? ' still' : ''}" style="animation-name:${key}">${frame}</g>`
  }

  const parts = layers({ width, height, ground, road, decor: look, prefix: 'l' }).map(({ name, front, body, drifts, opacity }) => {
    let out = body
    for (const { axis, size, by, every } of drifts) {
      const key = name + axis, [from, to] = axis === 'x' ? [0, -size] : [-size, 0]
      css += `@keyframes ${key}{from{transform:translate${axis.toUpperCase()}(${from}px)}to{transform:translate${axis.toUpperCase()}(${to}px)}}`
      out = `<g style="animation:${key} ${+(((size / by) * every * FRAME) / 1000).toFixed(2)}s steps(${size / by}) infinite">${out}</g>`
    }
    return { front, svg: `<g${opacity < 1 ? ` opacity="${opacity}"` : ''} shape-rendering="auto">${out}</g>` }
  })
  const pick = (front: boolean) => parts.filter((part) => part.front === front).map((part) => part.svg).join('')
  const round = +(radius / px).toFixed(2), box = `width="${width}" height="${height}" rx="${background ? round : 0}"`
  // Visitors who asked for less motion see it standing still.
  if (options.motion !== 'always') css += '@media(prefers-reduced-motion:reduce){*{animation:none!important}.still{visibility:visible}}'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${wide}" height="${Math.round(height * px)}" role="img" aria-labelledby="t" shape-rendering="crispEdges"><title id="t">${escape(label)}</title><style>${css}</style>` +
    `<defs><clipPath id="c"><rect ${box}/></clipPath></defs>${background ? `<rect ${box} fill="${background}" shape-rendering="auto"/>` : ''}` +
    `<g clip-path="url(#c)">${pick(false)}<g class="d" transform="translate(${place(options.position, width)} ${ground - 52})"><defs>${[...defs.values()].map((d) => `<g id="${d.id}">${d.svg}</g>`).join('')}</defs>${figure}</g>${pick(true)}</g></svg>\n`
}
