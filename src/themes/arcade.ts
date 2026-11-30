import * as THREE from 'three'
import type { LevelDef } from '../levels/types'
import { BAR_R } from '../physics/constants'
import { buildRails } from '../physics/world'
import { canvasTexture, chrome, lathe, paint, put, rng, roundedBox, signTexture, strataTexture, w3 } from '../render/kit'
import { feltTexture } from '../render/textures'
import { barCylinder, barPosts, corners, DEPTH, diorama, MARGIN, RAIL_T_HALF, RAIL_TOP } from './diorama'
import type { KickerHandle, Theme } from './types'

/**
 * Arcade: Live Rubber as three tabletop pinball cabinets. The playfield is printed art, the walls
 * are plywood guides with chrome caps, and every kicker is a pop bumper: a lit cap over a ring of
 * live rubber, so you can see which things fight back. Each board is its own cabinet (colour,
 * playfield, marquee); the arcade is the place they share. There are no flippers. That is
 * mentioned.
 */

interface Cabinet {
  /** The cabinet's painted sides, its trim, the playfield and its print, the bumpers. */
  body: string
  trim: string
  field: [string, string]
  print: string
  cap: string
  rubber: string
  marquee: string
  marqueeBg: string
  marqueeInk: string
}

const CABINETS: Record<string, Cabinet> = {
  // No. 40: cherry and cream, a night-sky playfield.
  'mind-the-gap': { body: '#c8303c', trim: '#f4e6cc', field: ['#232f7a', '#141a4a'], print: '#ffd23f', cap: '#ffd23f', rubber: '#ff4f8b', marquee: 'MIND THE GAP', marqueeBg: '#120f33', marqueeInk: '#ffd23f' },
  // No. 41: teal and chrome, an orange sunburst playfield.
  pinball: { body: '#0f8f93', trim: '#e9f3f1', field: ['#f7a23a', '#d9601f'], print: '#fff1c2', cap: '#ff5a5a', rubber: '#ffe14d', marquee: 'PINBALL', marqueeBg: '#0b2a2e', marqueeInk: '#ff9a3c' },
  // No. 42: mustard with black stripes, a violet playfield.
  'the-trampoline': { body: '#e8a90b', trim: '#1d1824', field: ['#6c33b0', '#3c1a6e'], print: '#39e0c8', cap: '#39e0c8', rubber: '#ff7a1a', marquee: 'TRAMPOLINE', marqueeBg: '#1d1824', marqueeInk: '#39e0c8' },
}
const FALLBACK = Object.values(CABINETS)

/** The cabinet for a board: its own if it has one, else one picked steadily from its id (the Workbench). */
function cabinetFor(level: LevelDef): Cabinet {
  const own = CABINETS[level.id]
  if (own) return own
  let h = 0
  for (const ch of level.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return FALLBACK[h % FALLBACK.length]
}

const PPU = 40

/**
 * The printed playfield, drawn for this board: a gradient, rays fanning from the pocket (the art
 * points at the target), a halo printed under each bumper, scattered stars, and the small print.
 */
function playfield(level: LevelDef, c: Cabinet): { tex: THREE.CanvasTexture; scale: number } {
  const { w, h } = level.size
  const S = Math.max(w, h)
  const tex = canvasTexture(
    `arcade:field:${level.id}`,
    Math.round(S * PPU),
    Math.round(S * PPU),
    (g, cw, ch) => {
      const X = (x: number) => x * PPU
      const Y = (y: number) => ch - y * PPU
      const grd = g.createLinearGradient(0, Y(0), 0, Y(h))
      grd.addColorStop(0, c.field[1])
      grd.addColorStop(1, c.field[0])
      g.fillStyle = grd
      g.fillRect(0, 0, cw, ch)
      // Rays from the pocket: alternate bands, very low contrast.
      const px = X(level.pocket.x)
      const py = Y(level.pocket.y)
      g.save()
      g.globalAlpha = 0.07
      g.fillStyle = c.print
      for (let i = 0; i < 24; i += 2) {
        const a0 = (i / 24) * Math.PI * 2
        const a1 = ((i + 1) / 24) * Math.PI * 2
        g.beginPath()
        g.moveTo(px, py)
        g.arc(px, py, S * PPU * 1.5, a0, a1)
        g.closePath()
        g.fill()
      }
      g.restore()
      // Stars and dots, printed.
      const r = rng(level.id.length * 131 + 7)
      for (let i = 0; i < 46; i++) {
        const x = r() * cw
        const y = r() * ch
        const s = 2 + r() * 5
        g.fillStyle = r() < 0.5 ? c.print : 'rgba(255,255,255,0.8)'
        g.globalAlpha = 0.18 + r() * 0.2
        star(g, x, y, s, s * 0.45)
      }
      g.globalAlpha = 1
      // A printed halo under each bumper: where the trouble is.
      for (const k of level.kickers ?? []) {
        g.strokeStyle = c.print
        g.globalAlpha = 0.35
        g.lineWidth = 3
        g.setLineDash([6, 7])
        g.beginPath()
        g.arc(X(k.x), Y(k.y), (k.r + 0.55) * PPU, 0, Math.PI * 2)
        g.stroke()
        g.setLineDash([])
        g.globalAlpha = 1
      }
      // Lane lines either side of the start, and the small print by the ball.
      g.globalAlpha = 0.28
      g.fillStyle = c.print
      g.font = `700 ${Math.round(0.42 * PPU)}px "Space Mono", ui-monospace, monospace`
      g.textAlign = 'center'
      g.fillText('SKILL SHOT · 0 PTS', X(level.ball.x), Y(level.ball.y - 1.45))
      g.globalAlpha = 1
    },
    { repeat: false },
  )
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
  return { tex, scale: S }
}

function star(g: CanvasRenderingContext2D, x: number, y: number, ro: number, ri: number) {
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    const rr = i % 2 ? ri : ro
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  g.closePath()
  g.fill()
}

/** The star decal on a bumper cap. */
function capStar(color: string) {
  return canvasTexture(`arcade:cap:${color}`, 128, 128, (g, w, h) => {
    g.fillStyle = color
    g.fillRect(0, 0, w, h)
    g.fillStyle = 'rgba(255,255,255,0.92)'
    star(g, w / 2, h / 2, w * 0.36, w * 0.15)
  }, { repeat: false })
}

function build(level: LevelDef, g: THREE.Group) {
  const c = cabinetFor(level)
  const steel = chrome()
  const body = new THREE.MeshPhysicalMaterial({ color: c.body, roughness: 0.32, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: 0.7 })
  const field = playfield(level, c)
  const rim = chrome(0xe9eef0, 0.2)
  rim.emissive = new THREE.Color(0xfff0d8)
  rim.emissiveIntensity = 0
  const plateMax = Math.max(4, level.size.w - 3.6)
  const rails = diorama(level, g, {
    // The playfield is under glass: a clear coat over the print.
    top: new THREE.MeshPhysicalMaterial({ map: field.tex, roughness: 0.4, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.55 }),
    topScale: field.scale,
    strata: paint(0xffffff, 0.6, {
      map: strataTexture(
        `arcade:strata:${c.body}`,
        [
          ['#cfeff4', 3],
          ['#ead6ab', 5],
          ['#d4b47e', 2],
          ['#ead6ab', 4],
          [c.body, 62],
          ['#17141d', 16],
        ],
        0,
        0.02,
      ),
    }),
    rail: body,
    pocket: { rings: [[0xfff3e0, 0.1], [c.rubber, 0.17], [0xfff3e0, 0.1], [c.cap, 0.09]], rim, cup: 0x120c1e, cupFloor: 0x0a0712 },
    plate: { bg: c.marqueeBg, ink: c.marqueeInk, border: c.rubber },
    // Baize is carpet here (the arcade's own, worn), and slopes are painted ramps.
    felt: paint(0xffffff, 0.95, { map: feltTexture(256, [86, 52, 132]) }),
    slopeTint: 0xd8ccff,
    plateMax,
  })

  // Side armour: a chrome strip along the top of every rail.
  for (const r of rails) {
    const along = r.hx > r.hy
    const len = (along ? r.hx : r.hy) * 2 - 0.3
    const geo = new THREE.BoxGeometry(along ? len : 0.22, 0.05, along ? 0.22 : len)
    put(g, geo, steel, w3(r.cx, r.cy, RAIL_TOP + 0.005))
  }

  // Guide walls: plywood with a chrome cap. Matte and dead, so they never look like they kick.
  const ply = paint(0xead6ab, 0.85, { map: plyTexture() })
  for (const b of level.blocks ?? []) {
    const wall = new THREE.Group()
    wall.position.copy(w3(b.x, b.y, 0))
    wall.rotation.y = ((b.rot ?? 0) * Math.PI) / 180
    const bodyGeo = roundedBox(b.w, 0.92, b.h, 0.08)
    bodyGeo.translate(0, 0.46, 0)
    put(wall, bodyGeo, ply)
    const cap = roundedBox(b.w, 0.1, b.h, 0.04)
    cap.translate(0, 0.96, 0)
    put(wall, cap, steel)
    g.add(wall)
  }

  // Pop bumpers. The ring is the live rubber (it jumps on a kick); the cap is a lamp (it flashes).
  const kickers: KickerHandle[] = []
  const skirt = paint(0x16131c, 0.5)
  const shell = paint(0xfff8ec, 0.35)
  const rubber = paint(c.rubber, 0.62)
  for (const k of level.kickers ?? []) {
    const r = k.r
    const bump = new THREE.Group()
    bump.position.copy(w3(k.x, k.y, 0))
    put(bump, new THREE.CylinderGeometry(r * 0.98, r, 0.12, 36), skirt, new THREE.Vector3(0, 0.06, 0))
    put(bump, new THREE.CylinderGeometry(r * 0.62, r * 0.7, 0.9, 32), shell, new THREE.Vector3(0, 0.55, 0))
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.17, 0.17, 14, 48), rubber)
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.42
    ring.castShadow = ring.receiveShadow = true
    bump.add(ring)
    // The lamp under the cap: a warm white tinted by the cap, so a kick visibly flashes toward white.
    const capMat = new THREE.MeshStandardMaterial({ color: c.cap, roughness: 0.25, emissive: new THREE.Color(c.cap).lerp(new THREE.Color(0xffffff), 0.7), emissiveIntensity: 0.12, envMapIntensity: 0.6 })
    put(bump, lathe([
      [0, 0],
      [r * 0.92, 0],
      [r * 0.95, 0.08],
      [r * 0.82, 0.22],
      [r * 0.5, 0.3],
      [0, 0.32],
    ], 40), capMat, new THREE.Vector3(0, 0.98, 0))
    const decal = new THREE.Mesh(new THREE.CircleGeometry(r * 0.48, 32), new THREE.MeshStandardMaterial({ map: capStar(c.cap), emissive: 0xffffff, emissiveMap: capStar(c.cap), emissiveIntensity: 0.25, roughness: 0.3 }))
    decal.rotation.x = -Math.PI / 2
    decal.position.y = 1.305
    bump.add(decal)
    g.add(bump)
    kickers.push({ x: k.x, y: k.y, ring, flash: capMat })
  }

  // Posts and bars (on the Workbench): chrome star posts and wire guides. Hard and quiet.
  const postTop = paint(c.cap, 0.4)
  for (const p of level.posts ?? []) {
    put(g, new THREE.CylinderGeometry(p.r, p.r * 1.04, 0.9, 28), steel, w3(p.x, p.y, 0.45))
    put(g, new THREE.CylinderGeometry(p.r * 0.7, p.r * 0.8, 0.14, 24), postTop, w3(p.x, p.y, 0.97))
  }
  for (const s of level.bars ?? []) {
    g.add(barCylinder(s, 0.55, steel, BAR_R))
    barPosts(g, s, 0.55, steel)
  }

  dress(level, g, c, steel)
  return { glow: [rim], kickers }
}

/** Birch plywood: pale, with the faint stripes of its plies along the edge. */
function plyTexture() {
  return canvasTexture('arcade:ply', 128, 128, (g, w, h) => {
    g.fillStyle = '#ecd8ad'
    g.fillRect(0, 0, w, h)
    const r = rng(3)
    for (let i = 0; i < 30; i++) {
      g.strokeStyle = `rgba(150,110,60,${0.05 + r() * 0.08})`
      g.lineWidth = 1 + r() * 2
      const y = r() * h
      g.beginPath()
      g.moveTo(0, y)
      g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 8, w * 0.7, y + (r() - 0.5) * 8, w, y)
      g.stroke()
    }
  })
}

function dress(level: LevelDef, g: THREE.Group, c: Cabinet, steel: THREE.Material) {
  const { w, h } = level.size
  const k = corners(level)

  // The backbox, standing on the longest run of the far rail: marquee, score reels and the TILT lamp.
  const far = buildRails(level)
    .filter((r) => r.side === 'far')
    .sort((a, b) => b.hx - a.hx)[0]
  if (far && far.hx * 2 > 3) {
    const bw = Math.min(w * 0.7, far.hx * 2 - 0.6)
    const bh = 2.05
    const box = new THREE.Group()
    box.position.copy(w3(far.cx, h + RAIL_T_HALF, RAIL_TOP))
    const cab = new THREE.MeshPhysicalMaterial({ color: c.body, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2 })
    const shellGeo = roundedBox(bw, bh, 0.62, 0.08)
    shellGeo.translate(0, bh / 2, 0)
    put(box, shellGeo, cab)
    const art = canvasTexture(
      `arcade:marquee:${c.marquee}`,
      768,
      512,
      (cg, cw, chh) => {
        cg.fillStyle = c.marqueeBg
        cg.fillRect(0, 0, cw, chh)
        // A border of bulbs.
        for (let i = 0; i < 28; i++) {
          const t = i / 28
          const [x, y] = t < 0.25 ? [t * 4 * cw, 14] : t < 0.5 ? [cw - 14, (t - 0.25) * 4 * chh] : t < 0.75 ? [cw - (t - 0.5) * 4 * cw, chh - 14] : [14, chh - (t - 0.75) * 4 * chh]
          cg.fillStyle = i % 2 ? c.marqueeInk : '#ffffff'
          cg.beginPath()
          cg.arc(x, y, 7, 0, Math.PI * 2)
          cg.fill()
        }
        cg.textAlign = 'center'
        cg.textBaseline = 'middle'
        cg.fillStyle = c.marqueeInk
        let size = 150
        cg.font = `900 ${size}px "Big Shoulders Display", Impact, sans-serif`
        const wd = cg.measureText(c.marquee).width
        if (wd > cw * 0.84) size *= (cw * 0.84) / wd
        cg.font = `900 ${Math.round(size)}px "Big Shoulders Display", Impact, sans-serif`
        cg.fillText(c.marquee, cw / 2, chh * 0.4)
        // Score reels that have never moved, and the TILT lamp, unlit (for now).
        cg.font = '700 56px "Space Mono", ui-monospace, monospace'
        cg.fillStyle = '#ffffff'
        cg.fillText('000000', cw * 0.38, chh * 0.76)
        cg.strokeStyle = '#ff4f5a'
        cg.lineWidth = 4
        cg.strokeRect(cw * 0.66, chh * 0.66, cw * 0.2, chh * 0.2)
        cg.fillStyle = '#ff4f5a'
        cg.font = '700 44px "Space Mono", ui-monospace, monospace'
        cg.fillText('TILT', cw * 0.76, chh * 0.765)
      },
      { repeat: false },
    )
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(bw - 0.24, bh - 0.3),
      new THREE.MeshStandardMaterial({ map: art, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.55, roughness: 0.3 }),
    )
    face.position.set(0, bh / 2, 0.32)
    box.add(face)
    // A chrome lockdown bar along its foot, and tilted back a touch to face the room.
    put(box, new THREE.BoxGeometry(bw + 0.05, 0.08, 0.66), steel, new THREE.Vector3(0, 0.04, 0))
    box.rotation.x = -0.12
    g.add(box)
  }

  // The coin door on the cut face, beside the name plate: two lit slots, 25¢ each, nobody's paid.
  const door = new THREE.Group()
  door.position.set(w - 1.15, -DEPTH * 0.52, RAIL_T_HALF * 2 + 0.01)
  const doorFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.3),
    new THREE.MeshStandardMaterial({
      map: signTexture('arcade:coins', ['25¢  25¢', 'FREE PLAY'], { bg: '#26232c', ink: '#ff4f5a', border: '#b9c0c4', font: '700 {size}px "Space Mono", ui-monospace, monospace', w: 384, h: 336 }),
      emissive: 0xffffff,
      emissiveMap: signTexture('arcade:coins', ['25¢  25¢', 'FREE PLAY'], { bg: '#26232c', ink: '#ff4f5a', border: '#b9c0c4', font: '700 {size}px "Space Mono", ui-monospace, monospace', w: 384, h: 336 }),
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.3,
    }),
  )
  door.add(doorFace)
  g.add(door)

  // A stack of quarters on the near-right corner (low; the cat has the left), for the machine that's free.
  const coin = new THREE.MeshStandardMaterial({ color: 0xc9cdd0, metalness: 0.9, roughness: 0.3 })
  const stack = new THREE.Group()
  stack.position.copy(w3(k.nearRight.x - 0.1, k.nearRight.y - 0.05, RAIL_TOP))
  for (let i = 0; i < 6; i++) put(stack, new THREE.CylinderGeometry(0.24, 0.24, 0.045, 24), coin, new THREE.Vector3((i % 2) * 0.02, 0.025 + i * 0.05, 0))
  put(stack, new THREE.CylinderGeometry(0.24, 0.24, 0.045, 24), coin, new THREE.Vector3(0.36, 0.025, 0.1))
  g.add(stack)

  // A soda on the far-left corner, sweating gently, with a bendy straw.
  const soda = new THREE.Group()
  soda.position.copy(w3(k.farLeft.x + 0.15, k.farLeft.y, RAIL_TOP))
  put(soda, lathe([
    [0, 0],
    [0.26, 0],
    [0.32, 0.7],
    [0, 0.7],
  ], 24), paint(c.rubber, 0.4))
  put(soda, new THREE.CylinderGeometry(0.33, 0.33, 0.06, 24), paint(0xffffff, 0.4), new THREE.Vector3(0, 0.72, 0))
  const straw = put(soda, new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8), paint(0xffffff, 0.4, { map: strawTexture() }), new THREE.Vector3(0.06, 0.98, 0))
  straw.rotation.z = -0.2
  g.add(soda)
}

function strawTexture() {
  return canvasTexture('arcade:straw', 32, 64, (g, w, h) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#ff4f5a'
    for (let y = -h; y < h * 2; y += 16) {
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(w, y + 10)
      g.lineTo(w, y + 18)
      g.lineTo(0, y + 8)
      g.fill()
    }
  })
}

export const arcade: Theme = {
  id: 'arcade',
  place: 'Arcade',
  ui: {
    bg: '#1f1640',
    // The arcade carpet: confetti that hides every spill since 1987.
    backdrop:
      "url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27140%27 height=%27140%27%3E%3Cg fill=%27none%27 stroke-width=%273%27 stroke-linecap=%27round%27 stroke-opacity=%270.2%27%3E%3Cpath d=%27M14 30l12-16 8 14z%27 stroke=%27%23ff4f8b%27/%3E%3Cpath d=%27M70 22q8-10 16 0t16 0%27 stroke=%27%2339e0c8%27/%3E%3Ccircle cx=%27112%27 cy=%2780%27 r=%278%27 stroke=%27%23ffd23f%27/%3E%3Cpath d=%27M30 96l10 10m0-10l-10 10%27 stroke=%27%2339e0c8%27/%3E%3Cpath d=%27M74 112q6-12 14-2t14 -4%27 stroke=%27%23ffd23f%27/%3E%3Cpath d=%27M108 20l6 10h-12z%27 stroke=%27%23a77bff%27/%3E%3C/g%3E%3C/svg%3E'), radial-gradient(120% 90% at 50% 42%, #2b1f58 0%, #1f1640 55%, #150f2e 100%)",
    ink: '#fff3e0',
    ink2: '#d9cff5',
    ink3: '#a89cd0',
    accent: '#ffd23f',
    paper: '#2b2058',
    chrome: '#1F1640',
    dark: true,
  },
  look: {
    toneMapping: 'neutral',
    exposure: 1.0,
    hemi: [0xeee6ff, 0x2a1d4a, 0.85],
    key: [0xfff6ee, 2.3],
    env: 0.75,
    shadow: [0x05030c, 0.5],
    aim: 0xffd23f,
    ghost: 0xfff3e0,
    ripple: 0xffd23f,
    depth: DEPTH,
    margin: MARGIN,
    headroom: 2.6,
  },
  plan: { floor: '#2a3080', rail: '#c8303c', block: '#ead6ab', post: '#cfd6da', bar: '#cfd6da', ring: '#ff4f8b', hole: '#120c1e' },
  planFor: (level) => {
    const c = cabinetFor(level)
    return { floor: c.field[0], rail: c.body, ring: c.rubber }
  },
  build,
  sound: { voices: { rail: 'cabinet', block: 'guide', post: 'chrome', kicker: 'bumper', bar: 'chrome' }, fall: 'coin', bell: 'replay' },
  lines: {
    first: ['Free play. Pull back, let go.'],
    hello: ['Free play tonight.', 'One ball. No extras.', 'The machines are warm.'],
    fall: ['Insert coin.', 'Out of play.', 'Game over. Not really.'],
    bonk: ['Tilt.', 'Easy. It tilts.', 'That’s a tilt where I come from.'],
    patience: ['High score’s still 000000.', 'Nobody’s waiting for this machine.', 'Take your time. It’s on free play.'],
    wild: ['Multiball. Of one.', 'Lit up every bumper in the place.'],
    deadCenter: ['Dead center. That’s a replay.', 'Right down the middle. Ding.'],
  },
}
