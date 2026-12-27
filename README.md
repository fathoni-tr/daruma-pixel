<p align="center"><img src="https://raw.githubusercontent.com/fathoni-tr/daruma-pixel/main/assets/christmas.svg" alt="A pixel daruma in a Santa hat hopping past Christmas trees in the snow" width="100%" /></p>

<p align="center">A pixel daruma that hops along your website.<br/>Push it over and it gets right back up.</p>

<p align="center">Vanilla JS core without dependencies, React and Svelte 5 wrappers, and an animated SVG for your GitHub profile.</p>

<p align="center"><a href="https://daruma-pixel.vercel.app">Try it in the playground</a></p>

---

## Install

```sh
npm install daruma-pixel
```

## Quick start

```html
<div id="daruma"></div>
```

```js
import { createDaruma } from 'daruma-pixel'

const daruma = createDaruma('#daruma', { season: 'auto' })

daruma.play('frontflip')           // after the current move
daruma.update({ costume: 'astro' }) // change any option later
daruma.destroy()
```

It fills the width of the element. To let it hop along the bottom of the window instead, above the page:

```js
createDaruma(document.body, { placement: 'fixed', road: false })
```

Clicks still reach the page: only the daruma itself can be pressed. Seven presses in a row turn it gold.

## React

```jsx
import { Daruma } from 'daruma-pixel/react'

export default function Footer() {
  return <Daruma season="auto" size={96} />
}
```

A `ref` gives you `play(move)`. The component works in Next.js as it is (it is a client component).

## Svelte 5

```svelte
<script>
  import { Daruma } from 'daruma-pixel/svelte'
</script>

<Daruma season="auto" size={96} />
```

`bind:this` gives you `play(move)`.

## GitHub profile

A README cannot run JavaScript, so this command draws the daruma as one animated SVG file:

```sh
npx daruma-pixel --season christmas -o daruma.svg
```

Put the file in your profile repository (the one named after your username) and add it to `README.md`:

```html
<img src="./daruma.svg" alt="Daruma" width="100%" />
```

More examples:

```sh
npx daruma-pixel --season christmas --background "#141412"   # a dark panel with rounded corners
npx daruma-pixel --costume astro --no-road
npx daruma-pixel --moves hop,hop,ninja,hop,frontflip
npx daruma-pixel --help
```

The file loops through its moves in a fixed order. Each costume makes it larger. The same is available in code:
`import { renderSvg } from 'daruma-pixel/svg'`.

## Options

| Option | Default | |
| --- | --- | --- |
| `placement` | `'inline'` | `'inline'` fills the element, `'fixed'` hops along the bottom of the window. Read once. |
| `size` | `96` | Height of the daruma in pixels. It is rounded so the pixels stay sharp. |
| `height` | fits the highest jump | Height of the scene when inline: pixels, or CSS like `'100%'`. |
| `position` | `'center'` | `'left'`, `'center'`, `'right'`, or 0 to 1. `'right'` when fixed. |
| `skin` | `'red'` | `red`, `blue`, `pink`, `purple`, `green`, `gold`, `black`, `white`, `orange`. |
| `costume` | `null` | Keeps it on: `astro`, `blue` (sunglasses), `green` (umbrella), `pink` (cat), `ninja`, `purple` (headband), `orange` (matryoshka), `mikan`, `gold`, `ghost`. |
| `season` | `null` | `'christmas'`, `'auto'`, or the options below. |
| `moves` | `'auto'` | A list of moves to choose from. `'auto'` uses all, with the special ones kept rare. |
| `speed` | `1` | `0.5` is half as fast. |
| `paused` | `false` | Freezes everything. |
| `interactive` | `true` | Answers clicks with a trick. |
| `road` | `true` | The dotted road. |
| `color` | text colour | Everything made of dots: road, trees, snow and dust. |
| `sound` | `false` | Sound effects, made in the browser without files. They start after the first click on the page. |
| `volume` | `0.5` | 0 to 1. |
| `motion` | `'auto'` | Stands still for visitors who asked for less motion. `'always'` moves anyway. |
| `zIndex` | `50` | When fixed. |
| `label` | `'Daruma'` | Accessible name. |
| `onMove`, `onPoke` | – | A move starts (its name), it was clicked (how many times in a row). |

### Season

```js
createDaruma('#daruma', {
  season: { name: 'auto', hat: true, snow: 1.5, trees: false },
})
```

| Option | Default | |
| --- | --- | --- |
| `name` | `'christmas'` | `'christmas'` = always, `'auto'` = only in December, by the clock of the visitor. |
| `hat` | `true` | A Santa hat that turns, rolls and squashes with it. |
| `snow` | `true` | A number sets how much, up to 4. |
| `trees` | `true` | Dotted Christmas trees that pass by in the background. |

### Moves

`hop`, `frontflip`, `turn`, `highjump`, `pause`, `roll`, `skid`, `tornado`, `spindash`, `dizzy`, `startle`, and the ones in which it changes
its clothes for a moment: `blue`, `green`, `pink`, `astro`, `orange`, `ninja`, `purple`, `mikan`, `gold`, `ghost`.

`play()` returns `false` when a move is not possible now: while it stands still or is paused, or when its costume has no such move.

## It does not move?

Your system probably asks for less motion. On Windows that is Settings → Accessibility → Visual effects → Animation effects.
Use `motion: 'always'` (or `--always-move` for the SVG) to move anyway.

## Content Security Policy

The daruma sets its own styles, so a site with a strict policy needs `style-src 'unsafe-inline'`. It loads nothing from other servers.

## Development

```sh
pnpm install
pnpm dev     # playground on http://localhost:5178/demo/
pnpm test
pnpm build
pnpm test:browser   # after a build, needs Edge or Chrome
```

MIT © fathoni-tr. The playground uses icons from [pixelarticons](https://pixelarticons.com) (MIT) and Source Serif 4 (OFL).
