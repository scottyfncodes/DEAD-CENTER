import * as THREE from 'three'
import type { LevelDef } from '../levels/types'
import { canvasTexture, chrome, lathe, paint, put, roundedBox, signTexture, strataTexture, w3 } from '../render/kit'
import { feltTexture } from '../render/textures'
import { barCylinder, barPosts, corners, DEPTH, diorama, HEADROOM, MARGIN, RAIL_TOP } from './diorama'
import type { Theme } from './types'

/**
 * Diner: a corner of a roadside diner, cut out at the counter. Checker tile,
 * cherry vinyl, chrome everything. The stools bounce. The sign is optimistic
 * about opening hours.
 */

const C = {
  cherry: 0xd8363c,
  cream: 0xfff8ec,
  formica: 0xeaf4ee,
  tileA: '#f4ead6',
  tileB: '#a9cdc3',
}

function tiles() {
  return canvasTexture('diner:tiles', 512, 512, (g, w, h) => {
    // 2 plan units per tile; the texture spans 8 units.
    const n = 4
    const s = w / n
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        g.fillStyle = (i + j) % 2 ? C.tileB : C.tileA
        g.fillRect(i * s, j * s, s, s)
        // A soft glaze highlight and a grout line.
        const grd = g.createLinearGradient(i * s, j * s, i * s + s, j * s + s)
        grd.addColorStop(0, 'rgba(255,255,255,0.12)')
        grd.addColorStop(1, 'rgba(0,0,0,0.04)')
        g.fillStyle = grd
        g.fillRect(i * s, j * s, s, s)
      }
    }
    g.strokeStyle = 'rgba(90,110,104,0.35)'
    g.lineWidth = 2
    for (let i = 0; i <= n; i++) {
      g.beginPath()
      g.moveTo(i * s, 0)
      g.lineTo(i * s, h)
      g.moveTo(0, i * s)
      g.lineTo(w, i * s)
      g.stroke()
    }
  })
}

function build(level: LevelDef, g: THREE.Group) {
  const cherry = paint(C.cherry, 0.42, { envMapIntensity: 0.6 })
  const steel = chrome()
  const rim = chrome(0xe9eef0, 0.2)
  rim.emissive = new THREE.Color(0xfff0d8)
  rim.emissiveIntensity = 0
  const rails = diorama(level, g, {
    top: paint(0xffffff, 0.38, { map: tiles(), envMapIntensity: 0.55 }),
    topScale: 8,
    strata: paint(0xffffff, 0.5, {
      map: strataTexture(
        'diner:strata',
        [
          ['#f4ead6', 7],
          ['#cdd5d8', 7],
          ['#d8363c', 46],
          ['#cdd5d8', 5],
          ['#2b2a33', 12],
        ],
        0,
        0.02,
      ),
    }),
    rail: cherry,
    pocket: { rings: [[C.cream, 0.1], [C.cherry, 0.17], [C.cream, 0.1], [C.cherry, 0.09]], rim, cup: 0x221d24, cupFloor: 0x1a161c },
    // Baize panels are a cherry rug; slopes keep their chevrons in this place's light.
    felt: paint(0xffffff, 0.95, { map: feltTexture(256, [150, 44, 52]) }),
    slopeTint: 0xf6ead6,
    plate: { bg: '#2b2a33', ink: '#fff8ec', border: '#d8363c' },
  })

  // Chrome trim along the top of every rail.
  for (const r of rails) {
    const len = (r.hx > r.hy ? r.hx : r.hy) * 2 - 0.3
    const geo = new THREE.CylinderGeometry(0.06, 0.06, len, 10)
    geo.rotateZ(Math.PI / 2)
    if (r.hy > r.hx) geo.rotateY(Math.PI / 2)
    put(g, geo, steel, w3(r.cx, r.cy, RAIL_TOP - 0.02))
  }

  // Counters: cherry vinyl body, a chrome band, a pale formica top. Exactly their footprint.
  const formica = paint(C.formica, 0.35, { map: boomerang() })
  for (const b of level.blocks ?? []) {
    const c = new THREE.Group()
    c.position.copy(w3(b.x, b.y, 0))
    c.rotation.y = ((b.rot ?? 0) * Math.PI) / 180
    const body = roundedBox(b.w - 0.12, 0.86, b.h - 0.12, 0.08)
    body.translate(0, 0.43, 0)
    put(c, body, cherry)
    const band = roundedBox(b.w - 0.04, 0.1, b.h - 0.04, 0.04)
    band.translate(0, 0.9, 0)
    put(c, band, steel)
    const top = roundedBox(b.w, 0.14, b.h, 0.06)
    top.translate(0, 1.0, 0)
    put(c, top, formica)
    g.add(c)
  }

  // Stools: tufted cherry cushion the size of the post, chrome stem and foot.
  const cushion = paint(C.cherry, 0.38, { envMapIntensity: 0.7 })
  for (const p of level.posts ?? []) {
    const s = new THREE.Group()
    s.position.copy(w3(p.x, p.y, 0))
    put(s, lathe([
      [0, 0],
      [p.r * 0.78, 0],
      [p.r * 0.7, 0.06],
      [p.r * 0.2, 0.1],
      [0, 0.1],
    ]), steel)
    put(s, new THREE.CylinderGeometry(0.09, 0.11, 0.86, 12), steel, new THREE.Vector3(0, 0.5, 0))
    put(s, new THREE.CylinderGeometry(p.r * 0.9, p.r * 0.8, 0.07, 28), steel, new THREE.Vector3(0, 0.9, 0))
    put(s, lathe([
      [0, 0],
      [p.r * 0.96, 0],
      [p.r, 0.06],
      [p.r, 0.16],
      [p.r * 0.9, 0.25],
      [p.r * 0.55, 0.29],
      [0, 0.28],
    ], 36), cushion, new THREE.Vector3(0, 0.93, 0))
    // The button in the middle of the tuft.
    put(s, new THREE.SphereGeometry(0.05, 10, 8), cushion, new THREE.Vector3(0, 1.21, 0))
    g.add(s)
  }

  // Chrome foot rails, if a diner board ever needs a bar.
  for (const s of level.bars ?? []) {
    g.add(barCylinder(s, 0.5, steel))
    barPosts(g, s, 0.5, steel)
  }

  dress(level, g, { steel, cherry })
  return { glow: [rim] }
}

/** A faint 1950s boomerang pattern on the formica. */
function boomerang() {
  return canvasTexture('diner:formica', 256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, w, h)
    const shapes: Array<[number, number, number, string]> = [
      [40, 50, 0.4, 'rgba(216,54,60,0.22)'],
      [170, 90, -0.8, 'rgba(90,150,140,0.25)'],
      [90, 180, 1.4, 'rgba(240,180,60,0.25)'],
      [210, 210, 0.2, 'rgba(216,54,60,0.18)'],
    ]
    for (const [x, y, a, col] of shapes) {
      g.save()
      g.translate(x, y)
      g.rotate(a)
      g.strokeStyle = col
      g.lineWidth = 6
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(-26, 8)
      g.quadraticCurveTo(0, -18, 26, 8)
      g.stroke()
      g.restore()
    }
  })
}

function dress(level: LevelDef, g: THREE.Group, m: { steel: THREE.Material; cherry: THREE.Material }) {
  const k = corners(level)
  // The neon sign, far left. It glows a little whatever the hour.
  const neonTex = signTexture('diner:neon', ['OPEN', '25 HOURS'], { bg: '#1d1b22', ink: '#ff5a7a', border: '#58e0d0', font: '900 {size}px "Big Shoulders Display", Impact, sans-serif' })
  const sign = new THREE.Group()
  sign.position.copy(w3(k.farLeft.x + 1.7, k.farLeft.y + 0.2, RAIL_TOP))
  for (const x of [-1.1, 1.1]) put(sign, new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), m.steel, new THREE.Vector3(x, 0.8, 0))
  const neon = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.6),
    new THREE.MeshStandardMaterial({
      color: 0x1d1b22,
      roughness: 0.5,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
      emissiveMap: neonTex,
      map: neonTex,
    }),
  )
  neon.position.set(0, 1.6, 0.06)
  neon.rotation.x = -0.42
  neon.castShadow = true
  sign.add(neon)
  g.add(sign)

  // Ketchup and mustard, far right. Standing by.
  const condiments = new THREE.Group()
  condiments.position.copy(w3(k.farRight.x - 0.45, k.farRight.y, RAIL_TOP))
  condiments.scale.setScalar(1.55)
  const bottle = lathe([
    [0, 0],
    [0.2, 0],
    [0.21, 0.05],
    [0.21, 0.55],
    [0.12, 0.72],
    [0.06, 0.78],
    [0.05, 0.95],
    [0, 0.97],
  ], 20)
  put(condiments, bottle, paint(0xd8262c, 0.3), new THREE.Vector3(-0.25, 0, 0))
  put(condiments, bottle, paint(0xf2c21b, 0.3), new THREE.Vector3(0.25, 0, 0.1))
  g.add(condiments)

  // A cup of coffee on the near right: low, steaming politely (in spirit).
  const cup = new THREE.Group()
  cup.position.copy(w3(k.nearRight.x - 0.05, k.nearRight.y - 0.05, RAIL_TOP))
  cup.scale.setScalar(1.35)
  put(cup, new THREE.CylinderGeometry(0.46, 0.4, 0.05, 24), paint(C.cream, 0.4), new THREE.Vector3(0, 0.03, 0))
  put(cup, lathe([
    [0, 0.05],
    [0.22, 0.05],
    [0.27, 0.36],
    [0.25, 0.36],
    [0.2, 0.1],
    [0, 0.1],
  ], 24), paint(C.cream, 0.35))
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), paint(0x3a2216, 0.2))
  coffee.rotation.x = -Math.PI / 2
  coffee.position.y = 0.32
  cup.add(coffee)
  put(cup, new THREE.TorusGeometry(0.1, 0.03, 8, 16), paint(C.cream, 0.35), new THREE.Vector3(0.28, 0.22, 0))
  g.add(cup)
}

export const diner: Theme = {
  id: 'diner',
  place: 'Diner',
  ui: {
    bg: '#a6d9c8',
    backdrop:
      'repeating-linear-gradient(90deg, rgba(255,255,255,0.13) 0 2px, transparent 2px 22px), radial-gradient(120% 90% at 50% 40%, #b7e3d4 0%, #a6d9c8 55%, #8fcbb8 100%)',
    ink: '#24212c',
    ink2: '#3f3a48',
    ink3: '#5c6a66',
    accent: '#c03a2f',
    paper: '#fff8ec',
    chrome: '#A6D9C8',
  },
  look: {
    toneMapping: 'neutral',
    exposure: 1.0,
    hemi: [0xfffaf0, 0x5f7f78, 0.95],
    key: [0xfff3e2, 2.0],
    env: 0.7,
    shadow: [0x1f4a40, 0.3],
    aim: 0xd8363c,
    ghost: 0x24212c,
    ripple: 0xd8363c,
    depth: DEPTH,
    margin: MARGIN,
    headroom: HEADROOM,
  },
  plan: { floor: '#e6e3d2', rail: '#d8363c', block: '#eaf4ee', post: '#d8363c', bar: '#cdd5d8', ring: '#d8363c', hole: '#221d24' },
  build,
  sound: { voices: { rail: 'vinyl', block: 'formica', post: 'cushion', kicker: 'cushion', bar: 'chrome' }, fall: 'linen', bell: 'service' },
  lines: {
    first: ['Table for one. Pull back, let go.'],
    hello: ['Table for one?', 'Coffee’s fresh.', 'Sit anywhere.'],
    fall: ['Sent back to the kitchen.'],
    patience: ['Refills are free.', 'Take your time. We’re open twenty-five hours.', 'The pie’s not going anywhere.'],
    wild: ['Went round the whole counter, that one.', 'Visited every booth.'],
  },
}
