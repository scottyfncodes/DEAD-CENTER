import { describe, expect, it } from 'vitest'
import { LEVELS } from '../src/levels/collection'
import { CANONICAL_HOST, CARRY_KEY, LEGACY_HOSTS, MAX_CARRY, adopt, carried, hasProgress, isLegacyHost, legacyRedirect } from '../src/carry'
import * as save from '../src/game/save'

class MemoryStorage implements save.Storage {
  private m = new Map<string, string>()
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
}

const here = (host: string, path = '/', search = '') => ({ host, pathname: path, search, hash: '' })

/** A player with a good deal of history: every piece solved, a dead center and an ace, a year of Workbench days. */
function veteran(): save.SaveData {
  const d = save.emptySave()
  LEVELS.forEach((l, i) => {
    d.pieces[l.id] = { firstAttempts: 1 + (i % 7), firstCompletedOn: '2026-11-28', bestAttempts: 1 + (i % 3), completions: 2, launches: 9, runAttempts: 0, aced: i % 2 === 0, deadCenter: i % 5 === 0 }
  })
  for (let i = 0; i < 365; i++) {
    const date = new Date(Date.UTC(2026, 10, 22 + i)).toISOString().slice(0, 10)
    d.daily[date] = { pieceId: `workbench-${date}`, attempts: 2, solved: true, firstAttempts: 2, completedOn: date, practiceBest: 1, deadCenter: i % 4 === 0 }
  }
  d.settings = { sound: false, ghost: false, ball: 'moon' }
  d.lastPiece = 'black-ice'
  d.known = LEVELS.length
  return d
}

const hashOf = (url: string) => url.slice(url.indexOf('#'))

describe('the old addresses', () => {
  it('knows every address the game was served at under its earlier name, and only those', () => {
    for (const h of LEGACY_HOSTS) expect(isLegacyHost(h), h).toBe(true)
    expect(isLegacyHost('DEAD-CENTER-OMEGA.vercel.app')).toBe(true)
    expect(isLegacyHost(CANONICAL_HOST)).toBe(false)
    expect(LEGACY_HOSTS).not.toContain(CANONICAL_HOST)
    for (const other of ['localhost:4173', 'localhost', '127.0.0.1', 'dead-center-omega.vercel.app.evil.example', 'evil.example', 'dead-center-git-claude-x-haveanapp.vercel.app', 'dead-center.vercel.app']) expect(isLegacyHost(other), other).toBe(false)
  })

  it('leaves every other address alone', () => {
    expect(legacyRedirect(here(CANONICAL_HOST), '{"pieces":{}}')).toBeNull()
    expect(legacyRedirect(here('localhost:4173'), null)).toBeNull()
  })

  it('sends a visit to the new address, on the same board, shot or Workbench day', () => {
    const host = LEGACY_HOSTS[0]
    expect(legacyRedirect(here(host), null)).toBe(`https://${CANONICAL_HOST}/`)
    expect(legacyRedirect(here(host, '/', '?piece=the-elbow&shot=46,0.7'), null)).toBe(`https://${CANONICAL_HOST}/?piece=the-elbow&shot=46,0.7`)
    expect(legacyRedirect(here(host, '/', '?workbench=2026-12-04'), null)).toBe(`https://${CANONICAL_HOST}/?workbench=2026-12-04`)
  })
})

describe('carrying a save to the new address', () => {
  it('carries a player\'s whole history, intact, in the URL fragment (which is never sent to a server)', () => {
    const original = veteran()
    const url = legacyRedirect(here(LEGACY_HOSTS[1], '/', '?piece=pinball'), JSON.stringify(original))!
    expect(url.startsWith(`https://${CANONICAL_HOST}/?piece=pinball#${CARRY_KEY}=`)).toBe(true)
    // It is a fragment, so a server never sees it: nothing of it before the #.
    expect(url.slice(0, url.indexOf('#'))).toBe(`https://${CANONICAL_HOST}/?piece=pinball`)
    expect(carried(hashOf(url))).toEqual(save.migrate(original))
    // The biggest save there can be, a year of days and every piece, is a comfortable size.
    expect(hashOf(url).length).toBeLessThan(MAX_CARRY / 2)
  })

  it('moves a save across a fresh address without changing a thing the game stores', () => {
    const original = veteran()
    const stored = JSON.stringify(original)
    const url = legacyRedirect(here(LEGACY_HOSTS[0]), stored)!
    const fresh = new MemoryStorage()
    expect(adopt(fresh, hashOf(url))).toBe('adopted')
    const after = save.load(fresh)
    expect(after).toEqual(save.migrate(JSON.parse(stored)))
    // First completions are permanent records: they came across exactly.
    for (const l of LEVELS) {
      expect(after.pieces[l.id].firstAttempts).toBe(original.pieces[l.id].firstAttempts)
      expect(after.pieces[l.id].firstCompletedOn).toBe('2026-11-28')
    }
    expect(Object.keys(after.daily)).toHaveLength(365)
    expect(after.settings.ball).toBe('moon')
  })

  it('does not bother carrying an empty save, an unreadable one, or one that is too big', () => {
    const host = LEGACY_HOSTS[0]
    const plain = `https://${CANONICAL_HOST}/`
    expect(legacyRedirect(here(host), JSON.stringify(save.emptySave()))).toBe(plain)
    expect(legacyRedirect(here(host), '{not json')).toBe(plain)
    expect(legacyRedirect(here(host), '"just a string"')).toBe(plain)
    const huge = veteran()
    huge.lastPiece = 'x'.repeat(MAX_CARRY)
    expect(legacyRedirect(here(host), JSON.stringify(huge))?.includes('#')).toBe(false)
  })

  it('never overwrites an address that already has progress, and never touches the old one', () => {
    const own = save.emptySave()
    own.pieces['the-elbow'] = { ...save.emptyPiece(), firstAttempts: 3, firstCompletedOn: '2026-12-01', bestAttempts: 3, completions: 1, launches: 3 }
    const store = new MemoryStorage()
    save.persist(store, own)
    const before = store.getItem(save.SAVE_KEY)
    const url = legacyRedirect(here(LEGACY_HOSTS[0]), JSON.stringify(veteran()))!
    expect(adopt(store, hashOf(url))).toBe('kept-own')
    expect(store.getItem(save.SAVE_KEY)).toBe(before)
    // The old address's storage is only ever read: redirecting is a pure function of what it holds.
    const old = new MemoryStorage()
    save.persist(old, veteran())
    const oldBefore = old.getItem(save.SAVE_KEY)
    legacyRedirect(here(LEGACY_HOSTS[0]), old.getItem(save.SAVE_KEY))
    expect(old.getItem(save.SAVE_KEY)).toBe(oldBefore)
  })

  it('treats a fragment as hostile until it has been through the same checks as any save', () => {
    const b64 = (v: unknown) => btoa(JSON.stringify(v)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    // Junk and the wrong shape come to nothing.
    for (const bad of ['', '#', '#carry=', '#carry=!!!', '#other=abc', '#carry=abc#def', `#carry=${'A'.repeat(MAX_CARRY + 1)}`, `#carry=${b64('nope').slice(2)}`, `#carry=${b64([1, 2, 3])}`]) expect(carried(bad), bad).toBeNull()
    expect(carried(`#carry=${b64({ pieces: {} })}`)).toBeNull()
    // Anything that is not a valid field is dropped, not stored.
    const crafted = { pieces: { 'the-elbow': { firstAttempts: 2, launches: 2 }, '<img src=x onerror=alert(1)>': { firstAttempts: 1, launches: 1 } }, settings: { ball: '<script>', sound: false }, lastPiece: 7 }
    const data = carried(`#carry=${b64(crafted)}`)!
    expect(Object.keys(data.pieces)).toEqual(['the-elbow'])
    expect(data.settings.ball).toBe('steel')
    expect(data.lastPiece).toBeNull()
  })

  it('does nothing without somewhere to keep it', () => {
    const url = legacyRedirect(here(LEGACY_HOSTS[0]), JSON.stringify(veteran()))!
    expect(adopt(null, hashOf(url))).toBe('none')
    expect(adopt(new MemoryStorage(), '')).toBe('none')
  })

  it('counts a played piece or a Workbench day as progress, and a changed setting alone as none', () => {
    expect(hasProgress(save.emptySave())).toBe(false)
    const s = save.emptySave()
    s.settings.ball = 'marble'
    expect(hasProgress(s)).toBe(false)
    s.daily['2026-12-01'] = { pieceId: 'x', attempts: 1, solved: false, firstAttempts: null, completedOn: null, practiceBest: null, deadCenter: false }
    expect(hasProgress(s)).toBe(true)
  })
})
