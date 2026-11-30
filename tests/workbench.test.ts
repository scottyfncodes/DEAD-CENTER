import { describe, expect, it } from 'vitest'
import boards from '../src/modes/workbench-boards.json'
import { POSTCARD_LINES, POSTCARD_PLACES, boardFor, dayLabel, dayNumber, placeFor, streak, weekOf } from '../src/modes/workbench'
import { THEMES } from '../src/themes'
import { runShot, structuralProblems, tolerance } from '../src/levels/validate'
import { emptySave } from '../src/game/save'
import { parseShot } from '../src/game/share'
import type { LevelDef } from '../src/levels/types'

const stock = boards as unknown as LevelDef[]

describe('the Workbench', () => {
  it('has a year of boards, numbered from day 1', () => {
    expect(stock.length).toBeGreaterThanOrEqual(365)
    stock.forEach((b, i) => expect(b.number).toBe(i + 1))
  })

  it('every board is sound and its stored shot sinks', () => {
    for (const b of stock) {
      expect(structuralProblems(b), b.id).toEqual([])
      expect(runShot(b, b.solution).outcome, b.id).toBe('sunk')
    }
  })

  it('stored shots are not knife-edge (every 7th board, so each weekday is covered)', () => {
    for (const b of stock.filter((_, i) => i % 7 === 3 || i % 7 === 6)) {
      const t = tolerance(b, b.solution)
      expect(b.solution.angle - t.angleMin, b.id).toBeGreaterThanOrEqual(0.3)
      expect(t.angleMax - b.solution.angle, b.id).toBeGreaterThanOrEqual(0.3)
      expect(b.solution.power - t.powerMin, b.id).toBeGreaterThanOrEqual(0.02)
      expect(t.powerMax - b.solution.power, b.id).toBeGreaterThanOrEqual(0.02)
    }
  })

  it('numbers days from Sunday 22 November 2026 and cycles once the stock runs out', () => {
    expect(dayNumber('2026-11-22')).toBe(1)
    expect(dayNumber('2026-11-23')).toBe(2)
    expect(dayNumber('2027-01-01')).toBe(41)
    expect(dayNumber('2020-01-01')).toBe(1)
    expect(dayLabel('2026-11-22')).toBe('Sun 22 Nov')
    const later = boardFor('2026-11-22', stock.slice(0, 3))
    expect(later.name).toBe('Workbench No. 1')
    const wrapped = boardFor('2026-11-25', stock.slice(0, 3))
    expect(wrapped.name).toBe('Workbench No. 4')
    expect(wrapped.pocket).toEqual(stock[0].pocket)
    expect(wrapped.id).toBe('workbench-2026-11-25')
  })

  it('sends each day\'s board as a postcard from a place, in turn, without touching the board', () => {
    expect(placeFor('2026-11-22')).toBe('seaside')
    for (const p of POSTCARD_PLACES) {
      expect(THEMES[p]).toBeTruthy()
      expect(POSTCARD_LINES[p]).toMatch(/Wish you were here\.$/)
    }
    const card = boardFor('2026-11-25', stock)
    expect(card.theme).toBe('arcade')
    expect(card.tagline).toBe(POSTCARD_LINES.arcade)
    // Same board, same verified shot: only the place changes.
    const base = stock[3]
    expect(card.solution).toEqual(base.solution)
    expect({ ...card, id: base.id, name: base.name, collection: base.collection, theme: undefined, tagline: undefined }).toEqual({ ...base, theme: undefined, tagline: undefined })
  })

  it('a new place never moves an old postcard: every day up to its first turn keeps the place it had', () => {
    // The rotation as it shipped in Phase 2: four places from day 1.
    const phase2 = ['seaside', 'desert', 'diner', 'arcade']
    const day = (from: string, n: number) => new Date(Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10) + n)).toISOString().slice(0, 10)
    // Every date from day 1 through Thu 3 Dec is unchanged (stamps already earned, and the days in play anywhere today).
    for (let i = 0; ; i++) {
      const d = day('2026-11-22', i)
      if (d > '2026-12-03') break
      expect(placeFor(d), d).toBe(phase2[(dayNumber(d) - 1) % 4])
    }
    // The Village's first postcard is Fri 4 Dec; from then on every place comes round once in five days.
    expect(placeFor('2026-12-04')).toBe('village')
    // The Playroom joins later the same way: nothing seen through Wed 9 Dec moves; its first postcard is Thu 10 Dec.
    const phase3 = ['village', 'seaside', 'desert', 'diner', 'arcade']
    for (let i = 0; ; i++) {
      const d = day('2026-12-04', i)
      if (d > '2026-12-09') break
      expect(placeFor(d), d).toBe(phase3[i % 5])
    }
    expect(placeFor('2026-12-10')).toBe('playroom')
    // And the Clocktower: nothing through Wed 16 Dec moves; its first postcard is Thu 17 Dec.
    const phase4 = ['playroom', 'seaside', 'desert', 'diner', 'arcade', 'village']
    for (let i = 0; ; i++) {
      const d = day('2026-12-10', i)
      if (d > '2026-12-16') break
      expect(placeFor(d), d).toBe(phase4[i % 6])
    }
    expect(placeFor('2026-12-17')).toBe('clocktower')
    for (let start = 0; start < 70; start += 7) {
      const week = Array.from({ length: 7 }, (_, i) => placeFor(day('2026-12-17', start + i)))
      expect(new Set(week).size, week.join()).toBe(7)
    }
  })

  it('lays out the week for the stamps, Monday to Sunday', () => {
    expect(weekOf('2026-12-03')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(weekOf('2026-11-30')[0]).toBe('2026-11-30')
    expect(weekOf('2026-12-06')[6]).toBe('2026-12-06')
    // Across a month and a year.
    expect(weekOf('2027-01-01')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  })

  it('counts a streak of days sunk, ending today or yesterday', () => {
    const s = emptySave()
    const day = (d: string, solved: boolean) => (s.daily[d] = { pieceId: 'x', attempts: 1, solved, firstAttempts: solved ? 1 : null, completedOn: solved ? d : null, practiceBest: null })
    expect(streak(s, '2026-11-25')).toBe(0)
    day('2026-11-22', true)
    day('2026-11-23', true)
    day('2026-11-24', true)
    expect(streak(s, '2026-11-25')).toBe(3)
    day('2026-11-25', true)
    expect(streak(s, '2026-11-25')).toBe(4)
    day('2026-11-23', false)
    expect(streak(s, '2026-11-25')).toBe(2)
  })
})

describe('shared shots', () => {
  it('reads "angle,power" from a link and refuses anything else', () => {
    expect(parseShot('46,0.7')).toEqual({ angle: 46, power: 0.7 })
    expect(parseShot('116.15,0.848')).toEqual({ angle: 116.15, power: 0.848 })
    expect(parseShot('-10,1')).toEqual({ angle: 350, power: 1 })
    for (const bad of [null, '', '46', '46,1.2', '46,0.01', 'abc,0.5', '46,0.5;alert(1)', '9999,0.5']) expect(parseShot(bad)).toBeNull()
  })
})
