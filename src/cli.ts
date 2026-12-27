// npx daruma-pixel
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { renderSvg, type SvgOptions } from './svg.ts'

const HELP = `Draws an animated daruma as one SVG file, for a GitHub profile or any README.

Usage: npx daruma-pixel [options]

  -o, --out <file>        where to save it (default: daruma.svg)
      --season <name>     christmas: hat, snow and trees; auto: only when it is run in December
      --no-hat --no-snow --no-trees
                          leave out a part of the season
      --snow <amount>     how much snow, 1 is normal
      --moves <a,b,c>     moves in order: hop, frontflip, turn, highjump, pause, roll, skid, tornado,
                          spindash, dizzy, startle, blue, green, pink, astro, orange, ninja, purple,
                          mikan, gold, ghost
      --costume <name>    keeps it on: astro, blue, green, pink, ninja, purple, orange, mikan, gold, ghost
      --skin <name>       red, blue, pink, purple, green, gold, black, white, orange
      --width <px>        default 840
      --height <px>       default: as high as its jumps
      --size <px>         height of the daruma, default 96
      --position <where>  left, center, right, or 0 to 1
      --background <css>  default: transparent
      --color <css>       road, trees, snow and dust
      --no-road
      --always-move       also for visitors who asked for less motion
      --label <text>      title for screen readers
  -h, --help
`

const SKINS = ['red', 'blue', 'pink', 'purple', 'green', 'gold', 'black', 'white', 'orange']

function number(name: string, value: string | undefined) {
  if (value === undefined) return
  const n = Number(value)
  if (!value.trim() || !Number.isFinite(n)) throw new Error(`--${name} needs a number, not "${value}"`)
  return n
}

try {
  const text = { type: 'string' } as const, flag = { type: 'boolean' } as const
  const { values: v } = parseArgs({
    options: {
      out: { ...text, short: 'o', default: 'daruma.svg' }, season: text, 'no-hat': flag, 'no-snow': flag, 'no-trees': flag, snow: text, moves: text, costume: text, skin: text,
      width: text, height: text, size: text, position: text, background: text, color: text, 'no-road': flag, 'always-move': flag, label: text, help: { ...flag, short: 'h' },
    },
  })
  if (v.help) console.log(HELP)
  else {
    if (v.season && !['christmas', 'auto'].includes(v.season)) throw new Error(`unknown season "${v.season}". Choose from christmas, auto`)
    if (v.skin && !SKINS.includes(v.skin)) throw new Error(`unknown skin "${v.skin}". Choose from ${SKINS.join(', ')}`)
    const options = {
      season: v.season ? { name: v.season, hat: !v['no-hat'], trees: !v['no-trees'], snow: v['no-snow'] ? false : number('snow', v.snow) ?? true } : null,
      moves: v.moves?.split(',').map((move) => move.trim()).filter(Boolean), costume: v.costume, skin: v.skin, width: number('width', v.width), height: number('height', v.height), size: number('size', v.size),
      position: v.position === undefined || ['left', 'center', 'right'].includes(v.position) ? v.position : number('position', v.position),
      background: v.background, color: v.color, road: !v['no-road'], motion: v['always-move'] ? 'always' : 'auto', label: v.label,
    } as SvgOptions
    const svg = renderSvg(options), file = resolve(v.out)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, svg)
    console.log(`Saved ${file} (${Math.round(Buffer.byteLength(svg) / 1024)} KB)\n\nAdd it to your README.md:\n\n  <img src="./${v.out.replace(/\\/g, '/').replace(/^\.\//, '')}" alt="Daruma" width="100%" />\n`)
  }
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
}
