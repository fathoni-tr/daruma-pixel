import assert from 'node:assert/strict'
import { test } from 'node:test'
import { costumes, dressed, routine, tiers } from '../src/director.ts'
import { createEngine } from '../src/engine.js'
import { decorate, place } from '../src/look.ts'
import { cues } from '../src/sound.ts'
import { renderSvg } from '../src/svg.ts'

// Building the engine also checks that looks only change in the air.
const { moves, draw, defs, tiers: drawn } = createEngine({ sky: 120 })

test('every move starts with a landing, ends in the air, and lasts an even number of frames, so any order stays on the road', () => {
  for (const [name, move] of Object.entries(moves)) {
    assert.equal(move.length % 2, 0, name)
    if (['ghost-hop', 'ghost-glance', 'ghost-wink', 'ghost-out'].includes(name)) continue
    assert.equal(move[0].lift, 0, name)
    assert.equal(move[0].age, 0, name)
    assert.ok(move.at(-1)!.lift > 0, name)
  }
})

test('every frame can be drawn with and without the hat, and only refers to drawings that exist', () => {
  for (const [name, move] of Object.entries(moves)) for (const f of move) for (const hat of [false, true]) {
    const svg = draw(f, 0, hat)
    assert.ok(!/NaN|undefined/.test(svg), name)
    const ids = new Set([...defs.values()].map((d) => d.id))
    for (const [, id] of svg.matchAll(/href="#(\w+)"/g)) assert.ok(ids.has(id), `${name}: ${id}`)
  }
  for (const { svg } of defs.values()) assert.ok(!/NaN|undefined/.test(svg))
})

test('the director knows all moves and only deals ones that exist', () => {
  assert.deepEqual(tiers, drawn)
  const order = routine()
  for (let i = 0; i < 5000; i++) assert.ok(moves[order.next().value])
  for (const [name, extras] of Object.entries(costumes)) {
    const order = dressed(extras)
    for (let i = 0; i < 200; i++) assert.ok(moves[`${name}-${order.next().value}`], name)
  }
})

test('every cue has a sound, and no sound is left over', () => {
  const heard = new Set(Object.values(moves).flat().map((f) => f.cue).filter(Boolean))
  assert.deepEqual([...heard].sort(), Object.keys(cues).sort())
})

test('the season: none by default, "auto" only in December, and each part on its own', () => {
  const june = new Date(2026, 5, 1), december = new Date(2026, 11, 1), all = { hat: true, snow: 1, trees: true }, none = { hat: false, snow: 0, trees: false }
  assert.deepEqual(decorate(undefined, december), none)
  assert.deepEqual(decorate(null, december), none)
  assert.deepEqual(decorate('christmas', june), all)
  assert.deepEqual(decorate('auto', june), none)
  assert.deepEqual(decorate('auto', december), all)
  assert.deepEqual(decorate({ snow: false }, june), { hat: true, snow: 0, trees: true })
  assert.deepEqual(decorate({ name: 'auto', trees: false, snow: 2 }, december), { hat: true, snow: 2, trees: false })
  assert.deepEqual(decorate({ name: 'auto' }, june), none)
})

test('every costume can be put on, kept on for hours and taken off, without a jump in its place on the road', () => {
  assert.deepEqual(Object.keys(costumes).sort(), [...tiers.epic, ...tiers.legend].sort())
  for (const name of Object.keys(costumes)) {
    // In the air right before the next move it is always at the same place.
    for (const part of ['in', 'hop', ...costumes[name]]) assert.ok(Math.abs(moves[`${name}-${part}`].at(-1)!.x - moves[`${name}-hop`][0].x) <= 1, `${name}-${part}`)
    assert.equal(moves[`${name}-out`].at(-1)!.skin, undefined, name)
  }
  // The small ones come with the big one, and are where they were when a hop starts over.
  const { 'orange-in': on, 'orange-hop': hop, 'orange-out': out } = moves as Record<string, { minis: unknown[][] }[]>
  assert.ok([on.at(-1)!, ...hop, out[0]].every((f) => f.minis.length === 2))
})

test('it stays inside the scene, and in the middle of one that is too narrow', () => {
  assert.equal(place('left', 300), 24)
  assert.equal(place('center', 300), 124)
  assert.equal(place('right', 300), 224)
  assert.equal(place(0.5, 60), 4)
})

test('the SVG file has unique ids, no broken links, and the parts that were asked for', () => {
  const plain = renderSvg(), full = renderSvg({ season: 'christmas', moves: ['hop', 'blue'], background: '#141412', label: 'A & <B>' })
  for (const svg of [plain, full, renderSvg({ costume: 'ghost' }), renderSvg({ costume: 'orange' }), renderSvg({ costume: 'mikan', season: 'christmas' }), renderSvg({ skin: 'white', moves: ['hop', 'pink'] }), renderSvg({ skin: 'gold', road: false, size: 48 })]) {
    const ids = [...svg.matchAll(/ id="(\w+)"/g)].map(([, id]) => id)
    assert.equal(new Set(ids).size, ids.length)
    for (const [, id] of svg.matchAll(/href="#(\w+)"/g)) assert.ok(ids.includes(id), id)
    for (const [, key] of svg.matchAll(/animation(?:-name)?:(?!none)([a-z]\w*)/g)) assert.ok(svg.includes(`@keyframes ${key}{`), key)
    assert.ok(!/NaN|undefined/.test(svg))
  }
  assert.ok(!plain.includes('snow1') && full.includes('snow1') && full.includes('A &amp; &lt;B&gt;'))
})

test('wrong options for the SVG file are refused with a clear message', () => {
  assert.throws(() => renderSvg({ moves: ['jump' as never] }), /"jump" is not possible here/)
  assert.throws(() => renderSvg({ moves: ['tornado'], costume: 'pink' }), /tornado/)
  assert.throws(() => renderSvg({ width: -1 }), /width/)
  assert.throws(() => renderSvg({ color: 'red}*{x:y' }), /not a colour/)
})
