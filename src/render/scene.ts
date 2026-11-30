import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BALL_R, BAR_R, POCKET_R, RAIL_T, TUNNEL_R } from '../physics/constants'
import { buildRails } from '../physics/world'
import type { LevelDef } from '../levels/types'
import { brushedTexture, contactShadowTexture, dotTexture, feltTexture, glassTexture, radialFadeTexture, slopeTexture, walnutTexture } from './textures'
import { FINISHES, type Finish } from './finishes'
import { Cat, type Reaction } from './characters'
import type { CollectionId } from '../levels/types'
import { themeFor, type Theme } from '../themes'
import type { MachineView } from '../themes/types'
import { ballById, type BallId } from './balls'
import { panelGeometry } from './kit'
import { RAIL_TOP as DIORAMA_RAIL_TOP } from '../themes/diorama'

/** Heights in world units (y is up; board y maps to world -z). */
const SLAB_D = 0.9
const RAIL_TOP = 0.82
const BLOCK_H = 0.95
const POST_H = 1.05
const BAR_H = 0.8
const CUP_DEPTH = 1.15
const CAMERA_ELEVATION = 50 * (Math.PI / 180)
/** A slight turn off square, so the plinth reads as an object with sides: a diorama, not a plan. */
const CAMERA_YAW = 9 * (Math.PI / 180)
/** The painted plinth the board sits on: how far it reaches past the rails, and how deep it is. */
const PLINTH_M = 1.25
const PLINTH_H = 1.5
/** Rail height on the Day Trips' boards (src/themes/diorama.ts). */
const PLACE_RAIL_TOP = DIORAMA_RAIL_TOP
/** The desk lamp at full brightness, and its colour. */
const LAMP_POWER = 380
const LAMP_COLOR = 0xffd6a0

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** The aim arrow and power ring: sizes in board units, colours. */
const AIM = {
  core: 0xfff3da,
  hot: 0xffb35c,
  ink: 0x1b120c,
  shaftStart: 0.13,
  shaftEnd: 0.1,
  headLength: 0.62,
  headWidth: 0.36,
  edge: 0.07,
  /** Gap between the ball's edge and the start of the shaft. */
  gap: 0.32,
}

const PALETTE = {
  walnut: 0x7a553c,
  rail: 0x6b4831,
  ceramic: 0xede6d8,
  brass: 0xc29d5f,
  steel: 0xd3d9db,
  ink: 0x303532,
  cup: 0x120d0a,
}

/** Dispose a removed subtree: geometries, and materials (with their textures) that are not shared. */
function disposeTree(root: THREE.Object3D, keep: Set<THREE.Material>) {
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.geometry) return
    m.geometry.dispose()
    const mats = Array.isArray(m.material) ? m.material : [m.material]
    for (const mat of mats) {
      if (!mat || keep.has(mat)) continue
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !v.userData.cached) v.dispose()
      mat.dispose()
    }
  })
}

/** A flat panel lying on the board, with a hole cut where it covers the pocket; UVs run 0..1 across the panel. */

/** Remove the given intervals from [a, b]; returns what is left. */
function subtract(a: number, b: number, cuts: Array<[number, number]>): Array<[number, number]> {
  let out: Array<[number, number]> = [[a, b]]
  for (const [c0, c1] of cuts) {
    const next: Array<[number, number]> = []
    for (const [s0, s1] of out) {
      if (c1 <= s0 || c0 >= s1) next.push([s0, s1])
      else {
        if (c0 > s0) next.push([s0, c0])
        if (c1 < s1) next.push([c1, s1])
      }
    }
    out = next
  }
  return out.filter(([s0, s1]) => s1 - s0 > 0.05)
}

/** Enamel colours that pair each tunnel's mouth with its exit hood. */
const TUNNEL_ENAMEL = [0x2a8c92, 0xa0466f, 0x4a72b8]
/** Kicker: height of the live-rubber ring's centre. */
const KICK_RING_Y = 0.42

const SPARKS = 40
const BURST_LIFE = 0.9

/** Map board coordinates to world space. */
function w3(x: number, y: number, h = 0): THREE.Vector3 {
  return new THREE.Vector3(x, h, -y)
}

/** Planar UVs from world position, so wood grain is continuous and to scale. */
function planarUV(geo: THREE.BufferGeometry, along: 'x' | 'z', scale = 7) {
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

/** A ring shader that draws the power arc around the ball: an ink track with a pale fill that grows with power. */
function powerArcMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uPower: { value: 0 }, uOpacity: { value: 1 }, uColor: { value: new THREE.Color(AIM.core) }, uTrack: { value: new THREE.Color(AIM.ink) } },
    vertexShader: /* glsl */ `
      varying vec2 vPos;
      void main() { vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uPower; uniform float uOpacity; uniform vec3 uColor; uniform vec3 uTrack;
      varying vec2 vPos;
      void main() {
        // Fills symmetrically from the back of the ball (the pull side) as power grows.
        float a = abs(atan(vPos.x, -vPos.y)) / 3.1415927;
        float aa = fwidth(a) * 1.5;
        float fill = 1.0 - smoothstep(uPower - aa, uPower + aa, a);
        vec3 col = mix(uTrack, uColor, fill);
        gl_FragColor = vec4(col, mix(0.55, 1.0, fill) * uOpacity);
        #include <colorspace_fragment>
      }`,
  })
}

/**
 * The aim arrow: a tapered shaft and a head, drawn as a distance field on one quad so it stays crisp at
 * any zoom. A pale core with a dark ink edge reads on every timber, from pale maple to ebony.
 * The quad is laid along +x from the ball; uLen is the shaft length in board units.
 */
function aimArrowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uLen: { value: 3 },
      uOpacity: { value: 1 },
      uCore: { value: new THREE.Color(AIM.core) },
      uHot: { value: new THREE.Color(AIM.hot) },
      uInk: { value: new THREE.Color(AIM.ink) },
      uPower: { value: 0 },
      uSize: { value: new THREE.Vector2(1, 1) },
      uPad: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform vec2 uSize; uniform float uPad;
      varying vec2 vPos;
      void main() {
        // The geometry is a unit quad along +x; size it here, in arrow space (x from the shaft's start).
        vec3 p = vec3(position.x * uSize.x, position.y, position.z * uSize.y);
        vPos = vec2(p.x - uPad, p.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLen; uniform float uOpacity; uniform float uPower;
      uniform vec3 uCore; uniform vec3 uHot; uniform vec3 uInk;
      varying vec2 vPos;
      const float HEAD_L = ${AIM.headLength.toFixed(3)};
      const float HEAD_W = ${AIM.headWidth.toFixed(3)};
      const float EDGE = ${AIM.edge.toFixed(3)};
      void main() {
        float x = vPos.x;
        float y = abs(vPos.y);
        // Shaft: tapers a little toward the head.
        float t = clamp(x / uLen, 0.0, 1.0);
        float hw = mix(${AIM.shaftStart.toFixed(3)}, ${AIM.shaftEnd.toFixed(3)}, t);
        float dShaft = max(y - hw, max(-x, x - uLen));
        // Head: an isosceles triangle whose base sits on the end of the shaft.
        float tip = uLen + HEAD_L;
        vec2 n = normalize(vec2(HEAD_W, HEAD_L));
        float dHead = max(uLen - 0.02 - x, dot(vec2(x - tip, y), n));
        float d = min(dShaft, dHead);
        float aa = fwidth(d) * 1.2;
        float shape = 1.0 - smoothstep(EDGE - aa, EDGE + aa, d);
        float core = 1.0 - smoothstep(-aa, aa, d);
        if (shape <= 0.0) discard;
        // The core warms toward lamp orange as power rises; the near end fades in from the ball.
        vec3 fillCol = mix(uCore, uHot, smoothstep(0.55, 1.0, uPower));
        vec3 col = mix(uInk, fillCol, core);
        float fadeIn = smoothstep(0.0, 0.35, x);
        gl_FragColor = vec4(col, shape * uOpacity * mix(0.35, 1.0, fadeIn));
        #include <colorspace_fragment>
      }`,
  })
}

/** True when an opening on a near/far side reaches the corner at x. */
function gapAt(level: LevelDef, side: 'near' | 'far', x: number): boolean {
  return (level.openings ?? []).some((o) => o.side === side && o.from <= x + RAIL_T && o.to >= x - RAIL_T)
}

export class WorkshopRenderer {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
  private env: THREE.Texture | null = null
  /** Daylight reflections for the Day Trips: a bright, neutral room. Made on first use. */
  private dayEnv: THREE.Texture | null = null
  private board = new THREE.Group()
  private level: LevelDef | null = null
  private ball: THREE.Mesh
  private ballQuat = new THREE.Quaternion()
  private aim = new THREE.Group()
  private arrow: THREE.Mesh
  private arrowMat: THREE.ShaderMaterial
  private arc: THREE.Mesh
  private arcMat: THREE.ShaderMaterial
  private ghost: THREE.InstancedMesh
  private ghostEnd: THREE.Mesh
  private ghostEndOn = false
  private ghostOn = true
  private rimMat: THREE.MeshStandardMaterial
  /** The desk lamp: the only real light in the shop after closing. */
  private key: THREE.SpotLight
  private moon: THREE.DirectionalLight
  private sky: THREE.HemisphereLight
  private desk: THREE.Mesh
  private plinth = new THREE.Group()
  private plinthMat: THREE.MeshPhysicalMaterial
  readonly cat = new Cat()
  /** Lamp brightness 0..1 (0 on the title: the shop is dark). */
  private lamp = 1
  private flickerT = 0
  /** A moment of extra lamplight when a ball drops (0..1, decays). */
  private swell = 0
  private swellPeak = 0
  private still = false
  private mats: {
    walnut: THREE.MeshStandardMaterial
    rail: THREE.MeshStandardMaterial
    ceramic: THREE.MeshStandardMaterial
    brass: THREE.MeshStandardMaterial
    cup: THREE.MeshStandardMaterial
    felt: THREE.MeshPhysicalMaterial
    rubber: THREE.MeshStandardMaterial
  }
  /** Kicker rings on the current board, and how much each is still swelling from its last kick (0..1). */
  private kickers: Array<{ x: number; y: number; ring: THREE.Object3D; pulse: number; flash?: THREE.MeshStandardMaterial; base?: number }> = []
  /** Lacquered timber per collection, made on first use and kept. */
  private finishes = new Map<CollectionId, { field: THREE.MeshPhysicalMaterial; rail: THREE.MeshPhysicalMaterial; stringing: THREE.MeshStandardMaterial }>()
  /** Materials shared across levels: never disposed when a board is rebuilt. */
  private keep = new Set<THREE.Material>()
  private sparks: THREE.InstancedMesh
  private sparkState: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; age: number; size: number }> = []
  private ripple: THREE.Mesh
  private burstAt = -1
  private clock = performance.now()
  /** A new board settles onto the table: 0 → 1 over a short drop (1 = at rest). */
  private introT = 1
  private ballY = BALL_R
  private contact: THREE.Mesh | null = null
  /** The place the current board is in (a Day Trip), or null in the model shop. */
  private theme: Theme | null = null
  /** A place's daylight, its shadow catcher under the board, and the materials that glow on a sink. */
  private sun: THREE.DirectionalLight
  private ground: THREE.Mesh
  private placeGlow: THREE.MeshStandardMaterial[] = []
  /** The board's contraption, if it has one. */
  private machine: MachineView | null = null
  private ballSkin: BallId = 'steel'
  private raycaster = new THREE.Raycaster()
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private size = { w: 1, h: 1 }
  private fit: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private dummy = new THREE.Object3D()
  lost = false

  constructor(canvas: HTMLCanvasElement, opts: { lowPower?: boolean } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.0
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap

    const brushed = brushedTexture()
    const basics = this.finish('basics')
    this.mats = {
      walnut: basics.field,
      rail: basics.rail,
      // Glazed ceramic: a soft body under a thin clear glaze.
      ceramic: new THREE.MeshPhysicalMaterial({ color: PALETTE.ceramic, roughness: 0.55, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.18, envMapIntensity: 0.6 }),
      brass: new THREE.MeshStandardMaterial({ color: PALETTE.brass, roughness: 0.3, metalness: 1, roughnessMap: brushed, envMapIntensity: 1.25 }),
      // The pocket is lined with dark baize.
      cup: new THREE.MeshStandardMaterial({ color: PALETTE.cup, map: feltTexture(128, [30, 24, 20]), roughness: 1, metalness: 0, side: THREE.BackSide, envMapIntensity: 0.1 }),
      felt: new THREE.MeshPhysicalMaterial({ map: feltTexture(), roughness: 0.95, metalness: 0, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(0x9fc2a8), envMapIntensity: 0.35 }),
      // Live rubber: a warm red, soft and matte.
      rubber: new THREE.MeshStandardMaterial({ color: 0xc8402f, roughness: 0.72, metalness: 0, envMapIntensity: 0.4 }),
    }
    for (const m of Object.values(this.mats)) this.keep.add(m)
    this.rimMat = this.mats.brass.clone()
    this.rimMat.emissive = new THREE.Color(0xf2d39a)
    this.rimMat.emissiveIntensity = 0
    this.keep.add(this.rimMat)

    // Lighting after closing time: one warm desk lamp over the piece (the only shadow caster), a little
    // blue night from the shop window, and almost nothing else. The lamp can be switched off (the title).
    this.sky = new THREE.HemisphereLight(0x5d7aa8, 0x120c08, 0.42)
    this.scene.add(this.sky)
    this.key = new THREE.SpotLight(LAMP_COLOR, LAMP_POWER, 0, 0.6, 0.62, 1.15)
    this.key.castShadow = true
    const map = opts.lowPower ? 1024 : 2048
    this.key.shadow.mapSize.set(map, map)
    this.key.shadow.bias = -0.0004
    this.key.shadow.normalBias = 0.03
    this.scene.add(this.key, this.key.target)
    this.moon = new THREE.DirectionalLight(0x8fb0e0, 0.32)
    this.moon.position.set(-14, 10, 6)
    this.scene.add(this.moon)
    // Day Trips are out of the shop, in daylight: a high sun and a table that only catches shadow.
    this.sun = new THREE.DirectionalLight(0xfff1dc, 2)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(map, map)
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.02
    this.sun.visible = false
    this.scene.add(this.sun, this.sun.target)
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.2 }))
    this.ground.rotation.x = -Math.PI / 2
    this.ground.receiveShadow = true
    this.ground.visible = false
    this.scene.add(this.ground)

    // The workbench under the plinth: dark oiled wood that only shows where the lamp reaches,
    // fading into the night at its edges.
    const deskTex = walnutTexture(512, [58, 40, 28], 71, 22)
    deskTex.repeat.set(5, 5)
    this.desk = new THREE.Mesh(
      new THREE.CircleGeometry(30, 64),
      new THREE.MeshStandardMaterial({ map: deskTex, roughness: 0.62, metalness: 0, alphaMap: radialFadeTexture(256, 0.3), transparent: true, depthWrite: false, envMapIntensity: 0.3 }),
    )
    this.desk.rotation.x = -Math.PI / 2
    this.desk.receiveShadow = true
    this.desk.renderOrder = -2
    this.scene.add(this.desk)
    this.plinthMat = new THREE.MeshPhysicalMaterial({ color: 0x2d5a86, roughness: 0.55, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.4 })
    this.keep.add(this.plinthMat)
    this.scene.add(this.plinth, this.cat.root)

    this.scene.add(this.board)

    // The ball: polished steel.
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 48, 32), ballById('steel').material())
    this.ball.castShadow = true
    this.scene.add(this.ball)

    // Aim indicator: a bold arrow in the launch direction and a power ring around the ball.
    const dot = dotTexture()
    const beadGeo = new THREE.CircleGeometry(1, 16)
    beadGeo.rotateX(-Math.PI / 2)
    this.arrowMat = aimArrowMaterial()
    // A unit-wide quad, laid flat along +x; scaled to the arrow's length each frame.
    const arrowGeo = new THREE.PlaneGeometry(1, 1)
    arrowGeo.rotateX(-Math.PI / 2)
    arrowGeo.translate(0.5, 0, 0)
    this.arrow = new THREE.Mesh(arrowGeo, this.arrowMat)
    this.arrow.frustumCulled = false
    this.arrow.renderOrder = 3
    this.arcMat = powerArcMaterial()
    const arcGeo = new THREE.RingGeometry(BALL_R + 0.16, BALL_R + 0.36, 96, 1)
    this.arc = new THREE.Mesh(arcGeo, this.arcMat)
    this.arc.rotation.x = -Math.PI / 2
    // The arc starts at the launch direction (+x in the aim group's frame).
    this.arc.rotation.z = -Math.PI / 2
    this.arc.renderOrder = 3
    this.aim.add(this.arrow, this.arc)
    this.aim.visible = false
    this.scene.add(this.aim)

    // Ghost of the previous shot: faint graphite dots, and a ring where it stopped.
    this.ghost = new THREE.InstancedMesh(
      beadGeo,
      new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.32, depthWrite: false, alphaMap: dot }),
      600,
    )
    this.ghost.frustumCulled = false
    this.ghost.count = 0
    this.ghost.renderOrder = 2
    const endGeo = new THREE.RingGeometry(BALL_R * 0.92, BALL_R * 1.02, 48)
    endGeo.rotateX(-Math.PI / 2)
    this.ghostEnd = new THREE.Mesh(endGeo, new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.3, depthWrite: false }))
    this.ghostEnd.visible = false
    this.scene.add(this.ghost, this.ghostEnd)

    // The sink: a burst of brass glints and a ripple of light across the wood (skipped with reduced motion).
    const dot2 = dotTexture()
    const sparkGeo = new THREE.PlaneGeometry(1, 1)
    this.sparks = new THREE.InstancedMesh(
      sparkGeo,
      new THREE.MeshBasicMaterial({ color: 0xffe1a0, alphaMap: dot2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      SPARKS,
    )
    this.sparks.frustumCulled = false
    this.sparks.count = 0
    this.sparks.renderOrder = 4
    const rippleGeo = new THREE.RingGeometry(0.92, 1, 72)
    rippleGeo.rotateX(-Math.PI / 2)
    this.ripple = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xffd98f, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))
    this.ripple.visible = false
    this.ripple.renderOrder = 4
    this.scene.add(this.sparks, this.ripple)

    this.buildEnvironment()
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.lost = true
    })
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false
      this.dayEnv = null
      this.buildEnvironment()
      if (this.level) this.setLevel(this.level)
    })
  }

  private buildEnvironment() {
    // A small warm workshop for reflections: plaster walls, a tall north window, and a lamp over the bench.
    // Steel and brass pick up its light, so the pieces read as objects in a room, not on a page.
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const room = new THREE.Scene()
    const mats: THREE.Material[] = []
    const box = (w: number, h: number, d: number, color: number, x: number, y: number, z: number, emissive = 0, intensity = 0, side: THREE.Side = THREE.FrontSide) => {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 1, emissive, emissiveIntensity: intensity, side })
      mats.push(mat)
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
      m.position.set(x, y, z)
      room.add(m)
      return m
    }
    // The shop after closing: dark walls, a moonlit window, shelves of other pieces in silhouette,
    // and the desk lamp over the bench. Steel and brass pick up the lamp and a cool edge from the window.
    box(40, 22, 40, 0x1a2638, 0, 9, 0, 0x16263b, 0.5, THREE.BackSide) // the shop in the dark
    box(40, 0.2, 40, 0x2a1d14, 0, -1.9, 0) // the floorboards
    box(0.2, 9, 7, 0xffffff, -19.8, 9, -4, 0x9ab8e6, 2.2) // the moonlit window
    box(5, 0.4, 3.2, 0xffffff, 6, 15, 4, 0xffcf8a, 14) // the desk lamp's shade, glowing underneath
    box(26, 0.2, 26, 0xffffff, 0, 19.7, -4, 0xf2d2a2, 2.4) // lamplight thrown up on the ceiling: what the ball mostly reflects
    box(40, 13, 0.2, 0xffffff, 0, 12, 19.8, 0xead0a6, 1.5) // the lamplit wall behind the player: the steel ball's face
    box(30, 9, 0.2, 0xffffff, 2, 13, -19.7, 0xd9b585, 1.1) // the lamplit wall above the bench
    box(30, 6, 0.4, 0x2b2017, 0, 1.2, -19.4) // the bench back
    box(26, 0.3, 1.4, 0x5a3e28, 0, 9, -19, 0x3a2614, 0.3) // a shelf of finished pieces
    room.add(new THREE.AmbientLight(0xffffff, 0.45))
    const rt = pmrem.fromScene(room, 0.03)
    this.env?.dispose()
    this.env = rt.texture
    this.scene.environment = this.theme ? this.daylight() : this.env
    this.scene.environmentIntensity = 0.7
    room.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) m.geometry.dispose()
    })
    for (const m of mats) m.dispose()
    pmrem.dispose()
  }

  /** The lacquered timber for a collection (field, rails and the inlaid stringing), made once. */
  private finish(id: CollectionId) {
    let f = this.finishes.get(id)
    if (f) return f
    const spec: Finish = FINISHES[id] ?? FINISHES.basics
    const fieldTex = walnutTexture(512, spec.field, spec.seed, spec.lines)
    const railTex = walnutTexture(512, spec.rail, spec.seed + 3, spec.lines)
    f = {
      // Hand-rubbed lacquer: a satin body with a thin clear coat that catches the window.
      field: new THREE.MeshPhysicalMaterial({ map: fieldTex, roughness: 0.55, metalness: 0, clearcoat: 0.42, clearcoatRoughness: 0.32, envMapIntensity: 0.6 }),
      rail: new THREE.MeshPhysicalMaterial({ map: railTex, roughness: 0.48, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.26, envMapIntensity: 0.7 }),
      stringing: new THREE.MeshStandardMaterial({ color: spec.stringing, roughness: 0.5, metalness: 0, envMapIntensity: 0.5 }),
    }
    this.finishes.set(id, f)
    this.keep.add(f.field)
    this.keep.add(f.rail)
    this.keep.add(f.stringing)
    return f
  }

  /** A burst of brass glints and a ring of light at the pocket (the moment the ball drops). */
  burst(x: number, y: number) {
    this.burstAt = 0
    this.ripple.position.copy(w3(x, y, 0.03))
    this.ripple.visible = true
    this.sparkState = []
    let seed = 17
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
    for (let i = 0; i < SPARKS; i++) {
      const a = (i / SPARKS) * Math.PI * 2 + rnd() * 0.4
      const out = 1.6 + rnd() * 3.2
      this.sparkState.push({
        x: x + Math.cos(a) * POCKET_R,
        y: 0.05,
        z: -(y + Math.sin(a) * POCKET_R),
        vx: Math.cos(a) * out,
        vy: 3 + rnd() * 4.5,
        vz: -Math.sin(a) * out,
        life: 0.45 + rnd() * 0.45,
        age: 0,
        size: 0.1 + rnd() * 0.12,
      })
    }
  }

  /** Play the board's arrival: it is set down on the table from just above. */
  intro() {
    this.introT = 0
    this.applyIntro()
  }

  private introLift(): number {
    const t = Math.min(1, this.introT)
    // Ease out with the faintest settle at the end.
    const k = 1 - Math.pow(1 - t, 3)
    const settle = t > 0.75 ? Math.sin(((t - 0.75) / 0.25) * Math.PI) * 0.03 : 0
    return (1 - k) * 1.6 - settle
  }

  private applyIntro() {
    const lift = this.introT < 1 ? this.introLift() : 0
    this.board.position.y = lift
    this.ball.position.y = this.ballY + lift
    if (this.contact) {
      // The contact shadow stays on the table and darkens as the board comes down.
      this.contact.position.y = -SLAB_D - 0.05 - lift
      ;(this.contact.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - Math.min(1, lift / 1.6))
    }
  }

  private animate(dt: number) {
    // The lamp, with the faintest life in its filament.
    this.flickerT += dt
    const flicker = this.still ? 1 : 1 + Math.sin(this.flickerT * 7.3) * 0.012 + Math.sin(this.flickerT * 17.1) * 0.008
    if (this.swell > 0) this.swell = Math.max(0, this.swell - dt / 0.9)
    const surge = this.swellPeak * Math.sin(Math.min(1, this.swell) * Math.PI * 0.5) ** 2
    this.key.intensity = LAMP_POWER * this.lamp * flicker * (1 + surge)
    if (!this.theme) this.sky.intensity = 0.42 + (1 - this.lamp) * 0.25
    this.cat.update(dt, this.still)
    for (const k of this.kickers) {
      if (k.pulse <= 0) continue
      k.pulse = Math.max(0, k.pulse - dt / 0.28)
      const s = 1 + Math.sin(k.pulse * Math.PI) * 0.16
      k.ring.scale.set(s, s, 1 + (s - 1) * 1.6)
      // A place's kicker may carry a light: it flashes with the kick (an arcade bumper's lamp).
      // It pops on at the hit and fades with the swell, like a bumper lamp.
      if (k.flash) k.flash.emissiveIntensity = (k.base ?? 0) + Math.sqrt(k.pulse) * 2.6
    }
    this.stepGlide(dt)
    if (this.introT < 1) {
      this.introT = Math.min(1, this.introT + dt / 0.42)
      this.applyIntro()
    }
    if (this.burstAt < 0) return
    this.burstAt += dt
    const t = this.burstAt
    // Ring of light: grows from the rim and fades.
    const u = Math.min(1, t / 0.75)
    const sc = POCKET_R * (1 + u * 2.4)
    this.ripple.scale.set(sc, 1, sc)
    ;(this.ripple.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - u) * (1 - u)
    let n = 0
    for (const p of this.sparkState) {
      p.age += dt
      if (p.age > p.life) continue
      p.vy -= 22 * dt
      p.x += p.vx * dt
      p.y = Math.max(0.03, p.y + p.vy * dt)
      p.z += p.vz * dt
      const k = 1 - p.age / p.life
      this.dummy.position.set(p.x, p.y, p.z)
      this.dummy.quaternion.copy(this.camera.quaternion)
      this.dummy.scale.setScalar(p.size * (0.4 + k))
      this.dummy.updateMatrix()
      this.sparks.setMatrixAt(n++, this.dummy.matrix)
    }
    this.sparks.count = n
    this.sparks.instanceMatrix.needsUpdate = true
    if (t > BURST_LIFE && n === 0) {
      this.burstAt = -1
      this.ripple.visible = false
      this.sparks.count = 0
    }
  }

  /** Build the board for a level. Previous geometry is disposed. */
  setLevel(level: LevelDef) {
    this.level = level
    this.machine = null
    for (const child of [...this.board.children]) {
      this.board.remove(child)
      disposeTree(child, this.keep)
    }
    const theme = themeFor(level)
    this.applyLook(theme)
    if (theme) {
      this.buildPlace(level, theme)
      return
    }
    const { w, h } = level.size
    const g = this.board
    const fin = this.finish(level.collection)
    this.mats.walnut = fin.field
    this.mats.rail = fin.rail
    this.burstAt = -1
    this.ripple.visible = false
    this.sparks.count = 0

    // Walnut playing surface with the pocket cut through it. Bevel is inset so edges land on the board bounds.
    const bev = 0.09
    const shape = new THREE.Shape()
    shape.moveTo(bev, bev)
    shape.lineTo(w - bev, bev)
    shape.lineTo(w - bev, h - bev)
    shape.lineTo(bev, h - bev)
    shape.closePath()
    const hole = new THREE.Path()
    hole.absarc(level.pocket.x, level.pocket.y, POCKET_R + bev, 0, Math.PI * 2, true)
    shape.holes.push(hole)
    // Tunnel mouths go through the board too.
    for (const t of level.tunnels ?? []) {
      const mouth = new THREE.Path()
      mouth.absarc(t.x1, t.y1, TUNNEL_R + bev, 0, Math.PI * 2, true)
      shape.holes.push(mouth)
    }
    const slab = new THREE.ExtrudeGeometry(shape, { depth: SLAB_D - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 48 })
    slab.rotateX(-Math.PI / 2)
    slab.translate(0, -SLAB_D + bev, 0)
    planarUV(slab, 'z')
    const floor = new THREE.Mesh(slab, this.mats.walnut)
    floor.receiveShadow = true
    floor.castShadow = true
    g.add(floor)

    // Walnut rails around the edge (with gaps where the level opens).
    for (const r of buildRails(level)) {
      // Side rails run on into the corner pieces they meet, so their rounded ends never show as a notch
      // in the outline or its shadow (the physics keeps the exact pieces).
      let { cy, hy } = r
      if (r.side === 'left' || r.side === 'right') {
        const lo = r.cy - r.hy < 1e-6 && !gapAt(level, 'near', r.side === 'left' ? 0 : w) ? 0.3 : 0
        const hi = r.cy + r.hy > h - 1e-6 && !gapAt(level, 'far', r.side === 'left' ? 0 : w) ? 0.3 : 0
        cy += (hi - lo) / 2
        hy += (hi + lo) / 2
      }
      const geo = new RoundedBoxGeometry(r.hx * 2, RAIL_TOP + SLAB_D, hy * 2, 3, 0.16)
      geo.translate(r.cx, (RAIL_TOP - SLAB_D) / 2, -cy)
      planarUV(geo, r.side === 'near' || r.side === 'far' ? 'x' : 'z')
      const m = new THREE.Mesh(geo, this.mats.rail)
      m.castShadow = m.receiveShadow = true
      g.add(m)
    }

    // Brass corner caps where the rails meet (skipped where a corner is open).
    const capGeo = new RoundedBoxGeometry(RAIL_T * 0.86, 0.06, RAIL_T * 0.86, 2, 0.025)
    for (const [side, cx] of [['near', 0], ['near', w], ['far', 0], ['far', w]] as const) {
      if (gapAt(level, side, cx)) continue
      const cy = side === 'near' ? -RAIL_T / 2 : h + RAIL_T / 2
      const x = cx === 0 ? -RAIL_T / 2 : w + RAIL_T / 2
      const cap = new THREE.Mesh(capGeo.clone(), this.mats.brass)
      cap.position.copy(w3(x, cy, RAIL_TOP + 0.02))
      cap.castShadow = cap.receiveShadow = true
      g.add(cap)
    }
    capGeo.dispose()

    // Felt inlays and sloped marquetry panels, flush with the field.
    for (const f of level.felts ?? []) {
      const m = new THREE.Mesh(panelGeometry(f, level.pocket, POCKET_R + 0.09, 3), this.mats.felt)
      m.position.y = 0.006
      m.receiveShadow = true
      g.add(m)
    }
    for (const sl of level.slopes ?? []) {
      const mat = new THREE.MeshPhysicalMaterial({ map: slopeTexture(sl.w, sl.h, sl.dir), roughness: 0.5, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.3, envMapIntensity: 0.6 })
      const m = new THREE.Mesh(panelGeometry(sl, level.pocket, POCKET_R + 0.09), mat)
      m.position.y = 0.004
      m.receiveShadow = true
      g.add(m)
    }

    // Polished glass panels: a deep cool tint under a mirror-bright clear coat.
    for (const gl of level.glass ?? []) {
      const mat = new THREE.MeshPhysicalMaterial({ map: glassTexture(gl.w, gl.h), roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.5 })
      const m = new THREE.Mesh(panelGeometry(gl, level.pocket, POCKET_R + 0.09), mat)
      m.position.y = 0.005
      m.receiveShadow = true
      g.add(m)
    }

    // Inlaid stringing: a pale line just inside the rails, interrupted where a panel or the pocket meets it.
    const inset = 0.34
    const sw = 0.055
    const zones = [...(level.felts ?? []), ...(level.slopes ?? []), ...(level.glass ?? [])]
    const pr = POCKET_R + 0.25
    const lines: Array<{ along: 'x' | 'y'; at: number; a: number; b: number }> = [
      { along: 'x', at: inset, a: inset, b: w - inset },
      { along: 'x', at: h - inset, a: inset, b: w - inset },
      { along: 'y', at: inset, a: inset, b: h - inset },
      { along: 'y', at: w - inset, a: inset, b: h - inset },
    ]
    for (const ln of lines) {
      const cuts: Array<[number, number]> = []
      for (const z of zones) {
        const [lo, hi, c0, c1] = ln.along === 'x' ? [z.y - z.h / 2, z.y + z.h / 2, z.x - z.w / 2, z.x + z.w / 2] : [z.x - z.w / 2, z.x + z.w / 2, z.y - z.h / 2, z.y + z.h / 2]
        if (ln.at >= lo - 0.1 && ln.at <= hi + 0.1) cuts.push([c0 - 0.12, c1 + 0.12])
      }
      const pc = ln.along === 'x' ? level.pocket.y : level.pocket.x
      const pa = ln.along === 'x' ? level.pocket.x : level.pocket.y
      if (Math.abs(pc - ln.at) < pr) {
        const half = Math.sqrt(pr * pr - (pc - ln.at) ** 2)
        cuts.push([pa - half, pa + half])
      }
      for (const [a, b] of subtract(ln.a, ln.b, cuts)) {
        const len = b - a
        const geo = ln.along === 'x' ? new THREE.PlaneGeometry(len, sw) : new THREE.PlaneGeometry(sw, len)
        geo.rotateX(-Math.PI / 2)
        const m = new THREE.Mesh(geo, fin.stringing)
        m.position.copy(ln.along === 'x' ? w3((a + b) / 2, ln.at, 0.008) : w3(ln.at, (a + b) / 2, 0.008))
        m.receiveShadow = true
        g.add(m)
      }
    }

    // A soft contact shadow where the board sits on the table, under the cast shadow.
    const sw2 = w + RAIL_T * 2 + 2.4
    const sh2 = h + RAIL_T * 2 + 2.4
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(sw2, sh2),
      new THREE.MeshBasicMaterial({ color: 0x2a1d12, alphaMap: contactShadowTexture(sh2 / sw2), transparent: true, opacity: 0.55, depthWrite: false }),
    )
    contact.rotation.x = -Math.PI / 2
    contact.position.copy(w3(w / 2, h / 2, -SLAB_D - 0.05))
    contact.renderOrder = -1
    g.add(contact)
    this.contact = contact

    this.buildPlinth(level)

    // The pocket: dark cup, a brass lip.
    // The cup stops at the plinth (the plinth's top would otherwise show through its floor).
    const cupDepth = Math.min(CUP_DEPTH, SLAB_D - 0.02)
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(POCKET_R, POCKET_R * 0.96, cupDepth, 48, 1, true), this.mats.cup)
    cup.position.copy(w3(level.pocket.x, level.pocket.y, -cupDepth / 2 + 0.01))
    const floorDisc = new THREE.Mesh(new THREE.CircleGeometry(POCKET_R, 40), new THREE.MeshStandardMaterial({ color: 0x0d0907, roughness: 1, envMapIntensity: 0.05 }))
    floorDisc.rotation.x = -Math.PI / 2
    floorDisc.position.copy(w3(level.pocket.x, level.pocket.y, -cupDepth + 0.02))
    floorDisc.receiveShadow = true
    const rim = new THREE.Mesh(new THREE.TorusGeometry(POCKET_R + 0.03, 0.065, 12, 64), this.rimMat)
    rim.rotation.x = -Math.PI / 2
    rim.position.copy(w3(level.pocket.x, level.pocket.y, -0.015))
    rim.receiveShadow = true
    g.add(cup, floorDisc, rim)

    // Ceramic blocks.
    for (const b of level.blocks ?? []) {
      const geo = new RoundedBoxGeometry(b.w, BLOCK_H + 0.1, b.h, 3, Math.min(0.16, Math.min(b.w, b.h) * 0.3))
      const m = new THREE.Mesh(geo, this.mats.ceramic)
      m.position.copy(w3(b.x, b.y, (BLOCK_H - 0.1) / 2))
      m.rotation.y = ((b.rot ?? 0) * Math.PI) / 180
      m.castShadow = m.receiveShadow = true
      g.add(m)
    }

    // Brass posts: turned profile with a domed cap and a collar.
    for (const p of level.posts ?? []) {
      const r = p.r
      const pts = [
        new THREE.Vector2(0, -0.05),
        new THREE.Vector2(r * 1.08, -0.05),
        new THREE.Vector2(r * 1.08, 0.08),
        new THREE.Vector2(r, 0.12),
        new THREE.Vector2(r, POST_H - 0.22),
        new THREE.Vector2(r * 0.96, POST_H - 0.12),
        new THREE.Vector2(r * 0.8, POST_H - 0.03),
        new THREE.Vector2(r * 0.45, POST_H + 0.02),
        new THREE.Vector2(0, POST_H + 0.03),
      ]
      const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), this.mats.brass)
      m.position.copy(w3(p.x, p.y, 0))
      m.castShadow = m.receiveShadow = true
      g.add(m)
    }

    // Brass deflector bars.
    for (const s of level.bars ?? []) {
      const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1)
      const geo = new RoundedBoxGeometry(len + BAR_R * 2, BAR_H, BAR_R * 2, 3, BAR_R * 0.95)
      const m = new THREE.Mesh(geo, this.mats.brass)
      m.position.copy(w3((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, BAR_H / 2))
      m.rotation.y = Math.atan2(s.y2 - s.y1, s.x2 - s.x1)
      m.castShadow = m.receiveShadow = true
      g.add(m)
      // Small brass feet at each end.
      for (const [x, y] of [
        [s.x1, s.y1],
        [s.x2, s.y2],
      ]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(BAR_R * 1.5, BAR_R * 1.7, 0.12, 20), this.mats.brass)
        foot.position.copy(w3(x, y, 0.04))
        foot.receiveShadow = true
        g.add(foot)
      }
    }

    // Kickers: a turned brass core in a ring of live rubber.
    this.kickers = []
    for (const k of level.kickers ?? []) {
      const r = k.r
      const core = r - 0.2
      const pts = [
        new THREE.Vector2(0, -0.05),
        new THREE.Vector2(core * 1.12, -0.05),
        new THREE.Vector2(core * 1.12, 0.1),
        new THREE.Vector2(core, 0.14),
        new THREE.Vector2(core, POST_H - 0.26),
        new THREE.Vector2(core * 0.9, POST_H - 0.14),
        new THREE.Vector2(core * 0.55, POST_H - 0.04),
        new THREE.Vector2(0, POST_H - 0.02),
      ]
      const post = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), this.mats.brass)
      post.position.copy(w3(k.x, k.y, 0))
      post.castShadow = post.receiveShadow = true
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.17, 0.17, 14, 48), this.mats.rubber)
      ring.rotation.x = -Math.PI / 2
      ring.position.copy(w3(k.x, k.y, KICK_RING_Y))
      ring.castShadow = ring.receiveShadow = true
      g.add(post, ring)
      this.kickers.push({ x: k.x, y: k.y, ring, pulse: 0 })
    }

    // Curved brass rails: an arc of the deflector bars' section, with a foot at each end.
    for (const a of level.arcs ?? []) {
      const a0 = (a.from * Math.PI) / 180
      let span = ((a.to - a.from) * Math.PI) / 180
      while (span <= 0) span += Math.PI * 2
      const shape = new THREE.Shape()
      const ro = a.r + BAR_R
      const ri = a.r - BAR_R
      shape.absarc(a.x, a.y, ro, a0, a0 + span, false)
      shape.absarc(a.x, a.y, ri, a0 + span, a0, true)
      shape.closePath()
      const bevel = 0.05
      const geo = new THREE.ExtrudeGeometry(shape, { depth: BAR_H - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, curveSegments: Math.max(24, Math.round(span * 24)) })
      geo.rotateX(-Math.PI / 2)
      geo.translate(0, bevel, 0)
      const m = new THREE.Mesh(geo, this.mats.brass)
      m.castShadow = m.receiveShadow = true
      g.add(m)
      for (const e of [a0, a0 + span]) {
        const ex = a.x + Math.cos(e) * a.r
        const ey = a.y + Math.sin(e) * a.r
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(BAR_R, BAR_R, BAR_H, 20), this.mats.brass)
        cap.position.copy(w3(ex, ey, BAR_H / 2))
        cap.castShadow = cap.receiveShadow = true
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(BAR_R * 1.5, BAR_R * 1.7, 0.12, 20), this.mats.brass)
        foot.position.copy(w3(ex, ey, 0.04))
        foot.receiveShadow = true
        g.add(cap, foot)
      }
    }

    // Tunnels: a mouth through the board with an enamel lip, and a brass hood where the ball comes up,
    // open toward its heading. Each pair shares an enamel colour.
    for (const [i, t] of (level.tunnels ?? []).entries()) {
      const enamel = new THREE.MeshPhysicalMaterial({ color: TUNNEL_ENAMEL[i % TUNNEL_ENAMEL.length], roughness: 0.25, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.9 })
      const depth = SLAB_D - 0.02
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(TUNNEL_R, TUNNEL_R * 0.94, depth, 40, 1, true), this.mats.cup)
      cup.position.copy(w3(t.x1, t.y1, -depth / 2 + 0.01))
      const floorDisc = new THREE.Mesh(new THREE.CircleGeometry(TUNNEL_R, 32), new THREE.MeshStandardMaterial({ color: 0x0b0806, roughness: 1, envMapIntensity: 0.05 }))
      floorDisc.rotation.x = -Math.PI / 2
      floorDisc.position.copy(w3(t.x1, t.y1, -depth + 0.02))
      const lip = new THREE.Mesh(new THREE.TorusGeometry(TUNNEL_R + 0.05, 0.11, 12, 56), enamel)
      lip.rotation.x = -Math.PI / 2
      lip.position.copy(w3(t.x1, t.y1, -0.01))
      lip.receiveShadow = true
      g.add(cup, floorDisc, lip)

      const hood = new THREE.Group()
      const hr = BALL_R + 0.2
      const dome = new THREE.Mesh(new THREE.SphereGeometry(hr, 32, 12, 0, Math.PI, 0, Math.PI / 2), this.mats.brass.clone())
      ;(dome.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
      const band = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.07, 10, 28, Math.PI), enamel)
      band.rotation.x = Math.PI / 2
      band.position.y = 0.04
      hood.add(dome, band)
      hood.position.copy(w3(t.x2, t.y2, 0))
      hood.rotation.y = ((t.dir - 90) * Math.PI) / 180
      hood.traverse((o) => {
        const mm = o as THREE.Mesh
        if (mm.isMesh) mm.castShadow = mm.receiveShadow = true
      })
      g.add(hood)
    }

    // The desk lamp hangs above and to the right, behind the piece, so shadows fall toward the player
    // and the near-left corner of the plinth sits at the soft edge of its pool.
    const cx = w / 2
    const cy = h / 2
    const lampH = 30
    this.key.position.copy(w3(cx + w * 0.42, cy + h * 0.38, lampH))
    this.key.target.position.copy(w3(cx, cy - h * 0.06, 0))
    const reach = Math.hypot(w + RAIL_T * 2 + PLINTH_M * 2, h + RAIL_T * 2 + PLINTH_M * 2) / 2
    const dist = this.key.position.distanceTo(this.key.target.position)
    this.key.angle = Math.min(1.05, Math.atan((reach + 7) / dist))
    const cam = this.key.shadow.camera
    cam.near = 4
    cam.far = 80
    cam.updateProjectionMatrix()
    this.key.shadow.needsUpdate = true
    this.desk.position.copy(w3(cx, cy, -SLAB_D - PLINTH_H - 0.01))

    this.setGhost(null)
    this.layout()
  }

  /**
   * Switch between the model shop (lamp, moonlight, desk, plinth) and a place's daylight. Everything a
   * place changes is put back for a shop board, so every shop piece looks exactly as it did.
   */
  /** The daylight reflection map (made once; remade after a lost context). */
  private daylight(): THREE.Texture {
    if (this.dayEnv) return this.dayEnv
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.dayEnv = pmrem.fromScene(room, 0.035).texture
    room.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
      }
    })
    pmrem.dispose()
    return this.dayEnv
  }

  private applyLook(theme: Theme | null) {
    this.theme = theme
    const place = !!theme
    this.scene.environment = theme ? this.daylight() : this.env
    this.key.visible = !place
    this.moon.visible = !place
    this.desk.visible = !place
    this.plinth.visible = !place
    this.sun.visible = place
    this.ground.visible = place
    const ripple = this.ripple.material as THREE.MeshBasicMaterial
    const sparks = this.sparks.material as THREE.MeshBasicMaterial
    if (!theme) {
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping
      this.renderer.toneMappingExposure = 1.0
      this.scene.environmentIntensity = 0.7
      this.sky.color.setHex(0x5d7aa8)
      this.sky.groundColor.setHex(0x120c08)
      ripple.color.setHex(0xffd98f)
      ripple.blending = THREE.AdditiveBlending
      sparks.color.setHex(0xffe1a0)
      sparks.blending = THREE.AdditiveBlending
      ;(this.ghost.material as THREE.MeshBasicMaterial).color.setHex(PALETTE.ink)
      ;(this.ghostEnd.material as THREE.MeshBasicMaterial).color.setHex(PALETTE.ink)
      this.placeGlow = []
      return
    }
    const look = theme.look
    this.renderer.toneMapping = look.toneMapping === 'neutral' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = look.exposure
    this.scene.environmentIntensity = look.env
    this.sky.color.setHex(look.hemi[0])
    this.sky.groundColor.setHex(look.hemi[1])
    this.sky.intensity = look.hemi[2]
    this.sun.color.setHex(look.key[0])
    this.sun.intensity = look.key[1]
    const shadow = this.ground.material as THREE.ShadowMaterial
    shadow.color.setHex(look.shadow[0])
    shadow.opacity = look.shadow[1]
    // On a bright board an additive glow vanishes: the ripple and the glints take the place's accent instead.
    // The previous-shot trace in the place's own ink, so it reads on a dark playfield as well as a pale one.
    ;(this.ghost.material as THREE.MeshBasicMaterial).color.setHex(look.ghost)
    ;(this.ghostEnd.material as THREE.MeshBasicMaterial).color.setHex(look.ghost)
    ripple.color.setHex(look.ripple)
    ripple.blending = THREE.NormalBlending
    sparks.color.setHex(look.ripple)
    sparks.blending = THREE.NormalBlending
    ripple.needsUpdate = sparks.needsUpdate = true
  }

  /** A Day Trip: the theme models and dresses the board; the shop cat comes along and sleeps on a corner. */
  private buildPlace(level: LevelDef, theme: Theme) {
    const { w, h } = level.size
    for (const child of [...this.plinth.children]) {
      this.plinth.remove(child)
      disposeTree(child, this.keep)
    }
    this.contact = null
    this.kickers = []
    this.burstAt = -1
    this.ripple.visible = false
    this.sparks.count = 0
    const built = theme.build(level, this.board)
    this.placeGlow = built.glow
    this.machine = built.machine ?? null
    this.machine?.update(0, {})
    this.kickers = (built.kickers ?? []).map((k) => ({ ...k, pulse: 0, base: k.flash?.emissiveIntensity ?? 0 }))
    this.ground.position.y = -theme.look.depth - 0.06

    // The cat: asleep on the near-left corner of the rail, a visitor from the shop.
    this.cat.root.position.copy(w3(-RAIL_T / 2 + 0.05, -RAIL_T / 2 + 0.1, PLACE_RAIL_TOP))
    this.cat.root.rotation.y = 0.35
    this.cat.root.scale.setScalar(1.25)

    // A high sun from behind the player's left shoulder, sized to the board.
    const cx = w / 2
    const cy = h / 2
    this.sun.position.copy(w3(cx - 6, cy - 3, 20))
    this.sun.target.position.copy(w3(cx, cy, 0))
    const ext = Math.max(w, h) * 0.75 + 3 + theme.look.margin
    const cam = this.sun.shadow.camera
    cam.left = -ext
    cam.right = ext
    cam.top = ext
    cam.bottom = -ext
    cam.near = 1
    cam.far = 60
    cam.updateProjectionMatrix()
    this.sun.shadow.needsUpdate = true

    this.setGhost(null)
    this.layout()
  }

  /** Pose the contraption at time t of a shot, given when each part went off (nothing fired: as built). */
  setMachine(t: number, fired: Record<string, number>, spins: Record<string, Float32Array> = {}) {
    this.machine?.update(t, fired, spins)
  }

  /** Swap the ball's look. Size, weight and roll are unchanged. */
  setBallSkin(id: BallId) {
    if (id === this.ballSkin) return
    this.ballSkin = id
    const old = this.ball.material as THREE.Material
    this.ball.material = ballById(id).material()
    old.dispose()
  }

  /** The painted plinth under the board, with a gilt line round its top, the maker's plate, and the cat. */
  private buildPlinth(level: LevelDef) {
    for (const child of [...this.plinth.children]) {
      this.plinth.remove(child)
      child.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.isMesh) {
          m.geometry.dispose()
          const mat = m.material as THREE.MeshStandardMaterial
          if (!this.keep.has(mat)) {
            mat.map?.dispose()
            mat.dispose()
          }
        }
      })
    }
    const { w, h } = level.size
    const pw = w + (RAIL_T + PLINTH_M) * 2
    const pd = h + (RAIL_T + PLINTH_M) * 2
    const body = new THREE.Mesh(new RoundedBoxGeometry(pw, PLINTH_H, pd, 4, 0.22), this.plinthMat)
    body.position.copy(w3(w / 2, h / 2, -SLAB_D - PLINTH_H / 2))
    body.castShadow = body.receiveShadow = true
    this.plinth.add(body)
    // A gilt line just under the top edge, painted by hand: four thin strips.
    const gilt = this.mats.brass
    const y = -SLAB_D - 0.2
    const strips: Array<[number, number, number, number]> = [
      [w / 2, -RAIL_T - PLINTH_M - 0.005, pw - 0.3, 0.05],
      [w / 2, h + RAIL_T + PLINTH_M + 0.005, pw - 0.3, 0.05],
    ]
    for (const [x, by, len, t] of strips) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, t, 0.02), gilt)
      m.position.copy(w3(x, by, y))
      this.plinth.add(m)
    }
    for (const bx of [-RAIL_T - PLINTH_M - 0.005, w + RAIL_T + PLINTH_M + 0.005]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, pd - 0.3), gilt)
      m.position.copy(w3(bx, h / 2, y))
      this.plinth.add(m)
    }
    this.plinth.add(this.makePlaque(level, w))
    // The cat sleeps on the near left corner, out of the way.
    const edge = RAIL_T + PLINTH_M * 0.5
    this.cat.root.position.copy(w3(-edge + 0.15, -edge + 0.25, -SLAB_D))
    this.cat.root.rotation.y = 0.35
    this.cat.root.scale.setScalar(1.9)
  }

  /** Brightness of the desk lamp, 0 (dark shop) to 1. */
  setLamp(v: number) {
    this.lamp = Math.max(0, Math.min(1, v))
  }

  get lampLevel() {
    return this.lamp
  }

  /** Let the cat react to how a shot went. A sink makes the lamp swell for a moment. */
  react(kind: Reaction) {
    if (!this.still && (kind === 'sink' || kind === 'dead-center')) {
      this.swell = 1
      this.swellPeak = kind === 'dead-center' ? 0.75 : 0.45
    }
    if (kind === 'bonk' || kind === 'fall') this.cat.startle(kind === 'bonk' ? 0.4 : -0.3)
    else if (kind === 'sink' || kind === 'dead-center' || kind === 'near') this.cat.twitch()
  }

  /** The live rubber nearest a contact swells for a moment. */
  kick(x: number, y: number) {
    let best: (typeof this.kickers)[number] | null = null
    let bd = Infinity
    for (const k of this.kickers) {
      const d = Math.hypot(k.x - x, k.y - y)
      if (d < bd) {
        bd = d
        best = k
      }
    }
    if (best && bd < 3) best.pulse = this.still ? 0 : 1
  }

  /** Each kicker's swell (0..1) and, where it has one, its lamp's brightness: for the test hooks. */
  kickerState() {
    return this.kickers.map((k) => ({ pulse: k.pulse, light: k.flash?.emissiveIntensity ?? null }))
  }

  /** Freeze all idle motion (reduced motion). Reactions still pose, without animating. */
  setStill(v: boolean) {
    this.still = v
  }

  private makePlaque(level: LevelDef, w: number): THREE.Mesh {
    // Drawn at 4x the plate's on-screen size so the engraving stays crisp on a phone.
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 128
    const g = c.getContext('2d')!
    const fill = g.createLinearGradient(0, 0, 0, 128)
    fill.addColorStop(0, '#f1d28c')
    fill.addColorStop(1, '#c99d52')
    g.fillStyle = fill
    g.fillRect(0, 0, 512, 128)
    // A fine inset border, like a stamped plate.
    g.strokeStyle = 'rgba(70,50,24,0.55)'
    g.lineWidth = 4
    g.strokeRect(12, 12, 488, 104)
    const label = `No. ${String(level.number).padStart(2, '0')}`
    g.font = '700 84px "Space Mono", ui-monospace, monospace'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    // Engraved: a light lip below the cut, then the dark cut itself.
    g.fillStyle = 'rgba(255,236,196,0.55)'
    g.fillText(label, 256, 69)
    g.fillStyle = '#2b1f10'
    g.fillText(label, 256, 66)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    // Less mirror-like than the posts, so the engraving reads at any angle.
    const mat = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.15, roughness: 0.5, envMapIntensity: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 })
    const geo = new THREE.PlaneGeometry(3.2, 0.8)
    const m = new THREE.Mesh(geo, mat)
    // On the front face of the plinth, centred.
    m.position.set(w / 2, -SLAB_D - PLINTH_H / 2, RAIL_T + PLINTH_M + 0.012)
    return m
  }

  /** Viewport size in CSS pixels, and the rectangle the board should fill. */
  resize(width: number, height: number, fit: Rect, dpr: number) {
    this.size = { w: width, h: height }
    this.fit = fit
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(width, height, false)
    this.layout()
  }

  /** Frame the board inside the fit rectangle with a fixed, gently tilted orthographic view. */
  private layout() {
    if (!this.level) return
    const { w, h } = this.level.size
    const target = w3(w / 2, h / 2, 0)
    const dir = new THREE.Vector3(Math.sin(CAMERA_YAW) * Math.cos(CAMERA_ELEVATION), Math.sin(CAMERA_ELEVATION), Math.cos(CAMERA_YAW) * Math.cos(CAMERA_ELEVATION))
    this.camera.position.copy(target).addScaledVector(dir, 60)
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(target)
    this.camera.updateMatrixWorld(true)
    const inv = this.camera.matrixWorldInverse
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    // Frame the piece on its plinth: the plinth's sides and front face are part of the object.
    // A place frames its cutaway block, plus a little room for the dressing on its far corners.
    const look = this.theme?.look
    const m = look ? RAIL_T + 0.2 + look.margin : RAIL_T + PLINTH_M
    const far = look ? h + m : h + RAIL_T + 0.3
    const zLow = look ? -look.depth : -SLAB_D - PLINTH_H
    const zHigh = look ? PLACE_RAIL_TOP + look.headroom : RAIL_TOP
    for (const x of [-m, w + m]) {
      for (const y of [-m, far]) {
        for (const z of [zLow, zHigh]) {
          const p = w3(x, y, z).applyMatrix4(inv)
          minX = Math.min(minX, p.x)
          maxX = Math.max(maxX, p.x)
          minY = Math.min(minY, p.y)
          maxY = Math.max(maxY, p.y)
        }
      }
    }
    const f = this.fit
    const s = Math.max((maxX - minX) / Math.max(1, f.w), (maxY - minY) / Math.max(1, f.h))
    const cxb = (minX + maxX) / 2
    const cyb = (minY + maxY) / 2
    const to = { left: cxb - (f.x + f.w / 2) * s, top: cyb + (f.y + f.h / 2) * s, s }
    if (this.glide) this.glide.to = to
    else this.applyFrame(to)
  }

  private frame = { left: 0, top: 0, s: 1 }
  private glide: { from: { left: number; top: number; s: number }; to: { left: number; top: number; s: number }; t: number; dur: number } | null = null

  private applyFrame(fr: { left: number; top: number; s: number }) {
    this.frame = { ...fr }
    this.camera.left = fr.left
    this.camera.right = fr.left + this.size.w * fr.s
    this.camera.top = fr.top
    this.camera.bottom = fr.top - this.size.h * fr.s
    this.camera.near = 1
    this.camera.far = 140
    this.camera.updateProjectionMatrix()
  }

  /** Move the framing to a new rectangle over a moment (the walk up to the bench when the lamp goes on). */
  glideTo(fit: Rect, seconds: number) {
    if (seconds <= 0 || !this.level) {
      this.glide = null
      this.fit = fit
      this.layout()
      return
    }
    this.glide = { from: { ...this.frame }, to: { ...this.frame }, t: 0, dur: seconds }
    this.fit = fit
    this.layout()
  }

  private stepGlide(dt: number) {
    const g = this.glide
    if (!g) return
    g.t += dt
    const u = Math.min(1, g.t / g.dur)
    const k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
    const s = Math.exp(Math.log(g.from.s) + (Math.log(g.to.s) - Math.log(g.from.s)) * k)
    // Keep the board's centre on a straight path while the scale changes.
    const cx = (a: { left: number; s: number }) => a.left + (this.size.w * a.s) / 2
    const cy = (a: { top: number; s: number }) => a.top - (this.size.h * a.s) / 2
    const mx = cx(g.from) + (cx(g.to) - cx(g.from)) * k
    const my = cy(g.from) + (cy(g.to) - cy(g.from)) * k
    this.applyFrame({ left: mx - (this.size.w * s) / 2, top: my + (this.size.h * s) / 2, s })
    if (u >= 1) this.glide = null
  }

  /** World units per CSS pixel at the current framing. */
  unitsPerPixel(): number {
    return (this.camera.right - this.camera.left) / this.size.w
  }

  /** Convert a CSS-pixel point to board coordinates on the playing surface. */
  screenToBoard(px: number, py: number): { x: number; y: number } | null {
    const ndc = new THREE.Vector2((px / this.size.w) * 2 - 1, -(py / this.size.h) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    const hit = new THREE.Vector3()
    this.plane.constant = -BALL_R
    if (!this.raycaster.ray.intersectPlane(this.plane, hit)) return null
    return { x: hit.x, y: -hit.z }
  }

  /** Convert board coordinates (at ball-centre height) to CSS pixels. */
  boardToScreen(x: number, y: number): { x: number; y: number } {
    const p = w3(x, y, BALL_R).project(this.camera)
    return { x: ((p.x + 1) / 2) * this.size.w, y: ((1 - p.y) / 2) * this.size.h }
  }

  /** Place the ball. `drop` lowers it (into the pocket or off the edge); `scale` shrinks it for resets. */
  setBall(x: number, y: number, drop = 0, scale = 1, visible = true) {
    this.ball.visible = visible && scale > 0.001
    this.ball.position.copy(w3(x, y, BALL_R - drop))
    this.ballY = BALL_R - drop
    if (this.introT < 1) this.ball.position.y += this.introLift()
    this.ball.scale.setScalar(Math.max(0.001, scale))
  }

  /** Roll the ball by a board-space displacement (rotation only). */
  rollBall(dx: number, dy: number) {
    const d = Math.hypot(dx, dy)
    if (d < 1e-6) return
    const axis = new THREE.Vector3(-dy, 0, -dx).normalize()
    this.ballQuat.setFromAxisAngle(axis, d / BALL_R)
    this.ball.quaternion.premultiply(this.ballQuat)
  }

  /** Show the aim for a launch angle (degrees) and power, or hide it. */
  setAim(at: { x: number; y: number } | null, angle = 0, power = 0, armed = true) {
    if (!at) {
      this.aim.visible = false
      return
    }
    this.aim.visible = true
    this.aim.position.copy(w3(at.x, at.y, 0.035))
    this.aim.rotation.set(0, (angle * Math.PI) / 180, 0)
    this.arcMat.uniforms.uPower.value = armed ? power : 0
    this.arcMat.uniforms.uOpacity.value = armed ? 1 : 0.55
    // The arrow grows with power; an unarmed pull (too short to launch) shows only the ring.
    this.arrow.visible = armed
    const len = 1.6 + 6.2 * power
    const start = BALL_R + AIM.gap
    const pad = AIM.edge + 0.04
    const total = len + AIM.headLength + pad * 2
    const width = (AIM.headWidth + pad) * 2
    // The quad spans [start - pad, start + len + head + pad] along x.
    this.arrow.position.set(start - pad, 0, 0)
    ;(this.arrowMat.uniforms.uSize.value as THREE.Vector2).set(total, width)
    this.arrowMat.uniforms.uPad.value = pad
    this.arrowMat.uniforms.uLen.value = len
    this.arrowMat.uniforms.uPower.value = power
  }

  /** Lay a faint dotted trace along a previous shot's path (interleaved x,y frames). */
  setGhost(frames: Float32Array | null, end?: { x: number; y: number } | null) {
    if (!frames || frames.length < 4) {
      this.ghost.count = 0
      this.ghostEndOn = false
      this.ghostEnd.visible = false
      return
    }
    const spacing = 0.36
    let acc = spacing * 0.5
    let n = 0
    const max = 600
    for (let i = 2; i < frames.length && n < max; i += 2) {
      const x0 = frames[i - 2]
      const y0 = frames[i - 1]
      const x1 = frames[i]
      const y1 = frames[i + 1]
      const seg = Math.hypot(x1 - x0, y1 - y0)
      // A jump between frames is a tunnel, not a path across the board: leave it out of the trace.
      if (seg > 1) {
        acc = spacing * 0.5
        continue
      }
      let along = acc
      while (along <= seg && n < max) {
        const t = seg > 0 ? along / seg : 0
        this.dummy.position.copy(w3(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.02))
        this.dummy.scale.setScalar(0.075)
        this.dummy.updateMatrix()
        this.ghost.setMatrixAt(n++, this.dummy.matrix)
        along += spacing
      }
      acc = along - seg
    }
    this.ghost.count = n
    this.ghost.instanceMatrix.needsUpdate = true
    this.ghostEndOn = !!end
    if (end) this.ghostEnd.position.copy(w3(end.x, end.y, 0.02))
    this.ghostEnd.visible = this.ghostOn && this.ghostEndOn
  }

  setGhostVisible(v: boolean) {
    this.ghostOn = v
    this.ghost.visible = v
    this.ghostEnd.visible = v && this.ghostEndOn
  }

  /** Brightness of the pocket rim's glint (0..1). */
  setRimGlow(v: number) {
    for (const m of this.placeGlow) m.emissiveIntensity = v * 0.55
    this.rimMat.emissiveIntensity = v * 0.55
  }

  render() {
    const now = performance.now()
    const dt = Math.min(0.05, (now - this.clock) / 1000)
    this.clock = now
    this.animate(dt)
    if (this.lost) return
    this.renderer.render(this.scene, this.camera)
  }
}
