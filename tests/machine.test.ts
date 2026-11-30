import { describe, expect, it } from 'vitest'
import { DT } from '../src/physics/constants'
import { DOMINO_FALL, GATE_DUR, chutePoint, chuteTransit, gateLift, pendulumAt, swingPose } from '../src/physics/machine'
import { simulate } from '../src/physics/sim'
import { buildWorld } from '../src/physics/world'
import type { LevelDef, MachinePart } from '../src/levels/types'

const base: LevelDef = {
  id: 'test',
  number: 0,
  name: 'Test',
  collection: 'basics',
  size: { w: 12, h: 24 },
  ball: { x: 6, y: 3 },
  pocket: { x: 6, y: 21 },
  difficulty: 1,
  solution: { angle: 90, power: 0.3 },
}
const level = (over: Partial<LevelDef>): LevelDef => ({ ...base, ...over })
const fired = (l: LevelDef, shot = { angle: 90, power: 0.3 }) => simulate(buildWorld(l), l.ball, shot)

describe('contraptions', () => {
  it('a ball rolling over a button presses it, and the button passes it on', () => {
    const machine: MachinePart[] = [
      { kind: 'button', id: 'b', x: 6, y: 7, r: 0.7, then: [{ id: 'g', delay: 0.5 }] },
      { kind: 'gate', id: 'g', x: 1, y: 15, length: 4, dir: 0 },
    ]
    const r = fired(level({ machine }), { angle: 90, power: 0.12 })
    expect(r.machine.b).toBeGreaterThan(0)
    expect(r.machine.g).toBeCloseTo(r.machine.b + 0.5, 6)
    expect(r.events.filter((e) => e.kind === 'machine').map((e) => (e.kind === 'machine' ? e.id : ''))).toEqual(['b', 'g'])
  })

  it('a closed gate holds a ball on a slope until it opens, then the ball rolls on and sinks', () => {
    // A slope runs downhill toward the pocket; a gate across it holds the ball until a button far away is pressed.
    const shut: LevelDef = level({
      ball: { x: 6, y: 3 },
      slopes: [{ x: 0, y: 8, w: 12, h: 16, dir: 90 }],
      machine: [{ kind: 'gate', id: 'g', x: 0, y: 12, length: 12, dir: 0 }],
    })
    const held = fired(shut)
    expect(held.outcome).toBe('rest')
    expect(held.end.y).toBeLessThan(12)

    const open = level({
      slopes: shut.slopes,
      machine: [
        { kind: 'button', id: 'b', x: 6, y: 6, r: 0.6, then: ['g'] },
        // It lifts, and the ball rolls on underneath.
        { kind: 'gate', id: 'g', x: 0, y: 12, length: 12, dir: 0 },
      ],
    })
    const r = fired(open)
    expect(r.machine.g).toBeDefined()
    expect(r.outcome).toBe('sunk')
  })

  it('keeps running while the machine is busy, even with the ball at rest', () => {
    // The ball stops on a button; the gate goes off long after.
    const l = level({
      machine: [
        { kind: 'button', id: 'b', x: 6, y: 5, r: 1, then: [{ id: 'g', delay: 3 }] },
        { kind: 'gate', id: 'g', x: 1, y: 15, length: 4, dir: 0 },
      ],
    })
    const r = fired(l, { angle: 90, power: 0.06 })
    expect(r.outcome).toBe('rest')
    expect(r.machine.g).toBeGreaterThan(3)
    expect(r.endTime).toBeGreaterThanOrEqual(r.machine.g + GATE_DUR - DT)
  })

  it('a row of dominoes falls one after another, and the last rings a bell', () => {
    const l = level({
      machine: [
        { kind: 'domino', id: 'd1', x: 6, y: 9, fall: 90, then: ['d2'] },
        { kind: 'domino', id: 'd2', x: 6, y: 10.2, fall: 90, then: ['d3'] },
        { kind: 'domino', id: 'd3', x: 6, y: 11.4, fall: 90, then: ['bell'] },
        { kind: 'bell', id: 'bell', x: 10, y: 20, r: 0.6 },
      ],
    })
    const r = fired(l, { angle: 90, power: 0.25 })
    expect(r.machine.d1).toBeDefined()
    expect(r.machine.d2).toBeCloseTo(r.machine.d1 + DOMINO_FALL, 6)
    expect(r.machine.d3).toBeCloseTo(r.machine.d2 + DOMINO_FALL, 6)
    expect(r.machine.bell).toBeCloseTo(r.machine.d3 + DOMINO_FALL, 6)
  })

  it('a gentle touch does not knock a domino over', () => {
    // The softest shot arrives at the domino nearly spent: it touches and stops.
    const l = level({ machine: [{ kind: 'domino', id: 'd', x: 6, y: 6.6, fall: 90 }] })
    const r = fired(l, { angle: 90, power: 0.04 })
    expect(r.end.y).toBeGreaterThan(6.6 - 0.17 - 0.6 - 0.1)
    expect(r.machine.d).toBeUndefined()
    // A firm one knocks it over.
    expect(fired(l, { angle: 90, power: 0.3 }).machine.d).toBeDefined()
  })

  it('a bat swings into a resting ball and sends it away', () => {
    // A soft shot up to the top rail presses a button there and settles against the rail; the bat, raised
    // out of the way, comes down on it and sends it back down the board.
    const l = level({
      machine: [
        { kind: 'button', id: 'b', x: 6, y: 1, r: 0.5, then: [{ id: 'bat', delay: 0.8 }] },
        { kind: 'bat', id: 'bat', x: 2, y: 0.9, length: 4.5, from: -90, to: 10, dur: 0.25 },
      ],
    })
    const r = fired(l, { angle: 270, power: 0.04 })
    expect(r.machine.bat).toBeGreaterThan(1)
    expect(r.end.y).toBeGreaterThan(10)
  })

  it('a chute takes the ball to its far end and sends it out along its heading', () => {
    const l = level({
      machine: [{ kind: 'chute', id: 'c', x1: 6, y1: 8, path: [{ x: 10, y: 12 }], x2: 6, y2: 16, dir: 90, speed: 5.5 }],
    })
    const r = fired(l, { angle: 90, power: 0.3 })
    const ride = r.events.find((e) => e.kind === 'chute')
    expect(ride).toBeDefined()
    expect(ride!.kind === 'chute' && ride!.transit).toBeCloseTo(chuteTransit(l.machine![0] as never), 6)
    expect(r.machine.c).toBeDefined()
    expect(r.outcome).toBe('sunk')
    // The ride: up the tower, then down the track to the floor at the exit.
    const c = l.machine![0] as Extract<MachinePart, { kind: 'chute' }>
    expect(chutePoint(c, 0)).toEqual({ x: 6, y: 8, h: 0 })
    expect(chutePoint(c, 1)).toMatchObject({ x: 6, y: 16, h: 0 })
    expect(chutePoint(c, 0.5).h).toBeGreaterThan(0)
  })

  it('swings ease in and out, and end exactly where they are told; a barrier lifts the same way', () => {
    const b = { kind: 'bat' as const, id: 'b', x: 0, y: 0, length: 3, from: 0, to: 90, dur: 0.4 }
    expect(swingPose(b, 0.1, undefined).angle).toBe(0)
    expect(swingPose(b, 1, 0).angle).toBeCloseTo(Math.PI / 2, 9)
    expect(swingPose(b, 0.2, 0).omega).toBeGreaterThan(swingPose(b, 0.02, 0).omega)
    const g = { kind: 'gate' as const, id: 'g', x: 0, y: 0, length: 3, dir: 0 }
    expect(gateLift(g, 1, undefined)).toBe(0)
    expect(gateLift(g, GATE_DUR / 2, 0)).toBeCloseTo(0.5, 9)
    expect(gateLift(g, GATE_DUR, 0)).toBe(1)
  })

  it('is deterministic, and a shared world is reset between shots', () => {
    const l = level({
      machine: [
        { kind: 'button', id: 'b', x: 6, y: 7, r: 0.7, then: ['d1', 'g'] },
        { kind: 'domino', id: 'd1', x: 3, y: 12, fall: 0 },
        { kind: 'gate', id: 'g', x: 1, y: 15, length: 4, dir: 0 },
      ],
    })
    const w = buildWorld(l)
    const a = simulate(w, l.ball, { angle: 90, power: 0.4 })
    // A shot that never touches the button must find the gate shut and the domino standing.
    const miss = simulate(w, l.ball, { angle: 0, power: 0.4 })
    expect(miss.machine).toEqual({})
    const b = simulate(w, l.ball, { angle: 90, power: 0.4 })
    const c = simulate(buildWorld(l), l.ball, { angle: 90, power: 0.4 })
    expect(Array.from(b.frames)).toEqual(Array.from(a.frames))
    expect(Array.from(c.frames)).toEqual(Array.from(a.frames))
    expect(b.machine).toEqual(a.machine)
  })
})

describe('clockwork', () => {
  const wheelLevel = (over: Partial<LevelDef> = {}) =>
    level({ machine: [{ kind: 'wheel', id: 'w', x: 6, y: 12, arms: 4, length: 2.3, at: 45 }], ...over })

  it('an escapement wheel is a weighted body: the ball turns it, and a harder knock turns it further', () => {
    const l = wheelLevel({ ball: { x: 7.2, y: 3 } })
    const ticks = (r: ReturnType<typeof fired>) => r.events.filter((e) => e.kind === 'tick').length
    const soft = fired(l, { angle: 90, power: 0.1 })
    const hard = fired(l, { angle: 90, power: 0.4 })
    expect(soft.events.some((e) => e.kind === 'knock')).toBe(true)
    expect(ticks(hard)).toBeGreaterThan(ticks(soft))
    // The wheel takes energy from the ball: the first knock leaves it slower than it arrived.
    const knock = hard.events.find((e) => e.kind === 'knock')!
    expect(hard.spins.w.some((a) => Math.abs(a - Math.PI / 4) > 0.1)).toBe(true)
    expect(knock.kind === 'knock' && knock.intensity).toBeGreaterThan(0)
  })

  it('a wheel left alone never moves, and its track is one angle per playback frame', () => {
    const l = wheelLevel()
    const miss = fired(l, { angle: 0, power: 0.3 })
    expect(new Set(miss.spins.w).size).toBe(1)
    expect(miss.spins.w.length).toBe(miss.frames.length / 2)
  })

  it('a shared world is put back between shots: the wheel starts in its notch every time', () => {
    const l = wheelLevel()
    const w = buildWorld(l)
    const a = simulate(w, l.ball, { angle: 90, power: 0.8 })
    simulate(w, l.ball, { angle: 88, power: 1 })
    const b = simulate(w, l.ball, { angle: 90, power: 0.8 })
    expect(Array.from(b.frames)).toEqual(Array.from(a.frames))
    expect(Array.from(b.spins.w)).toEqual(Array.from(a.spins.w))
  })

  it('a pendulum is held until its catch is tripped, then swings on a steady beat', () => {
    const p = { kind: 'pendulum' as const, id: 'p', x: 6, y: 12, dir: 0, amp: 2, period: 2, r: 0.5 }
    expect(pendulumAt(p, 5, undefined)).toMatchObject({ x: 8, y: 12, vx: 0 })
    expect(pendulumAt(p, 1.5, 0.5).x).toBeCloseTo(4, 9)
    expect(pendulumAt(p, 2.5, 0.5).x).toBeCloseTo(8, 9)
    const l = level({ machine: [{ kind: 'catch', id: 'c', x: 6, y: 3, r: 0.4, then: ['p'] }, p] })
    const r = fired(l, { angle: 90, power: 0.3 })
    // The catch is under the ball: released the moment it is shot, never before.
    expect(r.machine.c).toBeCloseTo(DT, 9)
    expect(r.machine.p).toBeGreaterThan(0)
  })
})
