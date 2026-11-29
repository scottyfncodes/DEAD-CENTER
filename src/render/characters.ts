import * as THREE from 'three'

/**
 * The two residents of the shop after closing: a night watchman with a torch, who turns to follow
 * every shot and reacts to how it ends, and a cat asleep on the plinth, who mostly doesn't care.
 * Built from a handful of rounded primitives so they read as hand-made miniatures at phone size.
 * Units are board units (the ball is 0.6 across the radius); y is up.
 */

export type Reaction = 'sink' | 'dead-center' | 'near' | 'miss' | 'fall' | 'bonk' | 'lights'

const SKIN = 0xefc29b
const UNIFORM = 0x3b6ea5
const UNIFORM_DARK = 0x24476e
const CAP = 0x15263b
const BRASS = 0xd8ae58

function mat(color: number, rough = 0.75, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra })
}

function shadowy<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    const m = c as THREE.Mesh
    if (m.isMesh) {
      m.castShadow = true
      m.receiveShadow = true
    }
  })
  return o
}

/** Ease toward a target angle along the short way round. */
function approachAngle(a: number, b: number, k: number) {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * k
}

export class Watchman {
  readonly root = new THREE.Group()
  private body = new THREE.Group()
  private head = new THREE.Group()
  private cap = new THREE.Group()
  private armR = new THREE.Group()
  readonly torch: THREE.SpotLight
  private yaw = 0
  private target = new THREE.Vector3()
  private react: { kind: Reaction; t: number } | null = null
  private t = Math.random() * 10
  /** 0..1: how lit the torch is (off while the shop lamp is off on the title). */
  private torchOn = 1

  constructor() {
    const uniform = mat(UNIFORM, 0.85)
    const dark = mat(UNIFORM_DARK, 0.85)
    const skin = mat(SKIN, 0.7)
    const black = mat(0x1a1410, 0.6)
    const brass = new THREE.MeshStandardMaterial({ color: BRASS, roughness: 0.35, metalness: 0.9 })

    // Legs and boots.
    for (const x of [-0.17, 0.17]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.62, 12), dark)
      leg.position.set(x, 0.36, 0)
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.14, 4, 10), black)
      boot.rotation.x = Math.PI / 2
      boot.position.set(x, 0.08, 0.06)
      this.root.add(leg, boot)
    }
    // Torso: a stout coat with a belt and two brass buttons.
    const coat = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.5, 6, 16), uniform)
    coat.position.y = 0.98
    coat.scale.set(1, 1, 0.82)
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.08, 20), black)
    belt.position.y = 0.82
    belt.scale.set(1, 1, 0.84)
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.03), brass)
    buckle.position.set(0, 0.82, 0.31)
    this.body.add(coat, belt, buckle)
    for (const y of [1.02, 1.2]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), brass)
      b.position.set(0, y, 0.3)
      this.body.add(b)
    }
    // Left arm hangs; right arm holds the torch out in front.
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.42, 4, 10), uniform)
    armL.position.set(-0.43, 1.02, 0)
    armL.rotation.z = 0.18
    this.body.add(armL)
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 4, 10), uniform)
    upper.rotation.x = -1.15
    upper.position.set(0, -0.06, 0.18)
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), skin)
    hand.position.set(0, -0.2, 0.44)
    const torchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.34, 12), black)
    torchBody.rotation.x = Math.PI / 2
    torchBody.position.set(0, -0.17, 0.56)
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.07, 14), new THREE.MeshBasicMaterial({ color: 0xfff1c2 }))
    lens.position.set(0, -0.17, 0.735)
    this.armR.add(upper, hand, torchBody, lens)
    this.armR.position.set(0.42, 1.24, 0)
    this.body.add(this.armR)

    // Head: face, a nose, eyes, a proper moustache, and a peaked cap with a brass badge.
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), skin)
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mat(0xe2a882, 0.7))
    nose.position.set(0, -0.02, 0.29)
    const tache = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.2, 4, 8), mat(0x5a3a26, 0.9))
    tache.rotation.z = Math.PI / 2
    tache.position.set(0, -0.1, 0.27)
    this.head.add(face, nose, tache)
    for (const x of [-0.1, 0.1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.033, 8, 6), black)
      eye.position.set(x, 0.06, 0.27)
      this.head.add(eye)
    }
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.29, 0.2, 20), mat(CAP, 0.8))
    crown.position.y = 0.2
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.07, 20), mat(CAP, 0.8))
    top.position.y = 0.33
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16, 1, false, -Math.PI / 2, Math.PI), black)
    brim.scale.set(1.25, 1, 1)
    brim.position.set(0, 0.12, 0.2)
    const badge = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), brass)
    badge.scale.set(1, 1, 0.4)
    badge.position.set(0, 0.22, 0.3)
    this.cap.add(crown, top, brim, badge)
    this.head.add(this.cap)
    this.head.position.y = 1.72
    this.body.add(this.head)
    this.root.add(this.body)
    shadowy(this.root)

    // The torch: a real light (no shadow, cheap): a small warm pool that follows the ball.
    this.torch = new THREE.SpotLight(0xffe6b0, 0, 14, 0.32, 0.7, 1.2)
    this.torch.castShadow = false
    this.torch.position.set(0, -0.17, 0.75)
    this.armR.add(this.torch, this.torch.target)
    this.torch.target.position.set(0, -0.8, 4)
  }

  /** Where he looks (world space). */
  lookAt(p: THREE.Vector3) {
    this.target.copy(p)
  }

  setTorch(v: number) {
    this.torchOn = v
  }

  play(kind: Reaction) {
    this.react = { kind, t: 0 }
  }

  update(dt: number, still: boolean) {
    this.t += dt
    const pos = this.root.getWorldPosition(new THREE.Vector3())
    const want = Math.atan2(this.target.x - pos.x, this.target.z - pos.z)
    this.yaw = approachAngle(this.yaw, want, still ? 1 : Math.min(1, dt * 5))
    this.body.rotation.y = this.yaw
    // Point the torch arm down at the target.
    const flat = Math.hypot(this.target.x - pos.x, this.target.z - pos.z)
    const pitch = Math.atan2(1.3 - this.target.y, Math.max(0.5, flat))
    this.armR.rotation.x = still ? pitch * 0.6 : THREE.MathUtils.lerp(this.armR.rotation.x, pitch * 0.6, Math.min(1, dt * 6))
    this.torch.target.position.set(0, -0.6 - flat * 0.25, 4)

    // Idle: breathing and the odd glance.
    let bob = still ? 0 : Math.sin(this.t * 1.6) * 0.012
    let lean = 0
    let headYaw = still ? 0 : Math.sin(this.t * 0.37) * 0.12
    let headPitch = 0
    let capTip = 0
    let flash = 1
    const r = this.react
    if (r && !still) {
      r.t += dt
      const t = r.t
      switch (r.kind) {
        case 'sink':
        case 'dead-center': {
          // A little hop (two for dead center) and the torch raised.
          const hops = r.kind === 'dead-center' ? 2 : 1
          const per = 0.36
          if (t < per * hops) bob += Math.sin(((t % per) / per) * Math.PI) * 0.28
          this.armR.rotation.x -= Math.min(1, t * 4) * Math.max(0, 1 - (t - 0.9) * 2) * 0.9
          if (t > 1.6) this.react = null
          break
        }
        case 'near':
          // A sharp intake: leans in, then back.
          lean = Math.sin(Math.min(1, t / 0.7) * Math.PI) * 0.18
          if (t > 0.9) this.react = null
          break
        case 'miss':
          // Slow head shake.
          headYaw += Math.sin(t * 9) * 0.32 * Math.max(0, 1 - t / 1.1)
          if (t > 1.1) this.react = null
          break
        case 'fall':
          // Peers over the edge after it.
          headPitch = Math.sin(Math.min(1, t / 0.5) * Math.PI * 0.5) * 0.35 * Math.max(0, 1 - (t - 1) * 2)
          if (t > 1.5) this.react = null
          break
        case 'bonk':
          // Flinches back, cap jumps, torch flickers.
          lean = -Math.sin(Math.min(1, t / 0.5) * Math.PI) * 0.3
          capTip = Math.max(0, Math.sin(Math.min(1, t / 0.35) * Math.PI)) * 0.25
          flash = t < 0.5 ? (Math.sin(t * 60) > 0 ? 1 : 0.3) : 1
          if (t > 1) this.react = null
          break
        case 'lights':
          // Tips his cap to you.
          capTip = Math.sin(Math.min(1, t / 0.9) * Math.PI) * 0.45
          if (t > 1) this.react = null
          break
      }
    }
    this.body.position.y = bob
    this.body.rotation.x = lean
    this.head.rotation.set(headPitch, headYaw, 0)
    this.cap.position.y = capTip * 0.35
    this.cap.rotation.x = -capTip
    const on = this.torchOn * flash
    this.torch.intensity = 9 * on
  }
}

export class Cat {
  readonly root = new THREE.Group()
  private body: THREE.Mesh
  private head = new THREE.Group()
  private earL: THREE.Mesh
  private earR: THREE.Mesh
  private shut: THREE.Group
  private open: THREE.Group
  private tail: THREE.Mesh
  private t = Math.random() * 10
  /** Awake for this many more seconds (0: asleep). */
  private awake = 0
  private flick = -1
  private headLook = 0

  constructor() {
    const fur = mat(0xd97a3c, 0.95)
    const furDark = mat(0xa9541f, 0.95)
    const cream = mat(0xf6dcc0, 0.95)
    const black = mat(0x1d140e, 0.6)
    // A loaf: the body tucked into a soft brick, facing out from the plinth.
    this.body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), fur)
    this.body.scale.set(0.95, 0.62, 1.2)
    this.body.position.set(0, 0.31, -0.1)
    const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.32), furDark)
    saddle.scale.set(0.96, 0.64, 1.18)
    saddle.position.set(0, 0.33, -0.12)
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), cream)
    chest.scale.set(1, 0.85, 0.7)
    chest.position.set(0, 0.26, 0.42)
    for (const x of [-0.13, 0.13]) {
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), cream)
      paw.scale.set(1, 0.65, 1.3)
      paw.position.set(x, 0.06, 0.55)
      this.root.add(paw)
    }
    // Tail curled round the side and over the front paws.
    this.tail = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.085, 8, 24, Math.PI * 0.95), fur)
    this.tail.rotation.x = Math.PI / 2
    this.tail.rotation.z = -0.15
    this.tail.scale.set(1, 1.1, 1)
    this.tail.position.set(0, 0.09, 0.02)
    // Head at the front, eyes shut, ears up: the shape everyone knows.
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), fur)
    skull.scale.set(1.08, 0.92, 0.95)
    const stripe = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.25), furDark)
    stripe.scale.set(0.6, 0.95, 0.96)
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), cream)
    muzzle.scale.set(1.2, 0.72, 0.8)
    muzzle.position.set(0, -0.09, 0.22)
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(0xd9727a, 0.6))
    nose.position.set(0, -0.04, 0.32)
    const earGeo = new THREE.ConeGeometry(0.15, 0.34, 3)
    this.earL = new THREE.Mesh(earGeo, fur)
    this.earR = new THREE.Mesh(earGeo, fur)
    this.earL.position.set(-0.18, 0.3, -0.02)
    this.earR.position.set(0.18, 0.3, -0.02)
    this.earL.rotation.set(-0.25, 0, 0.38)
    this.earR.rotation.set(-0.25, 0, -0.38)
    const inner = mat(0xf0a0a0, 0.9)
    for (const ear of [this.earL, this.earR]) {
      const pink = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 3), inner)
      pink.position.set(0, -0.03, 0.05)
      ear.add(pink)
    }
    this.shut = new THREE.Group()
    this.open = new THREE.Group()
    for (const x of [-0.11, 0.11]) {
      const lid = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 4, 10, Math.PI), black)
      lid.rotation.z = Math.PI
      lid.position.set(x, 0.04, 0.275)
      this.shut.add(lid)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mat(0xc9d64a, 0.3))
      eye.scale.set(1, 1.15, 0.5)
      eye.position.set(x, 0.04, 0.265)
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), black)
      pupil.scale.set(0.5, 1.5, 0.5)
      pupil.position.set(x, 0.04, 0.295)
      this.open.add(eye, pupil)
    }
    this.open.visible = false
    this.head.add(skull, stripe, muzzle, nose, this.earL, this.earR, this.shut, this.open)
    this.head.position.set(0, 0.62, 0.32)
    this.root.add(this.body, saddle, chest, this.tail, this.head)
    shadowy(this.root)
  }

  /** Something loud: wake for a moment and glare in that direction (radians, local). */
  startle(lookYaw = 0) {
    this.awake = 2.6
    this.headLook = lookYaw
  }

  /** One ear twitches (a sink, a near thing). Asleep throughout. */
  twitch() {
    this.flick = 0
  }

  update(dt: number, still: boolean) {
    this.t += dt
    const breathe = still ? 0 : Math.sin(this.t * ((Math.PI * 2) / 3.2)) * 0.03
    this.body.scale.y = 0.62 + breathe
    let up = 0
    if (this.awake > 0 && !still) {
      this.awake -= dt
      up = Math.min(1, (2.6 - this.awake) / 0.18) * Math.min(1, this.awake / 0.5)
    } else this.awake = 0
    // Asleep: chin dropped a little. Awake: head up, turned, eyes open, ears forward.
    this.head.position.y = 0.6 + up * 0.12 + breathe * 0.5
    this.head.rotation.set(0.32 - up * 0.42, up * this.headLook, 0)
    this.open.visible = up > 0.4
    this.shut.visible = !this.open.visible
    this.earL.rotation.z = 0.38 - up * 0.18
    this.earR.rotation.z = -0.38 + up * 0.18
    this.tail.rotation.z = -0.15 + (still ? 0 : Math.sin(this.t * 0.5) * 0.05) + up * 0.25
    if (this.flick >= 0 && !still) {
      this.flick += dt
      this.earR.rotation.x = Math.sin(Math.min(1, this.flick / 0.22) * Math.PI * 2) * 0.5
      if (this.flick > 0.25) {
        this.flick = -1
        this.earR.rotation.x = 0
      }
    } else this.earR.rotation.x = 0
  }
}
