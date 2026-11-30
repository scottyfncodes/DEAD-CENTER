import * as THREE from 'three'
import type { LevelDef } from '../levels/types'
import { BAR_R, POCKET_R } from '../physics/constants'
import { canvasTexture, lathe, paint, put, rng, roundedBox, strataTexture, w3 } from '../render/kit'
import { feltTexture } from '../render/textures'
import { barCylinder, barPosts, corners, DEPTH, diorama, HEADROOM, MARGIN, RAIL_TOP } from './diorama'
import { buildClockwork, type ClockworkStyle } from './clockwork'
import type { Theme } from './types'

/**
 * The Clocktower (formerly Bent Brass): the inside of an antique clock, laid flat and lit by the
 * daylight through its dial. Cream enamel engine-turned like a watch dial; dark walnut rails capped in
 * brass; walls are polished brass bridges held down with blued screws; posts are jewelled pivots;
 * the curved rails are bright brass; the pocket is the dial's centre, inside a chapter ring. An
 * escapement wheel and a pendulum, where a board has them. European clockmaking, not steampunk:
 * nothing is decorative that a clockmaker would not have made.
 */

const OXBLOOD = '#7c2128'

/** Cream enamel, engine-turned: a fine guilloché of overlapping waves, very quiet. */
function enamel() {
  return canvasTexture('clocktower:enamel', 512, 512, (g, w, h) => {
    g.fillStyle = '#f3ead6'
    g.fillRect(0, 0, w, h)
    g.lineWidth = 1.2
    for (let i = 0; i < 64; i++) {
      const y0 = (i / 64) * h
      g.strokeStyle = i % 2 ? 'rgba(150,120,80,0.07)' : 'rgba(255,255,255,0.35)'
      g.beginPath()
      for (let x = 0; x <= w; x += 4) {
        const y = y0 + Math.sin((x / w) * Math.PI * 8) * 3.2
        if (x === 0) g.moveTo(x, y)
        else g.lineTo(x, y)
      }
      g.stroke()
    }
    const r = rng(41)
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(120,90,50,0.035)' : 'rgba(255,255,255,0.08)'
      g.fillRect(r() * w, r() * h, 1.4, 1.4)
    }
  })
}

/** An inclined enamel plate: a slightly warmer cream, framed by a fine line, engraved with downhill chevrons. */
function engraved(w: number, h: number, dir: number) {
  const px = 64
  return canvasTexture(
    `clocktower:ramp:${w}x${h}@${dir}`,
    Math.round(w * px),
    Math.round(h * px),
    (g, W, H) => {
      g.fillStyle = '#ecdcba'
      g.fillRect(0, 0, W, H)
      g.strokeStyle = 'rgba(74,46,31,0.55)'
      g.lineWidth = 3
      g.strokeRect(6, 6, W - 12, H - 12)
      // Canvas y runs down the texture; board y runs up it.
      const a = (dir * Math.PI) / 180
      const ux = Math.cos(a)
      const uy = -Math.sin(a)
      g.strokeStyle = 'rgba(74,46,31,0.6)'
      g.lineWidth = 3.5
      g.lineCap = 'round'
      const step = px * 1.6
      const k = px * 0.32
      for (let y = step / 2; y < H; y += step) {
        for (let x = step / 2; x < W; x += step) {
          g.beginPath()
          g.moveTo(x - ux * k - uy * k, y - uy * k + ux * k)
          g.lineTo(x + ux * k * 0.6, y + uy * k * 0.6)
          g.lineTo(x - ux * k + uy * k, y - uy * k - ux * k)
          g.stroke()
        }
      }
    },
    { repeat: false },
  )
}

/** A clock face for the carriage clock: the chapter ring on cream. */
function face() {
  return canvasTexture(
    'clocktower:face',
    512,
    512,
    (g, w, h) => {
      g.fillStyle = '#f3ead6'
      g.fillRect(0, 0, w, h)
      g.drawImage(chapterRing().image as CanvasImageSource, 0, 0, w, h)
      g.strokeStyle = '#2b1d14'
      g.lineWidth = 10
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(w / 2, h / 2)
      g.lineTo(w / 2, h * 0.2)
      g.moveTo(w / 2, h / 2)
      g.lineTo(w * 0.7, h * 0.58)
      g.stroke()
    },
    { repeat: false },
  )
}

/** Brass with perlage: the overlapping circular graining on a watch bridge. */
function perlage() {
  return canvasTexture('clocktower:perlage', 256, 256, (g, w, h) => {
    g.fillStyle = '#c9a24a'
    g.fillRect(0, 0, w, h)
    const step = 22
    for (let y = -step; y < h + step; y += step * 0.8) {
      for (let x = -step; x < w + step; x += step * 0.8) {
        const grad = g.createRadialGradient(x, y, 1, x, y, step * 0.62)
        grad.addColorStop(0, 'rgba(255,240,190,0.28)')
        grad.addColorStop(0.6, 'rgba(255,230,160,0.06)')
        grad.addColorStop(1, 'rgba(110,80,20,0.18)')
        g.fillStyle = grad
        g.beginPath()
        g.arc(x, y, step * 0.62, 0, Math.PI * 2)
        g.fill()
      }
    }
  })
}

/** The chapter ring round the pocket: minute track, hour batons and Roman numerals. */
function chapterRing() {
  return canvasTexture(
    'clocktower:chapter',
    1024,
    1024,
    (g, w, h) => {
      g.clearRect(0, 0, w, h)
      const cx = w / 2
      const cy = h / 2
      const R = w / 2
      const inner = R * (POCKET_R + 0.12) / (POCKET_R + 0.95)
      // The minute track: two fine circles and a tick for each minute.
      g.strokeStyle = '#3a2a1e'
      g.lineWidth = 3
      for (const rr of [R * 0.97, R * 0.88]) {
        g.beginPath()
        g.arc(cx, cy, rr, 0, Math.PI * 2)
        g.stroke()
      }
      for (let m = 0; m < 60; m++) {
        const a = (m / 60) * Math.PI * 2
        const r0 = m % 5 ? R * 0.9 : R * 0.86
        g.lineWidth = m % 5 ? 2 : 5
        g.beginPath()
        g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
        g.lineTo(cx + Math.cos(a) * R * 0.97, cy + Math.sin(a) * R * 0.97)
        g.stroke()
      }
      // Roman numerals, upright toward the player (XII at the far side of the board).
      const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
      g.fillStyle = '#2b1d14'
      g.font = `600 ${Math.round(R * 0.13)}px "Cormorant Garamond", "Times New Roman", serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      numerals.forEach((n, i) => {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2
        const rr = (R * 0.86 + inner) / 2
        g.save()
        g.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
        g.rotate(a + Math.PI / 2)
        g.fillText(n, 0, 0)
        g.restore()
      })
      // An oxblood inner line, where the dial meets the cup.
      g.strokeStyle = OXBLOOD
      g.lineWidth = 6
      g.beginPath()
      g.arc(cx, cy, inner + 6, 0, Math.PI * 2)
      g.stroke()
    },
    { repeat: false },
  )
}

export function clockworkStyle(): ClockworkStyle {
  return {
    brass: new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 0.92, roughness: 0.26, envMapIntensity: 1.1 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x2b3f86, metalness: 0.75, roughness: 0.3, envMapIntensity: 1.0 }),
    walnut: paint(0x4a2e1f, 0.55),
    jewel: new THREE.MeshPhysicalMaterial({ color: 0xb0152a, roughness: 0.08, metalness: 0, clearcoat: 1, transmission: 0, envMapIntensity: 1.4, emissive: new THREE.Color(0x3a0008), emissiveIntensity: 0.4 }),
    enamel: paint(0x7c2128, 0.3),
  }
}

function build(level: LevelDef, g: THREE.Group) {
  const style = clockworkStyle()
  const walnut = paint(0x4a2e1f, 0.5)
  const rim = paint(0x7c2128, 0.35, { emissive: new THREE.Color(0xffe3a8), emissiveIntensity: 0 })
  const rails = diorama(level, g, {
    top: paint(0xffffff, 0.55, { map: enamel(), envMapIntensity: 0.5 }),
    topScale: 6,
    strata: paint(0xffffff, 0.7, {
      map: strataTexture('clocktower:case', [
        ['#d9b45a', 2],
        ['#4a2e1f', 14],
        ['#3b2418', 3],
        ['#55331f', 16],
        ['#d9b45a', 1],
        ['#3b2418', 12],
      ]),
    }),
    rail: walnut,
    pocket: { rings: [[0xf3ead6, 0.06]], rim, cup: 0x1b120c, cupFloor: 0x120c08 },
    // Baize panels are green dial felt; slopes keep their chevrons on the cream.
    felt: paint(0xffffff, 0.95, { map: feltTexture(256, [60, 86, 70]) }),
    slopeTint: 0xf6e9cc,
    // A ramp is an inclined enamel plate, engraved with fine arrows pointing downhill.
    slope: (sl) => paint(0xffffff, 0.5, { map: engraved(sl.w, sl.h, sl.dir), envMapIntensity: 0.5 }),
    plate: { bg: '#f3ead6', ink: '#2b1d14', border: OXBLOOD },
  })
  // A fine brass inlay along the top of every rail: the case's stringing.
  for (const r of rails) {
    const along = r.hx > r.hy
    const cap = new THREE.BoxGeometry(along ? r.hx * 2 - 0.3 : 0.09, 0.03, along ? 0.09 : r.hy * 2 - 0.3)
    cap.translate(r.cx, RAIL_TOP + 0.005, -r.cy)
    put(g, cap, style.brass, undefined, false)
  }

  // The chapter ring round the pocket.
  const ringR = POCKET_R + 0.95
  const ring = new THREE.Mesh(new THREE.RingGeometry(POCKET_R + 0.1, ringR, 96), new THREE.MeshStandardMaterial({ map: chapterRing(), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3 }))
  ring.rotation.x = -Math.PI / 2
  ring.position.copy(w3(level.pocket.x, level.pocket.y, 0.005))
  ring.receiveShadow = true
  // RingGeometry's UVs run 0..1 over its outer square: the drawn dial fills exactly that.
  g.add(ring)

  // Walls: polished brass bridges with perlage, bevelled, held down with blued screws.
  const bridge = new THREE.MeshStandardMaterial({ map: perlage(), metalness: 0.85, roughness: 0.32, envMapIntensity: 1.0 })
  for (const b of level.blocks ?? []) {
    const H = 0.7
    const m = put(g, roundedBox(b.w, H, b.h, 0.1, 3), bridge, w3(b.x, b.y, H / 2))
    m.rotation.y = ((b.rot ?? 0) * Math.PI) / 180
    const along = Math.max(b.w, b.h)
    const n = Math.max(2, Math.round(along / 4))
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n - 0.5
      const local = new THREE.Vector3(b.w >= b.h ? k * b.w : 0, H + 0.02, b.w >= b.h ? 0 : -k * b.h)
      local.applyAxisAngle(new THREE.Vector3(0, 1, 0), m.rotation.y)
      const screw = put(g, new THREE.CylinderGeometry(0.14, 0.14, 0.05, 16), style.steel, w3(b.x, b.y, 0).add(local), false)
      screw.rotation.y = i
    }
  }

  // Posts: jewelled pivots, a brass bushing the collider's width with a ruby set in the top.
  for (const p of level.posts ?? []) {
    const r = p.r
    put(
      g,
      lathe(
        [
          [0, 0],
          [r, 0],
          [r, 0.7],
          [r * 0.92, 0.8],
          [r * 0.5, 0.84],
          [0, 0.84],
        ],
        32,
      ),
      style.brass,
      w3(p.x, p.y, 0),
    )
    put(g, new THREE.SphereGeometry(r * 0.32, 16, 10), style.jewel, w3(p.x, p.y, 0.86), false)
  }

  for (const s of level.bars ?? []) {
    g.add(barCylinder(s, 0.55, style.brass))
    barPosts(g, s, 0.55, walnut)
  }

  // Curved rails: bright brass, the collider's section, a turned post at each end.
  for (const a of level.arcs ?? []) {
    const a0 = (a.from * Math.PI) / 180
    let span = ((a.to - a.from) * Math.PI) / 180
    while (span <= 0) span += Math.PI * 2
    const shape = new THREE.Shape()
    shape.absarc(a.x, a.y, a.r + BAR_R, a0, a0 + span, false)
    shape.absarc(a.x, a.y, a.r - BAR_R, a0 + span, a0, true)
    shape.closePath()
    const H = 0.7
    const geo = new THREE.ExtrudeGeometry(shape, { depth: H - 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: Math.max(24, Math.round(span * 24)) })
    geo.rotateX(-Math.PI / 2)
    geo.translate(0, 0.04, 0)
    const m = new THREE.Mesh(geo, style.brass)
    m.castShadow = m.receiveShadow = true
    g.add(m)
    for (const e of [a0, a0 + span]) {
      const x = a.x + Math.cos(e) * a.r
      const y = a.y + Math.sin(e) * a.r
      put(g, new THREE.CylinderGeometry(BAR_R * 1.25, BAR_R * 1.4, H + 0.2, 16), walnut, w3(x, y, (H + 0.2) / 2))
      put(g, new THREE.SphereGeometry(BAR_R * 1.35, 14, 10), style.brass, w3(x, y, H + 0.2))
    }
  }

  const machine = buildClockwork(level, g, style)
  dress(level, g, style)
  return { glow: [rim], machine }
}

function dress(level: LevelDef, g: THREE.Group, s: ClockworkStyle) {
  const k = corners(level)
  // A brass carriage clock on the far right corner.
  const clock = new THREE.Group()
  clock.position.copy(w3(k.farRight.x - 0.4, k.farRight.y + 0.05, RAIL_TOP))
  clock.rotation.y = -0.35
  put(clock, roundedBox(1.1, 1.4, 0.8, 0.06, 2), s.brass, new THREE.Vector3(0, 0.7, 0))
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.38, 32), new THREE.MeshStandardMaterial({ map: face(), roughness: 0.5 }))
  dial.position.set(0, 0.78, 0.41)
  clock.add(dial)
  put(clock, new THREE.TorusGeometry(0.32, 0.04, 8, 24), s.brass, new THREE.Vector3(0, 1.58, 0)).rotation.x = 0
  g.add(clock)

  // A loupe and a spare wheel left on the far left corner.
  const loupe = new THREE.Group()
  loupe.position.copy(w3(k.farLeft.x + 0.3, k.farLeft.y, RAIL_TOP))
  put(loupe, lathe([[0, 0], [0.32, 0], [0.34, 0.1], [0.24, 0.45], [0, 0.45]], 24), s.walnut, new THREE.Vector3(0, 0, 0))
  put(loupe, new THREE.TorusGeometry(0.3, 0.04, 8, 24).rotateX(Math.PI / 2), s.brass, new THREE.Vector3(0, 0.05, 0))
  g.add(loupe)
  const spare = new THREE.Group()
  spare.position.copy(w3(k.nearRight.x - 0.1, k.nearRight.y + 0.2, RAIL_TOP + 0.03))
  spare.rotation.y = 0.4
  put(spare, new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), s.brass)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    put(spare, new THREE.BoxGeometry(0.1, 0.05, 0.1), s.brass, new THREE.Vector3(Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46), false)
  }
  put(spare, new THREE.SphereGeometry(0.06, 10, 8), s.jewel, new THREE.Vector3(0, 0.04, 0), false)
  g.add(spare)
}

export const clocktower: Theme = {
  id: 'clocktower',
  place: 'Clocktower',
  ui: {
    bg: '#ece1c8',
    backdrop: 'radial-gradient(ellipse 80% 60% at 72% 0%, rgba(255,250,236,0.9) 0, rgba(255,250,236,0) 70%), linear-gradient(180deg, #f2e8d2 0%, #ece1c8 55%, #dfcfae 100%)',
    ink: '#2b1d14',
    ink2: '#4a3626',
    ink3: '#6d5640',
    accent: OXBLOOD,
    paper: '#fbf6ea',
    chrome: '#F2E8D2',
  },
  look: {
    toneMapping: 'neutral',
    exposure: 1.0,
    hemi: [0xfff4e0, 0x6b5238, 0.9],
    key: [0xfff0d6, 2.3],
    env: 0.6,
    shadow: [0x3a2414, 0.32],
    aim: 0x2b1d14,
    ghost: 0x2b1d14,
    ripple: 0x7c2128,
    depth: DEPTH,
    margin: MARGIN,
    // Room for the pendulum's bracket behind a board that has one.
    headroom: HEADROOM + 2.6,
  },
  plan: { floor: '#efe5cf', rail: '#4a2e1f', block: '#c9a24a', post: '#c9a24a', bar: '#c9a24a', ring: '#7c2128', hole: '#1b120c', felt: '#3c5646', slope: '#e6d4ad', chevron: '#8a6a4a' },
  build,
  sound: { voices: { rail: 'wood', block: 'bridge', post: 'jewel', kicker: 'rubber', bar: 'brass' }, fall: 'linen', bell: 'clock', ride: true },
  lines: {
    first: ['Mind the works. Pull back, let go.'],
    hello: ['Wound and ready.', 'Tick. Tock. Your turn.', 'Everything in its place.'],
    fall: ['Out of the case.', 'Lost in the works.', 'That one’s gone behind the dial.'],
    bonk: ['Gently. It’s a movement.', 'Careful with the escapement.'],
    patience: ['Take your time. It keeps it very well.', 'No hurry. It’ll strike when it strikes.'],
    wild: ['Saw every wheel in the train.', 'Went the long way round the dial.'],
    shy: ['It wants a firmer hand.'],
    deadCenter: ['Dead center. To the second.', 'Right on the hour.'],
  },
}
