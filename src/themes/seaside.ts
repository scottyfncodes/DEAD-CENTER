import * as THREE from 'three'
import type { LevelDef } from '../levels/types'
import { canvasTexture, lathe, paint, put, rng, roundedBox, signTexture, strataTexture, w3 } from '../render/kit'
import { feltTexture } from '../render/textures'
import { barCylinder, barPosts, corners, DEPTH, diorama, HEADROOM, MARGIN, RAIL_TOP } from './diorama'
import type { Theme } from './types'

/**
 * Seaside: a slice of boardwalk over the water. Sun-bleached planks, white
 * railings, pilings wrapped in rope, and a gap in the rail that goes straight
 * into the sea. A gull keeps an eye on things.
 */

const C = {
  plank: '#dcc39a',
  rail: 0xf6f1e4,
  coral: 0xe8553e,
  cream: 0xfbf6ea,
  piling: 0x8d6c4f,
  pilingTop: 0xc4a37c,
  rope: 0xd8b47c,
}

function planks() {
  return canvasTexture('seaside:planks', 512, 1024, (g, w, h) => {
    // 8 plan units across, 16 along: planks 0.8 units wide running away from the player, long, with rare butt joints.
    const n = 10
    const u = w / n
    const r = rng(41)
    for (let i = 0; i < n; i++) {
      // Two joints per column; the first and last lengths are one plank across the wrap, so the tile has no seam.
      const j1 = (0.08 + r() * 0.4) * h
      const joints = [0, j1, j1 + (0.3 + r() * 0.25) * h, h]
      const wrapTone = [0.86 + r() * 0.2, r() * 14]
      for (let k = 0; k < 3; k++) {
        const y0 = joints[k]
        const y1 = joints[k + 1]
        // Sun-bleached: each length its own tone, from pale driftwood to honey.
        const [tone, warm] = k === 1 ? [0.86 + r() * 0.2, r() * 14] : wrapTone
        g.fillStyle = `rgb(${Math.round(226 * tone)},${Math.round((200 - warm * 0.4) * tone)},${Math.round((158 - warm) * tone)})`
        g.fillRect(i * u, y0, u, y1 - y0)
        // Grain: long soft streaks along the plank.
        for (let s = 0; s < 7; s++) {
          const x = i * u + 5 + r() * (u - 10)
          g.strokeStyle = `rgba(120,86,50,${0.06 + r() * 0.08})`
          g.lineWidth = 1 + r() * 2
          g.beginPath()
          g.moveTo(x, y0)
          g.bezierCurveTo(x + (r() - 0.5) * 8, y0 + (y1 - y0) * 0.3, x + (r() - 0.5) * 8, y0 + (y1 - y0) * 0.7, x + (r() - 0.5) * 5, y1)
          g.stroke()
        }
        // A knot now and then.
        if (k !== 2 && r() < 0.35) {
          const kx = i * u + u * (0.3 + r() * 0.4)
          const ky = y0 + (y1 - y0) * (0.2 + r() * 0.6)
          g.fillStyle = 'rgba(110,76,44,0.32)'
          g.beginPath()
          g.ellipse(kx, ky, 3.5, 7, 0, 0, Math.PI * 2)
          g.fill()
        }
        // Butt joint with two nails either side.
        if (k < 2) {
          g.fillStyle = 'rgba(70,48,28,0.6)'
          g.fillRect(i * u, y1 - 2, u, 4)
          g.fillStyle = 'rgba(60,45,32,0.55)'
          for (const ny of [y1 - 9, y1 + 9]) {
            g.beginPath()
            g.arc(i * u + u * 0.3, ny, 2.4, 0, Math.PI * 2)
            g.arc(i * u + u * 0.7, ny, 2.4, 0, Math.PI * 2)
            g.fill()
          }
        }
      }
      // The gap between planks: dark, with a lit edge.
      g.fillStyle = 'rgba(62,42,24,0.78)'
      g.fillRect(i * u - 2.5, 0, 5, h)
      g.fillStyle = 'rgba(255,245,225,0.35)'
      g.fillRect(i * u + 2.5, 0, 1.5, h)
    }
  })
}

function build(level: LevelDef, g: THREE.Group) {
  const plankTex = planks()
  plankTex.repeat.set(1, 0.5)
  const top = paint(0xffffff, 0.78, { map: plankTex })
  const strata = paint(0xffffff, 0.85, {
    map: strataTexture('seaside:strata', [
      ['#c9a77c', 9],
      ['#8b6a4c', 3],
      ['#5cc0c4', 22],
      ['#43a7b4', 26],
      ['#e7d2a3', 22],
      ['#d9bf8c', 18],
    ]),
  })
  const rail = paint(C.rail, 0.66)
  const coral = paint(C.coral, 0.55)
  const rim = paint(C.cream, 0.45, { emissive: new THREE.Color(0xfff2d6), emissiveIntensity: 0 })
  diorama(level, g, {
    top,
    topScale: 8,
    strata,
    rail,
    pocket: { rings: [[C.coral, 0.16], [C.cream, 0.13], [C.coral, 0.07]], rim, cup: 0x123447, cupFloor: 0x0f2c3c },
    // Baize panels are drifted sand on the planks; slopes keep their chevrons in this place's light.
    felt: paint(0xffffff, 0.95, { map: feltTexture(256, [224, 199, 150]) }),
    slopeTint: 0xd6eef0,
    plate: { bg: '#fbf6ea', ink: '#1d3b52', border: '#e8553e' },
  })

  // Rail caps: little coral knobs where the railing posts would be.
  const cap = lathe([
    [0, 0],
    [0.2, 0],
    [0.22, 0.1],
    [0.15, 0.22],
    [0, 0.26],
  ])
  for (const p of railKnobs(level)) put(g, cap, coral, w3(p.x, p.y, RAIL_TOP - 0.02))

  // Pilings: weathered posts, rope wrapped, end grain on top.
  const wood = paint(C.piling, 0.88)
  const grain = paint(C.pilingTop, 0.8)
  const ropeMat = paint(C.rope, 0.9, { map: ropeTexture() })
  for (const p of level.posts ?? []) {
    const H = 1.35
    put(g, new THREE.CylinderGeometry(p.r, p.r * 1.02, H, 28), wood, w3(p.x, p.y, H / 2))
    const end = new THREE.Mesh(new THREE.CircleGeometry(p.r * 0.86, 28), grain)
    end.rotation.x = -Math.PI / 2
    end.position.copy(w3(p.x, p.y, H + 0.002))
    g.add(end)
    for (const band of [0.62, 0.8]) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(p.r + 0.02, 0.07, 10, 36), ropeMat)
      t.rotation.x = Math.PI / 2
      t.position.copy(w3(p.x, p.y, band))
      t.castShadow = true
      g.add(t)
    }
  }
  // Ropes between them: taut, slightly bouncy.
  for (const s of level.bars ?? []) {
    g.add(barCylinder(s, 0.71, ropeMat))
    barPosts(g, s, 0.71, wood)
  }
  // Beach huts, if a seaside board ever needs a block.
  const hut = paint(0xffffff, 0.6, { map: stripes() })
  for (const b of level.blocks ?? []) {
    const m = put(g, roundedBox(b.w, 1.05, b.h, 0.14), hut, w3(b.x, b.y, 0.5))
    m.rotation.y = ((b.rot ?? 0) * Math.PI) / 180
  }

  dress(level, g, { coral, rail, wood, ropeMat })
  return { glow: [rim] }
}

function railKnobs(level: LevelDef) {
  const { w, h } = level.size
  const out: Array<{ x: number; y: number }> = []
  const gaps = level.openings ?? []
  const open = (side: string, t: number) => gaps.some((o) => o.side === side && t > o.from - 0.4 && t < o.to + 0.4)
  for (let y = 2.5; y < h - 1; y += 3) {
    if (!open('left', y)) out.push({ x: -0.45, y })
    if (!open('right', y)) out.push({ x: w + 0.45, y })
  }
  for (const c of Object.values(corners(level))) out.push(c)
  return out
}

function ropeTexture() {
  return canvasTexture('seaside:rope', 64, 64, (g, w, h) => {
    g.fillStyle = '#d8b47c'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(120,85,45,0.45)'
    g.lineWidth = 5
    for (let i = -2; i < 4; i++) {
      g.beginPath()
      g.moveTo(i * 22, 0)
      g.lineTo(i * 22 + 32, h)
      g.stroke()
    }
  })
}

function stripes() {
  return canvasTexture('seaside:stripes', 128, 128, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#fbf6ea' : '#e8553e'
      g.fillRect((i * w) / 8, 0, w / 8, h)
    }
  })
}

/** Set dressing: everything here sits outside the playing surface and never collides. */
function dress(level: LevelDef, g: THREE.Group, m: { coral: THREE.Material; rail: THREE.Material; wood: THREE.Material; ropeMat: THREE.Material }) {
  const k = corners(level)
  // A sign on the far-left corner, tilted back to face the room.
  const sign = new THREE.Group()
  sign.position.copy(w3(k.farLeft.x + 0.4, k.farLeft.y + 0.25, RAIL_TOP))
  for (const x of [0.2, 3.0]) put(sign, new THREE.CylinderGeometry(0.08, 0.08, 1.9, 10), m.wood, new THREE.Vector3(x, 0.95, 0))
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 1.6),
    new THREE.MeshStandardMaterial({
      roughness: 0.6,
      map: signTexture('seaside:sign', ['NO LIFEGUARD', 'ON DUTY'], { bg: '#fbf6ea', ink: '#c23b28', border: '#c23b28', font: '900 {size}px "Big Shoulders Display", Impact, sans-serif' }),
    }),
  )
  face.position.set(1.6, 1.65, 0.09)
  face.rotation.x = -0.42
  face.castShadow = true
  sign.add(face)
  g.add(sign)

  // A striped umbrella on the far-right corner.
  const umb = new THREE.Group()
  umb.position.copy(w3(k.farRight.x - 0.1, k.farRight.y + 0.1, RAIL_TOP))
  put(umb, new THREE.CylinderGeometry(0.045, 0.045, 2.1, 8), m.rail, new THREE.Vector3(0, 1.05, 0))
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.5, 12, 1, true), paint(0xffffff, 0.6, { map: stripes(), side: THREE.DoubleSide }))
  canopy.position.y = 2.0
  canopy.rotation.z = 0.12
  canopy.castShadow = true
  umb.add(canopy)
  g.add(umb)

  // A gull on the first piling, watching. Deadpan by nature. (It sits inside the piling's footprint.)
  const perch = (level.posts ?? [])[0]
  if (perch) g.add(gull(w3(perch.x, perch.y, 1.35), 1.45))

  // A bucket on the near-right corner (the cat has the left), low enough never to hide the board.
  const bucket = new THREE.Group()
  bucket.position.copy(w3(k.nearRight.x - 0.05, k.nearRight.y - 0.05, RAIL_TOP))
  put(bucket, new THREE.CylinderGeometry(0.34, 0.26, 0.48, 20), m.coral, new THREE.Vector3(0, 0.24, 0))
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 20, Math.PI), paint(0xd9dde0, 0.3))
  handle.position.y = 0.46
  handle.rotation.y = 0.6
  bucket.add(handle)
  g.add(bucket)
}

function gull(at: THREE.Vector3, scale = 1) {
  const b = new THREE.Group()
  b.position.copy(at)
  b.scale.setScalar(scale)
  const white = paint(0xffffff, 0.7)
  const grey = paint(0x8a979f, 0.7)
  const yellow = paint(0xf1b730, 0.5)
  const body = put(b, new THREE.SphereGeometry(0.3, 18, 12), white, new THREE.Vector3(0, 0.42, 0))
  body.scale.set(0.85, 0.8, 1.35)
  const head = put(b, new THREE.SphereGeometry(0.17, 16, 12), white, new THREE.Vector3(0, 0.72, 0.28))
  head.scale.set(1, 1, 1.05)
  const beak = put(b, new THREE.ConeGeometry(0.05, 0.2, 8), yellow, new THREE.Vector3(0, 0.7, 0.5))
  beak.rotation.x = Math.PI / 2
  for (const sx of [-1, 1]) {
    const wing = put(b, new THREE.SphereGeometry(0.22, 12, 8), grey, new THREE.Vector3(sx * 0.2, 0.47, -0.08))
    wing.scale.set(0.35, 0.7, 1.4)
    const leg = put(b, new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), yellow, new THREE.Vector3(sx * 0.08, 0.11, 0))
    leg.castShadow = true
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), paint(0x111111, 0.3))
    eye.position.set(sx * 0.1, 0.76, 0.38)
    b.add(eye)
  }
  // Tail.
  const tail = put(b, new THREE.ConeGeometry(0.14, 0.3, 4), grey, new THREE.Vector3(0, 0.44, -0.45))
  tail.rotation.x = -Math.PI / 2 - 0.3
  // Faces the player, slightly turned: judging, politely.
  b.rotation.y = -0.35
  return b
}

export const seaside: Theme = {
  id: 'seaside',
  place: 'Seaside',
  ui: {
    bg: '#69c3c6',
    backdrop:
      "url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2796%27 height=%2756%27%3E%3Cg fill=%27none%27 stroke=%27%23ffffff%27 stroke-opacity=%270.32%27 stroke-width=%272%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M8 18q6-6 12 0t12 0%27/%3E%3Cpath d=%27M56 44q6-6 12 0t12 0%27/%3E%3C/g%3E%3C/svg%3E'), radial-gradient(120% 80% at 50% 40%, #7fd0d0 0%, #69c3c6 55%, #4fb0b9 100%)",
    ink: '#143349',
    ink2: '#183f55',
    ink3: '#3f6e82',
    accent: '#c9412c',
    paper: '#fbf6ea',
    chrome: '#69C3C6',
  },
  look: {
    toneMapping: 'neutral',
    exposure: 1.02,
    hemi: [0xf2fbff, 0x6b8f8c, 0.95],
    key: [0xfff4e0, 2.0],
    env: 0.55,
    shadow: [0x0d4a5a, 0.22],
    aim: 0xe8553e,
    ghost: 0x143349,
    ripple: 0xe8553e,
    depth: DEPTH,
    margin: MARGIN,
    headroom: HEADROOM,
  },
  plan: { floor: '#dcc39a', rail: '#f6f1e4', block: '#e8553e', post: '#8d6c4f', bar: '#d8b47c', ring: '#e8553e', hole: '#123447' },
  build,
  sound: { voices: { rail: 'plank', block: 'plank', post: 'piling', kicker: 'rubber', bar: 'rope' }, fall: 'splash', bell: 'buoy' },
  lines: {
    first: ['Sea air. Pull back, let go.'],
    hello: ['Sea air.', 'Tide’s out. Mind the gaps.', 'Lovely day for it.'],
    fall: ['Lost at sea.', 'The gull saw that.', 'Somebody fetch a net.', 'Gone to sea.'],
    patience: ['The tide’s in no hurry either.', 'The gull has noticed.', 'Lovely evening for it.'],
    wild: ['Took the scenic route along the front.', 'It saw the whole pier, that one.'],
  },
}
