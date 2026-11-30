import { Sound } from '../audio/sound'
import { track } from '../analytics/pulse'
import { COLLECTIONS, LEVELS } from '../levels/collection'
import type { LevelDef, Shot } from '../levels/types'
import { worldFor } from '../levels/validate'
import { BALL_R, BAR_R, DEAD_CENTER_OFFSET, POCKET_R, TUNNEL_R } from '../physics/constants'
import * as workbench from '../modes/workbench'
import { isLaunchable, simulate, type ShotResult } from '../physics/sim'
import { chutePoint } from '../physics/machine'
import type { MachineSound } from '../audio/sound'
import { BALLS, ballById } from '../render/balls'
import { WorkshopRenderer, type Rect } from '../render/scene'
import { THEMES, themeFor, type Theme } from '../themes'
import { planSVG } from '../ui/plan'
import { AimTracker, maxPullFor, wrapDeg } from './aim'
import * as save from './save'
import { ShotVoice } from './voice'
import { parseShot } from './share'

type Phase = 'ready' | 'aiming' | 'rolling' | 'dropping' | 'falling' | 'settled' | 'resetting' | 'sunk'

const CUP_DROP = 1.12
const RESET_OUT = 0.14
const RESET_IN = 0.2
const SETTLE_WAIT = 1.15
/** Seconds the result card waits after the drop, so the room's reaction is seen first. */
const CARD_HOLD = 0.8
/** The desk lamp on the title: low enough to read as off, enough to see the diorama. */
const TITLE_GLOW = 0.2
/** How long the BONK burst stays up (seconds of game time). */
const BONK_TIME = 1.3
/** The Collection first shipped with twelve pieces, then thirty; a save with no record of what it knew is dated by its progress. */
const FIRST_RELEASE = 12
const SECOND_RELEASE = 30

/** Contraption parts that make their own sound when they go off. */
const SOUNDED = new Set(['button', 'bell', 'gate', 'bat', 'domino'])

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

function ease(t: number) {
  return t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3)
}

export class Game {
  private r: WorkshopRenderer
  private sound = new Sound()
  private data: save.SaveData
  private storage: save.Storage | null
  private level: LevelDef = LEVELS[0]
  private phase: Phase = 'ready'
  private phaseT = 0
  private shot: ShotResult | null = null
  private shotParams: Shot = { angle: 90, power: 0 }
  private eventIdx = 0
  private pos = { x: 0, y: 0 }
  private dropFrom = { x: 0, y: 0 }
  private aim: AimTracker | null = null
  private pointerId: number | null = null
  private keyAim: Shot | null = null
  private lastShot: Shot | null = null
  private runStarted = false
  private ghost: { frames: Float32Array; end: { x: number; y: number } | null } | null = null
  private voiceTimer = 0
  private rimGlow = 0
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  /** The board in play is a Workbench day (null for a Collection piece). */
  private daily: { date: string } | null = null
  /** Playing back someone else's shared shot: nothing is recorded. */
  private replaying = false
  private shared: Shot | null = null
  /** First visit: a slow demonstration pull on the ball until the player touches the board. */
  private demoT = -1
  /** How many pieces this player knew at the start of this visit (for the New tags). */
  private knownAtStart = 0
  private lastSink: { shot: Shot; attempts: number; ace: boolean; deadCenter: boolean } | null = null
  private voice = new ShotVoice()
  /** The current board's place (a Day Trip), or null in the model shop. */
  private theme: Theme | null = null
  /** Lights-on: seconds since PLAY on the title (-1 when not running), and what to do once the lamp is up. */
  private lampT = -1
  private afterLights: (() => void) | null = null
  private bonkTimer = 0
  private els = {
    app: $('app'),
    stage: $<HTMLCanvasElement>('stage'),
    arena: $('arena'),
    pieceNo: $('piece-no'),
    pieceCollection: $('piece-collection'),
    pieceName: $('piece-name'),
    tagline: $('piece-tagline'),
    attempts: $('attempts'),
    voice: $('voice'),
    voiceLine: $('voice-line'),
    bonk: $('bonk'),
    title: $('title'),
    play: $<HTMLButtonElement>('btn-play'),
    titleNext: $('title-next'),
    titleBench: $('title-bench'),
    titleProgress: $('title-progress'),
    titleCount: $('title-count'),
    titleBenchBtn: $<HTMLButtonElement>('btn-title-bench'),
    titleCollectionBtn: $<HTMLButtonElement>('btn-title-collection'),
    titleTripsBtn: $<HTMLButtonElement>('btn-title-trips'),
    hint: $('hint'),
    retry: $<HTMLButtonElement>('btn-retry'),
    ghostBtn: $<HTMLButtonElement>('btn-ghost'),
    soundBtn: $<HTMLButtonElement>('btn-sound'),
    collectionBtn: $<HTMLButtonElement>('btn-collection'),
    result: $('result'),
    resultLine: $('result-line'),
    resultMeta: $('result-meta'),
    resultDetail: $('result-detail'),
    resultCount: $('result-count'),
    stampCount: $('stamp-count'),
    stampPlace: $('stamp-place'),
    ballList: $('ball-list'),
    ballNote: $('ball-note'),
    again: $<HTMLButtonElement>('btn-again'),
    next: $<HTMLButtonElement>('btn-next'),
    collection: $('collection'),
    collectionList: $('collection-list'),
    collectionProgress: $('collection-progress'),
    close: $<HTMLButtonElement>('btn-close'),
    resultMarks: $('result-marks'),
    share: $<HTMLButtonElement>('btn-share'),
    sharedCard: $('shared'),
    sharedLine: $('shared-line'),
    watch: $<HTMLButtonElement>('btn-watch'),
    own: $<HTMLButtonElement>('btn-own'),
  }

  constructor(renderer: WorkshopRenderer, storage: save.Storage | null) {
    this.r = renderer
    this.storage = storage
    this.data = save.load(storage)
    this.sound.enabled = this.data.settings.sound
    this.applyBall()
    this.r.setStill(this.reducedMotion.matches)
    this.bindUI()
    this.bindInput()
    this.syncToggles()
  }

  /** What this player's game knew before this visit: recorded, or dated by the furthest piece they touched. */
  private knownBefore(): number {
    if (this.data.known !== null) return this.data.known
    const touched = LEVELS.filter((l) => (this.data.pieces[l.id]?.launches ?? 0) > 0)
    if (!touched.length) return LEVELS.length
    return touched.some((l) => l.number > FIRST_RELEASE) ? SECOND_RELEASE : FIRST_RELEASE
  }

  /**
   * Open the game: a shared link (?piece= or ?workbench=, with an optional &shot=), else the last piece
   * played, else the first unsolved. A returning player whose Collection has grown is told once, and
   * starts on the first new piece if they had finished everything they had.
   */
  start(params: URLSearchParams = new URLSearchParams()) {
    const byId = (id: string | null | undefined) => LEVELS.find((l) => l.id === id)
    const first = Object.keys(this.data.pieces).length === 0
    const known = this.knownBefore()
    this.knownAtStart = known
    const grew = !first && known < LEVELS.length
    const caughtUp = grew && LEVELS.slice(0, known).every((l) => save.isSolved(this.data, l.id))
    const firstNew = LEVELS[known]
    this.data.known = LEVELS.length
    this.shared = parseShot(params.get('shot'))
    const date = params.get('workbench')
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      this.load(byId(this.data.lastPiece) ?? LEVELS[0])
      void this.openWorkbench(date)
    } else {
      const pick = byId(params.get('piece')) ?? (caughtUp ? firstNew : null) ?? byId(this.data.lastPiece) ?? LEVELS.find((l) => !save.isSolved(this.data, l.id)) ?? LEVELS[0]
      this.load(pick)
      this.offerShared()
    }
    this.persist()
    // The shop is dark until you switch the lamp on: every visit opens on the title, unless a link
    // asked for a particular board (or a test run did).
    const linked = params.has('piece') || params.has('workbench') || params.has('shot')
    const showTitle = !linked && (!params.has('test') || params.has('title'))
    const greet = () => {
      if (grew) this.say(this.voice.newPieces(LEVELS.length - known), 3.6)
      else this.say(this.voice.hello(first), 3.2)
      if (first) {
        this.els.hint.hidden = false
        this.demoT = 0
      }
    }
    if (showTitle) {
      this.openTitle()
      this.afterLights = greet
    } else {
      this.r.setLamp(1)
      this.sound.clock(!this.theme)
      if (first || grew) greet()
      this.els.app.dataset.state = 'ready'
    }
  }

  /** The title: the shop after closing, lamp off but for its pilot glow. */
  private openTitle() {
    // The shop is closed: just the lamp's pilot glow.
    this.r.setLamp(TITLE_GLOW)
    const solved = LEVELS.filter((l) => save.isSolved(this.data, l.id)).length
    this.els.titleCount.textContent = `${LEVELS.length} pieces`
    this.els.titleNext.textContent = `Next up · No. ${String(this.level.number).padStart(2, '0')} ${this.level.name}`
    this.els.titleProgress.textContent = `${solved} of ${LEVELS.length} solved`
    const today = save.localDate()
    const rec = this.data.daily[today]
    const place = THEMES[workbench.placeFor(today)].place
    this.els.titleBench.textContent = rec?.solved ? `${place} stamp · sunk in ${rec.firstAttempts}` : `Today’s postcard · ${place}`
    this.els.title.hidden = false
    this.els.app.dataset.state = 'title'
    this.els.title.classList.remove('is-leaving')
    requestAnimationFrame(() => requestAnimationFrame(() => this.els.title.setAttribute('data-ready', '')))
  }

  /** PLAY (or a title row): click the lamp on, then do what was asked. */
  private lightsOn(then?: () => void) {
    if (this.lampT >= 0 || this.els.title.hidden) return
    this.sound.unlock()
    this.sound.lampClick()
    const greet = this.afterLights
    this.afterLights = () => {
      greet?.()
      then?.()
    }
    this.els.title.classList.add('is-leaving')
    this.els.app.dataset.state = 'ready'
    this.lampT = 0
    this.r.glideTo(this.fitRect(false), this.reducedMotion.matches ? 0 : 0.9)
    if (this.reducedMotion.matches) this.lampT = 0.9
  }

  /** Open the Workbench board for a date (today by default). Boards load on first use. */
  async openWorkbench(date = save.localDate()) {
    try {
      const stock = await workbench.loadBoards()
      this.closeCollection(false)
      this.load(workbench.boardFor(date, stock), { date })
      this.offerShared()
    } catch (err) {
      console.warn('Workbench unavailable', err)
      this.say('The Workbench is not available right now.', 3)
    }
  }

  /** A link carried a shot: offer to watch it, or to play the board yourself. */
  private offerShared() {
    if (!this.shared) return
    this.els.sharedLine.textContent = this.daily ? `A shot was shared on ${this.level.name}.` : `A shot was shared on No. ${String(this.level.number).padStart(2, '0')}, ${this.level.name}.`
    this.els.sharedCard.hidden = false
  }

  private watchShared() {
    const shot = this.shared
    this.els.sharedCard.hidden = true
    if (!shot) return
    if (this.phase !== 'ready') this.resetBall(true)
    this.replaying = true
    this.launch(shot)
  }

  // ————— Level flow —————

  load(level: LevelDef, opts: { date?: string } = {}) {
    this.level = level
    this.theme = themeFor(level)
    this.voice.reset(this.theme?.lines ?? null)
    this.applyTheme()
    this.daily = opts.date ? { date: opts.date } : null
    this.replaying = false
    this.els.sharedCard.hidden = true
    this.r.setLevel(level)
    this.machineT = -1
    if (!this.reducedMotion.matches) this.r.intro()
    this.ghost = null
    this.r.setGhost(null)
    this.r.setRimGlow(0)
    this.rimGlow = 0
    this.shot = null
    this.keyAim = null
    this.lastShot = null
    this.runStarted = false
    this.pos = { ...level.ball }
    this.r.setBall(level.ball.x, level.ball.y)
    this.r.setAim(null)
    this.setPhase('ready')
    this.els.result.hidden = true
    if (!this.daily) this.data.lastPiece = level.id
    this.persist()
    if (this.daily) {
      this.els.pieceNo.textContent = 'The Workbench'
      this.els.pieceCollection.textContent = this.theme ? `${workbench.dayLabel(this.daily.date)} · ${this.theme.place}` : workbench.dayLabel(this.daily.date)
      this.els.pieceName.textContent = level.name
    } else {
      const col = COLLECTIONS.find((c) => c.id === level.collection)!
      this.els.pieceNo.textContent = `No. ${String(level.number).padStart(2, '0')}`
      this.els.pieceCollection.textContent = this.theme ? this.theme.place : col.title
      this.els.pieceName.textContent = level.name
    }
    this.els.tagline.textContent = level.tagline ?? ''
    this.els.tagline.hidden = !level.tagline
    document.title = `${level.name} · ONE SHOT`
    this.say(null)
    this.updateAttempts()
    this.onResize()
  }

  /** Seconds since the last launch, for the contraption (it keeps moving after the ball stops); -1 when it is set. */
  private machineT = -1

  /** Put the contraption back as it was built. */
  private resetMachine() {
    this.machineT = -1
    this.r.setMachine(0, {})
  }

  private setPhase(p: Phase) {
    this.phase = p
    this.phaseT = 0
    this.els.retry.disabled = p === 'ready' || p === 'aiming' || p === 'dropping' || p === 'resetting'
    this.els.app.dataset.phase = p
  }

  private launch(shot: Shot) {
    if (!isLaunchable(shot)) return
    this.sound.unlock()
    this.shotParams = { angle: +wrapDeg(shot.angle).toFixed(3), power: +shot.power.toFixed(4) }
    this.stopDemo()
    if (!this.replaying) {
      const attempt = save.recordLaunch(this.data, this.level.id)
      const mode = this.daily ? 'workbench' : 'collection'
      if (this.daily && this.daily.date === save.localDate()) workbench.recordDailyLaunch(this.data, this.daily.date, this.level.id)
      this.persist()
      if (!this.runStarted) {
        this.runStarted = true
        track('game_start', { mode, level: this.level.number })
      }
      track('shot_launch', { mode, level: this.level.number, attempt })
    }
    this.shot = simulate(worldFor(this.level), this.level.ball, this.shotParams)
    this.eventIdx = 0
    this.machineT = 0
    this.dominoes = 0
    this.lastShot = { ...this.shotParams }
    if (this.keyAim) this.keyAim = { ...this.shotParams }
    this.r.setAim(null)
    this.sound.launch(this.shotParams.power)
    this.hideHint()
    this.say(null)
    this.setPhase('rolling')
    this.updateAttempts()
  }

  /** Back to the start position (after a miss, or to try again). */
  private resetBall(immediate = false) {
    this.resetMachine()
    if (immediate || this.reducedMotion.matches) {
      this.pos = { ...this.level.ball }
      this.r.setBall(this.pos.x, this.pos.y)
      this.setPhase('ready')
    } else {
      this.setPhase('resetting')
    }
    this.sound.stopRoll()
    this.updateAttempts()
  }

  private finishShot() {
    const shot = this.shot!
    this.sound.stopRoll()
    if (shot.outcome === 'sunk') {
      this.dropFrom = { ...shot.end }
      this.sound.sink()
      if (!this.reducedMotion.matches) this.r.burst(this.level.pocket.x, this.level.pocket.y)
      if (!this.replaying) {
        // The room reacts the moment it drops; the card follows.
        const dc = (shot.entryOffset ?? 9) <= DEAD_CENTER_OFFSET
        this.r.react(dc ? 'dead-center' : 'sink')
        if (dc || (this.data.pieces[this.level.id]?.runAttempts ?? 0) === 1) this.sound.mrrp()
      }
      this.rimGlow = 1
      this.setPhase('dropping')
      return
    }
    // A miss: keep its trace as the ghost, and leave the ball where it stopped for a moment.
    this.ghost = { frames: shot.frames, end: this.ghostEndFor(shot) }
    this.r.setGhost(this.ghost.frames, this.ghost.end)
    const attempt = this.data.pieces[this.level.id]?.runAttempts ?? 1
    const read = this.voice.miss(shot, this.replaying ? 0 : attempt, this.shotParams.power)
    this.say(read.text, 3)
    if (read.react) this.r.react(read.react)
    if (read.bonk && read.at) this.showBonk(read.at)
    if (shot.outcome === 'fell') {
      this.sound.fall(this.theme?.sound.fall)
      this.setPhase('falling')
    } else this.setPhase('settled')
  }

  private complete() {
    const deadCenter = (this.shot?.entryOffset ?? 9) <= DEAD_CENTER_OFFSET
    if (this.replaying) {
      // Someone else's shot, played back: nothing is recorded. Back to the start for the player's own turn.
      this.replaying = false
      this.say(deadCenter ? 'Dead center. Your turn.' : 'That is how it went in. Your turn.', 3)
      this.r.setRimGlow(0)
      this.rimGlow = 0
      this.resetBall()
      return
    }
    const res = save.recordCompletion(this.data, this.level.id, save.localDate(), deadCenter)
    // A postcard's stamp is earned by the day's first sink, on the day.
    const stampEarned = !!this.daily && this.daily.date === save.localDate() && !this.data.daily[this.daily.date]?.solved
    if (this.daily && this.daily.date === save.localDate()) {
      workbench.recordDailySink(this.data, this.daily.date, this.level.id, res.attempts, save.localDate())
      if (deadCenter) this.data.daily[this.daily.date].deadCenter = true
    }
    this.persist()
    track('game_complete', { result: 'win', mode: this.daily ? 'workbench' : 'collection', level: this.level.number, attempts: res.attempts, first: res.firstTime })
    this.lastSink = { shot: { ...this.shotParams }, attempts: res.attempts, ace: res.attempts === 1, deadCenter }
    this.sound.success(this.theme?.sound.bell)
    this.ghost = null
    this.r.setGhost(null)
    const p = this.data.pieces[this.level.id]
    const shot = this.shot!
    this.els.resultLine.textContent = this.voice.sink({
      attempts: res.attempts,
      firstTime: res.firstTime,
      newBest: res.newBest,
      deadCenter,
      contacts: shot.contacts,
      rims: shot.events.filter((e) => e.kind === 'rim').length,
      threaded: (this.level.posts?.length ?? 0) >= 2 && shot.contacts === 0,
    })
    this.els.resultMeta.textContent = this.daily ? `${this.level.name} · ${workbench.dayLabel(this.daily.date)}` : `No. ${String(this.level.number).padStart(2, '0')} · ${this.level.name}`
    // Mastery marks for this sink; a mark earned for the first time is called out.
    const marks: string[] = []
    const chip = (sym: string, label: string, isNew: boolean) =>
      `<span class="mark-chip${isNew ? ' is-new' : ''}"><span class="mark-chip__sym" aria-hidden="true">${sym}</span>${label}${isNew ? '<span class="mark-chip__new">New</span>' : ''}</span>`
    if (res.attempts === 1) marks.push(chip('1', 'Aced', res.newAce))
    if (deadCenter) marks.push(chip('◎', 'Dead center', res.newDeadCenter))
    this.els.resultMarks.innerHTML = marks.join('')
    this.els.resultMarks.hidden = marks.length === 0
    this.els.resultCount.textContent = String(res.attempts)
    this.els.stampCount.textContent = String(res.attempts)
    this.els.stampPlace.textContent = this.theme?.place ?? ''
    const count = res.attempts === 1 ? 'Sunk on the first attempt' : `Sunk in ${res.attempts} attempts`
    let detail = count
    if (res.newBest) detail += `. A new best (was ${res.previousBest}).`
    else if (!res.firstTime && p?.bestAttempts) detail += `. Best: ${p.bestAttempts}.`
    else detail += '.'
    if (stampEarned && this.theme) detail += ` ${/^[AEIOU]/.test(this.theme.place) ? 'An' : 'A'} ${this.theme.place} stamp for ${workbench.dayLabel(this.daily!.date)}.`
    this.els.resultDetail.textContent = detail
    const idx = LEVELS.indexOf(this.level)
    const allSolved = LEVELS.every((l) => save.isSolved(this.data, l.id))
    const nextLabel = this.daily ? 'The Collection' : idx === LEVELS.length - 1 ? (allSolved ? 'The Collection' : 'Next unsolved') : 'Next piece'
    this.els.next.innerHTML = `${nextLabel} <span aria-hidden="true">→</span>`
    this.els.result.hidden = false
    this.runStarted = false
    this.setPhase('sunk')
    this.updateAttempts()
    requestAnimationFrame(() => this.els.next.focus({ preventScroll: true }))
  }

  private nextPiece() {
    if (this.daily) {
      this.els.result.hidden = true
      return this.openCollection()
    }
    const idx = LEVELS.indexOf(this.level)
    if (idx < LEVELS.length - 1) return this.load(LEVELS[idx + 1])
    const unsolved = LEVELS.find((l) => !save.isSolved(this.data, l.id))
    if (unsolved) return this.load(unsolved)
    this.els.result.hidden = true
    this.openCollection()
  }

  private again() {
    save.resetRun(this.data, this.level.id)
    this.persist()
    this.els.result.hidden = true
    this.r.setRimGlow(0)
    this.rimGlow = 0
    this.resetBall()
  }

  // ————— Frame loop —————

  /** Test runs render at 1x pixel ratio (software GL is slow); the game itself is unaffected. */
  lowRes = false

  /** Playback speed multiplier; only changed by the test hooks. */
  private timeScale = 1

  tick(dt: number) {
    dt *= this.timeScale
    this.phaseT += dt
    const t = this.phaseT
    if (this.machineT >= 0 && this.shot) {
      const before = this.machineT
      this.machineT += dt
      this.r.setMachine(this.machineT, this.shot.machine, this.shot.spins)
      // A released pendulum beats at the end of each swing, so you can hear its time.
      for (const m of this.level.machine ?? []) {
        const f = this.shot.machine[m.id]
        if (m.kind !== 'pendulum' || f === undefined) continue
        const half = m.period / 2
        const k0 = Math.floor((before - f) / half)
        const k1 = Math.floor((this.machineT - f) / half)
        if (k1 > k0 && k1 > 0) this.sound.machine('beat', 0, k1)
      }
    }
    switch (this.phase) {
      case 'rolling': {
        const shot = this.shot!
        const p = this.sample(shot, Math.min(t, shot.endTime))
        const under = this.tunnelAt(shot, t)
        const ride = under ? null : this.chuteAt(shot, t)
        if (under) this.showTunnel(under, t)
        else if (ride) this.showChute(ride, t)
        else this.moveBall(p.x, p.y)
        while (this.eventIdx < shot.events.length && shot.events[this.eventIdx].t <= t) {
          const e = shot.events[this.eventIdx++]
          if (e.kind === 'hit') {
            this.sound.hit(this.theme ? this.theme.sound.voices[e.part] : e.mat, e.intensity)
            if (e.mat === 'rubber') this.r.kick(e.x, e.y)
          } else if (e.kind === 'rim' && shot.outcome !== 'sunk') this.sound.rim(e.intensity)
          else if (e.kind === 'tunnel') {
            // A rattle down the mouth, then a knock as it comes up under the hood.
            this.sound.rim(Math.max(2, e.speed))
            this.sound.hit('brass', Math.max(2.5, e.speed * 0.6), e.transit / this.timeScale)
          } else if (e.kind === 'chute') this.sound.machine('chute', 0, 0, e.transit / this.timeScale)
          else if (e.kind === 'tick') this.sound.machine('tick', 0, e.speed)
          else if (e.kind === 'knock') this.sound.machine(e.part === 'wheel' ? 'clack' : 'bob', 0, e.intensity)
          else if (e.kind === 'machine' && e.part === 'catch') this.sound.machine('catch')
          else if (e.kind === 'machine' && SOUNDED.has(e.part)) this.sound.machine(e.part as MachineSound, 0, e.part === 'domino' ? this.dominoes++ : 0)
        }
        const v = under || ride ? 0 : this.speedAt(shot, t)
        const d = Math.hypot(p.x - this.level.pocket.x, p.y - this.level.pocket.y)
        this.sound.rolling(v, d < POCKET_R)
        // A place whose curved rails ring: a soft note as the ball starts to ride one.
        if (this.theme?.sound.ride) {
          const riding = !under && !ride && this.ridingArc(p.x, p.y)
          if (riding && !this.riding && v > 1) this.sound.ride(v)
          this.riding = riding
        }
        if (t >= shot.endTime) this.finishShot()
        break
      }
      case 'dropping': {
        const u = Math.min(1, t / 0.3)
        const k = ease(u)
        const x = this.dropFrom.x + (this.level.pocket.x - this.dropFrom.x) * k
        const y = this.dropFrom.y + (this.level.pocket.y - this.dropFrom.y) * k
        let drop = CUP_DROP * u * u
        if (t > 0.3) drop = CUP_DROP - Math.max(0, Math.sin(((t - 0.3) / 0.14) * Math.PI)) * 0.07 * (t < 0.44 ? 1 : 0)
        this.r.rollBall(x - this.pos.x, y - this.pos.y)
        this.pos = { x, y }
        this.r.setBall(x, y, drop)
        // The drop plays in full view (lamp swell, the cat's ear) before the card rises.
        if (t > (this.reducedMotion.matches ? 0.62 : 0.62 + CARD_HOLD)) this.complete()
        break
      }
      case 'falling': {
        const shot = this.shot!
        const g = 34
        const x = shot.end.x + shot.endVelocity.x * t
        const y = shot.end.y + shot.endVelocity.y * t
        const drop = 0.5 * g * t * t
        this.moveBall(x, y, drop, Math.max(0, 1 - Math.max(0, t - 0.35) / 0.2))
        if (t > 0.55) this.resetBall()
        break
      }
      case 'settled':
        if (t > SETTLE_WAIT) this.resetBall()
        break
      case 'resetting': {
        if (t < RESET_OUT) {
          this.r.setBall(this.pos.x, this.pos.y, 0, 1 - t / RESET_OUT)
        } else {
          const u = Math.min(1, (t - RESET_OUT) / RESET_IN)
          this.pos = { ...this.level.ball }
          this.r.setBall(this.pos.x, this.pos.y, 0, ease(u))
          if (u >= 1) this.setPhase('ready')
        }
        break
      }
      case 'ready':
        if (this.keyAim) this.r.setAim(this.level.ball, this.keyAim.angle, this.keyAim.power, true)
        else if (this.demoT >= 0) {
          // A ghostly pull, drawn and released, until the player tries it themselves.
          this.demoT += dt
          if (this.reducedMotion.matches) this.r.setAim(this.level.ball, 90, 0.35, true)
          else {
            const c = (this.demoT % 2.6) / 2.6
            const pull = c < 0.7 ? ease(c / 0.7) : 1 - (c - 0.7) / 0.3
            this.r.setAim(this.level.ball, 90 + Math.sin(this.demoT * 0.9) * 6, 0.08 + 0.34 * pull, c < 0.85)
          }
        }
        break
    }
    if (this.rimGlow > 0) {
      this.rimGlow = Math.max(0, this.rimGlow - dt * 1.1)
      const g = this.rimGlow
      this.r.setRimGlow(Math.sin(g * Math.PI) * (this.reducedMotion.matches ? 0.5 : 1))
    }
    if (this.lampT >= 0) {
      // The lamp catches: a flicker, a dip, then up to full.
      this.lampT += dt
      const t = this.lampT
      const v = t < 0.06 ? 0.75 : t < 0.14 ? TITLE_GLOW * 0.5 : t < 0.2 ? 0.6 : t < 0.26 ? 0.3 : Math.min(1, 0.3 + (t - 0.26) * 1.6)
      this.r.setLamp(v)
      if (t > 0.08 && t - dt <= 0.08) this.r.react('lights')
      if (t >= 0.7) {
        this.lampT = -1
        this.r.setLamp(1)
        this.els.title.hidden = true
        this.els.title.classList.remove('is-leaving')
        this.sound.clock(!this.theme)
        const next = this.afterLights
        this.afterLights = null
        next?.()
      }
    }
    if (this.bonkTimer > 0) {
      // Driven by the game clock (frame-capped), so a slow frame never skips the pop.
      this.bonkTimer = Math.max(0, this.bonkTimer - Math.min(dt, 1 / 30))
      const u = 1 - this.bonkTimer / BONK_TIME
      const svg = this.els.bonk.firstElementChild as SVGElement
      let scale = 1
      let rot = -6
      let op = 1
      if (u < 0.12) {
        const k = u / 0.12
        scale = 0.3 + 0.85 * k
        rot = -14 + 10 * k
        op = k
      } else if (u < 0.22) scale = 1.15 - 0.19 * ((u - 0.12) / 0.1)
      else if (u < 0.3) scale = 0.96 + 0.04 * ((u - 0.22) / 0.08)
      else if (u > 0.82) op = 1 - (u - 0.82) / 0.18
      if (this.reducedMotion.matches) {
        scale = 1
        rot = -6
      }
      svg.style.transform = `scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`
      svg.style.opacity = op.toFixed(3)
      if (this.bonkTimer <= 0) this.els.bonk.classList.remove('is-on')
    }
    if (this.voiceTimer > 0) {
      this.voiceTimer -= dt
      if (this.voiceTimer <= 0) this.els.voice.classList.remove('is-on')
    }
    this.r.render()
  }

  /** Where the last miss finished: where it stopped, or the point on the edge it went over (kept just inside the rail line). */
  private ghostEndFor(shot: ShotResult): { x: number; y: number } | null {
    if (shot.outcome === 'rest') return shot.end
    if (shot.outcome !== 'fell') return null
    const { w, h } = this.level.size
    return { x: Math.max(0.2, Math.min(w - 0.2, shot.end.x)), y: Math.max(0.2, Math.min(h - 0.2, shot.end.y)) }
  }

  private moveBall(x: number, y: number, extraDrop = 0, scale = 1) {
    this.r.rollBall(x - this.pos.x, y - this.pos.y)
    this.pos = { x, y }
    const d = Math.hypot(x - this.level.pocket.x, y - this.level.pocket.y)
    let dip = d < POCKET_R ? ((POCKET_R - d) / POCKET_R) * 0.26 : 0
    // Rolling over a tunnel mouth, the ball tips in a little too.
    for (const tn of [...(this.level.tunnels ?? []), ...(this.level.machine ?? []).filter((m) => m.kind === 'chute')]) {
      const dt = Math.hypot(x - tn.x1, y - tn.y1)
      if (dt < TUNNEL_R) dip = Math.max(dip, ((TUNNEL_R - dt) / TUNNEL_R) * 0.3)
    }
    this.r.setBall(x, y, dip + extraDrop, scale)
  }

  /** The tunnel the ball is in at time t (from the drop at its mouth until just after it comes up), if any. */
  private tunnelAt(shot: ShotResult, t: number) {
    for (const e of shot.events) {
      if (e.kind === 'tunnel' && t >= e.t && t < e.t + e.transit + shot.frameDt) return e
    }
    return null
  }

  /** Whether the ball was riding a curved rail last frame. */
  private riding = false

  /** The ball pressed against a curved rail (riding it rather than crossing it). */
  private ridingArc(x: number, y: number): boolean {
    for (const a of this.level.arcs ?? []) {
      const d = Math.hypot(x - a.x, y - a.y)
      if (Math.abs(Math.abs(d - a.r) - (BAR_R + BALL_R)) > 0.06) continue
      let ang = (Math.atan2(y - a.y, x - a.x) * 180) / Math.PI - a.from
      let span = a.to - a.from
      while (span <= 0) span += 360
      ang = ((ang % 360) + 360) % 360
      if (ang <= span) return true
    }
    return false
  }

  /** Dominoes fallen so far this shot (each sounds a little different). */
  private dominoes = 0

  /** The chute the ball is riding at time t (from the drop at its mouth until it rolls out), if any. */
  private chuteAt(shot: ShotResult, t: number) {
    for (const e of shot.events) {
      if (e.kind === 'chute' && t >= e.t && t < e.t + e.transit + shot.frameDt) return e
    }
    return null
  }

  /** On the marble run: up the lift at the mouth, along the track, and out at the bottom. */
  private showChute(e: { t: number; id: string; transit: number }, t: number) {
    const part = this.level.machine?.find((m) => m.id === e.id)
    if (!part || part.kind !== 'chute') return
    const u = Math.min(1, (t - e.t) / e.transit)
    const p = chutePoint(part, u)
    this.r.rollBall(p.x - this.pos.x, p.y - this.pos.y)
    this.pos = { x: p.x, y: p.y }
    this.r.setBall(p.x, p.y, -p.h)
  }

  /** Underground: the ball drops through the mouth, is out of sight, then rises under the exit hood. */
  private showTunnel(e: { t: number; x1: number; y1: number; x2: number; y2: number; transit: number }, t: number) {
    const u = t - e.t
    const left = e.t + e.transit - t
    const SINK = 0.14
    const RISE = 0.12
    if (u < SINK) {
      const k = u / SINK
      this.pos = { x: e.x1, y: e.y1 }
      this.r.setBall(e.x1, e.y1, 0.3 + k * k * (BALL_R * 2 + 0.2))
    } else if (left > RISE) {
      this.r.setBall(e.x1, e.y1, 0, 1, false)
    } else {
      const k = Math.max(0, left / RISE)
      this.pos = { x: e.x2, y: e.y2 }
      this.r.setBall(e.x2, e.y2, k * k * 0.5)
    }
  }

  private sample(shot: ShotResult, t: number) {
    const f = shot.frames
    const n = f.length / 2
    const k = t / shot.frameDt
    const i = Math.floor(k)
    if (i >= n - 1) return { x: f[(n - 1) * 2], y: f[(n - 1) * 2 + 1] }
    const a = k - i
    return { x: f[i * 2] + (f[i * 2 + 2] - f[i * 2]) * a, y: f[i * 2 + 1] + (f[i * 2 + 3] - f[i * 2 + 1]) * a }
  }

  private speedAt(shot: ShotResult, t: number) {
    const a = this.sample(shot, Math.max(0, t - 0.02))
    const b = this.sample(shot, t)
    return Math.hypot(b.x - a.x, b.y - a.y) / 0.02
  }

  // ————— Input —————

  private bindInput() {
    const stage = this.els.app
    const blocked = (e: Event) => (e.target as HTMLElement).closest('button, a, .result, .collection, .shared, .title')
    stage.addEventListener('pointerdown', (e) => {
      // A second finger while aiming means a pinch or a fumble, never a shot: drop the aim.
      if (this.pointerId !== null && e.pointerId !== this.pointerId) return this.cancelAim()
      if (blocked(e) || this.pointerId !== null) return
      if (e.pointerType === 'mouse' && e.button !== 0) return
      this.stopDemo()
      this.sound.unlock()
      if (this.phase === 'settled' || this.phase === 'resetting') this.resetBall(true)
      if (this.phase !== 'ready') return
      const b = this.r.screenToBoard(e.clientX, e.clientY)
      if (!b) return
      e.preventDefault()
      this.pointerId = e.pointerId
      try {
        stage.setPointerCapture(e.pointerId)
      } catch {
        /* capture unsupported */
      }
      const rect = this.els.stage.getBoundingClientRect()
      this.aim = new AimTracker({ sx: e.clientX, sy: e.clientY, bx: b.x, by: b.y, t: e.timeStamp }, maxPullFor(rect.width, rect.height))
      this.keyAim = null
      this.setPhase('aiming')
      this.r.setAim(this.level.ball, 90, 0, false)
    })
    stage.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pointerId || !this.aim || this.phase !== 'aiming') return
      e.preventDefault()
      const b = this.r.screenToBoard(e.clientX, e.clientY)
      if (!b) return
      const s = this.aim.update({ sx: e.clientX, sy: e.clientY, bx: b.x, by: b.y, t: e.timeStamp })
      this.r.setAim(this.level.ball, s.angle, s.power, s.armed)
    })
    const end = (e: PointerEvent, cancelled: boolean) => {
      if (e.pointerId !== this.pointerId) return
      this.pointerId = null
      const aim = this.aim
      this.aim = null
      if (this.phase !== 'aiming') return
      this.r.setAim(null)
      this.setPhase('ready')
      if (!cancelled && aim && aim.armed) this.launch({ angle: aim.angle, power: aim.power })
    }
    stage.addEventListener('pointerup', (e) => end(e, false))
    stage.addEventListener('pointercancel', (e) => end(e, true))
    stage.addEventListener('lostpointercapture', (e) => end(e, true))
    // Stop the page from scrolling, zooming or showing callouts while aiming.
    for (const type of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu'] as const) {
      stage.addEventListener(type, (e) => {
        if (!blocked(e)) e.preventDefault()
      }, { passive: false })
    }
    window.addEventListener('blur', () => this.cancelAim())

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (!this.els.title.hidden) {
        if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).tagName !== 'BUTTON' && (e.target as HTMLElement).tagName !== 'A') {
          e.preventDefault()
          this.lightsOn()
        }
        return
      }
      if (!this.els.collection.hidden) {
        if (e.key === 'Escape') this.closeCollection()
        return
      }
      const k = e.key.toLowerCase()
      if (k === 'escape' && this.phase === 'aiming') return this.cancelAim()
      if (k === 'g') return this.toggleGhost()
      if (k === 'm') return this.toggleSound()
      if (k === 'c') return this.openCollection()
      if (k === 'r') return this.retry()
      if (this.phase === 'sunk' && k === 'n') return this.nextPiece()
      if (this.phase === 'settled' || this.phase === 'resetting') {
        if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'enter'].includes(k)) this.resetBall(true)
      }
      if (this.phase !== 'ready') return
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'enter'].includes(k)) this.stopDemo()
      const fine = e.shiftKey
      const aim = (this.keyAim ??= this.lastShot ? { ...this.lastShot } : { angle: 90, power: 0.35 })
      if (k === 'arrowleft') aim.angle = wrapDeg(aim.angle + (fine ? 0.1 : 1))
      else if (k === 'arrowright') aim.angle = wrapDeg(aim.angle - (fine ? 0.1 : 1))
      else if (k === 'arrowup') aim.power = Math.min(1, aim.power + (fine ? 0.005 : 0.02))
      else if (k === 'arrowdown') aim.power = Math.max(0.05, aim.power - (fine ? 0.005 : 0.02))
      else if ((k === ' ' || k === 'enter') && (e.target as HTMLElement).tagName !== 'BUTTON') {
        e.preventDefault()
        this.launch(aim)
        return
      } else return
      e.preventDefault()
      this.sound.unlock()
      this.r.setAim(this.level.ball, aim.angle, aim.power, true)
    })

    document.addEventListener('visibilitychange', () => this.sound.pause(document.hidden))
  }

  private cancelAim() {
    if (this.phase !== 'aiming') return
    this.pointerId = null
    this.aim = null
    this.r.setAim(null)
    this.setPhase('ready')
  }

  private retry() {
    if (this.phase === 'sunk') return this.again()
    if (this.phase === 'rolling') {
      // The outcome is already decided; skipping ahead keeps it as this attempt's ghost.
      const shot = this.shot!
      if (shot.outcome !== 'sunk') {
        this.ghost = { frames: shot.frames, end: this.ghostEndFor(shot) }
        this.r.setGhost(this.ghost.frames, this.ghost.end)
        this.resetBall()
      }
      return
    }
    if (this.phase === 'settled' || this.phase === 'falling') this.resetBall()
  }

  // ————— UI —————

  private bindUI() {
    this.els.play.addEventListener('click', () => this.lightsOn())
    this.els.titleBenchBtn.addEventListener('click', () => this.lightsOn(() => void this.openWorkbench()))
    this.els.titleCollectionBtn.addEventListener('click', () => this.lightsOn(() => this.openCollection()))
    this.els.titleTripsBtn.addEventListener('click', () => {
      const first = LEVELS.find((l) => l.collection === 'trips')
      if (first) this.lightsOn(() => this.load(first))
    })
    this.els.ballList.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-ball]')
      if (!btn) return
      this.data.settings.ball = ballById(btn.dataset.ball).id
      this.persist()
      this.applyBall()
      this.renderBalls()
      this.sound.unlock()
      this.sound.tick()
    })
    this.els.retry.addEventListener('click', () => this.retry())
    this.els.ghostBtn.addEventListener('click', () => this.toggleGhost())
    this.els.soundBtn.addEventListener('click', () => this.toggleSound())
    this.els.collectionBtn.addEventListener('click', () => this.openCollection())
    this.els.close.addEventListener('click', () => this.closeCollection())
    this.els.again.addEventListener('click', () => this.again())
    this.els.next.addEventListener('click', () => this.nextPiece())
    this.els.share.addEventListener('click', () => void this.share())
    this.els.watch.addEventListener('click', () => this.watchShared())
    this.els.own.addEventListener('click', () => {
      this.els.sharedCard.hidden = true
      this.shared = null
    })
    this.els.collectionList.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('#btn-workbench')) return void this.openWorkbench()
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-piece]')
      if (!btn) return
      const level = LEVELS.find((l) => l.id === btn.dataset.piece)
      if (!level) return
      this.closeCollection(false)
      this.load(level)
    })
  }

  /**
   * A Day Trip takes over the page: its backdrop, inks and accent replace the shop's night palette.
   * The title and the Collection stay in the shop (styles.css resets the palette there).
   */
  private applyTheme() {
    const root = document.documentElement
    const names = ['--place-bg', '--place-backdrop', '--night', '--cream', '--muted', '--lamp', '--lamp-soft', '--lamp-ink', '--coral', '--surface', '--surface-hi', '--line', '--line-strong', '--paper']
    const theme = this.theme
    if (!theme) {
      delete root.dataset.place
      delete root.dataset.placeTone
      for (const n of names) root.style.removeProperty(n)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0E1F33')
      return
    }
    const ui = { ...theme.ui, ...theme.uiFor?.(this.level) }
    root.dataset.place = theme.id
    if (ui.dark) root.dataset.placeTone = 'dark'
    else delete root.dataset.placeTone
    const vars: Record<string, string> = {
      '--place-bg': ui.bg,
      '--place-backdrop': ui.backdrop,
      '--night': ui.bg,
      '--cream': ui.ink,
      '--muted': ui.ink2,
      '--lamp': ui.accent,
      '--lamp-soft': ui.accent,
      '--lamp-ink': ui.paper,
      '--coral': ui.accent,
      '--surface': ui.paper,
      '--surface-hi': ui.paper,
      '--paper': ui.paper,
      '--line': `color-mix(in srgb, ${ui.ink} 16%, transparent)`,
      '--line-strong': `color-mix(in srgb, ${ui.ink} 32%, transparent)`,
    }
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ui.chrome)
  }

  private applyBall() {
    const skin = ballById(this.data.settings.ball)
    this.r.setBallSkin(skin.id)
  }

  /** The ball picker in the Collection: four looks, one ball. */
  private renderBalls() {
    const current = ballById(this.data.settings.ball)
    this.els.ballList.innerHTML = BALLS.map(
      (b) =>
        `<button type="button" class="ball-pick" role="radio" aria-checked="${b.id === current.id}" data-ball="${b.id}"><span class="ball-pick__swatch" style="background:${b.swatch}" aria-hidden="true"></span><span class="ball-pick__name">${b.name}</span></button>`,
    ).join('')
    this.els.ballNote.textContent = current.note
  }

  private toggleGhost() {
    this.data.settings.ghost = !this.data.settings.ghost
    this.persist()
    this.syncToggles()
  }

  private toggleSound() {
    this.data.settings.sound = !this.data.settings.sound
    this.sound.setEnabled(this.data.settings.sound)
    this.sound.clock(this.data.settings.sound && this.els.title.hidden && !this.theme)
    this.persist()
    this.syncToggles()
    this.sound.tick()
  }

  private syncToggles() {
    const { ghost, sound } = this.data.settings
    this.els.ghostBtn.setAttribute('aria-pressed', String(ghost))
    this.els.ghostBtn.setAttribute('aria-label', ghost ? 'Hide the previous shot' : 'Show the previous shot')
    this.els.soundBtn.setAttribute('aria-pressed', String(sound))
    this.els.soundBtn.setAttribute('aria-label', sound ? 'Sound on' : 'Sound off')
    this.r.setGhostVisible(ghost)
  }

  /** Pieces added after the first release that this player has never launched on. */
  private stopDemo() {
    if (this.demoT < 0) return
    this.demoT = -1
    this.r.setAim(null)
  }

  /** Share the last sink: the board and the exact shot, as a link anyone can open and watch. */
  private async share() {
    const sink = this.lastSink
    if (!sink) return
    const url = new URL(location.origin + location.pathname)
    if (this.daily) url.searchParams.set('workbench', this.daily.date)
    else url.searchParams.set('piece', this.level.id)
    url.searchParams.set('shot', `${sink.shot.angle},${sink.shot.power}`)
    const where = this.daily ? this.level.name : `No. ${String(this.level.number).padStart(2, '0')} ${this.level.name}`
    const how = sink.attempts === 1 ? 'first attempt' : `${sink.attempts} attempts`
    const text = `ONE SHOT · ${where}: sunk in ${how}${sink.deadCenter ? ', dead center ◎' : ''}. Can you match it?`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'ONE SHOT', text, url: url.href })
        return
      }
      await navigator.clipboard.writeText(`${text} ${url.href}`)
      this.say('Link copied.', 2.4)
    } catch (err) {
      if ((err as DOMException)?.name !== 'AbortError') this.say('Could not share from this browser.', 2.6)
    }
  }

  private openCollection() {
    if (this.phase === 'aiming') this.cancelAim()
    const solved = LEVELS.filter((l) => save.isSolved(this.data, l.id)).length
    this.els.collectionProgress.textContent = solved === LEVELS.length ? 'Every piece solved' : `${solved} of ${LEVELS.length} solved`
    const aced = LEVELS.filter((l) => this.data.pieces[l.id]?.aced).length
    const centred = LEVELS.filter((l) => this.data.pieces[l.id]?.deadCenter).length
    this.els.collectionProgress.textContent += ` · ${aced} aced · ${centred} dead center`
    const html: string[] = [this.workbenchCard()]
    for (const col of COLLECTIONS) {
      const pieces = LEVELS.filter((l) => l.collection === col.id)
      const done = pieces.filter((l) => save.isSolved(this.data, l.id)).length
      // New to this player: added since their last visit, and not yet played.
      const isNew = this.knownAtStart < LEVELS.length && pieces.every((l) => l.number > this.knownAtStart && !(this.data.pieces[l.id]?.launches))
      const tag = isNew ? '<span class="set__new">New</span>' : ''
      html.push(`<section class="set" aria-labelledby="set-${col.id}"><div class="set__head"><span class="set__numeral" aria-hidden="true">${col.numeral}</span><h3 class="set__title" id="set-${col.id}">${col.title}</h3>${tag}<span class="set__count">${done}/${pieces.length}</span></div><div class="set__grid">`)
      for (const l of pieces) {
        const p = this.data.pieces[l.id]
        const solvedP = p?.firstAttempts != null
        let status = 'Unsolved'
        if (solvedP) {
          status = p!.firstAttempts === 1 ? 'First attempt' : `Solved in ${p!.firstAttempts}`
          if (p!.bestAttempts !== null && p!.bestAttempts < p!.firstAttempts!) status += ` · best ${p!.bestAttempts}`
        } else if (p && p.launches > 0) status = `${p.launches} attempt${p.launches === 1 ? '' : 's'} so far`
        const no = String(l.number).padStart(2, '0')
        const mastery = `<span class="piece__mastery"><span class="m${p?.aced ? ' is-on' : ''}" title="Aced: sunk on a first attempt">1</span><span class="m${p?.deadCenter ? ' is-on' : ''}" title="Dead center">◎</span></span>`
        const said = [status, p?.aced ? 'aced' : '', p?.deadCenter ? 'dead center' : ''].filter(Boolean).join(', ')
        const th = themeFor(l)
        const thUI = th ? { ...th.ui, ...th.uiFor?.(l) } : null
        const placeStyle = thUI ? ` style="--plan-bg:${thUI.bg};--plan-pattern:${thUI.backdrop.replace(/"/g, "'")}"` : ''
        html.push(
          `<button type="button" class="piece${th ? ' piece--place' : ''}${solvedP ? ' is-solved' : ''}${l.id === this.level.id && !this.daily ? ' is-current' : ''}" data-piece="${l.id}"${placeStyle} aria-label="No. ${no}, ${l.name}${th ? `, ${th.place}` : ''}. ${said}."><span class="piece__plan">${planSVG(l)}</span><span class="piece__no">NO. ${no}${mastery}</span><span class="piece__name">${l.name}</span><span class="piece__status"><span class="mark" aria-hidden="true"></span>${status}</span></button>`,
        )
      }
      html.push('</div></section>')
    }
    this.els.collectionList.innerHTML = html.join('')
    this.renderBalls()
    void this.showPaints()
    this.els.collection.hidden = false
    this.els.collection.scrollTop = 0
    const current = this.els.collectionList.querySelector<HTMLElement>('.is-current')
    current?.focus({ preventScroll: true })
    if (current && current.getBoundingClientRect().bottom > window.innerHeight) current.scrollIntoView({ block: 'center' })
  }

  /** Today's Workbench at the top of the Collection: its number, the date, today's result and the streak. */
  /** The house colours, read from the brand palette once and shown at the foot of the ledger. Purely decorative. */
  private async showPaints() {
    const el = document.getElementById('paints')
    if (!el || el.childElementCount) return
    try {
      const res = await fetch('/brand/palette.json')
      if (!res.ok) return
      const palette = (await res.json()) as Record<string, string>
      const names: Record<string, string> = { background: 'Night', surface: 'Plinth', primary: 'Lamp', accent: 'Bonk', text: 'Chalk' }
      el.innerHTML = Object.entries(palette)
        .filter(([k, v]) => names[k] && /^#[0-9a-f]{6}$/i.test(v))
        .map(([k, v]) => `<span><i style="background:${v}"></i>${names[k]}</span>`)
        .join('')
      el.hidden = el.childElementCount === 0
    } catch {
      /* a nicety: the ledger is complete without it */
    }
  }

  /**
   * Today's Workbench at the top of the Collection, as a postcard: the picture side is today's place,
   * the back has the board, today's result, and this week's stamps (one per day, in each day's place).
   */
  private workbenchCard(): string {
    const today = save.localDate()
    const n = workbench.dayNumber(today)
    const rec = this.data.daily[today]
    const streak = workbench.streak(this.data, today)
    const place = THEMES[workbench.placeFor(today)]
    let status = 'Your first run is your score, and earns the stamp.'
    if (rec?.solved) status = `Sunk in ${rec.firstAttempts}${rec.deadCenter ? ', dead center' : ''}. Stamped. A new postcard tomorrow.`
    else if (rec && rec.attempts > 0) status = `${rec.attempts} attempt${rec.attempts === 1 ? '' : 's'} so far today.`
    const streakLine = streak > 1 ? `<span class="bench__streak">${streak} days running</span>` : ''
    const week = workbench.weekOf(today)
    let stamped = 0
    const stamps = week
      .map((d) => {
        const th = THEMES[workbench.placeFor(d)]
        const r = this.data.daily[d]
        const day = workbench.dayLabel(d).slice(0, 2)
        const state = r?.solved ? 'is-stamped' : d === today ? 'is-today' : d < today ? 'is-missed' : 'is-ahead'
        if (r?.solved) stamped++
        const face = r?.solved ? `<b>${r.firstAttempts}</b>` : ''
        return `<span class="pc-stamp ${state}" style="--st:${th.ui.bg};--st-ink:${th.ui.ink}" title="${workbench.dayLabel(d)} · ${th.place}"><span class="pc-stamp__in">${face}</span><i>${day}</i></span>`
      })
      .join('')
    const weekLine = `${stamped} of 7 stamps this week`
    const view = `<span class="postcard__view" style="--pc-bg:${place.ui.bg};--pc-pattern:${place.ui.backdrop.replace(/"/g, "'")};--pc-ink:${place.ui.ink};--pc-accent:${place.ui.accent}" aria-hidden="true"><small>Greetings from the</small><strong>${place.place}</strong></span>`
    return `<section class="bench" aria-labelledby="bench-title"><button type="button" class="bench__card postcard${rec?.solved ? ' is-solved' : ''}" id="btn-workbench" aria-describedby="bench-status bench-week">${view}<span class="postcard__back"><span class="bench__kicker">The Workbench · ${workbench.dayLabel(today)}</span><span class="bench__title" id="bench-title">Workbench No. ${n}</span><span class="bench__status" id="bench-status">${status}</span>${streakLine}<span class="pc-week" aria-hidden="true">${stamps}</span><span class="pc-week__label" id="bench-week">${weekLine}</span><span class="bench__go" aria-hidden="true">${rec?.solved ? 'Practise' : 'Play'} →</span></span></button></section>`
  }


  private closeCollection(focus = true) {
    this.els.collection.hidden = true
    if (focus) this.els.collectionBtn.focus({ preventScroll: true })
  }

  /** A line in the caption under the board. */
  private say(text: string | null, seconds = 2.4) {
    if (!text) {
      this.els.voice.classList.remove('is-on')
      this.voiceTimer = 0
      return
    }
    this.els.voiceLine.textContent = text
    this.els.voice.classList.add('is-on')
    this.voiceTimer = seconds
  }

  /** BONK, drawn where it went wrong. Rare by design (see ShotVoice). */
  private showBonk(at: { x: number; y: number }) {
    const p = this.r.boardToScreen(at.x, at.y)
    const el = this.els.bonk
    const w = el.offsetWidth || 120
    const h = el.offsetHeight || 90
    const x = Math.max(8, Math.min(window.innerWidth - w - 8, p.x - w / 2))
    const y = Math.max(8, Math.min(window.innerHeight - h - 8, p.y - h / 2))
    el.style.transform = `translate(${x}px, ${y}px)`
    el.classList.remove('is-on')
    void el.offsetWidth
    el.classList.add('is-on')
    this.bonkTimer = BONK_TIME
    this.sound.bonk()
  }

  private hideHint() {
    if (this.els.hint.hidden) return
    this.els.hint.classList.add('is-gone')
    setTimeout(() => (this.els.hint.hidden = true), 320)
  }

  private updateAttempts() {
    const run = this.data.pieces[this.level.id]?.runAttempts ?? 0
    const waiting = this.phase === 'ready' || this.phase === 'aiming' || this.phase === 'resetting'
    const n = waiting ? run + 1 : Math.max(1, run)
    this.els.attempts.textContent = `Attempt ${n}`
  }

  private persist() {
    save.persist(this.storage, this.data)
  }

  /** Re-measure the layout and frame the board inside the arena. */
  onResize() {
    const rect = this.els.stage.getBoundingClientRect()
    const dpr = this.lowRes ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    this.r.resize(rect.width, rect.height, this.fitRect(), dpr)
  }

  /** Where the board should sit: in the arena while playing; in the open space of the title before the lamp is on. */
  private fitRect(forTitle = !this.els.title.hidden && this.lampT < 0): Rect {
    const rect = this.els.stage.getBoundingClientRect()
    if (forTitle) {
      const head = document.querySelector('.title__kick')!.getBoundingClientRect()
      const menu = document.querySelector('.title__menu')!.getBoundingClientRect()
      const wide = window.innerWidth >= 900 && window.innerWidth > window.innerHeight
      if (wide) return { x: rect.width * 0.46, y: rect.height * 0.12, w: rect.width * 0.48, h: rect.height * 0.8 }
      const landscape = window.innerWidth > window.innerHeight
      if (landscape) return { x: rect.width * 0.5, y: 12, w: rect.width * 0.48, h: rect.height - 24 }
      const top = head.bottom + 10
      const bottom = menu.top - 6
      return { x: 24, y: top, w: Math.max(40, rect.width - 48), h: Math.max(40, bottom - top) }
    }
    const a = this.els.arena.getBoundingClientRect()
    const pad = 6
    return { x: a.left - rect.left + pad, y: a.top - rect.top + pad, w: Math.max(40, a.width - pad * 2), h: Math.max(40, a.height - pad * 2) }
  }

  // ————— Test hooks (only with ?test) —————

  debug() {
    return {
      phase: () => this.phase,
      level: () => this.level.id,
      daily: () => this.daily?.date ?? null,
      workbench: (date?: string) => this.openWorkbench(date),
      lastEntryOffset: () => this.shot?.entryOffset ?? null,
      levels: () => LEVELS.map((l) => l.id),
      solution: () => this.level.solution,
      ball: () => ({ ...this.pos }),
      /** Draw the ball at a board point (no physics): for checking how it reads on each surface. Returns its screen centre and radius. */
      placeBall: (x: number, y: number) => {
        this.r.setBall(x, y)
        const c = this.r.boardToScreen(x, y)
        const e = this.r.boardToScreen(x + BALL_R, y)
        return { x: c.x, y: c.y, r: Math.hypot(e.x - c.x, e.y - c.y) }
      },
      /** Screen point of the ball, and where to drag to for a given shot. */
      dragFor: (shot: Shot) => {
        const b = this.r.boardToScreen(this.level.ball.x, this.level.ball.y)
        const rect = this.els.stage.getBoundingClientRect()
        const pull = maxPullFor(rect.width, rect.height) * shot.power
        // Find the screen direction whose board projection points opposite the launch.
        const rad = (shot.angle * Math.PI) / 180
        const back = this.r.boardToScreen(this.level.ball.x - Math.cos(rad) * 3, this.level.ball.y - Math.sin(rad) * 3)
        const dx = back.x - b.x
        const dy = back.y - b.y
        const len = Math.hypot(dx, dy)
        return { from: b, to: { x: b.x + (dx / len) * pull, y: b.y + (dy / len) * pull } }
      },
      save: () => JSON.parse(JSON.stringify(this.data)),
      goto: (id: string) => {
        const l = LEVELS.find((x) => x.id === id)
        if (l) this.load(l)
      },
      launch: (shot: Shot) => this.launch(shot),
      speed: (k: number) => (this.timeScale = Math.max(0.1, Math.min(20, k))),
      place: () => this.theme?.id ?? null,
      kickers: () => this.r.kickerState(),
      lamp: () => this.r.lampLevel,
      shotTime: () => (this.phase === 'rolling' ? this.phaseT : 0),
      title: () => !this.els.title.hidden,
      play: () => this.lightsOn(),
      radius: BALL_R,
    }
  }
}
