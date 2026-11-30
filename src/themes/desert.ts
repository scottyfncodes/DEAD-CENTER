import * as THREE from 'three'
import type { LevelDef } from '../levels/types'
import { boxUV, canvasTexture, lathe, paint, put, rng, roundedBox, signTexture, strataTexture, w3 } from '../render/kit'
import { feltTexture } from '../render/textures'
import { barCylinder, barPosts, corners, DEPTH, diorama, HEADROOM, MARGIN, RAIL_TOP } from './diorama'
import type { Theme } from './types'

/**
 * Desert: a cut of canyon country at golden hour. Rippled sand, banded
 * mesas, saguaros that are, for reasons of their own, quite bouncy. Next
 * services are some distance away.
 */

const STRATA: Array<[string, number]> = [
  ['#eebd85', 6],
  ['#d98757', 14],
  ['#e7a670', 9],
  ['#c66844', 16],
  ['#e09a64', 10],
  ['#b5573a', 18],
  ['#d68052', 14],
]

function sand() {
  return canvasTexture('desert:sand', 512, 512, (g, w, h) => {
    g.fillStyle = '#efc48d'
    g.fillRect(0, 0, w, h)
    const r = rng(7)
    // Wind ripples: long, wavy, low-contrast lines across the board.
    for (let i = 0; i < 34; i++) {
      const y = (i / 34) * h
      const ph = r() * 6
      for (const [dy, col] of [
        [0, 'rgba(178,110,58,0.16)'],
        [3, 'rgba(255,240,210,0.28)'],
      ] as const) {
        g.strokeStyle = col
        g.lineWidth = 2.2
        g.beginPath()
        for (let x = 0; x <= w; x += 8) {
          const yy = y + dy + Math.sin((x / w) * Math.PI * 2 * 2 + ph) * 5 + Math.sin((x / w) * Math.PI * 2 * 5 + ph * 2) * 1.6
          if (x === 0) g.moveTo(x, yy)
          else g.lineTo(x, yy)
        }
        g.stroke()
      }
    }
    // Pebbles and grain.
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(140,80,40,0.12)' : 'rgba(255,250,235,0.18)'
      g.fillRect(r() * w, r() * h, 1.5, 1.5)
    }
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(150,90,55,${0.25 + r() * 0.2})`
      g.beginPath()
      g.ellipse(r() * w, r() * h, 2 + r() * 3, 1.5 + r() * 2, r() * 3, 0, Math.PI * 2)
      g.fill()
    }
  })
}

/** Ribs for the barrel cactus: dark and light stripes, one pair per face. */
function ribs() {
  return canvasTexture('desert:ribs', 256, 64, (g, w, h) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#5f8f45' : '#77a85a'
      g.fillRect((i * w) / 16, 0, w / 16, h)
    }
  })
}

function build(level: LevelDef, g: THREE.Group) {
  const strataTex = strataTexture('desert:strata', STRATA, 0.016, 0.06)
  const strata = paint(0xffffff, 0.9, { map: strataTex })
  const rail = paint(0xcf7a4f, 0.86)
  const rim = paint(0x8a3f27, 0.5, { emissive: new THREE.Color(0xffd29a), emissiveIntensity: 0 })
  diorama(level, g, {
    top: paint(0xffffff, 0.92, { map: sand() }),
    topScale: 9,
    strata,
    rail,
    pocket: { rings: [[0xfdf1de, 0.16], [0xd0553a, 0.13], [0xfdf1de, 0.08], [0xd0553a, 0.05]], rim, cup: 0x3a1c12, cupFloor: 0x2c140c },
    // Baize panels are a patch of loose scrub sand; slopes keep their chevrons in this place's light.
    felt: paint(0xffffff, 0.95, { map: feltTexture(256, [178, 112, 68]) }),
    slopeTint: 0xffd6a6,
    plate: { bg: '#fdf1de', ink: '#4a2418', border: '#d0553a' },
  })

  // Mesas: banded sandstone with a flat, sun-bleached top.
  const mesaSide = paint(0xffffff, 0.92, { map: strataTex })
  const mesaTop = paint(0xeeb37c, 0.9)
  for (const b of level.blocks ?? []) {
    const H = 1.25
    const geo = roundedBox(b.w, H, b.h, 0.22, 4)
    geo.translate(0, H / 2 - 0.05, 0)
    boxUV(geo, 6, 7, H * 1.9, 0.4)
    const groups = splitTop(geo)
    const m = put(g, groups, [mesaSide, mesaTop], w3(b.x, b.y, 0))
    m.rotation.y = ((b.rot ?? 0) * Math.PI) / 180
  }

  // Barrel cacti: ribbed, exactly their collider's width, with a crown of flowers you see from above.
  const cactus = paint(0xffffff, 0.72, { map: ribs(), flatShading: true })
  const blooms = [paint(0xf38aa0, 0.6), paint(0xf7c64a, 0.6)]
  const spine = paint(0xfff4dc, 0.6)
  for (const p of level.posts ?? []) {
    const c = new THREE.Group()
    c.position.copy(w3(p.x, p.y, 0))
    const r = p.r
    const H = 1.2
    const body = lathe(
      [
        [0, 0],
        [r * 0.9, 0],
        [r, 0.18],
        [r, H * 0.62],
        [r * 0.9, H * 0.86],
        [r * 0.6, H * 0.98],
        [0, H],
      ],
      16,
    )
    put(c, body, cactus)
    // A crown: a ring of small flowers round the top, one in the middle.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + p.x
      put(c, new THREE.SphereGeometry(0.1, 10, 8), blooms[i % 2], new THREE.Vector3(Math.cos(a) * r * 0.42, H * 0.97, Math.sin(a) * r * 0.42))
    }
    put(c, new THREE.SphereGeometry(0.12, 10, 8), blooms[0], new THREE.Vector3(0, H + 0.04, 0))
    // Spines: pale dots down each rib.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      for (const hh of [0.35, 0.6, 0.85]) {
        const rr = hh > 0.7 ? r * 0.93 : r * 1.0
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.025, 5, 4), spine)
        d.position.set(Math.cos(a) * rr, H * hh, Math.sin(a) * rr)
        c.add(d)
      }
    }
    g.add(c)
  }

  // Ranch fence rails, if a desert board ever needs a bar.
  const fence = paint(0x9c7453, 0.9)
  for (const s of level.bars ?? []) {
    g.add(barCylinder(s, 0.6, fence))
    barPosts(g, s, 0.6, fence)
  }

  dress(level, g, rail)
  return { glow: [rim] }
}

/** Give a rounded box two material groups: upward faces (the top) and the rest (the sides). */
function splitTop(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.toNonIndexed()
  g.computeVertexNormals()
  const n = g.getAttribute('normal') as THREE.BufferAttribute
  const tri = n.count / 3
  const tops: number[] = []
  const sides: number[] = []
  for (let t = 0; t < tri; t++) {
    const ny = (n.getY(t * 3) + n.getY(t * 3 + 1) + n.getY(t * 3 + 2)) / 3
    ;(ny > 0.85 ? tops : sides).push(t)
  }
  const order = [...sides, ...tops]
  const out = new THREE.BufferGeometry()
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name) as THREE.BufferAttribute
    const arr = new Float32Array(a.count * a.itemSize)
    order.forEach((t, i) => {
      for (let v = 0; v < 3; v++) for (let k = 0; k < a.itemSize; k++) arr[(i * 3 + v) * a.itemSize + k] = a.array[(t * 3 + v) * a.itemSize + k]
    })
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize))
  }
  out.addGroup(0, sides.length * 3, 0)
  out.addGroup(sides.length * 3, tops.length * 3, 1)
  g.dispose()
  geo.dispose()
  return out
}

function dress(level: LevelDef, g: THREE.Group, rock: THREE.Material) {
  const k = corners(level)
  // The highway sign, far right.
  const sign = new THREE.Group()
  sign.position.copy(w3(k.farRight.x - 1.7, k.farRight.y + 0.15, RAIL_TOP))
  const steel = paint(0x8a8f92, 0.5, { metalness: 0.6 })
  for (const x of [-1.2, 1.2]) put(sign, new THREE.CylinderGeometry(0.06, 0.06, 2.0, 8), steel, new THREE.Vector3(x, 1.0, 0))
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 1.7),
    new THREE.MeshStandardMaterial({
      roughness: 0.5,
      map: signTexture('desert:sign', ['NEXT SERVICES', '40 MI'], { bg: '#2f6b4f', ink: '#f6f3e8', border: '#f6f3e8', font: '700 {size}px "Space Mono", ui-monospace, monospace' }),
    }),
  )
  face.position.set(0, 1.75, 0.07)
  face.rotation.x = -0.42
  face.castShadow = true
  sign.add(face)
  g.add(sign)

  // A small cactus that is merely scenery, and knows it.
  const scenery = paint(0x7aa35c, 0.75, { flatShading: true })
  const sc = new THREE.Group()
  sc.position.copy(w3(k.farLeft.x + 0.2, k.farLeft.y + 0.1, RAIL_TOP))
  sc.scale.setScalar(1.5)
  put(sc, new THREE.CylinderGeometry(0.18, 0.2, 0.9, 10), scenery, new THREE.Vector3(0, 0.45, 0))
  put(sc, new THREE.SphereGeometry(0.18, 10, 6), scenery, new THREE.Vector3(0, 0.9, 0))
  put(sc, new THREE.CylinderGeometry(0.1, 0.1, 0.35, 8), scenery, new THREE.Vector3(0.22, 0.6, 0))
  g.add(sc)

  // Rocks on a near corner (the cat has the other): low, so they never hide the board.
  const r = rng(3)
  for (const c of [k.nearRight, k.farLeft]) {
    for (let i = 0; i < 3; i++) {
      const s = 0.18 + r() * 0.2
      const m = put(g, new THREE.DodecahedronGeometry(s, 0), rock, w3(c.x + (r() - 0.5) * 0.6, c.y + (r() - 0.5) * 0.5, RAIL_TOP + s * 0.6))
      m.rotation.set(r() * 3, r() * 3, r() * 3)
    }
  }

  // A tumbleweed, mid-tumble, near the sign.
  const tw = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.55, 1)), new THREE.LineBasicMaterial({ color: 0x8a5f36 }))
  tw.position.copy(w3(k.farLeft.x + 1.8, k.farLeft.y + 0.2, RAIL_TOP + 0.55))
  tw.rotation.set(0.4, 0.8, 0.2)
  g.add(tw)
}

export const desert: Theme = {
  id: 'desert',
  place: 'Desert',
  ui: {
    bg: '#f2b47e',
    backdrop:
      'radial-gradient(circle at 84% 9%, #fff3d2 0 30px, rgba(255,243,210,0.55) 31px, rgba(255,243,210,0) 70px), linear-gradient(180deg, #f9d9a6 0%, #f4bd86 46%, #ec9f72 100%)',
    ink: '#3b1f18',
    ink2: '#5e3325',
    ink3: '#80503b',
    accent: '#b83c27',
    paper: '#fdf1de',
    chrome: '#F9D9A6',
  },
  look: {
    toneMapping: 'neutral',
    exposure: 1.0,
    hemi: [0xfff2dc, 0x9a5a3a, 0.9],
    key: [0xffe2b8, 2.25],
    env: 0.45,
    shadow: [0x6a2a14, 0.3],
    aim: 0x7a2416,
    ghost: 0x3b1f18,
    ripple: 0xc8452e,
    depth: DEPTH,
    margin: MARGIN,
    headroom: HEADROOM,
  },
  plan: { floor: '#efc48d', rail: '#cf7a4f', block: '#c66844', post: '#6f9a52', bar: '#9c7453', ring: '#d0553a', hole: '#3a1c12' },
  build,
  sound: { voices: { rail: 'adobe', block: 'sandstone', post: 'cactus', kicker: 'rubber', bar: 'plank' }, fall: 'sand', bell: 'chime' },
  lines: {
    first: ['Hot one. Pull back, let go.'],
    hello: ['Hot one.', 'Nobody about. Go on, then.', 'Mind the cacti.'],
    fall: ['Gone. Like a mirage.'],
    patience: ['It’s a dry heat.', 'Plenty of time. Nothing for forty miles.', 'The cactus isn’t going anywhere either.'],
    wild: ['Took the long way round the canyon.', 'Saw the whole county, that one.'],
  },
}
