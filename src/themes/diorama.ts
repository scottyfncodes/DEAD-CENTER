import * as THREE from 'three'
import { BAR_R, POCKET_R, RAIL_T } from '../physics/constants'
import { buildRails, type Rail } from '../physics/world'
import type { Bar, LevelDef } from '../levels/types'
import { boxUV, bullseye, canvasTexture, mouths, panelGeometry, plinth, put, roundedBox, w3, type PocketStyle } from '../render/kit'
import { glassTexture, slopeTexture } from '../render/textures'

/**
 * The shared construction of every new board: a cutaway block of its place,
 * chunky painted rails on top, the bullseye pocket, and a name plate on the
 * cut face. Themes supply materials and dressing; the bones are the same.
 */

export const RAIL_TOP = 0.95
/** Half a rail's width: the middle of a rail, and (doubled) where the cut face is. */
export const RAIL_T_HALF = RAIL_T / 2
export const DEPTH = 2.1
/** Framing: a little room beside the rails, and headroom for signs and umbrellas on the far corners. */
export const MARGIN = 0.35
export const HEADROOM = 2.0

export interface DioramaStyle {
  top: THREE.Material
  topScale: number
  /** The cut face of the block (a strata texture). */
  strata: THREE.Material
  rail: THREE.Material
  pocket: PocketStyle
  plate: { bg: string; ink: string; border: string }
  /** Baize panels (they slow the ball): this place's soft ground, tiled every 3 units. */
  felt: THREE.Material
  /** Slope panels keep their downhill chevrons, washed in this place's colour. */
  slopeTint: THREE.ColorRepresentation
  /** The longest the name plate may be (room for things beside it on the cut face). */
  plateMax?: number
  /** Slope panels drawn this place's own way (defaults to the chevrons washed in `slopeTint`). */
  slope?: (panel: { x: number; y: number; w: number; h: number; dir: number }) => THREE.Material
  /** Glass panels (the ball barely slows): this place's slick surface, drawn per panel. Defaults to the shop's polished glass. */
  glass?: (panel: { x: number; y: number; w: number; h: number }) => THREE.Material
}

/** Plinth, rails (each standing on its own slice of ground), pocket and plate. */
export function diorama(level: LevelDef, g: THREE.Group, s: DioramaStyle): Rail[] {
  g.add(plinth(level, { top: s.top, side: s.strata, depth: DEPTH, topScale: s.topScale }))
  const rails = buildRails(level)
  for (const r of rails) {
    // The ground under the rail continues the cut face, so openings read as real gaps.
    const ground = new THREE.BoxGeometry(r.hx * 2, DEPTH, r.hy * 2)
    ground.translate(r.cx, -DEPTH / 2, -r.cy)
    boxUV(ground, 8, 8, DEPTH, DEPTH)
    put(g, ground, s.strata)
    // The rail starts below the floor, so its rounded bottom edge never opens a groove at the floor line.
    const sink = 0.45
    const top = roundedBox(r.hx * 2, RAIL_TOP + sink, r.hy * 2, 0.26)
    top.translate(r.cx, (RAIL_TOP - sink) / 2, -r.cy)
    put(g, top, s.rail)
  }
  // Panels sit just under the painted bullseye, so the target always reads over them. Chute mouths go through them.
  const holes = mouths(level)
  for (const f of level.felts ?? []) {
    const m = new THREE.Mesh(panelGeometry(f, level.pocket, POCKET_R + 0.09, 3, holes), s.felt)
    m.position.y = 0.003
    m.receiveShadow = true
    g.add(m)
  }
  for (const sl of level.slopes ?? []) {
    const mat = s.slope?.(sl) ?? new THREE.MeshStandardMaterial({ map: slopeTexture(sl.w, sl.h, sl.dir), color: s.slopeTint, roughness: 0.6, envMapIntensity: 0.4 })
    const m = new THREE.Mesh(panelGeometry(sl, level.pocket, POCKET_R + 0.09, 0, holes), mat)
    m.position.y = 0.002
    m.receiveShadow = true
    g.add(m)
  }
  for (const gl of level.glass ?? []) {
    const mat = s.glass?.(gl) ?? new THREE.MeshPhysicalMaterial({ map: glassTexture(gl.w, gl.h), roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.2 })
    const m = new THREE.Mesh(panelGeometry(gl, level.pocket, POCKET_R + 0.09, 0, holes), mat)
    m.position.y = 0.0025
    m.receiveShadow = true
    g.add(m)
  }
  bullseye(g, level, s.pocket)
  g.add(nameplate(level, s.plate, s.plateMax))
  return rails
}

/** The board's name on an enamel plate fixed to the cut face, like a museum diorama. */
function nameplate(level: LevelDef, c: DioramaStyle['plate'], max = level.size.w * 0.92): THREE.Mesh {
  const name = level.name.toUpperCase()
  const H = 200
  const font = `900 124px "Big Shoulders Display", Impact, sans-serif`
  // Measure first so the plate is exactly as long as its name.
  const probe = document.createElement('canvas').getContext('2d')!
  probe.font = font
  const W = Math.ceil(probe.measureText(name).width + name.length * 8 + H * 1.1)
  const tex = canvasTexture(
    `plate:${level.id}`,
    W,
    H,
    (g, w, h) => {
      const r = h * 0.5
      g.fillStyle = c.bg
      g.beginPath()
      g.roundRect(0, 0, w, h, r)
      g.fill()
      g.strokeStyle = c.border
      g.lineWidth = 9
      g.beginPath()
      g.roundRect(15, 15, w - 30, h - 30, r - 15)
      g.stroke()
      g.fillStyle = c.ink
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = font
      ;(g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '8px'
      g.fillText(name, w / 2 + 4, h / 2 + 6)
    },
    { repeat: false },
  )
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0, envMapIntensity: 0.6, transparent: true })
  const height = DEPTH * 0.5
  const width = Math.min((height * W) / H, max)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, (width * H) / W), mat)
  m.position.set(level.size.w / 2, -DEPTH * 0.5, RAIL_T + 0.012)
  return m
}

/** Frame and rotation for a bar between its two end points. */
export function along(g: THREE.Object3D, s: Bar, h: number) {
  g.position.copy(w3((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, h))
  g.rotation.y = Math.atan2(s.y2 - s.y1, s.x2 - s.x1)
  return Math.hypot(s.x2 - s.x1, s.y2 - s.y1)
}

/** A horizontal cylinder along the bar (rope, rail, fence), at height h. */
export function barCylinder(s: Bar, h: number, mat: THREE.Material, r = BAR_R): THREE.Mesh {
  const holder = new THREE.Mesh()
  const len = along(holder, s, h)
  const geo = new THREE.CylinderGeometry(r, r, len + r * 2, 16, 1)
  geo.rotateZ(Math.PI / 2)
  const m = new THREE.Mesh(geo, mat)
  m.position.copy(holder.position)
  m.rotation.copy(holder.rotation)
  m.castShadow = m.receiveShadow = true
  return m
}

/**
 * A post at each end of a bar, so a rope or rail reads as fixed, not dropped. Exactly the bar's
 * width; only the small knob on top, above the line of the bar, is a touch wider.
 */
export function barPosts(g: THREE.Group, s: Bar, h: number, mat: THREE.Material) {
  const tall = h + 0.35
  for (const [x, y] of [
    [s.x1, s.y1],
    [s.x2, s.y2],
  ]) {
    put(g, new THREE.CylinderGeometry(BAR_R, BAR_R * 1.08, tall, 14), mat, w3(x, y, tall / 2))
    put(g, new THREE.SphereGeometry(BAR_R * 1.3, 14, 10), mat, w3(x, y, tall))
  }
}

/** Board-space corners just outside the rails, for set dressing. */
export function corners(level: LevelDef) {
  const { w, h } = level.size
  const o = RAIL_T / 2
  return {
    nearLeft: { x: -o, y: -o },
    nearRight: { x: w + o, y: -o },
    farLeft: { x: -o, y: h + o },
    farRight: { x: w + o, y: h + o },
  }
}
