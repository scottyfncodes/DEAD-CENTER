import * as THREE from 'three'
import type { LevelDef } from '../levels/types'
import { BALL_R, TUNNEL_R } from '../physics/constants'
import { boxUV, canvasTexture, lathe, paint, put, rng, roundedBox, signTexture, strataTexture, w3 } from '../render/kit'
import { feltTexture } from '../render/textures'
import { barCylinder, barPosts, corners, DEPTH, diorama, HEADROOM, MARGIN, RAIL_TOP } from './diorama'
import type { Theme } from './types'

/**
 * Underground: a slice of a small mine, worked by lamplight. The floor is the gallery's packed
 * earth; the board's edge is heavy timber sleepers; walls are timber lagging shored between props;
 * posts are pit props, sawn off square; the pocket is a shaft. Tunnels are what they always were,
 * made literal: the ball drops down a shaft with a stone collar and comes up out of a timbered adit,
 * each pair marked by the same signal lamp. A winding headframe stands at the far corner, and its
 * sheave turns while a shot is in play. Nothing here moves or changes how a board plays.
 */

/** Signal-lamp colours that pair each shaft with its adit (the same order as the shop's enamel). */
export const LAMPS = ['#f0a23a', '#5fb06a', '#e0574a']

const STRATA: Array<[string, number]> = [
  ['#7a6248', 4],
  ['#5d4a38', 10],
  ['#3a3029', 6],
  ['#171310', 5],
  ['#4a3d31', 12],
  ['#655341', 8],
  ['#2b241f', 10],
]

/** The gallery floor: packed earth, a little lighter where it's walked, with grit and small stones. */
function earth() {
  return canvasTexture('underground:earth', 512, 512, (g, w, h) => {
    g.fillStyle = '#9a7c5c'
    g.fillRect(0, 0, w, h)
    const r = rng(23)
    // Soft patches of damp and of wear.
    for (let i = 0; i < 40; i++) {
      const x = r() * w
      const y = r() * h
      const rad = 30 + r() * 70
      const grad = g.createRadialGradient(x, y, 0, x, y, rad)
      const c = r() < 0.5 ? 'rgba(70,50,32,0.10)' : 'rgba(255,235,200,0.08)'
      grad.addColorStop(0, c)
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grad
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
    for (let i = 0; i < 4200; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(50,36,24,0.16)' : 'rgba(255,240,215,0.14)'
      g.fillRect(r() * w, r() * h, 1.6, 1.6)
    }
    // Small stones, each with its shadow side.
    for (let i = 0; i < 70; i++) {
      const x = r() * w
      const y = r() * h
      const s = 2 + r() * 3.5
      g.fillStyle = 'rgba(55,42,30,0.35)'
      g.beginPath()
      g.ellipse(x + 1, y + 1.2, s, s * 0.75, r() * 3, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = `rgba(${170 + r() * 40},${150 + r() * 30},${120 + r() * 30},0.85)`
      g.beginPath()
      g.ellipse(x, y, s, s * 0.75, r() * 3, 0, Math.PI * 2)
      g.fill()
    }
  })
}

/** Timber lagging: horizontal boards between props, iron bolt heads, one prop per two units. */
function lagging() {
  return canvasTexture('underground:lagging', 512, 128, (g, w, h) => {
    const r = rng(31)
    const boards = 3
    for (let b = 0; b < boards; b++) {
      const y0 = (b * h) / boards
      g.fillStyle = ['#6b4b2e', '#5c3f26', '#73512f'][b]
      g.fillRect(0, y0, w, h / boards)
      for (let i = 0; i < 18; i++) {
        g.strokeStyle = 'rgba(30,18,8,0.18)'
        g.lineWidth = 1
        g.beginPath()
        const yy = y0 + 4 + r() * (h / boards - 8)
        g.moveTo(0, yy)
        g.bezierCurveTo(w * 0.3, yy + r() * 4 - 2, w * 0.6, yy + r() * 4 - 2, w, yy + r() * 4 - 2)
        g.stroke()
      }
      g.fillStyle = 'rgba(20,12,6,0.55)'
      g.fillRect(0, y0, w, 2)
    }
    // The props: one at each end of the repeat (two units), with bolts.
    for (const x of [0, w]) {
      g.fillStyle = '#3e2a19'
      g.fillRect(x - 14, 0, 28, h)
      g.fillStyle = '#2a2622'
      for (const y of [h * 0.2, h * 0.5, h * 0.8]) {
        g.beginPath()
        g.arc(x, y, 4, 0, Math.PI * 2)
        g.fill()
      }
    }
  })
}

/** Sawn end grain for the top of a pit prop. */
function endGrain() {
  return canvasTexture('underground:endgrain', 256, 256, (g, w, h) => {
    g.fillStyle = '#c9a57a'
    g.fillRect(0, 0, w, h)
    const r = rng(5)
    for (let i = 1; i < 14; i++) {
      g.strokeStyle = `rgba(110,75,45,${0.25 + r() * 0.2})`
      g.lineWidth = 2
      g.beginPath()
      g.ellipse(w / 2 + r() * 3, h / 2 + r() * 3, (i / 14) * w * 0.48, (i / 14) * h * 0.46, 0, 0, Math.PI * 2)
      g.stroke()
    }
    g.strokeStyle = 'rgba(90,55,30,0.35)'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(w / 2, h / 2)
    g.lineTo(w * 0.88, h * 0.3)
    g.stroke()
  })
}

/** Bark for the sides of a pit prop. */
function bark() {
  return canvasTexture('underground:bark', 256, 128, (g, w, h) => {
    g.fillStyle = '#4b3523'
    g.fillRect(0, 0, w, h)
    const r = rng(9)
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(${20 + r() * 30},${12 + r() * 20},8,0.55)`
      g.lineWidth = 2 + r() * 3
      const x = r() * w
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x + r() * 10 - 5, h)
      g.stroke()
    }
  })
}

function build(level: LevelDef, g: THREE.Group) {
  const strata = paint(0xffffff, 0.92, { map: strataTexture('underground:strata', STRATA, 0.02, 0.08) })
  const sleeper = paint(0x3b2a1d, 0.85)
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3836, metalness: 0.7, roughness: 0.5, envMapIntensity: 0.6 })
  const rim = paint(0x2a2622, 0.5, { metalness: 0.5, emissive: new THREE.Color(0xffc26b), emissiveIntensity: 0 })
  const rails = diorama(level, g, {
    top: paint(0xffffff, 0.95, { map: earth() }),
    topScale: 7,
    strata,
    rail: sleeper,
    // The pocket is a shaft: an iron curb with a cream and rust band painted round it.
    pocket: { rings: [[0xe9dcc0, 0.14], [0x9b4a2a, 0.1], [0xe9dcc0, 0.06]], rim, cup: 0x0c0907, cupFloor: 0x050403 },
    felt: paint(0xffffff, 0.95, { map: feltTexture(256, [86, 74, 58]) }),
    slopeTint: 0xe8d2b0,
    plate: { bg: '#e9dcc0', ink: '#2a2017', border: '#9b4a2a' },
  })
  // Spikes and plates where the sleepers meet: the edge is a run of heavy railway timber.
  for (const r of rails) {
    const along = r.hx > r.hy
    const len = along ? r.hx * 2 : r.hy * 2
    const n = Math.max(1, Math.round(len / 2.2))
    for (let i = 0; i <= n; i++) {
      const k = i / n - 0.5
      const x = r.cx + (along ? k * (len - 0.4) : 0)
      const y = r.cy + (along ? 0 : k * (len - 0.4))
      put(g, new THREE.BoxGeometry(along ? 0.08 : r.hx * 2 - 0.1, 0.02, along ? r.hy * 2 - 0.1 : 0.08), iron, w3(x, y, RAIL_TOP + 0.005), false)
    }
  }

  // Walls: timber lagging shored between props, a heavy cap beam along the top.
  const lag = paint(0xffffff, 0.8, { map: lagging() })
  const cap = paint(0x3e2a19, 0.8)
  for (const b of level.blocks ?? []) {
    const H = 0.95
    const body = roundedBox(b.w, H, b.h, 0.05, 2)
    body.translate(0, H / 2, 0)
    boxUV(body, 4, 2, H)
    const m = put(g, body, lag, w3(b.x, b.y, 0))
    m.rotation.y = ((b.rot ?? 0) * Math.PI) / 180
    const beam = put(g, roundedBox(b.w + 0.06, 0.16, b.h + 0.06, 0.04, 2), cap, w3(b.x, b.y, H + 0.06))
    beam.rotation.y = m.rotation.y
  }

  // Posts: pit props, bark on the sides, sawn end grain on top; exactly the collider's width.
  const barkMat = paint(0xffffff, 0.9, { map: bark() })
  const grain = paint(0xffffff, 0.75, { map: endGrain() })
  for (const p of level.posts ?? []) {
    const H = 1.15
    const prop = new THREE.CylinderGeometry(p.r, p.r * 1.03, H, 24, 1)
    put(g, prop, [barkMat, grain, grain], w3(p.x, p.y, H / 2))
    // An iron band near the top, as props are bound.
    put(g, new THREE.TorusGeometry(p.r + 0.01, 0.03, 6, 28).rotateX(Math.PI / 2), iron, w3(p.x, p.y, H - 0.22), false)
  }

  for (const s of level.bars ?? []) {
    g.add(barCylinder(s, 0.55, iron))
    barPosts(g, s, 0.55, sleeper)
  }

  // Shafts and adits, paired by their signal lamps.
  for (const [i, t] of (level.tunnels ?? []).entries()) {
    const lamp = new THREE.MeshStandardMaterial({ color: LAMPS[i % LAMPS.length], emissive: new THREE.Color(LAMPS[i % LAMPS.length]), emissiveIntensity: 1.1, roughness: 0.35 })
    shaft(g, t, lamp)
    adit(g, t, lamp, sleeper)
  }

  const sheave = dress(level, g, { iron, sleeper, rim })
  return {
    glow: [rim],
    // The winding gear turns while a shot is in play: two full turns, eased, then still (so a reset never jumps it).
    machine: {
      update(t: number) {
        const u = Math.min(1, t / 3.2)
        sheave.rotation.x = u * u * (3 - 2 * u) * Math.PI * 4
      },
    },
  }
}

/** A shaft: a dark hole through the floor, a ring of collar stones, and the signal lamp's colour on an iron curb. */
function shaft(g: THREE.Group, t: { x1: number; y1: number }, lamp: THREE.Material) {
  const depth = DEPTH - 0.2
  const well = new THREE.Mesh(new THREE.CylinderGeometry(TUNNEL_R, TUNNEL_R * 0.96, depth, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a140f, roughness: 0.95, side: THREE.BackSide }))
  well.position.copy(w3(t.x1, t.y1, -depth / 2 + 0.01))
  const floor = new THREE.Mesh(new THREE.CircleGeometry(TUNNEL_R, 32), new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 1 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.copy(w3(t.x1, t.y1, -depth + 0.02))
  g.add(well, floor)
  // The curb: a flat iron ring flush with the floor, painted in the pair's colour.
  const curb = new THREE.Mesh(new THREE.TorusGeometry(TUNNEL_R + 0.05, 0.09, 10, 48), lamp)
  curb.rotation.x = -Math.PI / 2
  curb.position.copy(w3(t.x1, t.y1, -0.02))
  curb.receiveShadow = true
  g.add(curb)
  // Collar stones laid round it, low enough that they read as paving, never as a wall.
  const r = rng(Math.round(t.x1 * 13 + t.y1 * 7))
  const stone = paint(0x8a8178, 0.95, { flatShading: true })
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + r() * 0.1
    const m = put(g, new THREE.DodecahedronGeometry(0.17 + r() * 0.05, 0), stone, w3(t.x1 + Math.cos(a) * (TUNNEL_R + 0.3), t.y1 + Math.sin(a) * (TUNNEL_R + 0.3), 0), false)
    m.scale.set(1, 0.28, 1)
    m.rotation.y = r() * 3
  }
}

/** An adit: a timbered tunnel mouth in a mound of rock, where the ball comes out heading `dir`; its lamp on the cap. */
function adit(g: THREE.Group, t: { x2: number; y2: number; dir: number }, lamp: THREE.Material, timber: THREE.Material) {
  const root = new THREE.Group()
  root.position.copy(w3(t.x2, t.y2, 0))
  // Local +x is the heading; local +z is the board's left of it.
  root.rotation.y = (t.dir * Math.PI) / 180
  g.add(root)
  const hr = BALL_R + 0.2
  // The rock it is driven into: a low mound behind the ball (local -x), open forward.
  const rock = new THREE.Mesh(new THREE.SphereGeometry(hr + 0.22, 28, 12, -Math.PI / 2, Math.PI, 0, Math.PI / 2), paint(0x84776a, 0.95, { flatShading: true, side: THREE.DoubleSide }))
  rock.scale.set(1.05, 1.0, 1.15)
  rock.castShadow = rock.receiveShadow = true
  root.add(rock)
  // The dark of the drift inside, seen through the opening.
  const dark = new THREE.Mesh(new THREE.CircleGeometry(hr, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x0a0806, side: THREE.DoubleSide }))
  dark.rotation.y = Math.PI / 2
  dark.position.x = -0.02
  root.add(dark)
  // The timber set at its mouth: two legs and a cap, just outside the ball's way.
  const H = hr + 0.32
  for (const side of [-1, 1]) put(root, new THREE.BoxGeometry(0.18, H, 0.18), timber, new THREE.Vector3(0.04, H / 2, side * (hr + 0.08)))
  put(root, new THREE.BoxGeometry(0.24, 0.2, hr * 2 + 0.42), timber, new THREE.Vector3(0.04, H + 0.06, 0))
  // The signal lamp, matching its shaft: a glass globe in a small iron cage.
  put(root, new THREE.SphereGeometry(0.17, 16, 12), lamp, new THREE.Vector3(0.2, H + 0.3, 0), false)
}

/** Dressing: the winding headframe (returned so its sheave can turn), an ore tub on a scrap of track, a lamp. */
function dress(level: LevelDef, g: THREE.Group, m: { iron: THREE.Material; sleeper: THREE.Material; rim: THREE.Material }) {
  const k = corners(level)
  // The headframe on the far right: two raking legs, a cross-head, a spoked sheave wheel.
  const frame = new THREE.Group()
  frame.position.copy(w3(k.farRight.x - 0.9, k.farRight.y + 0.2, RAIL_TOP))
  frame.rotation.y = -0.25
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a4440, metalness: 0.6, roughness: 0.55 })
  const H = 2.6
  for (const side of [-1, 1]) {
    const leg = put(frame, new THREE.BoxGeometry(0.12, H, 0.12), steel, new THREE.Vector3(side * 0.55, H / 2, 0))
    leg.rotation.z = side * 0.12
  }
  for (const y of [0.9, 1.7]) put(frame, new THREE.BoxGeometry(1.0 - y * 0.12, 0.08, 0.08), steel, new THREE.Vector3(0, y, 0))
  put(frame, new THREE.BoxGeometry(0.5, 0.14, 0.4), steel, new THREE.Vector3(0, H, 0))
  const sheave = new THREE.Group()
  sheave.position.set(0, H + 0.45, 0)
  sheave.rotation.y = Math.PI / 2
  const turn = new THREE.Group()
  sheave.add(turn)
  const wheel = new THREE.TorusGeometry(0.5, 0.06, 8, 32)
  put(turn, wheel, m.iron)
  for (let i = 0; i < 6; i++) put(turn, new THREE.BoxGeometry(0.04, 1.0, 0.04), m.iron, new THREE.Vector3(0, 0, 0)).rotation.z = (i * Math.PI) / 6
  put(turn, new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12).rotateX(Math.PI / 2), m.rim)
  frame.add(sheave)
  g.add(frame)

  // An ore tub on a short length of track, far left.
  const tub = new THREE.Group()
  tub.position.copy(w3(k.farLeft.x + 0.7, k.farLeft.y + 0.1, RAIL_TOP))
  tub.rotation.y = 0.15
  for (const z of [-0.28, 0.28]) put(tub, new THREE.BoxGeometry(1.8, 0.05, 0.05), m.iron, new THREE.Vector3(0, 0.03, z))
  for (const x of [-0.7, -0.2, 0.3, 0.8]) put(tub, new THREE.BoxGeometry(0.12, 0.04, 0.8), m.sleeper, new THREE.Vector3(x, 0.01, 0), false)
  put(tub, roundedBox(0.8, 0.5, 0.6, 0.06, 2), new THREE.MeshStandardMaterial({ color: 0x5a3a2a, metalness: 0.5, roughness: 0.6 }), new THREE.Vector3(0, 0.38, 0))
  const ore = put(tub, new THREE.DodecahedronGeometry(0.3, 0), paint(0x2a2420, 0.9, { flatShading: true }), new THREE.Vector3(0, 0.62, 0))
  ore.scale.set(1.1, 0.5, 0.85)
  for (const x of [-0.25, 0.25]) for (const z of [-0.3, 0.3]) put(tub, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12).rotateX(Math.PI / 2), m.iron, new THREE.Vector3(x, 0.13, z), false)
  g.add(tub)

  // A miner's lamp hung on a short post at the near right corner.
  const lampPost = new THREE.Group()
  lampPost.position.copy(w3(k.nearRight.x, k.nearRight.y, RAIL_TOP))
  put(lampPost, new THREE.BoxGeometry(0.1, 0.9, 0.1), m.sleeper, new THREE.Vector3(0, 0.45, 0))
  put(lampPost, lathe([[0, 0], [0.12, 0], [0.14, 0.12], [0.1, 0.26], [0.04, 0.3], [0, 0.3]], 16), new THREE.MeshStandardMaterial({ color: 0xffd38a, emissive: new THREE.Color(0xffb04a), emissiveIntensity: 1.2, roughness: 0.4 }), new THREE.Vector3(0.12, 0.62, 0))
  g.add(lampPost)

  // A painted tin sign on the headframe: the level of the gallery.
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 0.42),
    new THREE.MeshStandardMaterial({ roughness: 0.6, map: signTexture('underground:sign', ['NO. 2 LEVEL'], { bg: '#e9dcc0', ink: '#2a2017', border: '#9b4a2a', font: '700 {size}px "Space Mono", ui-monospace, monospace', w: 512, h: 200 }) }),
  )
  sign.position.set(0, 1.25, 0.08)
  frame.add(sign)
  return turn
}

export const underground: Theme = {
  id: 'underground',
  place: 'Underground',
  ui: {
    bg: '#2a221c',
    backdrop: 'radial-gradient(ellipse 70% 55% at 62% 30%, rgba(255,190,110,0.16) 0, rgba(255,190,110,0) 70%), linear-gradient(180deg, #332921 0%, #2a221c 55%, #1f1915 100%)',
    ink: '#f1e6d2',
    ink2: '#d8c8ae',
    ink3: '#b09a7e',
    accent: '#f0a23a',
    paper: '#3a2f26',
    chrome: '#2A221C',
    dark: true,
  },
  look: {
    toneMapping: 'neutral',
    exposure: 1.0,
    hemi: [0xffe6c4, 0x2a2018, 0.85],
    key: [0xffd9a8, 2.3],
    env: 0.5,
    shadow: [0x0d0906, 0.5],
    aim: 0xf0a23a,
    ghost: 0xf1e6d2,
    ripple: 0xf0a23a,
    depth: DEPTH,
    margin: MARGIN,
    headroom: HEADROOM + 1.4,
  },
  plan: { floor: '#9a7c5c', rail: '#3b2a1d', block: '#6b4b2e', post: '#8a6a48', bar: '#3a3836', ring: '#9b4a2a', hole: '#0c0907', tunnels: LAMPS },
  build,
  sound: { voices: { rail: 'sleeper', block: 'lagging', post: 'prop', kicker: 'rubber', bar: 'railing' }, fall: 'shaft', bell: 'pitbell' },
  lines: {
    first: ['Mind your head. Pull back, let go.'],
    hello: ['Lamps are lit.', 'Mind the shafts.', 'Quiet down here. Go on.'],
    fall: ['Down the old workings.', 'Gone to the lower level.', 'That one’s not coming back up.'],
    bonk: ['Steady. It’s all propped.', 'Easy on the timbers.'],
    patience: ['Take your time. It’s always night down here.', 'No hurry. The shift’s long.'],
    wild: ['Toured the whole level, that one.', 'Saw every prop in the gallery.'],
    shy: ['It wants a firmer push.'],
    deadCenter: ['Dead center. Straight down the shaft.', 'Right down the middle.'],
  },
}
