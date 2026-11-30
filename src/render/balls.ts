import * as THREE from 'three'
import { canvasTexture, rng } from './kit'

/**
 * Cosmetic balls. Every one is the same size and weight and rolls exactly the
 * same; only the look changes. `swatch` is the CSS used for pickers and the
 * wordmark dot.
 */

export type BallId = 'steel' | 'marble' | 'gumball' | 'moon'

export interface BallSkin {
  id: BallId
  name: string
  /** One dry line for the picker. */
  note: string
  swatch: string
  material(): THREE.Material
}

function marbleTexture() {
  return canvasTexture('ball:marble', 256, 128, (g, w, h) => {
    g.fillStyle = '#e8f3f6'
    g.fillRect(0, 0, w, h)
    // The cat's-eye: three ribbons twisting round the middle.
    const cols = ['#1f8fbf', '#f2a33a', '#e5484d']
    cols.forEach((c, i) => {
      g.fillStyle = c
      g.beginPath()
      for (let x = 0; x <= w; x += 4) {
        const y = h / 2 + Math.sin((x / w) * Math.PI * 2 + (i * Math.PI * 2) / 3) * h * 0.26
        const t = 5 + 4 * Math.sin((x / w) * Math.PI * 4 + i)
        if (x === 0) g.moveTo(x, y - t)
        else g.lineTo(x, y - t)
      }
      for (let x = w; x >= 0; x -= 4) {
        const y = h / 2 + Math.sin((x / w) * Math.PI * 2 + (i * Math.PI * 2) / 3) * h * 0.26
        const t = 5 + 4 * Math.sin((x / w) * Math.PI * 4 + i)
        g.lineTo(x, y + t)
      }
      g.closePath()
      g.fill()
    })
  })
}

function moonTexture() {
  return canvasTexture('ball:moon', 256, 128, (g, w, h) => {
    g.fillStyle = '#c9c7c0'
    g.fillRect(0, 0, w, h)
    const r = rng(11)
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)'
      g.fillRect(r() * w, r() * h, 2, 2)
    }
    // Maria and craters.
    for (let i = 0; i < 7; i++) {
      g.fillStyle = 'rgba(90,88,84,0.28)'
      g.beginPath()
      g.ellipse(r() * w, h * 0.2 + r() * h * 0.6, 10 + r() * 22, 8 + r() * 14, r() * 3, 0, Math.PI * 2)
      g.fill()
    }
    for (let i = 0; i < 30; i++) {
      const x = r() * w
      const y = h * 0.12 + r() * h * 0.76
      const s = 2 + r() * 6
      g.fillStyle = 'rgba(70,68,64,0.35)'
      g.beginPath()
      g.arc(x, y, s, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = 'rgba(255,255,255,0.35)'
      g.lineWidth = 1
      g.beginPath()
      g.arc(x - 0.6, y - 0.6, s, Math.PI * 0.9, Math.PI * 1.7)
      g.stroke()
    }
  })
}

function gumTexture() {
  return canvasTexture('ball:gum', 128, 64, (g, w, h) => {
    g.fillStyle = '#e23c4b'
    g.fillRect(0, 0, w, h)
    const r = rng(5)
    for (let i = 0; i < 260; i++) {
      g.fillStyle = 'rgba(255,220,225,0.18)'
      g.fillRect(r() * w, r() * h, 1.5, 1.5)
    }
  })
}

export const BALLS: BallSkin[] = [
  {
    id: 'steel',
    name: 'Steel',
    note: 'The original. Reliable.',
    swatch: 'radial-gradient(circle at 35% 35%, #fff 0 12%, #c9cfd1 30%, #7d878b 100%)',
    material: () => new THREE.MeshStandardMaterial({ color: 0xe3e8ec, metalness: 0.72, roughness: 0.16, envMapIntensity: 1.8 }),
  },
  {
    id: 'marble',
    name: 'Marble',
    note: 'Lost in 1987. Found.',
    swatch: 'radial-gradient(circle at 35% 30%, #fff 0 10%, transparent 11%), linear-gradient(155deg, #e8f3f6 0 34%, #1f8fbf 35% 42%, #f2a33a 43% 52%, #e5484d 53% 60%, #e8f3f6 61%)',
    material: () => new THREE.MeshPhysicalMaterial({ map: marbleTexture(), roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.1 }),
  },
  {
    id: 'gumball',
    name: 'Gumball',
    note: 'Do not chew.',
    swatch: 'radial-gradient(circle at 35% 32%, #ffd6db 0 10%, #e23c4b 32%, #a81f2e 100%)',
    material: () => new THREE.MeshPhysicalMaterial({ map: gumTexture(), roughness: 0.32, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.18, envMapIntensity: 0.8 }),
  },
  {
    id: 'moon',
    name: 'Moon',
    note: 'Smaller than advertised.',
    swatch: 'radial-gradient(circle at 62% 40%, #8f8c85 0 9%, transparent 10%), radial-gradient(circle at 30% 64%, #9a978f 0 7%, transparent 8%), radial-gradient(circle at 38% 34%, #f2f0ea 0 10%, #c9c7c0 40%, #8d8a83 100%)',
    material: () => new THREE.MeshStandardMaterial({ map: moonTexture(), roughness: 0.95, metalness: 0, envMapIntensity: 0.4 }),
  },
]

export function ballById(id: string | null | undefined): BallSkin {
  return BALLS.find((b) => b.id === id) ?? BALLS[0]
}
