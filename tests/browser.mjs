// Checks in a real browser what node cannot see. Needs a build first: pnpm build && pnpm test:browser
// Set BROWSER to the path of a Chromium browser when Edge or Chrome is not in its usual place.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }
const PAGE = '<!doctype html><body style="margin:0;min-height:100vh"><div id="stage"></div><script type="module">import { createDaruma } from "/dist/index.js"; window.make = (options) => { window.daruma?.destroy(); window.log = []; window.daruma = createDaruma("#stage", { onMove: (move) => log.push(move), ...options }) }; window.ready = true</script>'
const server = createServer((request, response) => {
  // The playground imports its own build of the same source.
  const path = new URL(request.url, 'http://x').pathname.replace('/demo/build/', '/dist/').replace(/\/$/, '/index.html')
  if (path === '/index.html') return response.setHeader('content-type', 'text/html').end(PAGE)
  const file = normalize(join(root, path))
  if (!file.startsWith(root) || !existsSync(file)) return response.writeHead(404).end()
  response.setHeader('content-type', TYPES[extname(file)] ?? 'text/plain').end(readFileSync(file))
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const site = `http://127.0.0.1:${server.address().port}`

const program = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((path) => path && existsSync(path))
assert.ok(program, 'No browser found, set BROWSER')
const profile = mkdtempSync(join(tmpdir(), 'daruma-'))
const browser = spawn(program, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
const address = await new Promise((done) => {
  let text = ''
  browser.stderr.on('data', (data) => { const found = (text += data).match(/ws:\/\/([^/]+)/); if (found) done(found[1]) })
})
const page = (await (await fetch(`http://${address}/json`)).json()).find((target) => target.type === 'page')
const socket = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map(), errors = []
await new Promise((done) => (socket.onopen = done))
let id = 0
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data)
  if (message.id) waiting.get(message.id)(message)
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description)
}
const send = (method, params = {}) => new Promise((done) => { waiting.set(++id, done); socket.send(JSON.stringify({ id, method, params })) })
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
/** Runs code in the page. `gesture` counts as a press of the visitor. */
async function run(code, gesture = false) {
  const { result } = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: gesture })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description)
  return result.result.value
}
async function until(code, ms) {
  const start = Date.now()
  while (!(await run(code))) {
    if (Date.now() - start > ms) return Infinity
    await wait(30)
  }
  return Date.now() - start
}
async function open(path, width, height, scale = 1, motion = 'no-preference') {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false })
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion }] })
  await send('Page.navigate', { url: site + path })
  await until(path === '/' ? 'window.ready' : "document.querySelector('#stage button svg > g')?.innerHTML", 5000)
}
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
const figure = "document.querySelector('#stage button svg > g').innerHTML"
/** Counts what is still to be heard: started and not yet stopped. */
const LISTEN = `(() => { window.heard = []; window.contexts = 0
  const { start, stop } = AudioScheduledSourceNode.prototype
  AudioScheduledSourceNode.prototype.start = function (...a) { heard.push(this); return start.apply(this, a) }
  AudioScheduledSourceNode.prototype.stop = function (at = 0) { this.until = at; return stop.call(this, at) }
  AudioBufferSourceNode.prototype.start = AudioScheduledSourceNode.prototype.start
  const Real = AudioContext; window.AudioContext = class extends Real { constructor() { super(); contexts++ } }
  window.ringing = () => heard.filter((s) => s.until > s.context.currentTime + 0.3).length })()`

const tests = {
  async 'the road touches the lower edge at every zoom level, inline and fixed'() {
    for (const scale of [1, 1.1, 1.2, 1.25, 1.5, 1.75, 2, 3]) for (const size of [48, 60, 72, 96]) for (const placement of ['inline', 'fixed']) {
      await open('/', 900, 611, scale)
      const gap = await run(`(make({ size: ${size}, placement: '${placement}' }), (() => { const root = document.querySelector('#stage > div'), road = root.querySelector('div > svg:last-child'); return root.getBoundingClientRect().bottom - road.getBoundingClientRect().bottom })())`)
      assert.ok(Math.abs(gap) < 0.2, `${placement}, size ${size} at ${scale * 100}%: ${gap.toFixed(2)}px`)
    }
  },
  async 'a slow click is not lost while the drawing changes under it'() {
    await open('/', 900, 600)
    await run('window.pokes = 0; make({ onPoke: () => pokes++ })')
    await until('log.length', 3000)
    const [x, y] = await run("(() => { const r = document.querySelector('#stage button').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()")
    await mouse('mousePressed', x, y)
    await wait(300)
    await mouse('mouseReleased', x, y)
    assert.equal(await run('pokes'), 1)
  },
  async 'gold rises from the bottom instead of appearing at once'() {
    await open('/', 900, 600)
    await run('make()')
    await until("daruma.play('gold')", 3000)
    await until("document.querySelector('#stage button svg > g svg')", 8000)
    assert.equal(await run("getComputedStyle(document.querySelector('#stage button svg > g svg')).overflow.startsWith('hidden')"), true)
  },
  async 'pausing stops everything at once, and pokes do not count meanwhile'() {
    await open('/', 900, 600)
    await run('window.pokes = 0; make({ onPoke: () => pokes++ })')
    await until('log.length', 3000)
    await wait(200)
    await run('daruma.update({ paused: true })')
    const before = await run(figure)
    await run("for (let i = 0; i < 7; i++) document.querySelector('#stage button').click()", true)
    await wait(400)
    assert.equal(await run(figure), before)
    assert.equal(await run('pokes'), 0)
    await run('daruma.update({ paused: false })')
    await wait(300)
    assert.notEqual(await run(figure), before)
  },
  async 'a new costume does not wait for a long move to end'() {
    for (const move of ['blue', 'green', 'pink', 'astro', 'orange', 'ninja', 'purple', 'mikan', 'gold', 'ghost']) {
      await open('/', 900, 600)
      await run('make({ speed: 4 })')
      await until(`daruma.play('${move}')`, 3000)
      await until(`log.at(-1) === '${move}'`, 4000)
      // Four times as fast: this is five seconds into the move, once it is dressed.
      await wait(1250)
      await run("daruma.update({ costume: 'astro' })")
      const ms = 4 * await until("log.at(-1) === 'astro-in'", 6000)
      assert.ok(ms < 6500, `${move}: ${(ms / 1000).toFixed(1)} s`)
    }
  },
  async 'a costume chosen out of sight is on when it comes back'() {
    await open('/', 900, 600)
    await run("document.body.insertAdjacentHTML('beforeend', '<div style=\"height:3000px\"></div>'); make()")
    await until('log.length', 3000)
    await run('scrollTo(0, 2500)')
    await wait(300)
    await run("daruma.update({ costume: 'blue' }); log.length = 0; scrollTo(0, 0)")
    await until('log.length', 3000)
    assert.match(await run('log[0]'), /^blue-(?!in)/)
  },
  async 'the sound of the ghost ends when it leaves, and when it is paused'() {
    for (const change of ['{ costume: null }', '{ paused: true }', '{ sound: false }']) {
      await open('/', 900, 600)
      await run(`${LISTEN}; make({ costume: 'ghost', sound: true })`, true)
      await until('ringing() > 2', 4000)
      await run(`window.long = heard.filter((s) => s.until > s.context.currentTime + 2); daruma.update(${change})`, true)
      await wait(700)
      assert.equal(await run('long.filter((s) => s.until > s.context.currentTime + 0.3).length'), 0, change)
    }
  },
  async 'a press anywhere on the page wakes the sound, as an iPhone needs'() {
    await open('/', 900, 600)
    await run(`${LISTEN}; make({ sound: true, moves: ['hop'] })`)
    await mouse('mousePressed', 5, 560)
    await mouse('mouseReleased', 5, 560)
    await wait(100)
    assert.equal(await run('contexts'), 1)
  },
  async 'nothing but a spin dash leaves a scene with room for it, wherever it stands'() {
    for (const position of ['left', 'right']) for (const costume of [null, 'orange', 'purple']) {
      await open('/', 900, 600)
      await run(`make({ speed: 4, position: '${position}', costume: ${JSON.stringify(costume)}, moves: ${costume ? "'auto'" : "['skid', 'dizzy', 'tornado', 'orange', 'purple']"} })`)
      const out = await run(`(async () => { let worst = 0; const root = document.querySelector('#stage > div').getBoundingClientRect(), end = performance.now() + ${costume ? 3000 : 14000}
        while (performance.now() < end) { await new Promise(requestAnimationFrame)
          for (const use of document.querySelectorAll('#stage button svg > g > use')) { const r = use.getBoundingClientRect(); if (r.width > 12 && r.width < 200) worst = Math.max(worst, root.left - r.left, r.right - root.right) } }
        return worst })()`)
      assert.ok(out < 1, `${position}, ${costume ?? 'plain'}: ${out.toFixed(0)}px outside`)
    }
  },
  async 'the playground fits its window without scrolling, and never scrolls sideways'() {
    for (const [width, height, scale] of [[1024, 640, 1], [1280, 585, 1.5], [1366, 600, 1], [1424, 629, 1.25], [1440, 900, 2], [1920, 950, 1]]) {
      await open('/demo/', width, height, scale, 'reduce')
      assert.ok(await run('document.documentElement.scrollHeight <= innerHeight'), `${width}x${height}`)
    }
    for (const [width, height, scale] of [[320, 640, 2], [360, 740, 3], [390, 844, 3], [744, 1133, 2], [768, 1024, 2], [860, 748, 2.5], [844, 390, 3], [956, 440, 3]]) {
      await open('/demo/', width, height, scale)
      assert.ok(await run('document.documentElement.scrollWidth <= innerWidth'), `${width}x${height}`)
    }
  },
}

await send('Runtime.enable')
await send('Page.enable')
let failed = 0
for (const [name, test] of Object.entries(tests)) {
  if (process.argv[2] && !name.includes(process.argv[2])) continue
  try {
    errors.length = 0
    await test()
    assert.deepEqual(errors, [])
    console.log(`✔ ${name}`)
  } catch (error) {
    failed++
    console.log(`✖ ${name}\n  ${error.message.split('\n').slice(0, 3).join('\n  ')}`)
  }
}
await Promise.race([send('Browser.close'), wait(2000)])
browser.kill()
server.close()
await wait(500)
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }) } catch {}
process.exit(failed ? 1 : 0)
