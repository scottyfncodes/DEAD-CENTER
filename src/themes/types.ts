import type * as THREE from 'three'
import type { BellId, FallId, VoiceId } from '../audio/sound'
import type { LevelDef } from '../levels/types'
import type { HitPart } from '../physics/sim'
import type { PlaceLines } from '../game/voice'

/**
 * A theme is everything about a board that is not gameplay: its place, its
 * palette, how its pieces are modelled and dressed, how they sound, and the
 * odd remark. Physics never reads a theme; a theme never changes a collider.
 */

export type ThemeId = 'seaside' | 'desert' | 'diner' | 'arcade' | 'village' | 'playroom' | 'clocktower' | 'underground'

/** The four kinds of thing a ball can hit. Each theme gives each one a look and a sound. */
export type Part = HitPart

export interface ThemeUI {
  /** Page backdrop: the table or world the board sits on. */
  bg: string
  /** A CSS background-image layered over `bg` (patterns, horizon, sun). */
  backdrop: string
  /** Text and icon colours on that backdrop. */
  ink: string
  ink2: string
  ink3: string
  /** The board's signature colour (stamps, marks, aim). */
  accent: string
  /** Card and dialog surface. */
  paper: string
  /** Browser chrome colour (meta theme-color). */
  chrome: string
  /** A dark place (light ink on a dark backdrop). */
  dark?: boolean
}

export interface ThemeLook {
  toneMapping: 'aces' | 'neutral'
  exposure: number
  /** Sky colour, ground colour, intensity. */
  hemi: [number, number, number]
  /** Key light colour and intensity. */
  key: [number, number]
  /** Environment (reflection) intensity. */
  env: number
  /** Shadow colour and opacity on the table. */
  shadow: [number, number]
  /** Aim beads, previous-shot trace, and the sink ripple. */
  aim: number
  ghost: number
  ripple: number
  /** Depth of the board block below the playing surface. */
  depth: number
  /** Extra framing around the rails for set dressing, in plan... */
  margin: number
  /** ...and above them, for the tall things on the far corners. */
  headroom: number
}

/** A kicker the renderer animates when it is struck: the ring swells, the light (if any) flashes. */
export interface PlanColours {
  floor: string
  rail: string
  block: string
  post: string
  bar: string
  ring: string
  hole: string
  /** Baize and glass panels, where a place shows them as something else (snow, ice). */
  felt?: string
  glass?: string
  /** Colours pairing each tunnel's mouth with its exit, in order. */
  tunnels?: string[]
  /** Slope panels, and the chevrons on them. */
  slope?: string
  chevron?: string
  /** Contraption parts, where a place has them. */
  chute?: string
  gate?: string
  bat?: string
  domino?: string
  button?: string
  bell?: string
}

export interface KickerHandle {
  x: number
  y: number
  ring: THREE.Object3D
  flash?: THREE.MeshStandardMaterial
}

export interface BoardBuild {
  /** Materials that glow briefly when the ball drops. */
  glow: THREE.MeshStandardMaterial[]
  /** Kickers on the board, so a hit can make the right one jump. */
  kickers?: KickerHandle[]
  /** The contraption, posed for a moment of the shot (see themes/machinery.ts). */
  machine?: MachineView
}

/** A board's contraption as drawn: set it to time t of a shot, given when each part went off. */
export interface MachineView {
  update(t: number, fired: Record<string, number>, spins?: Record<string, Float32Array>): void
}

export interface Theme {
  id: ThemeId
  /** The kind of place, shown on the label: "Seaside". */
  place: string
  ui: ThemeUI
  look: ThemeLook
  /** Colours for the Collection's little plans. */
  plan: PlanColours
  /** Per-board page colours, for a place whose boards differ (the Village's hours). */
  uiFor?(level: LevelDef): Partial<ThemeUI>
  /** Per-board plan colours, for a place whose boards differ (the arcade's cabinets). */
  planFor?(level: LevelDef): Partial<PlanColours>
  /** Model and dress the board into `g`. Colliders come from the level; this only draws. */
  build(level: LevelDef, g: THREE.Group): BoardBuild
  /** `ride`: a curved rail rings softly as the ball starts to ride it. */
  sound: { voices: Record<Part, VoiceId>; fall: FallId; bell: BellId; ride?: boolean }
  /** The caption's words for this place, replacing the shop's in those pools (see game/voice.ts). */
  lines: PlaceLines
}
