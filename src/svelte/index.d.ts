import type { Component } from 'svelte'
import type { DarumaOptions, Move } from '../index.js'

export type DarumaProps = DarumaOptions & { class?: string; style?: string }

export declare const Daruma: Component<DarumaProps, { play(move: Move): boolean }>

export type { Costume, DarumaOptions, Move, Season, SeasonOptions, Skin } from '../index.js'
export { createDaruma } from '../index.js'
