import * as THREE from 'three'

/**
 * The shop's one resident after closing: a cat asleep on the plinth, who mostly doesn't care.
 * Built from a handful of rounded primitives so it reads as a hand-made miniature at phone size.
 * Units are board units (the ball is 0.6 across the radius); y is up.
 */

export type Reaction = 'sink' | 'dead-center' | 'near' | 'miss' | 'fall' | 'bonk' | 'lights'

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
    const cream = mat(0xfff1e0, 0.9)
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
