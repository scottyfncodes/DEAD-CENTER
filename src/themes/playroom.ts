import * as THREE from 'three'
import type { LevelDef } from '../levels/types'
import { boxUV, canvasTexture, lathe, paint, put, rng, roundedBox, signTexture, strataTexture, w3 } from '../render/kit'
import { feltTexture } from '../render/textures'
import { barCylinder, barPosts, corners, DEPTH, diorama, MARGIN, RAIL_TOP } from './diorama'
import { buildMachinery, type MachineStyle } from './machinery'
import type { Theme } from './types'

/**
 * The Playroom: a patch of nursery floor where somebody has built a contraption and left it set.
 * The board is a foam play mat; walls are rows of painted wooden building blocks; posts are
 * pegboard pegs; the machinery is toy-box plastic and wood in primary colours. One shot, and the
 * contraption does the rest.
 */

/** The four mat colours: soft, so the ball (and the bright machinery) always reads over them. */
const MAT = ['#f5d9a8', '#cfe5cf', '#f6cbbd', '#cddff0']
/** Block colours, in order along a wall. */
const BLOCKS = ['#d8402f', '#2f68c4', '#f0b429', '#3f9a5b']
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** Interlocking foam tiles, two by two per repeat, with their jigsaw edges. */
function playMat() {
  return canvasTexture('playroom:mat', 512, 512, (g, w, h) => {
    const t = w / 2
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = MAT[(i + j * 2 + j) % 4]
      g.fillRect(i * t, j * t, t, t)
    }
    // The jigsaw joins: a row of tabs along each seam, in the neighbour's colour.
    const tab = t / 6
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x0 = i * t
      const y0 = j * t
      g.fillStyle = MAT[((i + 1) % 2 + j * 2 + j) % 4]
      for (let k = 0; k < 3; k++) {
        g.beginPath()
        g.arc(x0 + t, y0 + tab * (1 + k * 2), tab * 0.55, Math.PI / 2, (3 * Math.PI) / 2)
        g.fill()
      }
      g.fillStyle = MAT[(i + ((j + 1) % 2) * 2 + ((j + 1) % 2)) % 4]
      for (let k = 0; k < 3; k++) {
        g.beginPath()
        g.arc(x0 + tab * (1 + k * 2), y0 + t, tab * 0.55, Math.PI, 0)
        g.fill()
      }
    }
    // The foam's fine pebbled texture, and faint seams.
    const r = rng(19)
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.07)'
      g.fillRect(r() * w, r() * h, 1.6, 1.6)
    }
    g.strokeStyle = 'rgba(90,60,40,0.12)'
    g.lineWidth = 2
    g.strokeRect(0, 0, w, h)
    g.beginPath()
    g.moveTo(t, 0)
    g.lineTo(t, h)
    g.moveTo(0, t)
    g.lineTo(w, t)
    g.stroke()
  })
}

/** The side of a wall of building blocks: one painted block per unit, each with a letter. */
function blockSide() {
  return canvasTexture('playroom:blocks', 1024, 256, (g, w, h) => {
    const n = 4
    const bw = w / n
    for (let i = 0; i < n; i++) {
      g.fillStyle = BLOCKS[i]
      g.fillRect(i * bw, 0, bw, h)
      // A pale inset panel with the letter, like a real alphabet block.
      g.fillStyle = 'rgba(255,250,240,0.92)'
      g.beginPath()
      g.roundRect(i * bw + bw * 0.16, h * 0.14, bw * 0.68, h * 0.72, 22)
      g.fill()
      g.fillStyle = BLOCKS[i]
      g.font = `900 ${Math.round(h * 0.56)}px "Big Shoulders Display", Impact, sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(LETTERS[(i * 7 + 3) % 26], i * bw + bw / 2, h * 0.53)
      // The seam between blocks.
      g.fillStyle = 'rgba(40,20,10,0.35)'
      g.fillRect(i * bw, 0, 4, h)
    }
  })
}

/** The top of the wall: the blocks' bare painted tops, one per unit. */
function blockTop() {
  return canvasTexture('playroom:blocktop', 1024, 64, (g, w, h) => {
    const bw = w / 4
    for (let i = 0; i < 4; i++) {
      g.fillStyle = BLOCKS[i]
      g.fillRect(i * bw, 0, bw, h)
      g.fillStyle = 'rgba(255,255,255,0.12)'
      g.fillRect(i * bw + 6, 6, bw - 12, h - 12)
      g.fillStyle = 'rgba(40,20,10,0.35)'
      g.fillRect(i * bw, 0, 4, h)
    }
  })
}

/** Red and white stripes for a barrier arm. */
function stripes() {
  return canvasTexture('playroom:stripes', 128, 32, (g, w, h) => {
    g.fillStyle = '#fbf7ee'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#d8402f'
    g.fillRect(0, 0, w / 2, h)
  })
}

/** A domino's face: a line across the middle and pips each side, on transparent. */
function dominoFace() {
  return canvasTexture(
    'playroom:domino',
    128,
    256,
    (g, w, h) => {
      g.clearRect(0, 0, w, h)
      g.fillStyle = '#1d1a24'
      g.fillRect(w * 0.12, h * 0.495, w * 0.76, h * 0.03)
      const pip = (x: number, y: number) => {
        g.beginPath()
        g.arc(x * w, y * h, w * 0.085, 0, Math.PI * 2)
        g.fill()
      }
      // Three on top, five underneath.
      pip(0.28, 0.12)
      pip(0.5, 0.25)
      pip(0.72, 0.38)
      for (const [x, y] of [
        [0.28, 0.62],
        [0.72, 0.62],
        [0.5, 0.75],
        [0.28, 0.88],
        [0.72, 0.88],
      ])
        pip(x, y)
    },
    { repeat: false },
  )
}

export function machineStyle(): MachineStyle {
  return {
    button: { collar: paint(0xfbf7ee, 0.5), cap: paint(0xd8402f, 0.35, { emissive: new THREE.Color(0xff5a3c), emissiveIntensity: 0 }) },
    bell: { dome: paint(0xf0b429, 0.25, { metalness: 0.55, envMapIntensity: 1, emissive: new THREE.Color(0xffd36a), emissiveIntensity: 0 }), stand: paint(0x2f68c4, 0.45) },
    gate: { arm: paint(0xffffff, 0.45, { map: stripes() }), post: paint(0xfbf7ee, 0.5), lamp: paint(0xd8402f, 0.3, { emissive: new THREE.Color(0xff3b2a), emissiveIntensity: 0 }) },
    bat: { paddle: paint(0x2f68c4, 0.5), hub: paint(0xf0b429, 0.5) },
    domino: { body: paint(0xfbf7ee, 0.32), face: new THREE.MeshStandardMaterial({ map: dominoFace(), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }) },
    chute: {
      track: [paint(0xf0b429, 0.4), paint(0x2f68c4, 0.4)],
      tube: new THREE.MeshPhysicalMaterial({ color: 0xe8f4ff, roughness: 0.05, transparent: true, opacity: 0.28, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
      stilt: paint(0xfbf7ee, 0.5),
      lip: [paint(0x3f9a5b, 0.4), paint(0xd8402f, 0.4)],
    },
  }
}

function build(level: LevelDef, g: THREE.Group) {
  const strata = paint(0xffffff, 0.85, {
    map: strataTexture('playroom:strata', [
      ['#3f9a5b', 3],
      ['#e9d3ae', 10],
      ['#d9bd91', 4],
      ['#e9d3ae', 10],
      ['#d9bd91', 4],
      ['#e2c79d', 12],
    ]),
  })
  const rail = paint(0xd8402f, 0.55)
  const rim = paint(0x2f68c4, 0.4, { emissive: new THREE.Color(0xfff0a8), emissiveIntensity: 0 })
  diorama(level, g, {
    top: paint(0xffffff, 0.92, { map: playMat() }),
    topScale: 4,
    strata,
    rail,
    pocket: { rings: [[0xfbf7ee, 0.16], [0xf0b429, 0.13], [0xfbf7ee, 0.08], [0xd8402f, 0.06]], rim, cup: 0x2a1c14, cupFloor: 0x1d130d },
    // Baize panels would be a rug; slopes keep their chevrons in the room's light.
    felt: paint(0xffffff, 0.95, { map: feltTexture(256, [150, 120, 170]) }),
    slopeTint: 0xfff0d8,
    plate: { bg: '#fbf7ee', ink: '#1d2a4a', border: '#d8402f' },
  })

  // Walls of wooden building blocks, one painted block per unit along them, a letter on each side.
  const side = paint(0xffffff, 0.55, { map: blockSide() })
  const top = paint(0xffffff, 0.55, { map: blockTop() })
  for (const b of level.blocks ?? []) {
    const H = 1.0
    const geo = roundedBox(b.w, H, b.h, 0.06, 2)
    geo.translate(0, H / 2, 0)
    boxUV(geo, 4, 4, H)
    // Tops take the plain block colours, sides the lettered faces.
    const groups = topAndSides(geo)
    const m = put(g, groups, [side, top], w3(b.x, b.y, 0))
    m.rotation.y = ((b.rot ?? 0) * Math.PI) / 180
  }

  // Pegboard pegs: turned, painted, a little mushroom cap the size of the collider.
  const pegs = [paint(0xf0b429, 0.45), paint(0x3f9a5b, 0.45), paint(0x2f68c4, 0.45)]
  for (const [i, p] of (level.posts ?? []).entries()) {
    const r = p.r
    const peg = lathe(
      [
        [0, 0],
        [r * 0.7, 0],
        [r * 0.7, 0.55],
        [r, 0.62],
        [r, 0.82],
        [r * 0.8, 0.98],
        [0, 1.02],
      ],
      28,
    )
    put(g, peg, pegs[i % pegs.length], w3(p.x, p.y, 0))
  }

  for (const s of level.bars ?? []) {
    g.add(barCylinder(s, 0.6, rail))
    barPosts(g, s, 0.6, rail)
  }

  const machine = buildMachinery(level, g, machineStyle())
  dress(level, g)
  return { glow: [rim], machine }
}

/** Split a box's faces into sides (group 0) and the top (group 1). */
function topAndSides(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.toNonIndexed()
  g.computeVertexNormals()
  const n = g.getAttribute('normal') as THREE.BufferAttribute
  const tops: number[] = []
  const sides: number[] = []
  for (let t = 0; t < n.count / 3; t++) ((n.getY(t * 3) + n.getY(t * 3 + 1) + n.getY(t * 3 + 2)) / 3 > 0.85 ? tops : sides).push(t)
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

function dress(level: LevelDef, g: THREE.Group) {
  const k = corners(level)
  // A ring-stacker on the far left: graded rings on a pole.
  const stack = new THREE.Group()
  stack.position.copy(w3(k.farLeft.x + 0.4, k.farLeft.y, RAIL_TOP))
  const rings = [0xd8402f, 0xf08a24, 0xf0b429, 0x3f9a5b, 0x2f68c4]
  put(stack, new THREE.CylinderGeometry(0.7, 0.75, 0.16, 24), paint(0xfbf7ee, 0.5), new THREE.Vector3(0, 0.08, 0))
  put(stack, new THREE.CylinderGeometry(0.09, 0.09, 1.9, 10), paint(0xfbf7ee, 0.5), new THREE.Vector3(0, 1.0, 0))
  rings.forEach((c, i) => {
    const r = 0.62 - i * 0.08
    put(stack, new THREE.TorusGeometry(r - 0.12, 0.14, 12, 28).rotateX(Math.PI / 2), paint(c, 0.4), new THREE.Vector3(0, 0.3 + i * 0.27, 0))
  })
  put(stack, new THREE.SphereGeometry(0.2, 16, 10), paint(0xd8402f, 0.4), new THREE.Vector3(0, 1.98, 0))
  g.add(stack)

  // A little chalkboard on the far right, with the house rules.
  const easel = new THREE.Group()
  easel.position.copy(w3(k.farRight.x - 1.6, k.farRight.y + 0.1, RAIL_TOP))
  const wood = paint(0xc8955c, 0.7)
  for (const x of [-1.05, 1.05]) put(easel, new THREE.BoxGeometry(0.12, 2.1, 0.12), wood, new THREE.Vector3(x, 1.05, 0))
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 1.3),
    new THREE.MeshStandardMaterial({ roughness: 0.9, map: signTexture('playroom:sign', ['ONE GO', 'EACH'], { bg: '#2f3b36', ink: '#f4f1e6', border: '#c8955c', font: '700 {size}px "Space Mono", ui-monospace, monospace' }) }),
  )
  board.position.set(0, 1.45, 0.07)
  board.rotation.x = -0.32
  board.castShadow = true
  easel.add(board)
  g.add(easel)

  // A few spare blocks, left out on the near right.
  const r = rng(11)
  for (let i = 0; i < 3; i++) {
    const s = 0.5
    const m = put(g, roundedBox(s, s, s, 0.05, 2), paint(BLOCKS[i + 1], 0.55), w3(k.nearRight.x - 0.2 + (r() - 0.5) * 0.5, k.nearRight.y + 0.1 + i * 0.1, RAIL_TOP + s / 2 + (i === 2 ? s : 0)))
    m.rotation.y = r() * 1.5
  }
}

export const playroom: Theme = {
  id: 'playroom',
  place: 'Playroom',
  ui: {
    bg: '#f7e7c6',
    backdrop:
      'repeating-linear-gradient(90deg, rgba(216,64,47,0.07) 0 22px, rgba(255,255,255,0) 22px 64px), linear-gradient(180deg, #fbefd6 0%, #f7e7c6 70%, #efd8ad 100%)',
    ink: '#1d2a4a',
    ink2: '#3a4566',
    ink3: '#5d6683',
    accent: '#b8331f',
    paper: '#fffaf0',
    chrome: '#FBEFD6',
  },
  look: {
    toneMapping: 'neutral',
    exposure: 1.0,
    hemi: [0xfff6e6, 0x8d7a64, 0.95],
    key: [0xfff1dc, 2.2],
    env: 0.5,
    shadow: [0x4a2e1a, 0.3],
    aim: 0x1d2a4a,
    ghost: 0x1d2a4a,
    ripple: 0xd8402f,
    depth: DEPTH,
    margin: MARGIN,
    // The lift towers stand tall.
    headroom: 3.6,
  },
  plan: {
    floor: '#f1dfb9',
    rail: '#d8402f',
    block: '#2f68c4',
    post: '#f0b429',
    bar: '#d8402f',
    ring: '#d8402f',
    hole: '#2a1c14',
    chute: '#3f9a5b',
    gate: '#d8402f',
    bat: '#2f68c4',
    domino: '#fbf7ee',
    button: '#d8402f',
    bell: '#f0b429',
  },
  build,
  sound: { voices: { rail: 'toybox', block: 'brick', post: 'peg', kicker: 'rubber', bar: 'barrier' }, fall: 'carpet', bell: 'xylophone' },
  lines: {
    first: ['It’s all set up. Pull back, let go.'],
    hello: ['Mind the dominoes.', 'Somebody’s been busy.', 'Don’t touch anything. Except the ball.'],
    fall: ['Under the sofa.', 'Gone with the odd socks.', 'Into the toy box.'],
    bonk: ['Careful. Somebody built that.', 'Gently. It took all afternoon.'],
    patience: ['It’s nearly bath time.', 'Take your time. Nobody’s tidying up yet.'],
    wild: ['Visited every toy in the room.', 'Took the scenic route round the rug.'],
    shy: ['It wants to play. Let it.'],
    deadCenter: ['Dead center. Gold star.', 'Right down the middle. Sticker for you.'],
  },
}
