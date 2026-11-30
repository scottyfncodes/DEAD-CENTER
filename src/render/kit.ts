import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { POCKET_R, TUNNEL_R } from '../physics/constants'
import type { LevelDef } from '../levels/types'

/**
 * Shared modelling kit for the boards. Every theme builds from these, which is
 * what keeps the boards one family: the same cutaway plinth, the same bullseye
 * pocket, the same chunky rounded rails, dressed differently.
 */

/** Map board coordinates to world space (y is up; board y maps to world -z). */
export function w3(x: number, y: number, h = 0): THREE.Vector3 {
  return new THREE.Vector3(x, h, -y)
}

/** Planar UVs from world position, so textures are continuous and to scale. */
export function planarUV(geo: THREE.BufferGeometry, along: 'x' | 'z', scale = 7) {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    if (along === 'z') {
      uv[i * 2] = (x + y * 0.5) / scale
      uv[i * 2 + 1] = z / scale
    } else {
      uv[i * 2] = (z + y * 0.5) / scale
      uv[i * 2 + 1] = x / scale
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

/**
 * UVs for a block that has a "top" and "sides": tops map in plan (x, z) at
 * `top` units per texture, sides wrap horizontally and map height to v, so a
 * strata texture reads as horizontal layers.
 */
export function boxUV(geo: THREE.BufferGeometry, top: number, side: number, sideV: number, vOffset = 0) {
  geo.computeVertexNormals()
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  const nrm = geo.getAttribute('normal') as THREE.BufferAttribute
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    if (Math.abs(nrm.getY(i)) > 0.7) {
      uv[i * 2] = x / top
      uv[i * 2 + 1] = z / top
    } else {
      const along = Math.abs(nrm.getX(i)) > Math.abs(nrm.getZ(i)) ? z : x
      uv[i * 2] = along / side
      uv[i * 2 + 1] = (y + vOffset) / sideV
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

export function roundedBox(w: number, h: number, d: number, r: number, seg = 3) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3))
}

/** A matte painted-toy material: the default surface of the new boards. */
export function paint(color: THREE.ColorRepresentation, roughness = 0.62, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, envMapIntensity: 0.35, ...extra })
}

export function chrome(color: THREE.ColorRepresentation = 0xdfe6ea, roughness = 0.18) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 1, envMapIntensity: 1.2 })
}

/** Add a mesh that casts and receives shadows. */
export function put(g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], at?: THREE.Vector3, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat)
  if (at) m.position.copy(at)
  m.castShadow = shadow
  m.receiveShadow = true
  g.add(m)
  return m
}

// ————— Canvas textures —————

const cache = new Map<string, THREE.CanvasTexture>()

/**
 * A procedural canvas texture, generated once per key and kept for the life
 * of the page (boards rebuild often; their textures never change).
 */
export function canvasTexture(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, opts: { repeat?: boolean; srgb?: boolean } = {}): THREE.CanvasTexture {
  const hit = cache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  draw(g, w, h)
  const t = new THREE.CanvasTexture(c)
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace
  if (opts.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  t.userData.cached = true
  cache.set(key, t)
  return t
}

/** Deterministic random numbers for texture drawing. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

/** Horizontal strata for a cutaway face: [colour, weight] bands from top to bottom, with a wavy boundary. */
export function strataTexture(key: string, bands: Array<[string, number]>, wave = 0.012, speckle = 0.05): THREE.CanvasTexture {
  const t = canvasTexture(key, 512, 256, (g, w, h) => {
    const total = bands.reduce((s, b) => s + b[1], 0)
    let y0 = 0
    const r = rng(key.length * 977)
    for (let i = 0; i < bands.length; i++) {
      const [col, wt] = bands[i]
      const y1 = y0 + (wt / total) * h
      g.fillStyle = col
      g.beginPath()
      g.moveTo(0, i === 0 ? 0 : y0)
      const phase = r() * 10
      for (let x = 0; x <= w; x += 8) g.lineTo(x, i === 0 ? 0 : y0 + Math.sin(x / 40 + phase) * wave * h + Math.sin(x / 13 + phase) * wave * 0.35 * h)
      g.lineTo(w, h)
      g.lineTo(0, h)
      g.closePath()
      g.fill()
      y0 = y1
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${speckle})` : `rgba(255,255,255,${speckle})`
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2)
    }
  })
  // Layers wrap around the block but never vertically: the top band must not bleed into the bottom.
  t.wrapT = THREE.ClampToEdgeWrapping
  return t
}

/**
 * A small painted sign: lines of text centred on a coloured board with a
 * border. `font` is a CSS font with `{size}` where the pixel size goes; each
 * line is set as large as fits, so signs stay legible at a glance.
 */
export function signTexture(key: string, lines: string[], o: { bg: string; ink: string; border?: string; font: string; w?: number; h?: number }) {
  return canvasTexture(
    key,
    o.w ?? 640,
    o.h ?? 320,
    (g, w, h) => {
      g.fillStyle = o.bg
      g.fillRect(0, 0, w, h)
      if (o.border) {
        g.strokeStyle = o.border
        g.lineWidth = h * 0.045
        const i = h * 0.07
        g.strokeRect(i, i, w - 2 * i, h - 2 * i)
      }
      g.fillStyle = o.ink
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      const band = (h * 0.76) / lines.length
      let size = band * 0.86
      for (const l of lines) {
        g.font = o.font.replace('{size}', String(Math.round(size)))
        const wd = g.measureText(l).width
        if (wd > w * 0.82) size *= (w * 0.82) / wd
      }
      g.font = o.font.replace('{size}', String(Math.round(size)))
      lines.forEach((l, i) => g.fillText(l, w / 2, h * 0.12 + band * (i + 0.5) + size * 0.04))
    },
    { repeat: false },
  )
}

// ————— Shared board pieces —————

export interface PlinthStyle {
  top: THREE.Material
  side: THREE.Material
  depth: number
  /** Plan units covered by one repeat of the top texture. */
  topScale: number
  /** Height units covered by one repeat of the side texture (normally the depth). */
  sideScale?: number
}

/**
 * The playing surface as the top of a cutaway block: the board is a slice of
 * its place, cut out and set on the table. The pocket is cut through it.
 */
export function plinth(level: LevelDef, s: PlinthStyle, outset = 0): THREE.Mesh {
  const { w, h } = level.size
  // A crisp edge: rails stand flush against it, and a wider bevel would open a groove at the floor line.
  const bev = 0.02
  const shape = new THREE.Shape()
  shape.moveTo(-outset + bev, -outset + bev)
  shape.lineTo(w + outset - bev, -outset + bev)
  shape.lineTo(w + outset - bev, h + outset - bev)
  shape.lineTo(-outset + bev, h + outset - bev)
  shape.closePath()
  const hole = new THREE.Path()
  hole.absarc(level.pocket.x, level.pocket.y, POCKET_R + bev, 0, Math.PI * 2, true)
  shape.holes.push(hole)
  // Chute mouths go through it too.
  for (const m of mouths(level)) {
    const mouth = new THREE.Path()
    mouth.absarc(m.x, m.y, m.r + bev, 0, Math.PI * 2, true)
    shape.holes.push(mouth)
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: s.depth - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: 48 })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, -s.depth + bev, 0)
  // Tops map in plan; the cut faces map height so strata run level.
  geo.computeVertexNormals()
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  const nrm = geo.getAttribute('normal') as THREE.BufferAttribute
  const uv = new Float32Array(pos.count * 2)
  const sv = s.sideScale ?? s.depth
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    if (nrm.getY(i) > 0.5) {
      uv[i * 2] = x / s.topScale
      uv[i * 2 + 1] = -z / s.topScale
    } else {
      uv[i * 2] = (Math.abs(nrm.getX(i)) > Math.abs(nrm.getZ(i)) ? -z : x) / 8
      uv[i * 2 + 1] = (y + s.depth) / sv
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  // ExtrudeGeometry groups: 0 = caps (top and bottom), 1 = sides.
  const m = new THREE.Mesh(geo, [s.top, s.side])
  m.receiveShadow = true
  m.castShadow = true
  return m
}

export interface PocketStyle {
  /** The painted rings around the hole, from the rim outward: [colour, width]. */
  rings: Array<[THREE.ColorRepresentation, number]>
  rim: THREE.MeshStandardMaterial
  cup: THREE.ColorRepresentation
  cupFloor: THREE.ColorRepresentation
  depth?: number
}

/**
 * The bullseye pocket: a dark cup with a chunky rim and a painted bullseye
 * around it. Every new board carries one; only the colours change.
 */
export function bullseye(g: THREE.Group, level: LevelDef, s: PocketStyle) {
  const depth = s.depth ?? 1.15
  const { x, y } = level.pocket
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(POCKET_R, POCKET_R * 0.96, depth, 48, 1, true), new THREE.MeshStandardMaterial({ color: s.cup, roughness: 0.92, side: THREE.BackSide }))
  cup.position.copy(w3(x, y, -depth / 2 + 0.01))
  const floor = new THREE.Mesh(new THREE.CircleGeometry(POCKET_R, 40), new THREE.MeshStandardMaterial({ color: s.cupFloor, roughness: 0.95 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.copy(w3(x, y, -depth + 0.02))
  floor.receiveShadow = true
  g.add(cup, floor)
  let r0 = POCKET_R + 0.06
  for (const [col, width] of s.rings) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + width, 64), new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }))
    ring.rotation.x = -Math.PI / 2
    ring.position.copy(w3(x, y, 0.004))
    ring.receiveShadow = true
    g.add(ring)
    r0 += width
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(POCKET_R + 0.03, 0.08, 14, 64), s.rim)
  rim.rotation.x = -Math.PI / 2
  rim.position.copy(w3(x, y, -0.01))
  rim.receiveShadow = true
  rim.castShadow = true
  g.add(rim)
}

/** A turned (lathe) profile from [radius, height] pairs. */
export function lathe(pts: Array<[number, number]>, seg = 32) {
  return new THREE.LatheGeometry(
    pts.map(([r, h]) => new THREE.Vector2(r, h)),
    seg,
  )
}

/** The holes a place cuts in its board besides the pocket: tunnel mouths and chute mouths. */
export function mouths(level: LevelDef): Array<{ x: number; y: number; r: number }> {
  const tunnels = (level.tunnels ?? []).map((t) => ({ x: t.x1, y: t.y1, r: TUNNEL_R }))
  return tunnels.concat((level.machine ?? []).flatMap((m) => (m.kind === 'chute' ? [{ x: m.x1, y: m.y1, r: TUNNEL_R }] : [])))
}

/** A flat panel (felt, slope, glass) laid on the board, with the pocket (and any chute mouth) cut out where it overlaps. */
export function panelGeometry(p: { x: number; y: number; w: number; h: number }, pocket: { x: number; y: number }, holeR: number, tile = 0, others: Array<{ x: number; y: number; r: number }> = []): THREE.BufferGeometry {
  const x0 = p.x - p.w / 2
  const y0 = p.y - p.h / 2
  const shape = new THREE.Shape()
  shape.moveTo(x0, y0)
  shape.lineTo(x0 + p.w, y0)
  shape.lineTo(x0 + p.w, y0 + p.h)
  shape.lineTo(x0, y0 + p.h)
  shape.closePath()
  for (const c of [{ x: pocket.x, y: pocket.y, r: holeR }, ...others.map((o) => ({ ...o, r: o.r + holeR - POCKET_R }))]) {
    const ex = Math.max(x0 - c.x, 0, c.x - (x0 + p.w))
    const ey = Math.max(y0 - c.y, 0, c.y - (y0 + p.h))
    if (ex * ex + ey * ey >= c.r * c.r) continue
    const hole = new THREE.Path()
    hole.absarc(c.x, c.y, c.r, 0, Math.PI * 2, true)
    shape.holes.push(hole)
  }
  const geo = new THREE.ShapeGeometry(shape, 48)
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    // Either 0..1 across the panel, or tiled every `tile` units (for a repeating texture like felt).
    uv[i * 2] = (pos.getX(i) - x0) / (tile || p.w)
    uv[i * 2 + 1] = (pos.getY(i) - y0) / (tile || p.h)
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  // Shape space is board space (x, y); lay it on the board: board y maps to world -z.
  geo.rotateX(-Math.PI / 2)
  return geo
}
