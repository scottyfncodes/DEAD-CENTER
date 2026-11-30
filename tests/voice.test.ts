import { describe, expect, it } from 'vitest'
import { LEVELS } from '../src/levels/collection'
import { worldFor } from '../src/levels/validate'
import { simulate, type ShotResult } from '../src/physics/sim'
import { BONK_COOLDOWN, POOLS, ShotVoice, classifyMiss } from '../src/game/voice'
import { THEMES } from '../src/themes'

const byId = (id: string) => LEVELS.find((l) => l.id === id)!
const shoot = (id: string, angle: number, power: number) => simulate(worldFor(byId(id)), byId(id).ball, { angle, power }, { record: false })

describe('the caption reads the shot', () => {
  it('calls an overhit off an open edge a BONK, and a gentle miss nothing special', () => {
    expect(classifyMiss(shoot('the-ledge', 55, 1), 1, null)).toBe('bonk')
    const soft = shoot('the-elbow', 90, 0.12)
    expect(soft.outcome).toBe('rest')
    expect(['shy', 'plain']).toContain(classifyMiss(soft, 0.12, null))
  })

  it('calls a ball that crossed the rim and stayed out a lip-out', () => {
    const lip = shoot('a-little-further', 85, 1)
    expect(lip.outcome).toBe('fell')
    expect(classifyMiss(lip, 1, null)).toBe('lipout')
  })

  it('notices the same miss twice', () => {
    const shot = shoot('the-elbow', 30, 0.5)
    expect(shot.outcome).toBe('rest')
    const first = classifyMiss(shot, 0.5, null)
    if (first === 'plain' || first === 'wild' || first === 'shy') expect(classifyMiss(shot, 0.5, shot.end)).toBe('same')
  })

  it('never says the same line twice in a row, from any pool', () => {
    const v = new ShotVoice(42)
    for (const pool of Object.keys(POOLS) as Array<keyof typeof POOLS>) {
      let last = ''
      for (let i = 0; i < 40; i++) {
        const line = v.pick(pool)
        if (POOLS[pool].length > 1) expect(line).not.toBe(last)
        last = line
      }
    }
  })

  it('keeps the BONK rare: never on consecutive bad shots', () => {
    const v = new ShotVoice(7)
    const bad = shoot('the-ledge', 55, 1)
    const shown = Array.from({ length: 9 }, () => v.miss(bad, 2, 1).bonk)
    expect(shown[0]).toBe(true)
    for (let i = 1; i < shown.length; i++) if (shown[i]) expect(shown.slice(Math.max(0, i - BONK_COOLDOWN + 1), i)).not.toContain(true)
    expect(shown.filter(Boolean).length).toBeLessThanOrEqual(Math.ceil(9 / BONK_COOLDOWN))
  })

  it('puts the BONK where it went wrong, on the board or its edge', () => {
    const v = new ShotVoice(3)
    const read = v.miss(shoot('the-ledge', 55, 1), 1, 1)
    const l = byId('the-ledge')
    expect(read.at).not.toBeNull()
    expect(read.at!.x).toBeGreaterThan(-1)
    expect(read.at!.x).toBeLessThan(l.size.w + 1)
  })

  it('knows how it went in', () => {
    const v = new ShotVoice(1)
    const base = { attempts: 3, firstTime: false, newBest: false, deadCenter: false, contacts: 0, rims: 1, threaded: false }
    expect(POOLS.deadCenter).toContain(v.sink({ ...base, deadCenter: true }))
    expect(POOLS.ace).toContain(v.sink({ ...base, attempts: 1 }))
    expect(POOLS.threaded).toContain(v.sink({ ...base, threaded: true }))
    expect(POOLS.banked).toContain(v.sink({ ...base, contacts: 3 }))
    expect(POOLS.sink).toContain(v.sink(base))
  })

  it('a sunk shot is never read as a miss', () => {
    const l = byId('the-elbow')
    const sunk: ShotResult = simulate(worldFor(l), l.ball, l.solution, { record: false })
    expect(sunk.outcome).toBe('sunk')
    expect(classifyMiss(sunk, l.solution.power, null)).toBe('plain')
  })
})

describe('a place speaks for itself', () => {
  it('a fall on the Boardwalk is lost at sea, every time; in the shop it is the shop\'s line, or nothing', () => {
    // Gently through the gap in the right rail.
    const r = shoot('the-boardwalk', 40, 0.5)
    expect(r.outcome).toBe('fell')
    const v = new ShotVoice(7)
    v.reset(THEMES.seaside.lines)
    for (let i = 0; i < 5; i++) {
      const read = v.miss(r, 1, 0.5)
      expect(read.kind).toBe('fall')
      expect(THEMES.seaside.lines.fall).toContain(read.text)
    }
    v.reset()
    const shop = v.miss(r, 1, 0.5)
    expect(shop.text === null || POOLS.fall.includes(shop.text)).toBe(true)
  })
})

