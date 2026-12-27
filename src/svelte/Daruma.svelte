<script lang="ts">
  import { createDaruma } from '../index.js'
  import type { Daruma, DarumaOptions, Move } from '../index.js'

  type Props = DarumaOptions & { class?: string; style?: string }

  let { class: className = '', style = '', ...options }: Props = $props()

  let el: HTMLDivElement
  let instance: Daruma | undefined
  let before: string[] = []

  /** Plain copy of the props, so in-place edits of `moves` and `season` are noticed. */
  const current = (): DarumaOptions => ({
    ...options,
    moves: $state.snapshot(options.moves) as DarumaOptions['moves'],
    season: $state.snapshot(options.season) as DarumaOptions['season'],
  })

  // Only `placement` needs a new one; everything else is an update.
  const placement = $derived(options.placement)
  $effect(() => {
    instance = createDaruma(el, { placement })
    return () => {
      instance?.destroy()
      instance = undefined
    }
  })
  $effect(() => {
    void placement
    const next = current(), gone = before.filter((key) => !(key in next))
    before = Object.keys(next)
    instance?.update({ ...Object.fromEntries(gone.map((key) => [key, undefined])), ...next })
  })

  /** Plays a move after the current one. */
  export function play(move: Move): boolean {
    return instance?.play(move) ?? false
  }
</script>

<div bind:this={el} class={className} {style}></div>
