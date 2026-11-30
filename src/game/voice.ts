import type { ShotResult } from '../physics/sim'
import { POCKET_R } from '../physics/constants'

/**
 * The caption under the board. Deadpan, fond, and specific: it says what actually happened
 * (a lip-out, a hair short, the same miss twice), never cheers, and keeps quiet on most
 * ordinary misses. No line comes round twice in a row.
 */

export type Reaction = 'sink' | 'dead-center' | 'near' | 'miss' | 'fall' | 'bonk'

export type MissKind = 'lipout' | 'hair' | 'bonk' | 'fall' | 'same' | 'wild' | 'shy' | 'plain'

export interface MissRead {
  kind: MissKind
  text: string | null
  react: Reaction | null
  /** Show the BONK burst (a particularly bad shot, and not too soon after the last one). */
  bonk: boolean
  /** Where it went wrong, in board units (for the BONK). */
  at: { x: number; y: number } | null
}

const LINES = {
  first: ['Evening. Pull back, let go.'],
  hello: ['Evening.', 'Back again.', 'Lights on. Mind the cat.', 'Quiet night. Go on, then.', 'The pockets have been dusted.'],
  late: ['Bit late for this, isn’t it?', 'Can’t sleep either?'],
  early: ['Morning already? Put the kettle on.'],
  lipout: ['In and out. Rude.', 'It looked. It thought about it. It left.', 'The pocket spat that one back.', 'Rattled. Not sunk.', 'We don’t talk about lip-outs.'],
  hair: ['A hair short.', 'Nearly. Very nearly.', 'Ooh. No.', 'That close.', 'One more breath of push.'],
  bonk: ['Steady on.', 'That one’s going in the logbook.', 'The cat felt that.', 'Gently. It’s a miniature.', 'Somebody has to fetch that.'],
  fall: ['Over the edge.', 'And it’s gone.', 'Under the bench, that one.', 'Off the end of the world.', 'Mind the drop.'],
  same: ['Same again, I see.', 'Consistent. Wrong, but consistent.', 'That one’s been tried.'],
  wild: ['Scenic route.', 'It saw the whole shop, that one.', 'Lot of walls.'],
  shy: ['Bit shy.', 'It wanted to go further.', 'Don’t be polite with it.'],
  patience: ['Take your time. It’s a long night.', 'Shop doesn’t open till nine.', 'The cat’s seen worse. Not much worse.', 'No hurry. The ball isn’t going anywhere.'],
  deadCenter: ['Dead center. Show-off.', 'Right down the middle.', 'Didn’t touch the sides.'],
  ace: ['First go. Don’t tell the others.', 'Didn’t even warm up.', 'Well, look at that.'],
  threaded: ['Threaded it. Show-off.', 'Through the eye of the needle.'],
  banked: ['Off the wall and in. Lovely.', 'Bank shot. Very professional.'],
  rattled: ['Went round the houses, that one.', 'It fought you. You won.'],
  long: ['Worth the wait.', 'Got there in the end.', 'Persistence. Lovely.'],
  best: ['Neater than last time.', 'Better than yesterday’s you.'],
  sink: ['In.', 'That’ll do.', 'There it is.', 'Clean.', 'Very tidy.'],
}

export type Pool = keyof typeof LINES

/** Lines in each pool, for tests and for anyone curious. */
export const POOLS: Readonly<Record<Pool, readonly string[]>> = LINES

/** Shots between BONKs: it stays a rare event. */
export const BONK_COOLDOWN = 3

function rimEntries(shot: ShotResult) {
  return shot.events.filter((e) => e.kind === 'rim').length
}

/** Where the shot went wrong: the edge it left by, else its hardest hit. */
function badPoint(shot: ShotResult): { x: number; y: number } {
  if (shot.outcome === 'fell') return { ...shot.end }
  let best: { x: number; y: number; i: number } | null = null
  for (const e of shot.events) if (e.kind === 'hit' && (!best || e.intensity > best.i)) best = { x: e.x, y: e.y, i: e.intensity }
  return best ? { x: best.x, y: best.y } : { ...shot.end }
}

/** What kind of miss this was, before any choice of words. Pure, so it is tested. */
export function classifyMiss(shot: ShotResult, power: number, lastEnd: { x: number; y: number } | null): MissKind {
  if (shot.outcome === 'sunk') return 'plain'
  if (rimEntries(shot) > 0) return 'lipout'
  if (shot.outcome === 'rest' && shot.closest < POCKET_R + 0.55) return 'hair'
  const far = shot.closest > POCKET_R + 4
  if ((shot.outcome === 'fell' && power > 0.8) || (shot.contacts >= 6 && far)) return 'bonk'
  if (shot.outcome === 'fell') return 'fall'
  if (lastEnd && Math.hypot(shot.end.x - lastEnd.x, shot.end.y - lastEnd.y) < 0.5) return 'same'
  if (shot.contacts >= 5) return 'wild'
  if (power < 0.22 && shot.contacts === 0) return 'shy'
  return 'plain'
}

/** A place's own words for some pools (a fall on the pier is lost at sea, not under the bench). */
export type PlaceLines = Partial<Record<Pool, readonly string[]>>

export class ShotVoice {
  private recent: string[] = []
  private place: PlaceLines = {}
  private seed: number
  private sinceBonk = BONK_COOLDOWN
  private lastEnd: { x: number; y: number } | null = null

  constructor(seed = Date.now()) {
    this.seed = seed >>> 0 || 1
  }

  private rnd() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  /** A line from a pool, never the last one said, nor any of the last few if the pool allows. */
  pick(pool: Pool): string {
    const lines = this.place[pool]?.length ? this.place[pool]! : LINES[pool]
    const fresh = lines.filter((l) => !this.recent.includes(l))
    const from = fresh.length ? fresh : lines.filter((l) => l !== this.recent[this.recent.length - 1])
    const line = from[Math.floor(this.rnd() * from.length)] ?? lines[0]
    this.recent.push(line)
    if (this.recent.length > 4) this.recent.shift()
    return line
  }

  /** Arriving for the evening: the first ever visit, a return, or an odd hour. */
  hello(firstEver: boolean, hour = new Date().getHours()): string {
    if (firstEver) return this.pick('first')
    if (hour < 5) return this.pick('late')
    if (hour >= 5 && hour < 9) return this.pick('early')
    return this.pick('hello')
  }

  newPieces(count: number): string {
    return count === 1 ? 'One new piece on the shelf.' : `${count} new pieces on the shelf.`
  }

  /** A new board: forget the last miss, and speak as its place does (or as the shop does). */
  reset(place: PlaceLines | null = null) {
    this.lastEnd = null
    this.place = place ?? {}
  }

  miss(shot: ShotResult, attempt: number, power: number): MissRead {
    this.sinceBonk++
    let kind = classifyMiss(shot, power, this.lastEnd)
    this.lastEnd = shot.outcome === 'rest' ? { ...shot.end } : null
    // A BONK is earned, and rare: never twice close together.
    const bonk = kind === 'bonk' && this.sinceBonk >= BONK_COOLDOWN
    if (kind === 'bonk' && !bonk) kind = shot.outcome === 'fell' ? 'fall' : 'wild'
    if (bonk) this.sinceBonk = 0
    const at = bonk ? badPoint(shot) : null
    switch (kind) {
      case 'lipout':
        return { kind, text: this.pick('lipout'), react: 'near', bonk, at }
      case 'hair':
        return { kind, text: this.pick('hair'), react: 'near', bonk, at }
      case 'bonk':
        return { kind, text: this.pick('bonk'), react: 'bonk', bonk, at }
      case 'fall':
        // Only some of them get a word; a place with somewhere to fall always says where.
        return { kind, text: this.place.fall || this.rnd() < 0.6 ? this.pick('fall') : null, react: 'fall', bonk, at }
      case 'same':
        return { kind, text: this.pick('same'), react: 'miss', bonk, at }
      case 'wild':
        return { kind, text: this.rnd() < 0.7 ? this.pick('wild') : null, react: 'miss', bonk, at }
      case 'shy':
        return { kind, text: this.pick('shy'), react: 'miss', bonk, at }
      default:
        if (attempt > 0 && attempt % 5 === 0) return { kind, text: this.pick('patience'), react: 'miss', bonk, at }
        return { kind, text: null, react: this.rnd() < 0.4 ? 'miss' : null, bonk, at }
    }
  }

  /** The line on the result card: it knows how it went in. */
  sink(o: { attempts: number; firstTime: boolean; newBest: boolean; deadCenter: boolean; contacts: number; rims: number; threaded: boolean }): string {
    this.lastEnd = null
    if (o.deadCenter) return this.pick('deadCenter')
    if (o.attempts === 1) return this.pick('ace')
    if (o.threaded) return this.pick('threaded')
    if (o.rims > 1) return this.pick('rattled')
    if (o.firstTime && o.attempts >= 10) return this.pick('long')
    if (o.newBest) return this.pick('best')
    if (o.contacts >= 2) return this.pick('banked')
    return this.pick('sink')
  }
}
