import type { Material } from '../physics/constants'

/**
 * Synthesized workshop sounds (Web Audio, no audio files). Every contact is a
 * small modal model: a few decaying partials plus a click, tuned per material
 * so walnut thuds, ceramic clicks, brass rings and rubber thwocks.
 */

/** freq, decay, amp, and an optional pitch glide (positive falls into the note, negative rises into it). */
type Partial = [freq: number, decay: number, amp: number, glide?: number]

/** A contact voice: the shop's materials, and the things the Day Trips are made of. */
export type VoiceId = Material | 'plank' | 'piling' | 'rope' | 'adobe' | 'sandstone' | 'cactus' | 'vinyl' | 'formica' | 'cushion' | 'chrome' | 'bumper' | 'cabinet' | 'guide' | 'fence' | 'stone' | 'lamppost' | 'railing' | 'toybox' | 'brick' | 'peg' | 'barrier' | 'paddle' | 'bridge' | 'jewel' | 'sleeper' | 'lagging' | 'prop'
/** Where a ball goes when it leaves the board. */
export type FallId = 'linen' | 'splash' | 'sand' | 'coin' | 'snow' | 'carpet' | 'shaft'
/** The little completion note. */
export type BellId = 'counter' | 'buoy' | 'chime' | 'service' | 'replay' | 'church' | 'xylophone' | 'clock' | 'pitbell'
/** What a contraption part sounds like when it goes off. */
export type MachineSound = 'button' | 'bell' | 'gate' | 'bat' | 'domino' | 'chute' | 'tick' | 'clack' | 'bob' | 'catch' | 'beat'

interface Voice {
  partials: Partial[]
  click: { type: BiquadFilterType; f: number; dur: number; amp: number }
  /** Glide for every partial that doesn't set its own. */
  glide?: number
}

const VOICES: Record<VoiceId, Voice> = {
  wood: {
    partials: [
      [186, 0.075, 1],
      [402, 0.05, 0.45],
      [871, 0.025, 0.22],
    ],
    click: { type: 'lowpass', f: 1400, dur: 0.018, amp: 0.55 },
    glide: 0.12,
  },
  ceramic: {
    partials: [
      [1240, 0.075, 1],
      [2790, 0.05, 0.5],
      [4410, 0.032, 0.28],
    ],
    click: { type: 'highpass', f: 2600, dur: 0.01, amp: 0.4 },
  },
  brass: {
    partials: [
      [1318, 0.42, 1],
      [3637, 0.26, 0.42],
      [7120, 0.14, 0.2],
    ],
    click: { type: 'highpass', f: 3500, dur: 0.008, amp: 0.35 },
  },
  // Live rubber round a brass core: a soft, springy thwock under a faint ring.
  rubber: {
    partials: [
      [148, 0.16, 1],
      [311, 0.09, 0.5],
      [1318, 0.2, 0.12],
    ],
    click: { type: 'lowpass', f: 900, dur: 0.022, amp: 0.5 },
  },
  // Seaside: a hollow boardwalk knock, a deep piling, a taut rope.
  plank: {
    partials: [
      [148, 0.09, 1],
      [338, 0.06, 0.5],
      [702, 0.03, 0.22],
    ],
    click: { type: 'lowpass', f: 1100, dur: 0.02, amp: 0.6 },
    glide: 0.1,
  },
  piling: {
    partials: [
      [104, 0.13, 1],
      [252, 0.08, 0.5],
      [541, 0.04, 0.2],
    ],
    click: { type: 'lowpass', f: 900, dur: 0.022, amp: 0.6 },
    glide: 0.15,
  },
  rope: {
    partials: [
      [196, 0.2, 1, 0.22],
      [392, 0.13, 0.35, 0.22],
      [589, 0.08, 0.14, 0.22],
    ],
    click: { type: 'bandpass', f: 700, dur: 0.015, amp: 0.3 },
  },
  // Desert: dusty clay, a dry stone click, and a cactus that is surprisingly springy.
  adobe: {
    partials: [
      [168, 0.05, 1],
      [384, 0.032, 0.4],
      [760, 0.02, 0.18],
    ],
    click: { type: 'lowpass', f: 900, dur: 0.03, amp: 0.75 },
    glide: 0.08,
  },
  sandstone: {
    partials: [
      [610, 0.045, 1],
      [1390, 0.03, 0.42],
      [2870, 0.02, 0.2],
    ],
    click: { type: 'bandpass', f: 1800, dur: 0.02, amp: 0.6 },
  },
  cactus: {
    partials: [
      [150, 0.09, 1, -0.4],
      [310, 0.05, 0.35, -0.4],
    ],
    click: { type: 'lowpass', f: 520, dur: 0.025, amp: 0.5 },
  },
  // Diner: vinyl, formica, a stool cushion that boings, chrome that pings.
  vinyl: {
    partials: [
      [160, 0.06, 1],
      [352, 0.04, 0.4],
      [905, 0.02, 0.15],
    ],
    click: { type: 'lowpass', f: 1200, dur: 0.016, amp: 0.5 },
    glide: 0.1,
  },
  formica: {
    partials: [
      [980, 0.05, 1],
      [2210, 0.035, 0.45],
      [3900, 0.02, 0.2],
    ],
    click: { type: 'highpass', f: 2200, dur: 0.01, amp: 0.4 },
  },
  cushion: {
    partials: [
      [233, 0.13, 1, -0.5],
      [466, 0.08, 0.28, -0.5],
    ],
    click: { type: 'lowpass', f: 600, dur: 0.02, amp: 0.35 },
  },
  chrome: {
    partials: [
      [1760, 0.24, 1],
      [4420, 0.14, 0.35],
      [8200, 0.07, 0.15],
    ],
    click: { type: 'highpass', f: 4000, dur: 0.008, amp: 0.3 },
  },
  // Arcade: a pop bumper fires (a solenoid thunk under a bright little bell), a wooden cabinet
  // knocks with a rattle of glass, and a plywood guide wall just goes tock.
  bumper: {
    partials: [
      [88, 0.08, 1, 0.7],
      [176, 0.05, 0.45, 0.7],
      [1568, 0.26, 0.3],
      [3951, 0.12, 0.08],
    ],
    click: { type: 'lowpass', f: 2600, dur: 0.02, amp: 0.85 },
  },
  cabinet: {
    partials: [
      [142, 0.08, 1],
      [318, 0.05, 0.42],
      [2240, 0.03, 0.14],
    ],
    click: { type: 'bandpass', f: 3200, dur: 0.03, amp: 0.4 },
    glide: 0.1,
  },
  guide: {
    partials: [
      [262, 0.05, 1],
      [611, 0.03, 0.36],
      [1480, 0.015, 0.14],
    ],
    click: { type: 'lowpass', f: 1700, dur: 0.014, amp: 0.55 },
    glide: 0.06,
  },
  // Village: snow muffles everything. Short, low and soft, the quietest place in the game.
  fence: {
    partials: [
      [132, 0.05, 1],
      [290, 0.03, 0.3],
    ],
    // The knock, then a soft puff of snow off the top board.
    click: { type: 'lowpass', f: 650, dur: 0.06, amp: 0.7 },
    glide: 0.1,
  },
  stone: {
    partials: [
      [220, 0.035, 1],
      [470, 0.022, 0.32],
      [990, 0.012, 0.1],
    ],
    click: { type: 'lowpass', f: 1200, dur: 0.02, amp: 0.6 },
  },
  lamppost: {
    // Cast iron: a low clang, quick to die in the cold, with a faint frosty shimmer.
    partials: [
      [392, 0.14, 1],
      [1046, 0.09, 0.3],
      [2637, 0.05, 0.12],
      [5274, 0.03, 0.04],
    ],
    click: { type: 'lowpass', f: 2200, dur: 0.012, amp: 0.4 },
  },
  railing: {
    partials: [
      [880, 0.08, 1],
      [2210, 0.05, 0.28],
    ],
    click: { type: 'highpass', f: 2600, dur: 0.008, amp: 0.25 },
  },
  // Playroom: a painted toy-box side, a hollow plastic brick, a turned wooden peg, a plastic barrier
  // arm and a wooden paddle. Everything a little brighter and hollower than the grown-up versions.
  toybox: {
    partials: [
      [210, 0.06, 1],
      [470, 0.04, 0.4],
      [1020, 0.02, 0.16],
    ],
    click: { type: 'lowpass', f: 1600, dur: 0.016, amp: 0.55 },
    glide: 0.1,
  },
  brick: {
    partials: [
      [760, 0.035, 1],
      [1710, 0.025, 0.5],
      [3300, 0.015, 0.25],
    ],
    click: { type: 'bandpass', f: 2600, dur: 0.012, amp: 0.55 },
  },
  peg: {
    partials: [
      [520, 0.06, 1],
      [1290, 0.035, 0.32],
    ],
    click: { type: 'lowpass', f: 2200, dur: 0.012, amp: 0.45 },
    glide: 0.05,
  },
  barrier: {
    partials: [
      [640, 0.04, 1],
      [1480, 0.025, 0.4],
    ],
    click: { type: 'bandpass', f: 1900, dur: 0.014, amp: 0.4 },
  },
  paddle: {
    partials: [
      [300, 0.05, 1],
      [690, 0.03, 0.35],
    ],
    click: { type: 'lowpass', f: 1800, dur: 0.018, amp: 0.6 },
    glide: 0.08,
  },
  // Clocktower: a heavy brass bridge plate (a short bright clang), and a jewelled pivot (a tiny, hard tick).
  bridge: {
    partials: [
      [880, 0.12, 1],
      [2330, 0.07, 0.35],
      [4700, 0.04, 0.12],
    ],
    click: { type: 'highpass', f: 2800, dur: 0.008, amp: 0.3 },
  },
  jewel: {
    partials: [
      [2637, 0.05, 1],
      [6100, 0.025, 0.3],
    ],
    click: { type: 'highpass', f: 5200, dur: 0.006, amp: 0.4 },
  },
  // Underground: a heavy railway sleeper (a deep, dead thud), hollow timber lagging, a round pit prop.
  sleeper: {
    partials: [
      [96, 0.09, 1],
      [212, 0.05, 0.4],
      [480, 0.025, 0.12],
    ],
    click: { type: 'lowpass', f: 700, dur: 0.025, amp: 0.65 },
    glide: 0.12,
  },
  lagging: {
    partials: [
      [176, 0.07, 1],
      [398, 0.045, 0.45],
      [830, 0.02, 0.15],
    ],
    click: { type: 'lowpass', f: 1100, dur: 0.02, amp: 0.55 },
    glide: 0.1,
  },
  prop: {
    partials: [
      [240, 0.06, 1],
      [560, 0.035, 0.32],
    ],
    click: { type: 'lowpass', f: 1300, dur: 0.016, amp: 0.5 },
    glide: 0.08,
  },
}

export class Sound {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noise: AudioBuffer | null = null
  private roll: { gain: GainNode; band: BiquadFilterNode; low: GainNode; src: AudioBufferSourceNode } | null = null
  enabled = true
  haptics = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'

  /** Create or resume the audio context. Must be called from a user gesture. */
  unlock() {
    if (!this.enabled) return
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        if (!Ctor) return
        this.ctx = new Ctor({ latencyHint: 'interactive' })
        this.master = this.ctx.createGain()
        this.master.gain.value = 0.85
        const comp = this.ctx.createDynamicsCompressor()
        comp.threshold.value = -12
        comp.ratio.value = 4
        this.master.connect(comp).connect(this.ctx.destination)
        const len = this.ctx.sampleRate * 2
        this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
        const d = this.noise.getChannelData(0)
        let s = 12345
        for (let i = 0; i < len; i++) {
          s = (s * 1103515245 + 12345) >>> 0
          d[i] = (s / 4294967296) * 2 - 1
        }
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume()
    } catch {
      this.ctx = null
    }
  }

  setEnabled(on: boolean) {
    this.enabled = on
    if (!on) {
      this.stopRoll()
      if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend()
    } else this.unlock()
  }

  /** Suspend while the page is hidden; resume when it returns. */
  pause(hidden: boolean) {
    if (!this.ctx) return
    if (hidden) void this.ctx.suspend()
    else if (this.enabled) void this.ctx.resume()
  }

  private ready(): AudioContext | null {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return null
    return this.ctx
  }

  private vibrate(ms: number) {
    if (this.enabled && this.haptics) {
      try {
        navigator.vibrate(ms)
      } catch {
        /* not permitted */
      }
    }
  }

  private partial(ctx: AudioContext, at: number, freq: number, decay: number, amp: number, dest: AudioNode, glide = 0) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(freq * Math.max(0.05, 1 + glide), at)
    // A rising glide (negative) takes a little longer: the boing of a cushion, the plop of water.
    if (glide) o.frequency.exponentialRampToValueAtTime(freq, at + (glide < 0 ? Math.min(0.11, decay * 1.5) : Math.min(0.08, decay)))
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(amp, at + 0.0025)
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay * 4)
    o.connect(g).connect(dest)
    o.start(at)
    o.stop(at + decay * 4 + 0.02)
  }

  private burst(ctx: AudioContext, at: number, type: BiquadFilterType, f: number, dur: number, amp: number, q = 0.7) {
    if (!this.noise || !this.master) return
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const filt = ctx.createBiquadFilter()
    filt.type = type
    filt.frequency.value = f
    filt.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(amp, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    src.connect(filt).connect(g).connect(this.master)
    src.start(at, Math.random() * 1.5)
    src.stop(at + dur + 0.02)
  }

  /** A contact. Intensity is the normal impact speed in units/s. */
  hit(mat: VoiceId, intensity: number, delay = 0) {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime + delay
    const k = Math.min(1, intensity / 14)
    const amp = 0.06 + 0.5 * Math.pow(k, 0.85)
    const voice = VOICES[mat]
    const detune = 1 + (Math.random() - 0.5) * 0.04 + k * 0.03
    for (const [f, d, a, glide] of voice.partials) this.partial(ctx, at, f * detune, d * (0.75 + k * 0.4), a * amp * 0.5, this.master, glide ?? voice.glide ?? 0)
    this.burst(ctx, at, voice.click.type, voice.click.f, voice.click.dur, voice.click.amp * amp)
    if (intensity > 5) this.vibrate(mat === 'brass' || mat === 'chrome' ? 12 : 8)
  }

  /** The release: a soft tock and a breath of air, scaled by power. */
  launch(power: number) {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime
    this.partial(ctx, at, 330, 0.03, 0.16 + power * 0.12, this.master, 0.2)
    this.partial(ctx, at, 720, 0.018, 0.08, this.master)
    this.burst(ctx, at, 'bandpass', 900 + power * 900, 0.09 + power * 0.08, 0.05 + power * 0.08, 1.2)
    this.vibrate(6)
  }

  /** Continuous rolling texture. Call every frame while the ball moves. */
  rolling(speed: number, overHole: boolean) {
    const ctx = this.ready()
    if (!ctx || !this.master || !this.noise) return
    if (!this.roll) {
      const src = ctx.createBufferSource()
      src.buffer = this.noise
      src.loop = true
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.Q.value = 0.9
      band.frequency.value = 400
      const low = ctx.createGain()
      low.gain.value = 0
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 160
      const gain = ctx.createGain()
      gain.gain.value = 0
      src.connect(band).connect(gain).connect(this.master)
      src.connect(lp).connect(low).connect(this.master)
      src.start()
      this.roll = { gain, band, low, src }
    }
    const t = ctx.currentTime
    const k = Math.min(1, speed / 18)
    const level = speed < 0.2 ? 0 : (overHole ? 0.5 : 1) * (0.02 + 0.13 * Math.pow(k, 0.8))
    this.roll.gain.gain.setTargetAtTime(level, t, 0.03)
    this.roll.low.gain.setTargetAtTime(level * 1.6, t, 0.03)
    this.roll.band.frequency.setTargetAtTime(260 + k * 900, t, 0.05)
  }

  stopRoll() {
    if (!this.roll || !this.ctx) return
    const r = this.roll
    this.roll = null
    const t = this.ctx.currentTime
    r.gain.gain.setTargetAtTime(0, t, 0.02)
    r.low.gain.setTargetAtTime(0, t, 0.02)
    r.src.stop(t + 0.2)
  }

  /** The ball crossing the rim of the pocket. */
  rim(speed: number) {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime
    const a = 0.05 + Math.min(0.12, speed * 0.012)
    this.partial(ctx, at, 2093, 0.05, a, this.master)
    this.partial(ctx, at, 5240, 0.03, a * 0.4, this.master)
  }

  /** Capture: a precise rim contact, the drop, a short rattle, and a resonant clunk. */
  sink() {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime
    // Rim contact.
    this.partial(ctx, at, 1568, 0.12, 0.16, this.master)
    this.partial(ctx, at, 4330, 0.06, 0.06, this.master)
    // The clunk at the bottom of the cup: a low pitched-down thump inside a walnut body.
    const c = at + 0.2
    this.partial(ctx, c, 82, 0.16, 0.55, this.master, 0.7)
    this.partial(ctx, c, 196, 0.09, 0.32, this.master, 0.25)
    this.partial(ctx, c, 523, 0.04, 0.12, this.master)
    this.burst(ctx, c, 'lowpass', 700, 0.05, 0.35)
    // Two small settling taps.
    this.partial(ctx, c + 0.085, 240, 0.03, 0.12, this.master, 0.2)
    this.partial(ctx, c + 0.14, 260, 0.02, 0.06, this.master, 0.2)
    this.vibrate(18)
  }

  /** A quiet completion note: in the shop, a small counter bell heard across the room; elsewhere, the place's own. */
  success(bell: BellId = 'counter') {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime + 0.05
    const m = this.master
    switch (bell) {
      case 'counter':
        this.partial(ctx, at, 1046.5, 0.55, 0.05, m)
        this.partial(ctx, at, 2093, 0.3, 0.02, m)
        this.partial(ctx, at + 0.11, 1568, 0.6, 0.045, m)
        this.partial(ctx, at + 0.11, 3951, 0.25, 0.012, m)
        break
      case 'buoy':
        // A bell buoy somewhere past the pier: low, two slow strikes.
        for (const [dt, f, a] of [
          [0, 523.25, 0.06],
          [0.34, 392, 0.05],
        ]) {
          this.partial(ctx, at + dt, f, 0.9, a, m)
          this.partial(ctx, at + dt, f * 2.76, 0.4, a * 0.3, m)
          this.partial(ctx, at + dt, f * 5.4, 0.15, a * 0.12, m)
        }
        break
      case 'chime':
        // A wind chime on a porch, one breeze's worth.
        ;[1568, 1760, 2093, 2637].forEach((f, i) => {
          this.partial(ctx, at + i * 0.075 + Math.random() * 0.02, f, 0.45, 0.028, m)
          this.partial(ctx, at + i * 0.075, f * 2.4, 0.18, 0.008, m)
        })
        break
      case 'replay':
        // The knocker (a replay, in the old machines), then three rising chime notes.
        this.partial(ctx, at, 70, 0.07, 0.3, m, 0.5)
        this.burst(ctx, at, 'lowpass', 900, 0.04, 0.3)
        ;[1046.5, 1318.5, 1568].forEach((f, i) => {
          this.partial(ctx, at + 0.16 + i * 0.11, f, 0.5, 0.045, m)
          this.partial(ctx, at + 0.16 + i * 0.11, f * 2.76, 0.2, 0.012, m)
        })
        break
      case 'church':
        // One strike of a church bell across the village: low, slow, a long fade.
        this.partial(ctx, at, 293.7, 1.4, 0.05, m)
        this.partial(ctx, at, 293.7 * 2.0, 0.9, 0.018, m)
        this.partial(ctx, at, 293.7 * 2.4, 0.7, 0.016, m)
        this.partial(ctx, at, 293.7 * 3.0, 0.4, 0.008, m)
        break
      case 'pitbell':
        // The shaft signal bell, rung twice: an iron clang heard from up the shaft.
        for (const dt of [0, 0.42]) {
          this.partial(ctx, at + dt, 784, 0.6, 0.045, m)
          this.partial(ctx, at + dt, 784 * 2.4, 0.3, 0.014, m)
          this.partial(ctx, at + dt, 784 * 3.9, 0.15, 0.006, m)
          this.burst(ctx, at + dt, 'bandpass', 2400, 0.01, 0.08, 2)
        }
        break
      case 'clock':
        // One strike of a clock's gong: warm, low, a long ring.
        this.partial(ctx, at, 196, 1.2, 0.055, m)
        this.partial(ctx, at, 196 * 2.01, 0.8, 0.02, m)
        this.partial(ctx, at, 196 * 2.76, 0.5, 0.012, m)
        this.partial(ctx, at, 196 * 5.4, 0.2, 0.006, m)
        this.burst(ctx, at, 'bandpass', 1800, 0.01, 0.06, 2)
        break
      case 'xylophone':
        // Three rising bars on a toy xylophone, the last one left to ring.
        ;[1046.5, 1318.5, 1568].forEach((f, i) => {
          const t = at + i * 0.12
          this.partial(ctx, t, f, i === 2 ? 0.32 : 0.16, 0.05, m)
          this.partial(ctx, t, f * 3.9, 0.05, 0.014, m)
          this.burst(ctx, t, 'highpass', 3000, 0.008, 0.05)
        })
        break
      case 'service':
        // Ding. Order up.
        this.partial(ctx, at, 2349, 0.7, 0.07, m)
        this.partial(ctx, at, 2349 * 2.76, 0.3, 0.02, m)
        this.partial(ctx, at, 2349 * 0.5, 0.4, 0.015, m)
        this.burst(ctx, at, 'highpass', 5000, 0.01, 0.08)
        break
    }
  }

  /** The ball leaving the board: onto the linen below, into the sea, or into the sand. */
  fall(kind: FallId = 'linen') {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime + 0.32
    const m = this.master
    if (kind === 'splash') {
      // A plop (rising pitch, the bubble closing), the splash, a few droplets.
      this.partial(ctx, at, 760, 0.05, 0.16, m, -0.62)
      this.burst(ctx, at, 'bandpass', 1300, 0.28, 0.16, 0.6)
      this.burst(ctx, at + 0.02, 'lowpass', 500, 0.12, 0.12)
      for (let i = 0; i < 4; i++) this.partial(ctx, at + 0.12 + i * 0.07 + Math.random() * 0.04, 1400 + Math.random() * 1600, 0.02, 0.03, m, -0.4)
      this.vibrate(10)
      return
    }
    if (kind === 'coin') {
      // Into the coin box: a few bright clinks, each a little lower, and a dull settle.
      ;[0, 0.07, 0.12, 0.155].forEach((dt, i) => {
        this.partial(ctx, at + dt, 4200 - i * 420, 0.03, 0.05 - i * 0.008, m)
        this.partial(ctx, at + dt, 6100 - i * 500, 0.02, 0.02, m)
      })
      this.partial(ctx, at + 0.2, 160, 0.05, 0.1, m, 0.2)
      return
    }
    if (kind === 'snow') {
      // Into the snowbank: a soft flump and a little crunch.
      this.partial(ctx, at, 75, 0.07, 0.12, m, 0.3)
      this.burst(ctx, at, 'lowpass', 520, 0.18, 0.2)
      this.burst(ctx, at + 0.04, 'bandpass', 2400, 0.05, 0.05, 1.5)
      return
    }
    if (kind === 'shaft') {
      // Down the old workings: a knock, a long way down, and an echo.
      this.partial(ctx, at, 140, 0.06, 0.14, m, 0.3)
      this.burst(ctx, at, 'lowpass', 500, 0.08, 0.14)
      this.partial(ctx, at + 0.55, 110, 0.1, 0.06, m, 0.3)
      this.burst(ctx, at + 0.55, 'lowpass', 380, 0.2, 0.07)
      return
    }
    if (kind === 'carpet') {
      // Onto the playroom rug: a soft, short thud.
      this.partial(ctx, at, 95, 0.06, 0.16, m, 0.25)
      this.burst(ctx, at, 'lowpass', 320, 0.08, 0.16)
      return
    }
    if (kind === 'sand') {
      this.partial(ctx, at, 90, 0.08, 0.16, m, 0.3)
      this.burst(ctx, at, 'lowpass', 280, 0.16, 0.18)
      return
    }
    this.partial(ctx, at, 120, 0.07, 0.18, m, 0.3)
    this.burst(ctx, at, 'lowpass', 400, 0.06, 0.15)
  }

  /**
   * A contraption part going off. `delay` schedules it ahead (the chute's ride); `n` varies a run of
   * the same part (each domino in a row a shade different), so a chain never sounds like a loop.
   */
  machine(kind: MachineSound, delay = 0, n = 0, dur = 0) {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime + delay
    const m = this.master
    switch (kind) {
      case 'button':
        // A plastic plunger: click down, a spring, click.
        this.burst(ctx, at, 'bandpass', 2400, 0.014, 0.4, 2)
        this.partial(ctx, at, 1180, 0.025, 0.12, m)
        this.partial(ctx, at + 0.05, 330, 0.05, 0.06, m, -0.3)
        this.vibrate(10)
        break
      case 'bell':
        // A bicycle bell: two bright rings.
        for (const dt of [0, 0.13]) {
          this.partial(ctx, at + dt, 3136, 0.3, 0.06, m)
          this.partial(ctx, at + dt, 3136 * 1.51, 0.18, 0.025, m)
          this.partial(ctx, at + dt, 3136 * 2.32, 0.1, 0.012, m)
          this.burst(ctx, at + dt, 'highpass', 5200, 0.008, 0.1)
        }
        this.vibrate(14)
        break
      case 'gate':
        // A ratchet as the barrier swings, a few clicks slowing down.
        for (let i = 0; i < 5; i++) {
          const t = at + i * 0.07 + i * i * 0.012
          this.burst(ctx, t, 'bandpass', 1800 - i * 120, 0.012, 0.16, 3)
          this.partial(ctx, t, 900 - i * 40, 0.015, 0.03, m)
        }
        break
      case 'bat':
        // A whoosh, then a wooden whack.
        this.burst(ctx, at, 'bandpass', 700, 0.12, 0.08, 0.8)
        this.partial(ctx, at + 0.1, 240, 0.05, 0.3, m, 0.15)
        this.partial(ctx, at + 0.1, 610, 0.03, 0.12, m)
        this.burst(ctx, at + 0.1, 'lowpass', 1400, 0.02, 0.3)
        this.vibrate(16)
        break
      case 'domino': {
        // Wood on wood, each one a little different.
        const f = 1650 + ((n * 137) % 7) * 60
        this.partial(ctx, at, f, 0.02, 0.08, m)
        this.partial(ctx, at, f * 2.3, 0.012, 0.03, m)
        this.burst(ctx, at, 'bandpass', 3000, 0.01, 0.18, 1.5)
        break
      }
      case 'tick': {
        // The escapement drops into its next notch: a crisp tick, brighter the faster it turns.
        const k = Math.min(1, n / 10)
        this.burst(ctx, at, 'highpass', 3600 + k * 1800, 0.008, 0.25 + k * 0.25, 1.2)
        this.partial(ctx, at, 2200 + k * 900, 0.018, 0.05 + k * 0.05, m)
        break
      }
      case 'clack': {
        // Ball on a brass spoke.
        const k = Math.min(1, n / 12)
        this.partial(ctx, at, 1180, 0.08, 0.06 + k * 0.18, m)
        this.partial(ctx, at, 3020, 0.04, 0.03 + k * 0.06, m)
        this.burst(ctx, at, 'bandpass', 2600, 0.012, 0.15 + k * 0.25, 1.4)
        break
      }
      case 'bob': {
        // Ball off the heavy pendulum bob: a deep, dull tock with a little ring.
        const k = Math.min(1, n / 12)
        this.partial(ctx, at, 330, 0.09, 0.12 + k * 0.25, m, 0.15)
        this.partial(ctx, at, 990, 0.12, 0.03 + k * 0.05, m)
        this.burst(ctx, at, 'lowpass', 900, 0.03, 0.2 + k * 0.2)
        this.vibrate(12)
        break
      }
      case 'catch':
        // The catch lets go: a small, dry click.
        this.burst(ctx, at, 'highpass', 4200, 0.006, 0.3)
        this.partial(ctx, at, 1900, 0.012, 0.04, m)
        break
      case 'beat':
        // The pendulum's beat at the end of each swing: tick, or tock.
        this.partial(ctx, at, n % 2 ? 1760 : 1480, 0.02, 0.035, m)
        this.burst(ctx, at, 'highpass', 3000, 0.006, 0.08)
        break
      case 'chute': {
        // The lift's ratchet up the tower, then the marble's rattle down the track.
        const lift = dur * 0.3
        for (let t = 0; t < lift; t += 0.09) this.burst(ctx, at + t, 'bandpass', 2100, 0.01, 0.06, 3)
        for (let t = lift; t < dur; t += 0.055 + Math.random() * 0.03) {
          this.partial(ctx, at + t, 1400 + Math.random() * 900, 0.012, 0.018, m)
        }
        break
      }
    }
  }

  /** A ball starting to ride a curved brass rail: a soft, sustained ring. */
  ride(speed: number) {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime
    const a = Math.min(0.04, 0.008 + speed * 0.003)
    this.partial(ctx, at, 1568, 0.35, a, this.master)
    this.partial(ctx, at, 2349, 0.25, a * 0.4, this.master)
  }

  /** The desk lamp's pull-chain switch: a small metal click, then the filament's faint hum swelling in. */
  lampClick() {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime
    this.burst(ctx, at, 'highpass', 3200, 0.012, 0.5)
    this.partial(ctx, at, 2400, 0.012, 0.09, this.master)
    this.burst(ctx, at + 0.05, 'highpass', 2600, 0.01, 0.3)
    this.partial(ctx, at + 0.05, 1700, 0.01, 0.06, this.master)
    // A faint warm hum as the bulb comes up.
    this.partial(ctx, at + 0.08, 100, 0.22, 0.03, this.master)
    this.vibrate(10)
  }

  /** BONK: a hollow wood block, pitched down, with a little wobble. Kept for the really bad ones. */
  bonk() {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime
    this.partial(ctx, at, 520, 0.09, 0.28, this.master, -0.35)
    this.partial(ctx, at, 1190, 0.05, 0.12, this.master, -0.3)
    this.partial(ctx, at + 0.09, 360, 0.08, 0.14, this.master, -0.25)
    this.burst(ctx, at, 'bandpass', 900, 0.03, 0.25, 2)
    this.vibrate(24)
  }

  /** The cat, asked to be impressed: a short, sleepy chirrup. */
  mrrp() {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    const at = ctx.currentTime + 0.35
    const o = ctx.createOscillator()
    const f = ctx.createBiquadFilter()
    const g = ctx.createGain()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(520, at)
    o.frequency.linearRampToValueAtTime(760, at + 0.08)
    o.frequency.linearRampToValueAtTime(610, at + 0.2)
    f.type = 'bandpass'
    f.frequency.value = 1100
    f.Q.value = 3
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(0.035, at + 0.03)
    g.gain.setValueAtTime(0.035, at + 0.14)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26)
    o.connect(f).connect(g).connect(this.master)
    o.start(at)
    o.stop(at + 0.3)
  }

  private clockTimer = 0
  private clockTock = false

  /** The shop's wall clock, ticking quietly somewhere behind you while the lamp is on. */
  clock(on: boolean) {
    if (!on) {
      if (this.clockTimer) window.clearInterval(this.clockTimer)
      this.clockTimer = 0
      return
    }
    if (this.clockTimer) return
    this.clockTimer = window.setInterval(() => {
      const ctx = this.ready()
      if (!ctx || !this.master || document.hidden) return
      const at = ctx.currentTime
      this.clockTock = !this.clockTock
      this.partial(ctx, at, this.clockTock ? 2900 : 3300, 0.008, 0.012, this.master)
      this.burst(ctx, at, 'highpass', 4000, 0.006, 0.02)
    }, 1000)
  }

  /** UI tick for buttons. */
  tick() {
    const ctx = this.ready()
    if (!ctx || !this.master) return
    this.partial(ctx, ctx.currentTime, 1800, 0.012, 0.035, this.master)
  }
}
