import type { Costume, Daruma, DarumaOptions, Move } from './types.js'
import { costumes, dressed, routine, tiers } from './director.ts'
import { createEngine, type Frame } from './engine.js'
import { BODY, BOX, FRAME, ROAD, TALL, decorate, palette, place, standing } from './look.ts'
import { layers, offset, type Layer } from './scene.ts'
import { createSound } from './sound.ts'

export type { Costume, Daruma, DarumaOptions, LookOptions, Move, Season, SeasonOptions, Skin } from './types.js'

/** Tricks for a poke. */
const TRICKS = ['frontflip', 'highjump', 'turn', 'tornado', 'dizzy']
/** Moves that change its colour themselves have to finish. */
const WHOLE = [...tiers.epic, ...tiers.legend]
let count = 0

/** Puts a daruma in an element (or, with `placement: 'fixed'`, along the bottom of the window). */
export function createDaruma(target: HTMLElement | string, options: DarumaOptions = {}): Daruma {
  const host = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target
  if (!host) throw new Error(`daruma-pixel: no element matches "${target}"`)

  let now: DarumaOptions = { ...options }
  const id = `dp${++count}`, fixed = now.placement === 'fixed'
  const root = document.createElement('div'), style = document.createElement('style'), behind = document.createElement('div'), before = document.createElement('div')
  const button = document.createElement('button')
  root.className = id
  behind.ariaHidden = before.ariaHidden = 'true'
  button.type = 'button'
  button.innerHTML = `<svg viewBox="0 0 ${BOX} ${BOX}" shape-rendering="crispEdges" aria-hidden="true"><defs></defs><g></g></svg>`
  const svg = button.firstElementChild as SVGSVGElement, drawings = svg.firstElementChild!, figure = svg.lastElementChild!
  const world = document.createElement('div')
  world.append(behind, button, before)
  root.append(style, world)
  host.append(root)

  const less = matchMedia('(prefers-reduced-motion: reduce)'), sound = createSound()
  const still = () => less.matches && now.motion !== 'always'

  // ---------------------------------------------------------------- the scene

  let look = decorate(now.season), scene: { layer: Layer; svg: SVGSVGElement; at: string }[] = []
  // CSS pixels per sprite pixel, and the measures of the scene in sprite pixels.
  let px = 1, width = 0, height = 0, ground = 0, frame = 0

  function restyle() {
    const tall = now.height === undefined ? `${TALL * px}px` : typeof now.height === 'number' ? `${now.height}px` : now.height
    style.textContent =
      `.${id}{${fixed ? `position:fixed;inset:0;z-index:${now.zIndex ?? 50}` : `position:relative;width:100%;height:${tall}`};overflow:hidden;overflow:clip;pointer-events:none;--dot:${now.color ?? 'currentColor'};--text:var(--dot)}` +
      `.${id}>div{position:absolute;left:0}.${id}>div>*>svg{position:absolute;display:block;max-width:none;overflow:visible}.${id}>div>div>svg{left:0;top:0;will-change:transform}` +
      `.${id} button{all:unset;position:absolute;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}.${id} button:disabled{pointer-events:none}` +
      `.${id} button>svg{inset:0;width:100%;height:100%;pointer-events:none}.${id} button:focus-visible{outline:2px solid currentColor;outline-offset:2px}` +
      palette(`.${id}`, now.skin)
  }

  /** The scene in sprite pixels. A row that only fits in part is cut off at the top, so the road always touches the lower edge. */
  function room() {
    // The exact height: clientHeight is rounded, which cost a whole row at 125% zoom.
    const high = parseFloat(getComputedStyle(root).height) || 0
    return [Math.ceil(root.clientWidth / px), Math.ceil(high / px - 0.05)]
  }
  function measure() {
    // Whole screen pixels keep the edges sharp.
    const dpr = devicePixelRatio || 1
    px = Math.max(1, Math.round(((now.size ?? 96) / BODY) * dpr)) / dpr
    restyle()
    const [wide, high] = room()
    if (!wide || !high) return
    const road = now.road !== false
    width = wide
    height = high
    ground = height - (road ? ROAD : 0)
    behind.textContent = before.textContent = ''
    world.style.top = `${parseFloat(getComputedStyle(root).height) - height * px}px`
    scene = layers({ width, height, ground, road, decor: look, prefix: id }).map((layer) => {
      const holder = layer.front ? before : behind
      holder.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 ${layer.width} ${layer.height}" width="${layer.width * px}" height="${layer.height * px}" opacity="${layer.opacity}">${layer.body}</svg>`)
      return { layer, svg: holder.lastElementChild as SVGSVGElement, at: '' }
    })
    const side = BOX * px
    // Counted from the top like the layers, so both end on the same screen pixel.
    Object.assign(button.style, { left: `${place(now.position ?? (fixed ? 'right' : 'center'), width) * px}px`, top: `${(ground - BOX) * px}px`, width: `${side}px`, height: `${side}px` })
    drift()
  }
  function drift() {
    for (const part of scene) {
      const at = offset(part.layer, frame).map((n) => `${n * px}px`).join(',')
      if (at !== part.at) part.svg.style.transform = `translate(${(part.at = at)})`
    }
  }

  // ---------------------------------------------------------------- the daruma

  let engine: ReturnType<typeof createEngine> | undefined
  let drawn = 0, worn: Costume | undefined, asked: string | undefined, order: Generator<string, never>
  let name = 'hop', move: Frame[] = [], next = 'hop', at = 0, ahead = 0
  // A change of clothes cuts in on the next landing.
  let hasty = false

  const costume = () => (now.costume && Object.hasOwn(costumes, now.costume) ? now.costume : undefined)
  const named = (move: string) => (worn ? `${worn}-${move}` : move)
  /** What it should wear for the next move: gold and the like only show on the plain one. */
  const wanted = () => (asked && !costumeHas(asked) ? undefined : costume())
  const costumeHas = (move: string) => !costume() || !!engine!.moves[`${costume()}-${move}`]

  function plan() {
    const { moves } = now
    if (moves && moves !== 'auto') order = dressed(moves.filter((move) => move !== 'hop' && engine!.moves[named(move)]))
    else order = worn ? dressed(costumes[worn]) : routine()
  }
  /** Draws one frame. New drawings go to the page once and are only referred to afterwards. */
  function draw(f: Frame) {
    const out = engine!.draw(f, 0, look.hat, now.skin === 'white')
    if (engine!.defs.size > drawn) {
      drawings.insertAdjacentHTML('beforeend', [...engine!.defs.values()].slice(drawn).map((d) => `<g id="${d.id}">${d.svg}</g>`).join(''))
      drawn = engine!.defs.size
    }
    return out
  }
  function show(f: Frame) {
    figure.innerHTML = draw(f)
  }
  function stand() {
    show(standing(engine!.moves, costume()))
  }

  function choose() {
    const wear = wanted()
    if (worn !== wear) {
      const change = worn ? `${worn}-out` : `${wear}-in`
      worn = worn ? undefined : wear
      plan()
      deal()
      return change
    }
    if (asked) {
      const trick = named(asked)
      asked = undefined
      return trick
    }
    const chosen = next
    deal()
    return chosen
  }
  function deal() {
    next = named(order.next().value)
    ahead = 0
  }
  function step() {
    const { moves } = engine!, whole = WHOLE.includes(name)
    // A move that puts on a costume and takes it off again can be cut short in between.
    const free = whole ? at >= moves[`${name}-in`].length && at < move.length - moves[`${name}-out`].length : !/-(in|out)$/.test(name)
    // The ghost never lands, so it leaves from the air.
    const cut = hasty && free && at % 2 === 0 && (worn !== wanted() || !!asked) && (move[at]?.age === 0 || /^ghost(-hop)?$/.test(name))
    if (at >= move.length || cut) {
      hasty = false
      const last = name
      name = cut && whole ? `${name}-out` : choose()
      // The sound of floating is a long one.
      if (/^ghost(-hop)?$/.test(last) && name !== last) sound.hush()
      move = engine!.moves[name]
      at = 0
      now.onMove?.(name)
    }
    const f = move[at++]
    show(f)
    if (f.cue && now.sound) sound.cue(f.cue, now.volume ?? 0.5)
    frame++
  }

  // ---------------------------------------------------------------- the clock

  let raf = 0, last = 0, late = 0, visible = true, gone = false
  function loop(time: number) {
    raf = requestAnimationFrame(loop)
    const every = FRAME / Math.min(4, Math.max(0.1, now.speed ?? 1))
    // Time that passed while the tab slept is dropped, not caught up with.
    late = Math.min(late + time - last, 4 * every)
    last = time
    if (!visible) return
    const before = frame
    for (; late >= every && !gone; late -= every) step()
    if (frame !== before) return drift()
    // Between two frames the next move is drawn ahead, so no pose has to be made in a hurry.
    const coming = engine!.moves[next]
    for (const until = performance.now() + 4; coming && ahead < coming.length && performance.now() < until; ahead++) draw(coming[ahead])
  }
  /** Starts or stops the clock, whatever the options ask for. */
  function run() {
    cancelAnimationFrame(raf)
    raf = 0
    if (!engine || gone) return
    if (still()) {
      stand()
      // It starts over from here when motion comes back.
      move = []
      at = 0
      worn = costume()
      plan()
      deal()
    } else if (!now.paused) {
      last = performance.now()
      raf = requestAnimationFrame(loop)
    } else if (!move.length) stand()
    if (!raf) sound.hush()
  }

  // ---------------------------------------------------------------- pokes

  let pokes = 0, poked = -Infinity
  button.onclick = () => {
    if (!engine || !raf) return
    const time = performance.now()
    pokes = time - poked > 10000 ? 1 : pokes + 1
    poked = time
    svg.animate({ translate: [`0 ${px}px`, `0 ${px}px`] }, 90)
    if (now.sound) sound.poke(pokes, now.volume ?? 0.5)
    now.onPoke?.(pokes)
    if (pokes === 7) {
      // Down seven times, up eight.
      pokes = 0
      asked = 'gold'
      hasty = true
    } else if (!asked && !WHOLE.includes(name)) {
      const tricks = TRICKS.filter(costumeHas)
      asked = tricks[Math.floor(Math.random() * tricks.length)]
    }
  }
  function describe() {
    const interactive = now.interactive !== false
    button.disabled = !interactive
    button.ariaLabel = now.label ?? 'Daruma'
    if (interactive) button.removeAttribute('role')
    else button.setAttribute('role', 'img')
  }

  const resized = new ResizeObserver(() => {
    const [wide, high] = room()
    // Also when only a part of a row changed, because the scene hangs on the lower edge.
    if (wide !== width || high !== height) measure()
    else if (high) world.style.top = `${parseFloat(getComputedStyle(root).height) - height * px}px`
  })
  const seen = new IntersectionObserver((entries) => {
    visible = entries.at(-1)!.isIntersecting
    if (!visible) sound.hush()
  })
  const hidden = () => document.hidden && sound.hush()
  // An iPhone only allows sound that starts during a press, and an empty spot there sends no click.
  const pressed = () => now.sound && sound.wake()
  const PRESSES = ['click', 'touchend', 'keydown']
  // Zooming the page changes the screen pixels, also when the scene keeps its size.
  const zoomed = () => measure()

  describe()
  measure()
  // Building the moves takes a moment, so the page goes first.
  const first = setTimeout(() => {
    engine = createEngine({ sky: Math.min(600, Math.max(80, ground + 8)), prefix: `${id}d` })
    worn = costume()
    plan()
    deal()
    run()
  })
  resized.observe(root)
  seen.observe(root)
  addEventListener('resize', zoomed)
  less.addEventListener('change', run)
  document.addEventListener('visibilitychange', hidden)
  for (const press of PRESSES) document.addEventListener(press, pressed, { passive: true })

  return {
    update(options) {
      if (gone) return
      const old = now, had = look
      now = { ...now, ...options }
      const changed = (...keys: (keyof DarumaOptions)[]) => keys.some((key) => (typeof now[key] === 'object' ? JSON.stringify(now[key]) !== JSON.stringify(old[key]) : now[key] !== old[key]))
      if (changed('season')) look = decorate(now.season)
      if (changed('size', 'position', 'road', 'height', 'season')) measure()
      else if (changed('skin', 'color', 'zIndex')) restyle()
      if (changed('interactive', 'label')) describe()
      if (changed('sound')) {
        if (now.sound) sound.wake()
        else sound.hush()
      }
      if (!engine) return
      if (changed('moves')) {
        plan()
        deal()
      }
      if (changed('costume')) {
        hasty = true
        // Nobody sees it, so it changes at once.
        if (!visible) {
          worn = costume()
          plan()
          deal()
          move = []
          at = 0
          stand()
        }
      }
      if (changed('paused', 'motion', 'costume')) run()
      // Nothing moves, so the hat has to be put on here, and the face of the white one gets its line.
      if ((look.hat !== had.hat || changed('skin')) && !raf) {
        if (move[at - 1]) show(move[at - 1])
        else stand()
      }
    },
    play(move: Move) {
      if (!engine || !raf || !Object.hasOwn(engine.moves, move)) return false
      // A trick that the costume cannot do; a costume of its own comes off first and goes back on later.
      if (!costumeHas(move) && !WHOLE.includes(move)) return false
      asked = move
      if (WHOLE.includes(move)) hasty = true
      return true
    },
    destroy() {
      if (gone) return
      gone = true
      clearTimeout(first)
      cancelAnimationFrame(raf)
      resized.disconnect()
      seen.disconnect()
      removeEventListener('resize', zoomed)
      less.removeEventListener('change', run)
      document.removeEventListener('visibilitychange', hidden)
      for (const press of PRESSES) document.removeEventListener(press, pressed)
      sound.close()
      root.remove()
    },
  }
}
