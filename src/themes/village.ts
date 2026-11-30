import * as THREE from 'three'
import type { LevelDef } from '../levels/types'
import { BAR_R } from '../physics/constants'
import { buildRails } from '../physics/world'
import { boxUV, canvasTexture, lathe, paint, put, rng, roundedBox, signTexture, strataTexture, w3 } from '../render/kit'
import { barCylinder, barPosts, corners, DEPTH, diorama, MARGIN, RAIL_T_HALF, RAIL_TOP } from './diorama'
import type { Theme, ThemeUI } from './types'

/**
 * The Village (the Winter Village): Under Glass as a small village in the hour after sunset.
 * Glass is ice (dark, swept, fast); baize is a snow drift (soft, slow); blocks are dry-stone
 * walls; posts are cast-iron street lamps; the pocket is a curling target painted on the ice.
 * Snow muffles everything: it is the quietest place in the game. Each board is a different hour.
 */

type IceKind = 'swept' | 'black' | 'thin'

interface Hour {
  /** The page at this hour. */
  ui: Pick<ThemeUI, 'bg' | 'backdrop' | 'chrome'>
  ice: IceKind
  /** Under the snow on the cut face: a pond, or a lane. */
  ground: 'pond' | 'lane'
  sign: [string, string]
  extra: 'bench' | 'grit' | 'fishing'
}

const SNOWFALL =
  "url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27120%27 height=%27120%27%3E%3Cg fill=%27%23ffffff%27%3E%3Ccircle cx=%2712%27 cy=%2718%27 r=%271.6%27 fill-opacity=%270.35%27/%3E%3Ccircle cx=%2758%27 cy=%2740%27 r=%271.1%27 fill-opacity=%270.25%27/%3E%3Ccircle cx=%2796%27 cy=%2714%27 r=%272%27 fill-opacity=%270.3%27/%3E%3Ccircle cx=%2730%27 cy=%2778%27 r=%271.3%27 fill-opacity=%270.28%27/%3E%3Ccircle cx=%2784%27 cy=%2794%27 r=%271.7%27 fill-opacity=%270.32%27/%3E%3Ccircle cx=%27108%27 cy=%2762%27 r=%271%27 fill-opacity=%270.22%27/%3E%3C/g%3E%3C/svg%3E')"

const HOURS: Record<string, Hour> = {
  // No. 37: early evening on the village pond, swept for skating.
  'the-rink': {
    ui: { bg: '#424c84', backdrop: `${SNOWFALL}, linear-gradient(180deg, #59639c 0%, #424c84 55%, #353d6c 100%)`, chrome: '#424C84' },
    ice: 'swept',
    ground: 'pond',
    sign: ['PLEASE SKATE', 'CLOCKWISE'],
    extra: 'bench',
  },
  // No. 38: night on the lane, under the street lamps.
  'black-ice': {
    ui: { bg: '#1c2342', backdrop: `${SNOWFALL}, linear-gradient(180deg, #232b50 0%, #1c2342 55%, #151a33 100%)`, chrome: '#1C2342' },
    ice: 'black',
    ground: 'lane',
    sign: ['ICY ROAD', 'NEXT 1/2 MILE'],
    extra: 'grit',
  },
  // No. 39: before dawn on the fishing pond.
  'thin-ice': {
    ui: { bg: '#4b4864', backdrop: `${SNOWFALL}, linear-gradient(180deg, #625d7c 0%, #4b4864 55%, #3c3a52 100%)`, chrome: '#4B4864' },
    ice: 'thin',
    ground: 'pond',
    sign: ['DANGER', 'THIN ICE'],
    extra: 'fishing',
  },
}
const ROTATION = Object.values(HOURS)

/** A board's hour: its own, or one picked steadily from its id (the Workbench). */
function hourFor(level: LevelDef): Hour {
  const own = HOURS[level.id]
  if (own) return own
  let h = 0
  for (const ch of level.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return ROTATION[h % ROTATION.length]
}

const C = {
  snow: 0xe4e6f6,
  wood: 0x6b4a36,
  iron: 0x2b2f3a,
  lamp: 0xffcf7a,
  red: 0xd33a3a,
  blue: 0x2f62c8,
}

/** The village square: worn setts with snow in the joints. Mid-dark and calm, so the silver ball and the drifts both stand out. */
function cobbles() {
  return canvasTexture('village:cobbles', 512, 512, (g, w, h) => {
    // The joints: packed snow, greyed.
    g.fillStyle = '#7b80a0'
    g.fillRect(0, 0, w, h)
    const r = rng(19)
    const rows = 8
    const rh = h / rows
    for (let j = 0; j < rows; j++) {
      const off = (j % 2) * 0.5
      const n = 6
      for (let i = -1; i <= n; i++) {
        const x = ((i + off) / n) * w
        const tone = 0.95 + r() * 0.08
        g.fillStyle = `rgb(${Math.round(88 * tone)},${Math.round(93 * tone)},${Math.round(120 * tone)})`
        g.beginPath()
        g.roundRect(x + 3, j * rh + 3, w / n - 6, rh - 6, 10)
        g.fill()
      }
    }
  })
}

/** Ice for one panel. Swept rink ice with skate arcs, black ice with a cold sheen, or thin ice with faint cracks. */
function ice(kind: IceKind, p: { w: number; h: number }) {
  const ppu = 40
  return canvasTexture(
    `village:ice:${kind}:${p.w}x${p.h}`,
    Math.max(32, Math.round(p.w * ppu)),
    Math.max(32, Math.round(p.h * ppu)),
    (g, cw, ch) => {
      const base = { swept: ['#2d4a6e', '#1f3556'], black: ['#1b2238', '#10162a'], thin: ['#4f6788', '#3e5476'] }[kind]
      const grd = g.createLinearGradient(0, 0, cw, ch)
      grd.addColorStop(0, base[0])
      grd.addColorStop(1, base[1])
      g.fillStyle = grd
      g.fillRect(0, 0, cw, ch)
      const r = rng(cw * 7 + ch)
      if (kind === 'swept') {
        // Skate marks: long, faint arcs, as if everyone did skate clockwise.
        g.strokeStyle = 'rgba(220,236,255,0.16)'
        g.lineWidth = 1.5
        for (let i = 0; i < 26; i++) {
          g.beginPath()
          g.arc(cw / 2 + (r() - 0.5) * cw * 0.4, ch / 2 + (r() - 0.5) * ch * 0.4, (0.2 + r() * 0.6) * Math.max(cw, ch), r() * 6, r() * 6 + 0.8 + r())
          g.stroke()
        }
      } else if (kind === 'thin') {
        // Hairline cracks: thin and pale, never wide enough to read as a wall.
        g.strokeStyle = 'rgba(225,238,255,0.22)'
        g.lineWidth = 1
        for (let i = 0; i < 7; i++) {
          let x = r() * cw
          let y = r() * ch
          g.beginPath()
          g.moveTo(x, y)
          for (let k = 0; k < 6; k++) {
            x += (r() - 0.5) * 70
            y += (r() - 0.5) * 70
            g.lineTo(x, y)
          }
          g.stroke()
        }
        // Bubbles trapped underneath.
        for (let i = 0; i < 40; i++) {
          g.fillStyle = 'rgba(220,236,255,0.18)'
          g.beginPath()
          g.arc(r() * cw, r() * ch, 1 + r() * 2.5, 0, Math.PI * 2)
          g.fill()
        }
      }
      // A cold sheen across every kind.
      const span = Math.hypot(cw, ch)
      g.save()
      g.translate(0, ch)
      g.rotate(-Math.PI / 4)
      const sheen = g.createLinearGradient(span * 0.2, 0, span * 0.5, 0)
      sheen.addColorStop(0, 'rgba(210,230,255,0)')
      sheen.addColorStop(0.5, 'rgba(210,230,255,0.12)')
      sheen.addColorStop(1, 'rgba(210,230,255,0)')
      g.fillStyle = sheen
      g.fillRect(-span, -span, span * 3, span * 3)
      g.restore()
      // A pale rim where the ice meets the ground.
      g.strokeStyle = 'rgba(226,236,255,0.55)'
      g.lineWidth = 3
      g.strokeRect(1.5, 1.5, cw - 3, ch - 3)
    },
    { repeat: false },
  )
}

/** A snow drift: smooth, bright and soft, with long blue shadows and a line of footprints that gives up halfway. */
function drift() {
  return canvasTexture('village:drift', 256, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h)
    grd.addColorStop(0, '#f1f2fb')
    grd.addColorStop(1, '#dfe2f4')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
    // Wind-shaped ridges: wide, soft, low-contrast.
    const r = rng(23)
    for (let i = 0; i < 6; i++) {
      const y = (i + 0.5) * (h / 6)
      const band = g.createLinearGradient(0, y - 18, 0, y + 18)
      band.addColorStop(0, 'rgba(160,170,215,0)')
      band.addColorStop(0.6, 'rgba(160,170,215,0.22)')
      band.addColorStop(1, 'rgba(160,170,215,0)')
      g.fillStyle = band
      g.beginPath()
      g.moveTo(0, y - 18)
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y - 18 + Math.sin(x / 40 + i + r()) * 6)
      g.lineTo(w, y + 18)
      g.lineTo(0, y + 18)
      g.fill()
    }
    g.fillStyle = 'rgba(120,130,190,0.35)'
    for (let i = 0; i < 4; i++) {
      g.beginPath()
      g.ellipse(w * 0.22 + i * 24, h * 0.66 - i * 18 + (i % 2) * 10, 5, 9, 0.6, 0, Math.PI * 2)
      g.fill()
    }
  })
}

/** Dry-stone: irregular grey stones with dark joints. */
function stoneTexture() {
  return canvasTexture('village:stone', 256, 128, (g, w, h) => {
    g.fillStyle = '#3c3f4c'
    g.fillRect(0, 0, w, h)
    const r = rng(29)
    for (let row = 0; row < 4; row++) {
      let x = -r() * 30
      while (x < w) {
        const sw = 26 + r() * 34
        const tone = 0.85 + r() * 0.3
        g.fillStyle = `rgb(${Math.round(132 * tone)},${Math.round(136 * tone)},${Math.round(152 * tone)})`
        g.beginPath()
        g.roundRect(x + 2, row * (h / 4) + 2, sw - 4, h / 4 - 4, 6)
        g.fill()
        x += sw
      }
    }
  })
}

function build(level: LevelDef, g: THREE.Group) {
  const hour = hourFor(level)
  const snow = paint(C.snow, 0.9)
  const wood = paint(C.wood, 0.85)
  const iron = new THREE.MeshStandardMaterial({ color: C.iron, roughness: 0.45, metalness: 0.6, envMapIntensity: 0.6 })
  const rim = paint(0xf4f6ff, 0.4, { emissive: new THREE.Color(0xffe6b8), emissiveIntensity: 0 })
  const cob = cobbles()
  const strata =
    hour.ground === 'pond'
      ? strataTexture('village:strata:pond', [
          ['#e9ebf7', 7],
          ['#bfe3f2', 4],
          ['#1e3354', 30],
          ['#16233d', 20],
          ['#4a3f3a', 20],
          ['#5d5450', 19],
        ], 0.01, 0.04)
      : strataTexture('village:strata:lane', [
          ['#e9ebf7', 7],
          ['#2f3138', 14],
          ['#6b6760', 12],
          ['#4a3a30', 40],
          ['#5e4636', 27],
        ], 0.01, 0.04)
  const rails = diorama(level, g, {
    top: paint(0xffffff, 0.85, { map: cob }),
    topScale: 4,
    strata: paint(0xffffff, 0.9, { map: strata }),
    rail: wood,
    // The curling target ("the house"): a white button ring, red, white, then the blue twelve-foot.
    pocket: { rings: [[0xf6f7ff, 0.1], [C.red, 0.22], [0xf6f7ff, 0.12], [C.blue, 0.3]], rim, cup: 0x0f1424, cupFloor: 0x0a0d18 },
    plate: { bg: '#f4f2ea', ink: '#1c2342', border: '#d33a3a' },
    // Snow is the brightest thing under the moon: it glows a little, which also keeps the silver ball distinct on it.
    felt: paint(0xffffff, 0.98, { map: drift(), emissive: new THREE.Color(0xffffff), emissiveMap: drift(), emissiveIntensity: 0.42 }),
    slopeTint: 0xdfe4ff,
    plateMax: Math.max(4, level.size.w - 3.6),
    glass: (p) => new THREE.MeshPhysicalMaterial({ map: ice(hour.ice, p), roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.1 }),
  })

  // Snow banked along the top of every fence.
  for (const r of rails) {
    // A ridge of snow along the middle of the top: the fence's timber still shows either side.
    const along = r.hx > r.hy
    const cap = roundedBox(along ? r.hx * 2 - 0.2 : r.hx * 1.3, 0.22, along ? r.hy * 1.3 : r.hy * 2 - 0.2, 0.1)
    cap.translate(r.cx, RAIL_TOP + 0.06, -r.cy)
    put(g, cap, snow)
  }

  // Dry-stone walls with a snow cap: plainly hard.
  const stone = paint(0xffffff, 0.92, { map: stoneTexture() })
  for (const b of level.blocks ?? []) {
    const wall = new THREE.Group()
    wall.position.copy(w3(b.x, b.y, 0))
    wall.rotation.y = ((b.rot ?? 0) * Math.PI) / 180
    const body = roundedBox(b.w, 0.86, b.h, 0.1)
    body.translate(0, 0.43, 0)
    boxUV(body, 2, 2.4, 0.9)
    put(wall, body, stone)
    const cap = roundedBox(b.w + 0.04, 0.2, b.h + 0.04, 0.09)
    cap.translate(0, 0.92, 0)
    put(wall, cap, snow)
    g.add(wall)
  }

  // Street lamps: a fluted cast-iron base exactly the post's size, a slim column, a lit lantern.
  const lanternGlass = new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: new THREE.Color(C.lamp), emissiveIntensity: 1.6, roughness: 0.3 })
  for (const p of level.posts ?? []) {
    const r = p.r
    const lamp = new THREE.Group()
    lamp.position.copy(w3(p.x, p.y, 0))
    put(lamp, lathe([
      [0, 0],
      [r, 0],
      [r, 0.22],
      [r * 0.86, 0.3],
      [r * 0.62, 0.48],
      [r * 0.42, 0.62],
      [0, 0.64],
    ], 18), iron)
    put(lamp, new THREE.CylinderGeometry(0.09, 0.12, 0.9, 12), iron, new THREE.Vector3(0, 1.08, 0))
    // The lantern: big enough to read from above as a light, and inside the post's footprint.
    const lw = Math.min(0.56, r * 0.8)
    put(lamp, new THREE.BoxGeometry(lw, 0.46, lw), lanternGlass, new THREE.Vector3(0, 1.76, 0), false)
    const hat = put(lamp, new THREE.ConeGeometry(lw * 0.82, 0.24, 4), iron, new THREE.Vector3(0, 2.11, 0))
    hat.rotation.y = Math.PI / 4
    put(lamp, new THREE.ConeGeometry(lw * 0.72, 0.14, 4), snow, new THREE.Vector3(0, 2.2, 0)).rotation.y = Math.PI / 4
    // Snow on the base, and a soft pool of lamplight on the ground around it.
    put(lamp, new THREE.CylinderGeometry(r * 0.5, r * 0.75, 0.08, 18), snow, new THREE.Vector3(0, 0.64, 0))
    const pool = new THREE.Mesh(new THREE.CircleGeometry(r + 1.4, 40), new THREE.MeshBasicMaterial({ map: poolTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.32 }))
    pool.rotation.x = -Math.PI / 2
    pool.position.y = 0.006
    lamp.add(pool)
    g.add(lamp)
  }

  // Iron railings (on the Workbench): a dark rail between two posts.
  for (const s of level.bars ?? []) {
    g.add(barCylinder(s, 0.55, iron, BAR_R))
    barPosts(g, s, 0.55, iron)
  }

  dress(level, g, hour, { snow, wood, iron })
  return { glow: [rim] }
}

function poolTexture() {
  return canvasTexture('village:pool', 128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    grd.addColorStop(0, 'rgba(255,200,120,1)')
    grd.addColorStop(1, 'rgba(255,200,120,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
  }, { repeat: false })
}

/** Somewhere on the far side to stand things: the far corner if its rail is there, else the far end of the side rail. */
function farSpot(level: LevelDef, side: 'left' | 'right') {
  const { w, h } = level.size
  const x = side === 'left' ? -RAIL_T_HALF : w + RAIL_T_HALF
  // Far rail pieces that reach a corner run out past the side rail (to -RAIL_T or w + RAIL_T).
  const hasCorner = buildRails(level).some((r) => r.side === 'far' && (side === 'left' ? r.cx - r.hx < 0 : r.cx + r.hx > w))
  return hasCorner ? { x, y: h + RAIL_T_HALF } : { x, y: h - 0.6 }
}

function dress(level: LevelDef, g: THREE.Group, hour: Hour, m: { snow: THREE.Material; wood: THREE.Material; iron: THREE.Material }) {
  const { w } = level.size
  const k = corners(level)
  const left = farSpot(level, 'left')
  const right = farSpot(level, 'right')

  // The sign, far left: white enamel, red letters, on a post.
  const sign = new THREE.Group()
  sign.position.copy(w3(left.x + 0.1, left.y, RAIL_TOP + 0.15))
  put(sign, new THREE.CylinderGeometry(0.06, 0.06, 1.7, 8), m.iron, new THREE.Vector3(0, 0.85, 0))
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.15),
    new THREE.MeshStandardMaterial({ roughness: 0.5, map: signTexture(`village:sign:${hour.sign.join(' ')}`, hour.sign, { bg: '#f4f2ea', ink: '#c0322f', border: '#c0322f', font: '900 {size}px "Big Shoulders Display", Impact, sans-serif' }) }),
  )
  face.position.set(0.95, 1.5, 0.06)
  face.rotation.x = -0.42
  face.castShadow = true
  sign.add(face)
  // Snow settled on its top edge.
  put(sign, new THREE.BoxGeometry(2.42, 0.08, 0.14), m.snow, new THREE.Vector3(0.95, 2.08, -0.02))
  g.add(sign)

  // A snowman on the far right, looking the other way.
  g.add(snowman(w3(right.x - 0.1, right.y, RAIL_TOP + 0.1), m))

  // Each hour's own thing.
  if (hour.extra === 'bench') {
    // A string of bulbs across the far end of the rink, between the far rail's posts.
    const far = buildRails(level).filter((r) => r.side === 'far')
    if (far.length >= 2) {
      const a = far[0].cx + far[0].hx
      const b = far[far.length - 1].cx - far[far.length - 1].hx
      const y = level.size.h + RAIL_T_HALF
      const bulb = new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: new THREE.Color(C.lamp), emissiveIntensity: 1.4 })
      const wire = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.6 })
      for (const x of [a, b]) put(g, new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), m.wood, w3(x, y, RAIL_TOP + 0.75))
      const n = 9
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const sag = Math.sin(t * Math.PI) * 0.35
        const x = a + (b - a) * t
        put(g, new THREE.SphereGeometry(0.075, 10, 8), i % 2 ? bulb : paint(0xff8a6a, 0.4, { emissive: new THREE.Color(0xff6a4a), emissiveIntensity: 1.1 }), w3(x, y, RAIL_TOP + 1.42 - sag), false)
        if (i < n) {
          const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, (b - a) / n, 4), wire)
          seg.rotation.z = Math.PI / 2
          seg.position.copy(w3(x + (b - a) / n / 2, y, RAIL_TOP + 1.5 - Math.sin((t + 0.5 / n) * Math.PI) * 0.35))
          g.add(seg)
        }
      }
    }
    // A bench by the rink with a pair of skates left on it.
    const bench = new THREE.Group()
    bench.position.copy(w3(right.x, right.y - 2.6, RAIL_TOP + 0.1))
    bench.rotation.y = Math.PI / 2
    put(bench, new THREE.BoxGeometry(1.5, 0.08, 0.45), m.wood, new THREE.Vector3(0, 0.42, 0))
    put(bench, new THREE.BoxGeometry(1.5, 0.35, 0.06), m.wood, new THREE.Vector3(0, 0.66, -0.2))
    for (const x of [-0.6, 0.6]) put(bench, new THREE.BoxGeometry(0.06, 0.42, 0.4), m.iron, new THREE.Vector3(x, 0.21, 0))
    put(bench, new THREE.BoxGeometry(1.5, 0.06, 0.48), m.snow, new THREE.Vector3(0, 0.49, 0))
    const boot = paint(0xf4f2ea, 0.6)
    for (const x of [-0.18, 0.12]) {
      put(bench, new THREE.BoxGeometry(0.16, 0.18, 0.34), boot, new THREE.Vector3(x, 0.6, 0.02))
      put(bench, new THREE.BoxGeometry(0.03, 0.05, 0.38), paint(0xcfd6da, 0.2, { metalness: 0.9 }), new THREE.Vector3(x, 0.5, 0.02))
    }
    g.add(bench)
  } else if (hour.extra === 'grit') {
    // The grit bin: yellow, full, unopened.
    const bin = new THREE.Group()
    bin.position.copy(w3(right.x, right.y - 2.4, RAIL_TOP + 0.1))
    const yellow = paint(0xf2c21b, 0.5)
    put(bin, roundedBox(0.95, 0.7, 0.7, 0.08), yellow, new THREE.Vector3(0, 0.35, 0))
    const lid = put(bin, roundedBox(1.0, 0.14, 0.76, 0.06), yellow, new THREE.Vector3(0, 0.75, 0))
    lid.rotation.x = -0.05
    put(bin, roundedBox(1.0, 0.1, 0.76, 0.05), m.snow, new THREE.Vector3(0, 0.85, 0))
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.3), new THREE.MeshStandardMaterial({ map: signTexture('village:grit', ['GRIT'], { bg: '#f2c21b', ink: '#1c1c1c', font: '900 {size}px "Big Shoulders Display", Impact, sans-serif', w: 256, h: 112 }), roughness: 0.5 }))
    label.position.set(0, 0.38, 0.36)
    bin.add(label)
    bin.rotation.y = -0.4
    g.add(bin)
  } else {
    // An ice-fishing stool and a bucket, set well off the pond, by an empty line.
    const kit = new THREE.Group()
    kit.position.copy(w3(right.x, right.y - 2.6, RAIL_TOP + 0.1))
    put(kit, new THREE.CylinderGeometry(0.26, 0.26, 0.06, 16), m.wood, new THREE.Vector3(0, 0.44, 0))
    for (const a of [0, 2.1, 4.2]) put(kit, new THREE.CylinderGeometry(0.025, 0.025, 0.44, 6), m.iron, new THREE.Vector3(Math.cos(a) * 0.17, 0.22, Math.sin(a) * 0.17))
    put(kit, new THREE.CylinderGeometry(0.22, 0.18, 0.36, 16), paint(0x2f62c8, 0.5), new THREE.Vector3(0.1, 0.18, 0.5))
    const rod = put(kit, new THREE.CylinderGeometry(0.015, 0.015, 1.3, 6), m.wood, new THREE.Vector3(-0.3, 0.6, 0.2))
    rod.rotation.z = 0.9
    g.add(kit)
  }

  // A lost mitten on the near-right corner (low; the cat has the left).
  const mitten = put(g, roundedBox(0.34, 0.1, 0.42, 0.05), paint(C.red, 0.85), w3(k.nearRight.x - 0.05, k.nearRight.y, RAIL_TOP + 0.22))
  mitten.rotation.y = 0.5
  put(g, roundedBox(0.12, 0.09, 0.18, 0.04), paint(C.red, 0.85), w3(k.nearRight.x + 0.14, k.nearRight.y + 0.12, RAIL_TOP + 0.22))

  // On the cut face: a cottage window, lit (someone's home), and a thermometer that says it all.
  const win = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.95),
    new THREE.MeshStandardMaterial({ map: windowTexture(), emissive: 0xffffff, emissiveMap: windowTexture(), emissiveIntensity: 0.7, roughness: 0.6 }),
  )
  win.position.set(w - 1.15, -DEPTH * 0.5, RAIL_T_HALF * 2 + 0.012)
  g.add(win)
  const therm = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 1.1),
    new THREE.MeshStandardMaterial({ map: thermometerTexture(), roughness: 0.5 }),
  )
  therm.position.set(1.0, -DEPTH * 0.5, RAIL_T_HALF * 2 + 0.012)
  g.add(therm)
}

function snowman(at: THREE.Vector3, m: { snow: THREE.Material; wood: THREE.Material; iron: THREE.Material }) {
  const s = new THREE.Group()
  s.position.copy(at)
  put(s, new THREE.SphereGeometry(0.42, 20, 14), m.snow, new THREE.Vector3(0, 0.36, 0))
  put(s, new THREE.SphereGeometry(0.3, 20, 14), m.snow, new THREE.Vector3(0, 0.92, 0))
  put(s, new THREE.SphereGeometry(0.21, 18, 12), m.snow, new THREE.Vector3(0, 1.36, 0))
  const coal = paint(0x1c1c22, 0.6)
  // Facing away from the player: the carrot points at the back of the shelf.
  const nose = put(s, new THREE.ConeGeometry(0.05, 0.24, 8), paint(0xf08a24, 0.6), new THREE.Vector3(0, 1.36, -0.3))
  nose.rotation.x = -Math.PI / 2
  for (const x of [-0.07, 0.07]) put(s, new THREE.SphereGeometry(0.025, 6, 4), coal, new THREE.Vector3(x, 1.42, -0.18))
  const scarf = put(s, new THREE.TorusGeometry(0.22, 0.05, 8, 20), paint(C.red, 0.85), new THREE.Vector3(0, 1.16, 0))
  scarf.rotation.x = Math.PI / 2
  for (const side of [-1, 1]) {
    const arm = put(s, new THREE.CylinderGeometry(0.018, 0.018, 0.5, 5), m.wood, new THREE.Vector3(side * 0.42, 1.0, 0))
    arm.rotation.z = side * 1.0
  }
  s.rotation.y = 0.3
  return s
}

function windowTexture() {
  return canvasTexture('village:window', 192, 152, (g, w, h) => {
    g.fillStyle = '#3a2a22'
    g.fillRect(0, 0, w, h)
    const grd = g.createRadialGradient(w / 2, h * 0.6, 4, w / 2, h * 0.6, w * 0.6)
    grd.addColorStop(0, '#ffe3a6')
    grd.addColorStop(1, '#e89a3c')
    g.fillStyle = grd
    g.fillRect(12, 12, w - 24, h - 24)
    // Curtains, the frame and its cross.
    g.fillStyle = 'rgba(180,40,40,0.75)'
    g.fillRect(12, 12, 26, h - 24)
    g.fillRect(w - 38, 12, 26, h - 24)
    g.fillStyle = '#3a2a22'
    g.fillRect(w / 2 - 4, 12, 8, h - 24)
    g.fillRect(12, h / 2 - 4, w - 24, 8)
    // Snow on the sill.
    g.fillStyle = '#eef0fa'
    g.fillRect(4, h - 16, w - 8, 12)
  }, { repeat: false })
}

function thermometerTexture() {
  return canvasTexture('village:thermometer', 124, 220, (g, w, h) => {
    g.fillStyle = '#f4f2ea'
    g.beginPath()
    g.roundRect(0, 0, w, h, 14)
    g.fill()
    g.fillStyle = '#d33a3a'
    g.fillRect(w / 2 - 6, 40, 12, 100)
    g.beginPath()
    g.arc(w / 2, 150, 16, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#1c2342'
    g.lineWidth = 2
    for (let y = 40; y <= 140; y += 12) {
      g.beginPath()
      g.moveTo(w / 2 + 10, y)
      g.lineTo(w / 2 + 20, y)
      g.stroke()
    }
    g.fillStyle = '#1c2342'
    g.font = '900 40px "Big Shoulders Display", Impact, sans-serif'
    g.textAlign = 'center'
    g.fillText('−4°', w / 2, 205)
  }, { repeat: false })
}

export const village: Theme = {
  id: 'village',
  place: 'Village',
  ui: {
    bg: '#424c84',
    backdrop: HOURS['the-rink'].ui.backdrop,
    ink: '#f3f1ff',
    ink2: '#d6d9f4',
    ink3: '#aeb3da',
    accent: '#ffb85c',
    paper: '#262d52',
    chrome: '#424C84',
    dark: true,
  },
  uiFor: (level) => hourFor(level).ui,
  look: {
    toneMapping: 'neutral',
    exposure: 1.0,
    hemi: [0xc9d2ff, 0x2a2d48, 0.95],
    key: [0xdfe6ff, 2.0],
    env: 0.6,
    shadow: [0x0a0d22, 0.45],
    aim: 0xffb85c,
    ghost: 0xf3f1ff,
    ripple: 0xffb85c,
    depth: DEPTH,
    margin: MARGIN,
    headroom: 2.3,
  },
  plan: { floor: '#5b6080', rail: '#6b4a36', block: '#8c90a6', post: '#2b2f3a', bar: '#2b2f3a', ring: '#d33a3a', hole: '#0f1424', felt: '#d4d8ee', glass: '#2d4a6e' },
  build,
  sound: { voices: { rail: 'fence', block: 'stone', post: 'lamppost', kicker: 'rubber', bar: 'railing' }, fall: 'snow', bell: 'church' },
  lines: {
    first: ['Mind how you go. Pull back, let go.'],
    hello: ['Cold one.', 'Mind how you go.', 'Lights are on in the village.'],
    fall: ['Into the snowbank.', 'Gone in the drift.', 'Someone will find it in spring.'],
    bonk: ['Steady. It’s icy.', 'Somebody grit that.'],
    patience: ['Kettle’s on somewhere.', 'Take your time. Nobody’s skating tonight.'],
    wild: ['Went the long way round the pond.', 'Visited every lamp post.'],
    shy: ['Bit timid on the ice.'],
  },
}
