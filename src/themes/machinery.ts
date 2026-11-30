import * as THREE from 'three'
import type { LevelDef, MachinePart } from '../levels/types'
import { BALL_R, TUNNEL_R } from '../physics/constants'
import { BAT_R, CHUTE_TOP, DOMINO_HT, DOMINO_HW, GATE_R, GATE_UP, dominoFall, gateLift, swingPose } from '../physics/machine'
import { lathe, put, roundedBox, w3 } from '../render/kit'
import type { MachineView } from './types'

/**
 * Contraptions as drawn: every part is posed from the same timing functions the solver used
 * (physics/machine.ts), so a barrier is exactly where the ball found it, a domino falls exactly
 * when it stopped being a wall, and a chute's track is the ride the ball takes. A place supplies
 * the materials; the shapes are shared.
 */

export interface MachineStyle {
  /** A button: its collar and the cap that goes down. */
  button: { collar: THREE.Material; cap: THREE.MeshStandardMaterial }
  /** A bell: the dome, and the stand it sits on. */
  bell: { dome: THREE.MeshStandardMaterial; stand: THREE.Material }
  /** A barrier: the striped arm (a texture running along it, one repeat per unit), and its post. */
  gate: { arm: THREE.Material; post: THREE.Material; lamp: THREE.MeshStandardMaterial }
  bat: { paddle: THREE.Material; hub: THREE.Material }
  domino: { body: THREE.Material; face: THREE.Material }
  /** A chute: its track, the clear lift tube, the legs and stilts, and the lip round the mouth. */
  chute: { track: THREE.Material[]; tube: THREE.Material; stilt: THREE.Material; lip: THREE.Material[] }
}

/** How tall a domino stands, and how high the swinging parts are (the ball's centre is at BALL_R). */
export const DOMINO_H = 1.3
const GATE_H = 0.56
const BAT_H = 0.5
/** The lift's tube starts this high, so the ball rolls in under it to the mouth. */
const TUBE_FROM = 1.35
/** The track: width of its floor, height of its sides. */
const TRACK_W = 1.04
const TRACK_SIDE = 0.22

type Chute = Extract<MachinePart, { kind: 'chute' }>

/** Points along a chute's track with the height of its floor at each (top of the tower down to the floor at the exit). */
export function trackPoints(c: Chute): Array<{ x: number; y: number; h: number }> {
  const pts = [{ x: c.x1, y: c.y1 }, ...c.path, { x: c.x2, y: c.y2 }]
  let total = 0
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  let d = 0
  return pts.map((p, i) => {
    if (i) d += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y)
    return { ...p, h: CHUTE_TOP * (1 - d / total) }
  })
}

/** How far a domino leans when it has fallen: onto whatever is in front of it, or flat. */
function leanFor(p: Extract<MachinePart, { kind: 'domino' }>, all: MachinePart[]): number {
  const ux = Math.cos((p.fall * Math.PI) / 180)
  const uy = Math.sin((p.fall * Math.PI) / 180)
  let lean = Math.PI / 2
  for (const q of all) {
    if (q === p || (q.kind !== 'domino' && q.kind !== 'bell')) continue
    const dx = q.x - p.x
    const dy = q.y - p.y
    const ahead = dx * ux + dy * uy
    const side = Math.abs(-dx * uy + dy * ux)
    if (ahead <= 0 || side > DOMINO_HW + 0.3) continue
    // The near face of what's in front: a fallen domino lies flat (its top at its thickness), a bell stands.
    const face = ahead - (q.kind === 'bell' ? q.r : -DOMINO_HT) - DOMINO_HT
    const top = q.kind === 'bell' ? 0.62 : DOMINO_HT * 2 + 0.02
    if (face > DOMINO_H) continue
    // Tip the domino until its top edge reaches that face (or rests on top of it).
    const reach = Math.max(0, face)
    const a = Math.asin(Math.min(1, reach / DOMINO_H))
    const resting = Math.acos(Math.min(1, top / DOMINO_H))
    lean = Math.min(lean, Math.max(a, Math.min(resting, Math.PI / 2)))
  }
  return lean
}

/** Model every part of a level's contraption into `g`, and return the handle that poses them. */
export function buildMachinery(level: LevelDef, g: THREE.Group, s: MachineStyle): MachineView {
  const parts = level.machine ?? []
  const updates: Array<(t: number, fired: Record<string, number>) => void> = []

  for (const p of parts) {
    if (p.kind === 'button') {
      const at = w3(p.x, p.y, 0)
      put(g, new THREE.CylinderGeometry(p.r, p.r * 1.04, 0.07, 40), s.button.collar, at.clone().setY(0.035), false)
      const cap = put(g, new THREE.CylinderGeometry(p.r * 0.74, p.r * 0.78, 0.13, 40), s.button.cap, at.clone().setY(0.07 + 0.065), false)
      const glow = s.button.cap.clone()
      cap.material = glow
      updates.push((t, fired) => {
        const f = fired[p.id]
        const k = f === undefined || t < f ? 0 : Math.min(1, (t - f) / 0.07)
        cap.position.y = 0.07 + 0.065 - k * 0.09
        glow.emissiveIntensity = f === undefined || t < f ? 0 : Math.max(0.25, 1.4 * Math.exp(-(t - f) * 3))
      })
    } else if (p.kind === 'bell') {
      const root = new THREE.Group()
      root.position.copy(w3(p.x, p.y, 0))
      g.add(root)
      put(root, new THREE.CylinderGeometry(p.r * 0.95, p.r, 0.12, 32), s.bell.stand, new THREE.Vector3(0, 0.06, 0))
      put(root, new THREE.CylinderGeometry(0.07, 0.07, 0.25, 10), s.bell.stand, new THREE.Vector3(0, 0.24, 0))
      const swing = new THREE.Group()
      swing.position.y = 0.36
      root.add(swing)
      const dome = s.bell.dome.clone()
      const r = p.r
      put(
        swing,
        lathe(
          [
            [0, 0],
            [r, 0],
            [r * 0.98, 0.08],
            [r * 0.86, 0.2],
            [r * 0.62, 0.3],
            [r * 0.3, 0.35],
            [0, 0.36],
          ],
          32,
        ),
        dome,
      )
      // The striker on top, and its little lever.
      put(swing, new THREE.SphereGeometry(0.07, 12, 8), s.bell.stand, new THREE.Vector3(0, 0.4, 0))
      put(swing, new THREE.BoxGeometry(0.36, 0.05, 0.08), s.bell.stand, new THREE.Vector3(r * 0.5, 0.33, 0))
      updates.push((t, fired) => {
        const f = fired[p.id]
        const u = f === undefined || t < f ? -1 : t - f
        // Two rings, a shiver that dies away, and a flash of light off the dome.
        const shiver = u < 0 ? 0 : Math.sin(u * 46) * 0.09 * Math.exp(-u * 4.5)
        swing.rotation.z = shiver
        swing.rotation.x = shiver * 0.6
        dome.emissiveIntensity = u < 0 ? 0 : 1.1 * Math.exp(-u * 3.2)
      })
    } else if (p.kind === 'bat') {
      // A wooden paddle on a spindle: broad and flat, its face toward the swing.
      const pivot = new THREE.Group()
      pivot.position.copy(w3(p.x, p.y, 0))
      g.add(pivot)
      const arm = new THREE.Group()
      pivot.add(arm)
      const r = BAT_R
      const geo = roundedBox(p.length + r, BAT_H, r * 2, 0.08, 3)
      geo.translate((p.length + r) / 2 - r * 0.2, BAT_H / 2 + 0.2, 0)
      put(arm, geo, s.bat.paddle)
      put(pivot, new THREE.CylinderGeometry(0.34, 0.4, 0.95, 20), s.bat.hub, new THREE.Vector3(0, 0.475, 0))
      put(pivot, new THREE.SphereGeometry(0.22, 14, 10), s.bat.paddle, new THREE.Vector3(0, 1.0, 0))
      updates.push((t, fired) => {
        arm.rotation.y = swingPose(p, t, fired[p.id]).angle
      })
    } else if (p.kind === 'gate') {
      // A level-crossing barrier: a striped arm on a post that lifts, a counterweight behind, a lamp at the tip.
      const r = GATE_R
      const post = new THREE.Group()
      post.position.copy(w3(p.x, p.y, 0))
      post.rotation.y = (p.dir * Math.PI) / 180
      g.add(post)
      put(post, new THREE.CylinderGeometry(0.26, 0.32, GATE_H + 0.35, 18), s.gate.post, new THREE.Vector3(0, (GATE_H + 0.35) / 2, 0))
      put(post, new THREE.CylinderGeometry(0.36, 0.36, 0.08, 18), s.gate.post, new THREE.Vector3(0, 0.04, 0))
      // The arm hinges on the side of the post, at the height of the ball.
      const hinge = new THREE.Group()
      hinge.position.y = GATE_H
      post.add(hinge)
      const len = p.length + r
      const geo = new THREE.BoxGeometry(len, 0.26, r * 2)
      geo.translate(len / 2, 0, 0)
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute
      const pos = geo.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 1.6, uv.getY(i))
      put(hinge, geo, s.gate.arm)
      put(hinge, new THREE.BoxGeometry(0.7, 0.42, r * 2.4), s.gate.post, new THREE.Vector3(-0.5, 0, 0))
      put(hinge, new THREE.CylinderGeometry(0.12, 0.12, r * 2.6, 12).rotateX(Math.PI / 2), s.gate.post)
      const lamp = s.gate.lamp.clone()
      put(hinge, new THREE.SphereGeometry(0.13, 12, 8), lamp, new THREE.Vector3(len - 0.1, 0.2, 0))
      updates.push((t, fired) => {
        const k = gateLift(p, t, fired[p.id])
        hinge.rotation.z = (k * GATE_UP * Math.PI) / 180
        // The lamp blinks while the barrier is down; it goes dark as it lifts.
        lamp.emissiveIntensity = k > 0 ? 0 : Math.sin(t * 6) > 0 ? 1.2 : 0.15
      })
    } else if (p.kind === 'domino') {
      // A frame turned to the fall; a hinge on the bottom edge it falls over; the domino on the hinge.
      const frame = new THREE.Group()
      frame.position.copy(w3(p.x, p.y, 0))
      frame.rotation.y = (p.fall * Math.PI) / 180
      g.add(frame)
      const hinge = new THREE.Group()
      hinge.position.x = DOMINO_HT
      frame.add(hinge)
      const geo = roundedBox(DOMINO_HT * 2, DOMINO_H, DOMINO_HW * 2, 0.06, 3)
      geo.translate(-DOMINO_HT, DOMINO_H / 2, 0)
      put(hinge, geo, s.domino.body)
      // Pips on both broad faces: a line across the middle and a few spots each side.
      for (const side of [-1, 1]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(DOMINO_HW * 1.8, DOMINO_H * 0.9), s.domino.face)
        face.position.set(-DOMINO_HT + side * (DOMINO_HT + 0.004), DOMINO_H / 2, 0)
        face.rotation.y = side * (Math.PI / 2)
        hinge.add(face)
      }
      const lean = leanFor(p, parts)
      updates.push((t, fired) => {
        hinge.rotation.z = -lean * dominoFall(fired[p.id], t)
      })
    } else if (p.kind === 'chute') {
      buildChute(g, p, s)
    }
  }

  return {
    update(t, fired) {
      for (const u of updates) u(t, fired)
    },
  }
}

/** The mouth (a hole with a lip), the lift tower over it, and the track on its stilts down to the exit. */
function buildChute(g: THREE.Group, c: Chute, s: MachineStyle) {
  const [lipA, lipB] = s.chute.lip
  const depth = 0.8
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(TUNNEL_R, TUNNEL_R * 0.94, depth, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x18110c, roughness: 0.95, side: THREE.BackSide }))
  cup.position.copy(w3(c.x1, c.y1, -depth / 2 + 0.01))
  const floor = new THREE.Mesh(new THREE.CircleGeometry(TUNNEL_R, 32), new THREE.MeshStandardMaterial({ color: 0x0b0806, roughness: 1 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.copy(w3(c.x1, c.y1, -depth + 0.02))
  g.add(cup, floor)
  const lip = new THREE.Mesh(new THREE.TorusGeometry(TUNNEL_R + 0.05, 0.11, 12, 56), lipA)
  lip.rotation.x = -Math.PI / 2
  lip.position.copy(w3(c.x1, c.y1, 0))
  lip.castShadow = lip.receiveShadow = true
  g.add(lip)

  // The lift: four legs to a clear tube that starts above the ball, so it rolls in underneath.
  const tower = new THREE.Group()
  tower.position.copy(w3(c.x1, c.y1, 0))
  g.add(tower)
  const tr = TUNNEL_R + 0.12
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    put(tower, new THREE.CylinderGeometry(0.07, 0.08, CHUTE_TOP + 0.5, 8), s.chute.stilt, new THREE.Vector3(Math.cos(a) * tr, (CHUTE_TOP + 0.5) / 2, Math.sin(a) * tr))
  }
  const tubeH = CHUTE_TOP + BALL_R * 2 + 0.2 - TUBE_FROM
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(BALL_R + 0.12, BALL_R + 0.12, tubeH, 28, 1, true), s.chute.tube)
  tube.position.y = TUBE_FROM + tubeH / 2
  tower.add(tube)
  for (const y of [TUBE_FROM, TUBE_FROM + tubeH]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(BALL_R + 0.13, 0.06, 8, 28), lipB)
    band.rotation.x = Math.PI / 2
    band.position.y = y
    band.castShadow = true
    tower.add(band)
  }
  // A cap on the tower, with the track leaving from under it.
  put(tower, new THREE.CylinderGeometry(BALL_R + 0.3, BALL_R + 0.3, 0.14, 24), lipA, new THREE.Vector3(0, CHUTE_TOP + BALL_R * 2 + 0.32, 0))

  // The track: a U-channel per straight, with a round joint where it turns, on stilts.
  const pts = trackPoints(c)
  const [floorMat, sideMat] = s.chute.track
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len < 1e-6) continue
    const seg = new THREE.Group()
    seg.position.copy(w3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.h + b.h) / 2))
    seg.rotation.order = 'YZX'
    seg.rotation.y = Math.atan2(b.y - a.y, b.x - a.x)
    seg.rotation.z = Math.atan2(b.h - a.h, len)
    const run = Math.hypot(len, b.h - a.h)
    put(seg, new THREE.BoxGeometry(run + 0.02, 0.08, TRACK_W), floorMat, new THREE.Vector3(0, -0.04, 0))
    for (const side of [-1, 1]) put(seg, new THREE.BoxGeometry(run + 0.02, TRACK_SIDE, 0.07), sideMat, new THREE.Vector3(0, TRACK_SIDE / 2 - 0.06, side * (TRACK_W / 2)))
    g.add(seg)
    // Stilts every couple of units, wherever the track is high enough to need holding up.
    const n = Math.max(1, Math.round(len / 2.4))
    for (let k = i === 1 ? 1 : 0; k <= n; k++) {
      const u = k / n
      const h = a.h + (b.h - a.h) * u - 0.08
      if (h < 0.25) continue
      const x = a.x + (b.x - a.x) * u
      const y = a.y + (b.y - a.y) * u
      put(g, new THREE.CylinderGeometry(0.06, 0.07, h, 8), s.chute.stilt, w3(x, y, h / 2))
      put(g, new THREE.CylinderGeometry(0.16, 0.18, 0.05, 12), s.chute.stilt, w3(x, y, 0.025), false)
    }
    if (i < pts.length - 1) put(g, new THREE.CylinderGeometry(TRACK_W / 2 + 0.03, TRACK_W / 2 + 0.03, 0.1, 20), floorMat, w3(b.x, b.y, b.h - 0.05))
  }
  // From the tower's top down to the start of the track.
  put(g, new THREE.CylinderGeometry(TRACK_W / 2 + 0.03, TRACK_W / 2 + 0.03, 0.1, 20), floorMat, w3(c.x1, c.y1, CHUTE_TOP - 0.05))
}
