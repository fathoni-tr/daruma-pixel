// What the player in the browser and the SVG file share: colours, options and measures.
import type { Costume, LookOptions, SeasonOptions, Skin } from './types.js'
import { SKINS, type Frame } from './engine.js'
import { PAL } from './sprite.js'

/** Milliseconds per frame. */
export const FRAME = 30
/** Height of the daruma, of the road under it, and of a scene that fits its highest jump, in sprite pixels. */
export const BODY = 36, ROAD = 10, TALL = 96
/** The sprite canvas. Its lower edge is the ground. */
export const BOX = 52

export interface Decor { hat: boolean; snow: number; trees: boolean }

export function decorate(season: LookOptions['season'], now = new Date()): Decor {
  const { name = 'christmas', hat = true, snow = true, trees = true }: SeasonOptions = typeof season === 'string' ? { name: season } : season ?? {}
  if (!season || (name === 'auto' ? now.getMonth() !== 11 : name !== 'christmas')) return { hat: false, snow: 0, trees: false }
  return { hat, snow: Math.min(4, Math.max(0, Number(snow) || 0)), trees }
}

/** The daruma at rest, in its costume. */
export const standing = (moves: Record<string, Frame[]>, costume?: Costume | null): Frame =>
  ({ yaw: 0, ...(costume && moves[`${costume}-hop`][0]), deg: 0, squash: 0, face: '', x: 0, lift: 0, age: 99, at: 0, fx: '', back: [], marks: [] })

/** Left edge of the sprite canvas in a scene that is `width` wide. It never leaves the scene when there is room for it. */
export function place(position: LookOptions['position'], width: number) {
  const at = typeof position === 'number' ? position : { left: 0, center: 0.5, right: 1 }[position ?? 'center'] ?? 0.5
  // Some moves dart ahead, and the small ones of the matryoshka follow behind.
  const least = 24, most = width - BOX - 24
  return Math.round(most < least ? (width - BOX) / 2 : Math.min(most, Math.max(least, at * width - BOX / 2)))
}

// Colours that keep their hue on the way to red mix in oklch, the ones without a hue in oklab.
const GREY = ['black', 'astro', 'spirit']
/** The palette as CSS. `scope` is a selector, and `--mix` is how far a costume has gone back to the usual colour. */
export function palette(scope: string, skin: Skin = 'red') {
  const usual: Record<string, string> = { ...PAL, ...(skin === 'red' ? {} : SKINS[skin]) }
  const rule = (name: string, colors: Record<string, string>, make: (key: string, color: string) => string) =>
    `${scope}${name}{${Object.entries(colors).map(([key, color]) => `--${key}:${make(key, color)}`).join(';')}}`
  return rule('', usual, (_, color) => color) + Object.entries(SKINS).map(([name, colors]) =>
    rule(` .dp-${name}`, colors, (key, color) => `color-mix(in ${GREY.includes(name) ? 'oklab' : 'oklch'},${color},${usual[key]} var(--mix,0%))`)).join('')
}
