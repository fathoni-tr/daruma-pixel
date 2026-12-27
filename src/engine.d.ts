import type { Skin } from './types.js'

export interface Frame {
  x: number
  lift: number
  /** Frames since it landed. 0 is the landing itself. */
  age: number
  skin?: string
  wear?: string
  /** What is heard at this frame. */
  cue?: string
  [key: string]: unknown
}
export interface Engine {
  moves: Record<string, Frame[]>
  tiers: Record<'extra' | 'rare' | 'epic' | 'legend', string[]>
  /** One frame as SVG. Drawings it needs for the first time are added to `defs`. `pale` draws a line around the face, for the white skin. */
  draw(frame: Frame, dx?: number, hat?: boolean, pale?: boolean): string
  defs: Map<string, { id: string; svg: string }>
}
export declare const SKINS: Record<Exclude<Skin, 'red'> | 'astro' | 'spirit' | 'flash' | 'ghost1' | 'ghost2' | 'ghost3', Record<string, string>>
export declare function sprite(rows: string[], pal: Record<string, string>): string
export declare function createEngine(options?: { sky?: number; prefix?: string }): Engine
