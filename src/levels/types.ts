import type { ThemeId } from '../themes/types'

/**
 * Level data. Pure data: no rendering or physics code depends on anything
 * here except these shapes. Coordinates are workshop units with the origin at
 * the board's near-left corner; +x is right, +y runs away from the player.
 * Angles are degrees, 0 = +x, 90 = straight up the board.
 */

export type CollectionId =
  | 'basics'
  | 'angles'
  | 'pins'
  | 'fine'
  | 'edges'
  | 'turned'
  | 'brass'
  | 'long'
  | 'quarters'
  | 'master'
  | 'felt'
  | 'tilt'
  | 'glass'
  | 'rubber'
  | 'curves'
  | 'tunnels'
  | 'grand'
  | 'trips'
  | 'toys'
  | 'workbench'

export interface Vec2 {
  x: number
  y: number
}

/** A ceramic block: centre, full size, optional rotation in degrees. */
export interface Block {
  x: number
  y: number
  w: number
  h: number
  rot?: number
}

/** A brass post (circular bumper). */
export interface Post {
  x: number
  y: number
  r: number
}

/** A thin brass deflector bar between two points. */
export interface Bar {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** A gap in the walnut rail where the ball can leave the board. Measured along the side from its low end. */
export interface Opening {
  side: 'near' | 'far' | 'left' | 'right'
  from: number
  to: number
}

/** A baize (felt) panel inlaid flush in the board: inside it the ball loses speed much faster. Centre and size. */
export interface Felt {
  x: number
  y: number
  w: number
  h: number
}

/**
 * A gently sloped panel, flush at its edges: while the ball's centre is over it, it is pushed
 * downhill. Centre and size; `dir` is the downhill direction in degrees (0 = +x, 90 = up the board).
 */
export interface Slope {
  x: number
  y: number
  w: number
  h: number
  dir: number
}

/** A polished glass panel inlaid flush in the board: the ball barely slows while it is over one. Centre and size. */
export interface Glass {
  x: number
  y: number
  w: number
  h: number
}

/** A kicker: a brass post in a live-rubber ring. Whatever hits it leaves at kicker speed or faster. */
export interface Kicker {
  x: number
  y: number
  r: number
}

/**
 * A curved brass rail: a circular arc around (x, y) of radius r, from angle `from` to angle `to`
 * (degrees, counter-clockwise, 0 = +x). Same section as a deflector bar.
 */
export interface Arc {
  x: number
  y: number
  r: number
  from: number
  to: number
}

/**
 * A tunnel under the board: a ball that rolls over the mouth at (x1, y1) drops in, runs underneath, and
 * comes out of the hood at (x2, y2) heading `dir` degrees, a little slower than it went in.
 */
export interface Tunnel {
  x1: number
  y1: number
  x2: number
  y2: number
  dir: number
}

/**
 * Machinery: the moving parts of a contraption. You take one shot; the parts do the rest. Each part
 * acts once per shot, and `then` passes the action on: a part fires the parts it names when it has
 * done its job (a button as it is pressed, a domino as it lands, a barrier once it is up, a bat as its swing ends),
 * after any extra `delay` in seconds. Everything is deterministic, so every board stays verifiable.
 */
export type Then = string | { id: string; delay: number }

interface PartBase {
  /** Unique on the board; `then` lists refer to parts by it. */
  id: string
  then?: Then[]
}

/** A push button flush with the board: pressed when the ball's centre rolls over it. */
export interface ButtonPart extends PartBase {
  kind: 'button'
  x: number
  y: number
  r: number
}

/** A bell on a post: a solid post that rings, and fires, when the ball hits it. */
export interface BellPart extends PartBase {
  kind: 'bell'
  x: number
  y: number
  r: number
}

/**
 * A bat: an arm on a pivot at (x, y), `length` long, at angle `from` (degrees, 0 = +x) until fired;
 * then it swings to `to` over `dur` seconds and hits whatever is in its path.
 */
export interface SwingPart extends PartBase {
  kind: 'bat'
  x: number
  y: number
  length: number
  from: number
  to: number
  dur?: number
}

/**
 * A barrier, like a level crossing's: an arm on a post at (x, y), `length` long, pointing `dir`
 * (degrees). It is a wall until fired; then it lifts over `dur` seconds, and the ball can pass under
 * it once it is part of the way up.
 */
export interface GatePart extends PartBase {
  kind: 'gate'
  x: number
  y: number
  length: number
  dir: number
  dur?: number
}

/** A domino standing at (x, y), its face toward `fall` (degrees): a thin wall until it is hit or fired, then it falls that way and lies flat. */
export interface DominoPart extends PartBase {
  kind: 'domino'
  x: number
  y: number
  fall: number
}

/**
 * A marble-run chute: a ball rolling over the mouth at (x1, y1) is lifted up a tower and rolls down a
 * raised track through `path` (board points, drawn only) to come out at (x2, y2) heading `dir` at `speed`, plus a share of the pace it came in with (CHUTE_CARRY).
 */
export interface ChutePart extends PartBase {
  kind: 'chute'
  x1: number
  y1: number
  path: Vec2[]
  x2: number
  y2: number
  dir: number
  speed: number
}

/**
 * An escapement wheel: `arms` spokes `length` long round a jewelled pivot at (x, y), the first at angle
 * `at` (degrees). It is a real weighted body: the ball's impacts turn it, it carries on turning, bearing
 * friction slows it, and a detent pulls it into the nearest notch (one notch per spoke). It goes off
 * (fires its `then`) the first time it is turned a whole notch.
 */
export interface WheelPart extends PartBase {
  kind: 'wheel'
  x: number
  y: number
  arms: number
  length: number
  at: number
}

/**
 * A clock pendulum hanging over the board: its bob (radius `r`) swings along `dir` (degrees) through
 * (x, y), `amp` either side, once each way per `period` seconds. Until released it is held at the
 * `dir` end of its swing; a catch releases it.
 */
export interface PendulumPart extends PartBase {
  kind: 'pendulum'
  x: number
  y: number
  dir: number
  amp: number
  period: number
  r: number
}

/** A catch: a small lever the ball trips when its centre passes within `r`, releasing what it holds (`then`). */
export interface CatchPart extends PartBase {
  kind: 'catch'
  x: number
  y: number
  r: number
}

export type MachinePart = ButtonPart | BellPart | SwingPart | GatePart | DominoPart | ChutePart | WheelPart | PendulumPart | CatchPart

export interface Shot {
  /** Degrees. */
  angle: number
  /** 0..1 */
  power: number
}

export interface LevelDef {
  id: string
  number: number
  name: string
  collection: CollectionId
  size: { w: number; h: number }
  ball: Vec2
  pocket: Vec2
  blocks?: Block[]
  posts?: Post[]
  bars?: Bar[]
  openings?: Opening[]
  felts?: Felt[]
  slopes?: Slope[]
  glass?: Glass[]
  kickers?: Kicker[]
  arcs?: Arc[]
  tunnels?: Tunnel[]
  /** 1 (gentle) to 5 (demanding). Informational. */
  difficulty: number
  /** A launch verified by the test suite to sink the ball. */
  solution: Shot
  /** Machinery that reacts to the shot (see MachinePart). */
  machine?: MachinePart[]
  /** A board bigger than a phone can show in detail: the camera follows the ball while it rolls. */
  camera?: 'follow'
  /** A place: how the board looks, sounds and talks. Never affects physics. Without one, the board is in the model shop. */
  theme?: ThemeId
  /** A dry line under the name, like a sign at the door. */
  tagline?: string
}

export interface CollectionDef {
  id: CollectionId
  numeral: string
  title: string
}
