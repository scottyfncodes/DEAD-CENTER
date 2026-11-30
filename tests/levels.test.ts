import { describe, expect, it } from 'vitest'
import { COLLECTIONS, LEVELS } from '../src/levels/collection'
import { runShot, structuralProblems, tolerance } from '../src/levels/validate'
import { DEAD_CENTER_OFFSET } from '../src/physics/constants'
import deadCenter from './fixtures/dead-center.json'
import { THEMES, themeFor } from '../src/themes'
import { readFileSync } from 'node:fs'

describe('the Collection', () => {
  it('has fifty-seven pieces in nineteen collections of three, numbered in order', () => {
    expect(LEVELS).toHaveLength(57)
    expect(COLLECTIONS).toHaveLength(19)
    LEVELS.forEach((l, i) => expect(l.number).toBe(i + 1))
    for (const c of COLLECTIONS) expect(LEVELS.filter((l) => l.collection === c.id)).toHaveLength(3)
    // Collections run in order: each piece belongs to the collection after or equal to the previous one's.
    const order = COLLECTIONS.map((c) => c.id)
    LEVELS.forEach((l, i) => i && expect(order.indexOf(l.collection)).toBeGreaterThanOrEqual(order.indexOf(LEVELS[i - 1].collection)))
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(57)
  })

  it('keeps the first thirty-six pieces where saves expect them', () => {
    const shipped = ['the-overhang', 'the-ledge', 'both-sides', 'the-chevron', 'quarter-turn', 'louvres', 'ricochet', 'the-ring', 'the-funnel', 'kickback', 'switchback', 'the-corridor', 'nine-pins', 'side-door', 'crowded-room', 'soft-landing', 'the-rough', 'the-green', 'downhill', 'the-bowl', 'the-camber', 'the-keyhole', 'the-keystone', 'long-odds']
    expect(LEVELS.slice(12, 36).map((l) => l.id)).toEqual(shipped)
  })

  it('keeps the first fifty-one pieces where saves expect them: the Day Trips come after', () => {
    expect(LEVELS[50].id).toBe('the-grand-tour')
    expect(LEVELS.slice(51, 54).map((l) => l.id)).toEqual(['the-boardwalk', 'nowhere-in-particular', 'blue-plate-special'])
  })

  it('the Playroom comes after the Day Trips: three contraptions, Nos. 55 to 57', () => {
    expect(LEVELS.slice(54).map((l) => [l.number, l.id, l.collection, l.theme])).toEqual([
      [55, 'knock-on', 'toys', 'playroom'],
      [56, 'marble-run', 'toys', 'playroom'],
      [57, 'cause-and-effect', 'toys', 'playroom'],
    ])
    expect(COLLECTIONS.at(-1)).toEqual({ id: 'toys', numeral: 'XIX', title: 'Playroom' })
    for (const l of LEVELS.slice(54)) {
      // Much bigger than a shop piece, and each one is a machine.
      expect(l.size.w * l.size.h).toBeGreaterThan(12 * 22 * 1.6)
      expect(l.machine?.length).toBeGreaterThan(2)
      expect(l.tagline).toBeTruthy()
    }
  })

  it('the Clocktower (formerly Bent Brass) keeps its numbers and ids; the Horseshoe plays exactly as it always did', () => {
    const clock = LEVELS.filter((l) => l.collection === 'curves')
    expect(clock.map((l) => [l.number, l.id, l.name, l.theme])).toEqual([
      [43, 'the-horseshoe', 'The Horseshoe', 'clocktower'],
      [44, 'the-hairpin', 'The Hairpin', 'clocktower'],
      [45, 'full-circle', 'Full Circle', 'clocktower'],
    ])
    expect(COLLECTIONS.find((c) => c.id === 'curves')).toEqual({ id: 'curves', numeral: 'XV', title: 'Clocktower' })
    const { theme, tagline, ...horseshoe } = clock[0]
    void theme
    void tagline
    expect(horseshoe).toEqual({
      id: 'the-horseshoe',
      number: 43,
      name: 'The Horseshoe',
      collection: 'curves',
      size: { w: 11, h: 20 },
      ball: { x: 5.5, y: 2.6 },
      pocket: { x: 5.5, y: 11.9 },
      arcs: [{ x: 5.5, y: 11.9, r: 2.25, from: 155, to: 27 }],
      difficulty: 2,
      solution: { angle: 113.35, power: 0.794 },
    })
  })

  it('the Hairpin turns on its escapement: too soft stalls against a spoke and rolls back; firm enough ticks it over the top', () => {
    const l = LEVELS.find((x) => x.id === 'the-hairpin')!
    const ticks = (r: ReturnType<typeof runShot>) => r.events.filter((e) => e.kind === 'tick').length
    const good = runShot(l, l.solution)
    expect(good.outcome).toBe('sunk')
    expect(ticks(good)).toBeGreaterThanOrEqual(2)
    // Not enough to carry it over the top: it turns the wheel a notch, the wheel turns back, and the
    // ball rolls all the way back down the right-hand lane to the player.
    const soft = runShot(l, { ...l.solution, power: 0.7 })
    expect(soft.outcome).not.toBe('sunk')
    expect(soft.events.some((e) => e.kind === 'knock')).toBe(true)
    expect(soft.end.x).toBeGreaterThan(6)
    expect(soft.end.y).toBeLessThan(4)
  })

  it('Full Circle is a timing puzzle: the right line at the wrong moment meets the pendulum', () => {
    const l = LEVELS.find((x) => x.id === 'full-circle')!
    const good = runShot(l, l.solution)
    expect(good.outcome).toBe('sunk')
    expect(good.machine.pendulum).toBeGreaterThan(0)
    // The same shot with the pendulum let go half a beat late runs into the bob.
    const late = { ...l, machine: l.machine!.map((m) => (m.kind === 'pendulum' ? { ...m, period: m.period } : m.kind === 'catch' ? { ...m, then: [{ id: 'pendulum', delay: 0.4 }] } : m)) }
    const r = runShot(late, l.solution)
    expect(r.outcome).not.toBe('sunk')
    expect(r.events.some((e) => e.kind === 'knock' && e.part === 'pendulum')).toBe(true)
  })

  it('Underground keeps its numbers, boards and shots exactly as they were: only the place is new', () => {
    const under = LEVELS.filter((l) => l.collection === 'tunnels')
    expect(under.map((l) => [l.number, l.id, l.theme])).toEqual([
      [46, 'the-shortcut', 'underground'],
      [47, 'two-doors', 'underground'],
      [48, 'the-underpass', 'underground'],
    ])
    expect(COLLECTIONS.find((c) => c.id === 'tunnels')).toEqual({ id: 'tunnels', numeral: 'XVI', title: 'Underground' })
    // Everything that plays, as shipped before. Any change here changes a puzzle.
    const plays = under.map((l) => {
      const { theme, tagline, ...rest } = l
      void theme
      void tagline
      return rest
    })
    expect(plays).toEqual([
      { id: 'the-shortcut', number: 46, name: 'The Shortcut', collection: 'tunnels', size: { w: 11, h: 20 }, ball: { x: 2.8, y: 2.6 }, pocket: { x: 8.05, y: 15.9 }, blocks: [{ x: 7.6, y: 12.2, w: 5.6, h: 0.8 }, { x: 5.2, y: 15.4, w: 0.8, h: 7.2 }], tunnels: [{ x1: 2.8, y1: 9.5, x2: 9.4, y2: 13.6, dir: 120 }], difficulty: 2, solution: { angle: 90, power: 0.718 } },
      { id: 'two-doors', number: 47, name: 'Two Doors', collection: 'tunnels', size: { w: 12, h: 21 }, ball: { x: 6, y: 2.6 }, pocket: { x: 3.2, y: 16.9 }, blocks: [{ x: 6, y: 10.4, w: 12, h: 0.9 }, { x: 6, y: 15.8, w: 0.8, h: 9.9 }], posts: [{ x: 8.9, y: 5.75, r: 0.73 }, { x: 10.6, y: 9.2, r: 0.5 }], openings: [{ side: 'far', from: 0, to: 5.6 }], tunnels: [{ x1: 2.6, y1: 7.4, x2: 9.4, y2: 12.4, dir: 90 }, { x1: 9.8, y1: 7.4, x2: 4.6, y2: 12.4, dir: 149 }], difficulty: 3, solution: { angle: 304.31, power: 0.797 } },
      { id: 'the-underpass', number: 48, name: 'The Underpass', collection: 'tunnels', size: { w: 12, h: 21 }, ball: { x: 6, y: 2.6 }, pocket: { x: 9.75, y: 14.2 }, blocks: [{ x: 6, y: 9.6, w: 12, h: 0.9 }], posts: [{ x: 4.4, y: 5.6, r: 0.7 }], tunnels: [{ x1: 4, y1: 7.15, x2: 2.4, y2: 12.6, dir: 65.6 }], difficulty: 4, solution: { angle: 155.54, power: 0.938 } },
    ])
    for (const l of under) expect(runShot(l, l.solution).outcome, l.id).toBe('sunk')
  })

  it('every contraption needs its machine: a board whose pocket is shut until the machine opens it cannot be sunk without it', () => {
    // Knock-On and Cause & Effect: the sinking shot fires the barrier; with the barrier never fired, the same shot fails.
    for (const id of ['knock-on', 'cause-and-effect']) {
      const l = LEVELS.find((x) => x.id === id)!
      const r = runShot(l, l.solution)
      expect(r.machine.gate, id).toBeDefined()
      const stuck = { ...l, machine: l.machine!.map((m) => (m.kind === 'bell' ? { ...m, then: [] } : m)) }
      expect(runShot(stuck, l.solution).outcome, id).not.toBe('sunk')
    }
    // Marble Run: the far half is walled off, so a sinking shot always rides both chutes.
    const run = LEVELS.find((x) => x.id === 'marble-run')!
    const r = runShot(run, run.solution)
    expect(r.events.filter((e) => e.kind === 'chute').map((e) => (e.kind === 'chute' ? e.id : ''))).toEqual(['c1', 'c2'])
  })

  it('the Day Trips are three places, each with a line at the door; every other piece is in the shop', () => {
    const trips = LEVELS.filter((l) => l.collection === 'trips')
    expect(new Set(trips.map((l) => l.theme)).size).toBe(3)
    for (const l of trips) {
      expect(themeFor(l)).toBe(THEMES[l.theme!])
      expect(l.tagline).toBeTruthy()
    }
    // The Arcade, the Village, the Clocktower, Underground, the Day Trips and the Playroom are places; the rest are still in the shop.
    for (const l of LEVELS.filter((x) => !['trips', 'rubber', 'glass', 'toys', 'curves', 'tunnels'].includes(x.collection))) expect(themeFor(l)).toBeNull()
  })

  it('a collection turned into one place is named after it, and keeps its id (saves and stamps use the ids)', () => {
    for (const c of COLLECTIONS) {
      const places = new Set(LEVELS.filter((l) => l.collection === c.id).map((l) => l.theme))
      if (places.size !== 1 || places.has(undefined)) continue
      expect(c.title, c.id).toBe(THEMES[[...places][0]!].place)
    }
    expect(COLLECTIONS.find((c) => c.id === 'rubber')?.title).toBe('Arcade')
    expect(COLLECTIONS.find((c) => c.id === 'glass')?.title).toBe('Village')
    // Numerals and order are unchanged.
    expect(COLLECTIONS.map((c) => c.numeral).slice(12, 14)).toEqual(['XIII', 'XIV'])
  })

  it('the page and the install description give the real number of pieces', () => {
    const words: Record<number, string> = { 57: 'Fifty-seven' }
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
    const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'))
    const word = words[LEVELS.length]
    expect(word, 'add the number word for ' + LEVELS.length).toBeTruthy()
    for (const text of [...html.matchAll(/content="([^"]*impossible little shots[^"]*)"/g)].map((m) => m[1]).concat(manifest.description)) {
      expect(text.startsWith(`${word} impossible little shots`), text).toBe(true)
    }
    expect(html).toContain(`${LEVELS.length} pieces`)
  })

  it('the Village (formerly Under Glass) keeps its numbers, boards and shots exactly as they were', () => {
    const glass = LEVELS.filter((l) => l.collection === 'glass')
    expect(glass.map((l) => [l.number, l.id, l.theme])).toEqual([
      [37, 'the-rink', 'village'],
      [38, 'black-ice', 'village'],
      [39, 'thin-ice', 'village'],
    ])
    // Everything that plays, as shipped before the Village. Any change here changes a puzzle.
    const plays = (l: (typeof glass)[number]) => {
      const { theme, tagline, ...rest } = l
      void theme
      void tagline
      return rest
    }
    expect(glass.map(plays)).toEqual([
      { id: 'the-rink', number: 37, name: 'The Rink', collection: 'glass', size: { w: 11, h: 20 }, ball: { x: 5.5, y: 2.6 }, pocket: { x: 5.5, y: 15.6 }, glass: [{ x: 5.5, y: 10, w: 11, h: 10 }], blocks: [{ x: 1.75, y: 10, w: 3.5, h: 0.9 }, { x: 9.25, y: 10, w: 3.5, h: 0.9 }], openings: [{ side: 'far', from: 2, to: 9 }], difficulty: 2, solution: { angle: 90, power: 0.157 } },
      { id: 'black-ice', number: 38, name: 'Black Ice', collection: 'glass', size: { w: 11, h: 21 }, ball: { x: 3, y: 2.6 }, pocket: { x: 8, y: 17.6 }, glass: [{ x: 5.5, y: 7, w: 11, h: 4 }, { x: 5.5, y: 14, w: 11, h: 4 }], felts: [{ x: 5.5, y: 10.5, w: 11, h: 3 }], posts: [{ x: 6.6, y: 14, r: 0.7 }], openings: [{ side: 'far', from: 0, to: 11 }], difficulty: 3, solution: { angle: 54.75, power: 0.483 } },
      { id: 'thin-ice', number: 39, name: 'Thin Ice', collection: 'glass', size: { w: 12, h: 20 }, ball: { x: 9.4, y: 2.6 }, pocket: { x: 2.6, y: 16.4 }, glass: [{ x: 6, y: 10, w: 12, h: 20 }], blocks: [{ x: 3.6, y: 11, w: 7.2, h: 0.9 }], openings: [{ side: 'far', from: 0, to: 12 }], difficulty: 4, solution: { angle: 160.8, power: 0.476 } },
    ])
  })

  it('the Arcade (formerly Live Rubber) keeps its numbers, boards and shots exactly as they were', () => {
    const rubber = LEVELS.filter((l) => l.collection === 'rubber')
    expect(rubber.map((l) => [l.number, l.id])).toEqual([
      [40, 'mind-the-gap'],
      [41, 'pinball'],
      [42, 'the-trampoline'],
    ])
    for (const l of rubber) {
      expect(l.theme).toBe('arcade')
      expect(l.tagline).toBeTruthy()
    }
    // The geometry that shipped before the Arcade (any change here changes the puzzle).
    const pinball = rubber[1]
    expect(pinball.kickers).toEqual([
      { x: 9.3, y: 15.75, r: 0.8 },
      { x: 7.2, y: 18.95, r: 0.6 },
    ])
    expect(pinball.blocks).toEqual([{ x: 4.2, y: 12, w: 8.4, h: 0.9 }])
    expect(pinball.solution).toEqual({ angle: 53.45, power: 0.566 })
    expect(rubber[2].openings).toEqual([{ side: 'far', from: 5.6, to: 12 }])
  })

  it('every place gives each part a sound and the plan a colour, and speaks in its own words', () => {
    for (const t of Object.values(THEMES)) {
      for (const part of ['rail', 'block', 'post', 'kicker', 'bar'] as const) expect(t.sound.voices[part]).toBeTruthy()
      for (const v of Object.values(t.plan).flat()) expect(v).toMatch(/^#[0-9a-f]{6}$/i)
      expect(t.lines.first?.length).toBeTruthy()
    }
  })

  it('hits are tagged with what was hit, so a place can sound like itself', () => {
    const part = (id: string) => {
      const l = LEVELS.find((x) => x.id === id)!
      return runShot(l, l.solution, true).events.flatMap((e) => (e.kind === 'hit' ? [e.part] : []))
    }
    expect(part('the-boardwalk')).toEqual(['rail', 'rail'])
    expect(part('nowhere-in-particular')).toEqual(['rail', 'rail', 'block'])
    // A kicker is its own part, so the Arcade's bumpers can fire and flash.
    expect(part('pinball')).toContain('kicker')
  })

  it('every new mechanic is in play: glass, kickers, curved rails and tunnels', () => {
    for (const key of ['glass', 'kickers', 'arcs', 'tunnels'] as const) expect(LEVELS.filter((l) => l[key]?.length).length).toBeGreaterThanOrEqual(3)
  })

  it('keeps the original twelve pieces where saves expect them', () => {
    const original = ['straightaway', 'a-little-further', 'easy-does-it', 'the-elbow', 'around-the-bend', 'second-thoughts', 'three-pins', 'the-deflection', 'the-long-way', 'the-needle', 'just-enough', 'dead-center']
    expect(LEVELS.slice(0, 12).map((l) => l.id)).toEqual(original)
  })

  it('The Keystone closes The Keyhole\'s route', () => {
    const keyhole = LEVELS.find((l) => l.id === 'the-keyhole')!
    const keystone = LEVELS.find((l) => l.id === 'the-keystone')!
    expect(runShot(keystone, keyhole.solution).outcome).not.toBe('sunk')
  })

  for (const level of LEVELS) {
    describe(`No. ${level.number} ${level.name}`, () => {
      it('is structurally sound (ball and pocket clear, on the board)', () => {
        expect(structuralProblems(level)).toEqual([])
      })

      it('the stored solution sinks the ball in one launch', () => {
        const r = runShot(level, level.solution, true)
        expect(r.outcome).toBe('sunk')
      })

      it('can be mastered: a stored shot drops it dead centre', () => {
        const shot = (deadCenter as Record<string, { angle: number; power: number }>)[level.id]
        expect(shot, 'run npm run dead-center -- ' + level.id).toBeTruthy()
        const r = runShot(level, shot)
        expect(r.outcome).toBe('sunk')
        expect(r.entryOffset!).toBeLessThanOrEqual(DEAD_CENTER_OFFSET)
      })

      it('the solution is not knife-edge: it survives small input errors', () => {
        const t = tolerance(level, level.solution)
        // At least ±0.3° and ±2% power around the stored solution.
        expect(level.solution.angle - t.angleMin).toBeGreaterThanOrEqual(0.3)
        expect(t.angleMax - level.solution.angle).toBeGreaterThanOrEqual(0.3)
        expect(level.solution.power - t.powerMin).toBeGreaterThanOrEqual(0.02)
        expect(t.powerMax - level.solution.power).toBeGreaterThanOrEqual(0.02)
      })
    })
  }

  it('gets harder: the Grand Tour is tighter than the Basics', () => {
    const width = (id: string) => {
      const l = LEVELS.find((x) => x.id === id)!
      const t = tolerance(l, l.solution)
      return t.angleMax - t.angleMin
    }
    const ids = (c: string) => LEVELS.filter((l) => l.collection === c).map((l) => l.id)
    // The Day Trips come after the Grand Tour in the list, but they are a set of places, not the summit.
    const first = ids('basics').map(width)
    const last = ids('grand').map(width)
    expect(Math.min(...first)).toBeGreaterThan(Math.max(...last))
  })
})
