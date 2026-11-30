import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CANONICAL_HOST } from '../src/carry'
import { COLLECTIONS, LEVELS } from '../src/levels/collection'
import { SAVE_KEY } from '../src/game/save'

const root = new URL('..', import.meta.url).pathname
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const html = read('index.html')
const manifest = JSON.parse(read('public/manifest.webmanifest'))

function sources(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((f) => {
    const p = join(dir, f)
    return statSync(join(root, p)).isDirectory() ? sources(p) : /\.(ts|css|html)$/.test(f) ? [p] : []
  })
}

describe('the name is ONE SHOT', () => {
  it('is what the page, the install prompt and the share preview call the game', () => {
    expect(html).toContain('<title>ONE SHOT</title>')
    expect(html).toContain('<meta property="og:title" content="ONE SHOT" />')
    expect(html).toContain('name="apple-mobile-web-app-title" content="One Shot"')
    expect(manifest.name).toBe('ONE SHOT')
    expect(manifest.short_name).toBe('One Shot')
    expect(html).toContain('id="title-name">One Shot</h1>')
    expect(html).toContain('<span>ONE SHOT</span>')
  })

  it('keeps the old name out of every player-facing string, in the page and in code', () => {
    expect(html.match(/dead[ ]center/gi) ?? []).toEqual([])
    expect(JSON.stringify(manifest).match(/dead[ ]center/gi) ?? []).toEqual([])
    // Source: the uppercase brand string never appears (the gameplay term is lower or title case).
    for (const f of sources('src')) expect(read(f), f).not.toContain('DEAD CENTER')
  })

  it('keeps "dead center" where it is gameplay: Board No. 12, the mastery mark and its lines', () => {
    expect(LEVELS.find((l) => l.number === 12)).toMatchObject({ id: 'dead-center', name: 'Dead Center' })
    expect(read('src/game/game.ts')).toContain("chip('◎', 'Dead center'")
    expect(read('src/game/voice.ts')).toContain('Dead center. Show-off.')
  })

  it('keeps the internal identifiers that saves, analytics and tooling depend on', () => {
    expect(SAVE_KEY).toBe('deadcenter:save')
    expect(html).toContain('data-app="dead-center"')
    expect(read('package.json')).toContain('"dead-center": "tsx tools/dead-center.ts"')
    // Collection names are untouched by the rebrand.
    expect(COLLECTIONS.map((c) => c.title)).toContain('Village')
    expect(COLLECTIONS.map((c) => c.title)).toContain('Arcade')
  })

  it('tells the share preview and search where the game lives now, in one place', () => {
    expect(html).toContain(`<link rel="canonical" href="https://${CANONICAL_HOST}/" />`)
    expect(html).toContain(`<meta property="og:url" content="https://${CANONICAL_HOST}/" />`)
    // A share image needs an absolute address.
    expect(html).toContain(`content="https://${CANONICAL_HOST}/og-after-hours.jpg"`)
  })

  it('shares a sink as ONE SHOT', () => {
    const game = read('src/game/game.ts')
    expect(game).toContain('const text = `ONE SHOT · ${where}:')
    expect(game).toContain("title: 'ONE SHOT'")
    expect(game).toContain('document.title = `${level.name} · ONE SHOT`')
  })
})
