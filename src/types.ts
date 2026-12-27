/** The colour of the daruma while it wears nothing special. */
export type Skin = 'red' | 'blue' | 'pink' | 'purple' | 'green' | 'gold' | 'black' | 'white' | 'orange'

/** A costume it keeps on. */
export type Costume = 'astro' | 'blue' | 'green' | 'pink' | 'ninja' | 'purple' | 'orange' | 'mikan' | 'gold' | 'ghost'

/** Everything it can do. The second half are costumes it puts on for a moment. */
export type Move =
  | 'hop' | 'frontflip' | 'turn' | 'highjump' | 'pause' | 'roll' | 'skid' | 'tornado' | 'spindash' | 'dizzy' | 'startle'
  | 'blue' | 'green' | 'pink' | 'astro' | 'orange' | 'ninja' | 'purple' | 'mikan' | 'gold' | 'ghost'

/** `'christmas'` = always, `'auto'` = only when it is that time of the year (Christmas in December), by the clock of the visitor. */
export type Season = 'christmas' | 'auto'

export interface SeasonOptions {
  /** Default `'christmas'`. */
  name?: Season
  /** A Santa hat. Default `true`. */
  hat?: boolean
  /** Falling snow. A number sets how much: 0.5 is half, 2 is double. Default `true`. */
  snow?: boolean | number
  /** Christmas trees that pass by in the background. Default `true`. */
  trees?: boolean
}

/** What the website and the SVG file have in common. */
export interface LookOptions {
  /** Height of the daruma in CSS pixels. Default 96. */
  size?: number
  /** Where it hops: a side, or a share of the width from 0 to 1. Default `'center'`, or `'right'` when fixed. */
  position?: 'left' | 'center' | 'right' | number
  /** Its colour. Default `'red'`. */
  skin?: Skin
  /** A costume it keeps on. Default `null`. */
  costume?: Costume | null
  /** Decorations for the time of the year. Christmas brings a hat, snow and trees. Default `null`. */
  season?: Season | SeasonOptions | null
  /** The dotted road under it. Default `true`. */
  road?: boolean
  /** `'auto'` stands still for visitors who asked for less motion, `'always'` moves anyway. Default `'auto'`. */
  motion?: 'auto' | 'always'
  /** Colour of everything made of dots: road, trees, snow and dust. */
  color?: string
}

export interface DarumaOptions extends LookOptions {
  /** `'inline'` fills the element, `'fixed'` hops along the bottom of the window, above the page. Read once. Default `'inline'`. */
  placement?: 'inline' | 'fixed'
  /** Height of the scene when inline: a number of pixels, or CSS like `'100%'`. Default: just enough for the highest jump. */
  height?: number | string
  /** Moves it may choose from, or `'auto'` for all of them, with the special ones kept rare. Default `'auto'`. */
  moves?: 'auto' | Move[]
  /** 1 is normal, 0.5 is half as fast. Default 1. */
  speed?: number
  /** Freezes everything, even in the air. Default `false`. */
  paused?: boolean
  /** Answers clicks with a trick; the seventh in a row turns it gold. Default `true`. */
  interactive?: boolean
  /** Sound effects, made in the browser without files. They start after the first click on the page. Default `false`. */
  sound?: boolean
  /** 0 to 1. Default 0.5. */
  volume?: number
  /** Stacking order when fixed. Default 50. */
  zIndex?: number
  /** Accessible name. Default `'Daruma'`. */
  label?: string
  /** A move starts. */
  onMove?: (move: string) => void
  /** It was clicked, `count` times in a row. */
  onPoke?: (count: number) => void
}

export interface Daruma {
  /** Changes options. The ones that are left out stay as they are; `undefined` goes back to the default. */
  update(options: DarumaOptions): void
  /** Plays a move after the current one. Returns `false` when it cannot: standing still, or not in this costume. */
  play(move: Move): boolean
  /** Removes it and everything it added. */
  destroy(): void
}
