import { BAR_R, BALL_R, POCKET_R, RAIL_T, TUNNEL_R } from '../physics/constants'
import { buildRails } from '../physics/world'
import { BAT_R, DOMINO_HT, DOMINO_HW, GATE_R, WHEEL_ARM_R, WHEEL_HUB } from '../physics/machine'
import type { LevelDef } from '../levels/types'
import { themeFor } from '../themes'
import type { PlanColours } from '../themes/types'

/** The shop's colours for a plan; a Day Trip draws in its own place's colours. */
const SHOP: PlanColours = { floor: '#8a6246', rail: '#5f402b', block: '#efe8db', post: '#c7a466', bar: '#c7a466', ring: '#c7a466', hole: '#241a13' }

/**
 * A small top-down plan of a piece, drawn like an architect's sheet: walnut
 * board, ivory blocks, brass posts, glass, rubber, tunnels, contraptions and the pocket. Used on the Collection.
 */
export function planSVG(level: LevelDef): string {
  const place = themeFor(level)
  const c = place ? { ...place.plan, ...place.planFor?.(level) } : SHOP
  const { w, h } = level.size
  const m = RAIL_T + 0.6
  const vw = w + m * 2
  const vh = h + m * 2
  // Board space has +y away from the player; SVG y runs down, so flip.
  const X = (x: number) => +(x + m).toFixed(3)
  const Y = (y: number) => +(h - y + m).toFixed(3)
  const parts: string[] = []
  parts.push(`<rect x="${X(0)}" y="${Y(h)}" width="${w}" height="${h}" rx="0.25" fill="${c.floor}"/>`)
  // Surfaces first, under everything: baize panels, then sloped panels with chevrons pointing downhill.
  for (const f of level.felts ?? []) {
    parts.push(`<rect x="${X(f.x - f.w / 2)}" y="${Y(f.y + f.h / 2)}" width="${f.w}" height="${f.h}" rx="0.12" fill="${c.felt ?? '#3d5a48'}"/>`)
  }
  for (const s of level.slopes ?? []) {
    parts.push(`<rect x="${X(s.x - s.w / 2)}" y="${Y(s.y + s.h / 2)}" width="${s.w}" height="${s.h}" rx="0.12" fill="${c.slope ?? '#b48a5a'}"/>`)
    const a = (s.dir * Math.PI) / 180
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    const k = 0.45
    const step = 1.4
    const half = Math.max(s.w, s.h) / 2
    for (let t = -half + step / 2; t < half; t += step) {
      for (let q = -half + step / 2; q < half; q += step) {
        // Chevron centre, laid out along (downhill, across) and kept inside the panel.
        const cx = s.x + ux * t - uy * q
        const cy = s.y + uy * t + ux * q
        if (Math.abs(cx - s.x) > s.w / 2 - 0.45 || Math.abs(cy - s.y) > s.h / 2 - 0.45) continue
        const tip = [cx + ux * k * 0.5, cy + uy * k * 0.5]
        const l = [cx - ux * k * 0.5 - uy * k * 0.6, cy - uy * k * 0.5 + ux * k * 0.6]
        const r = [cx - ux * k * 0.5 + uy * k * 0.6, cy - uy * k * 0.5 - ux * k * 0.6]
        parts.push(`<polyline points="${X(l[0])},${Y(l[1])} ${X(tip[0])},${Y(tip[1])} ${X(r[0])},${Y(r[1])}" fill="none" stroke="${c.chevron ?? '#7a5532'}" stroke-width="0.12" stroke-linecap="round" stroke-linejoin="round"/>`)
      }
    }
  }
  for (const g of level.glass ?? []) {
    parts.push(`<rect x="${X(g.x - g.w / 2)}" y="${Y(g.y + g.h / 2)}" width="${g.w}" height="${g.h}" rx="0.12" fill="${c.glass ?? '#4b7b88'}" stroke="#a9d2d9" stroke-width="0.1"/>`)
  }
  for (const r of buildRails(level)) {
    parts.push(`<rect x="${X(r.cx - r.hx)}" y="${Y(r.cy + r.hy)}" width="${r.hx * 2}" height="${r.hy * 2}" rx="${place ? 0.42 : 0.3}" fill="${c.rail}"/>`)
  }
  for (const b of level.blocks ?? []) {
    parts.push(
      `<rect x="${X(b.x - b.w / 2)}" y="${Y(b.y + b.h / 2)}" width="${b.w}" height="${b.h}" rx="0.18" fill="${c.block}" stroke="rgba(0,0,0,0.16)" stroke-width="0.08" transform="rotate(${-(b.rot ?? 0)} ${X(b.x)} ${Y(b.y)})"/>`,
    )
  }
  for (const s of level.bars ?? []) {
    parts.push(`<line x1="${X(s.x1)}" y1="${Y(s.y1)}" x2="${X(s.x2)}" y2="${Y(s.y2)}" stroke="${c.bar}" stroke-width="${BAR_R * 2}" stroke-linecap="round"/>`)
  }
  for (const a of level.arcs ?? []) {
    let span = a.to - a.from
    while (span <= 0) span += 360
    const p0 = [a.x + Math.cos((a.from * Math.PI) / 180) * a.r, a.y + Math.sin((a.from * Math.PI) / 180) * a.r]
    const p1 = [a.x + Math.cos((a.to * Math.PI) / 180) * a.r, a.y + Math.sin((a.to * Math.PI) / 180) * a.r]
    // Board angles run counter-clockwise, as they look on the sheet too: SVG's sweep flag 0.
    parts.push(`<path d="M${X(p0[0])} ${Y(p0[1])} A${a.r} ${a.r} 0 ${span > 180 ? 1 : 0} 0 ${X(p1[0])} ${Y(p1[1])}" fill="none" stroke="#c7a466" stroke-width="${BAR_R * 2}" stroke-linecap="round"/>`)
  }
  for (const k of level.kickers ?? []) {
    parts.push(`<circle cx="${X(k.x)}" cy="${Y(k.y)}" r="${k.r - 0.17}" fill="none" stroke="#c8402f" stroke-width="0.34"/>`)
    parts.push(`<circle cx="${X(k.x)}" cy="${Y(k.y)}" r="${k.r - 0.36}" fill="#c7a466"/>`)
  }
  const enamel = c.tunnels ?? ['#2a8c92', '#a0466f', '#4a72b8']
  for (const [i, t] of (level.tunnels ?? []).entries()) {
    const c = enamel[i % enamel.length]
    // The run underneath, dotted, from the mouth to the hood.
    parts.push(`<line x1="${X(t.x1)}" y1="${Y(t.y1)}" x2="${X(t.x2)}" y2="${Y(t.y2)}" stroke="${c}" stroke-width="0.16" stroke-dasharray="0.05 0.45" stroke-linecap="round" opacity="0.85"/>`)
    parts.push(`<circle cx="${X(t.x1)}" cy="${Y(t.y1)}" r="${TUNNEL_R}" fill="#1b130e" stroke="${c}" stroke-width="0.18"/>`)
    // The hood: a half-round open toward the heading.
    const a = (t.dir * Math.PI) / 180
    const hr = BALL_R + 0.2
    const bx = [Math.cos(a + Math.PI / 2) * hr, Math.sin(a + Math.PI / 2) * hr]
    const s0 = [t.x2 + bx[0], t.y2 + bx[1]]
    const s1 = [t.x2 - bx[0], t.y2 - bx[1]]
    parts.push(`<path d="M${X(s0[0])} ${Y(s0[1])} A${hr} ${hr} 0 0 0 ${X(s1[0])} ${Y(s1[1])}" fill="#c7a466" stroke="${c}" stroke-width="0.14"/>`)
  }
  for (const p of level.posts ?? []) {
    parts.push(`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r}" fill="${c.post}" stroke="rgba(0,0,0,0.25)" stroke-width="0.1"/>`)
  }
  // Contraptions, as they stand before the shot: a chute's run dotted from mouth to exit, barriers and
  // bats closed, dominoes standing, buttons and bells.
  const ink = 'rgba(0,0,0,0.3)'
  for (const m of level.machine ?? []) {
    if (m.kind === 'chute') {
      const pts = [{ x: m.x1, y: m.y1 }, ...m.path, { x: m.x2, y: m.y2 }].map((q) => `${X(q.x)},${Y(q.y)}`).join(' ')
      parts.push(`<polyline points="${pts}" fill="none" stroke="${c.chute ?? '#4a72b8'}" stroke-width="0.32" stroke-dasharray="0.5 0.3" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>`)
      parts.push(`<circle cx="${X(m.x1)}" cy="${Y(m.y1)}" r="${TUNNEL_R}" fill="${c.hole}" stroke="${c.chute ?? '#4a72b8'}" stroke-width="0.2"/>`)
    } else if (m.kind === 'gate' || m.kind === 'bat') {
      const a = ((m.kind === 'gate' ? m.dir : m.from) * Math.PI) / 180
      const r = m.kind === 'bat' ? BAT_R : GATE_R
      parts.push(`<line x1="${X(m.x)}" y1="${Y(m.y)}" x2="${X(m.x + Math.cos(a) * m.length)}" y2="${Y(m.y + Math.sin(a) * m.length)}" stroke="${m.kind === 'bat' ? (c.bat ?? '#3a6fc4') : (c.gate ?? '#d8402f')}" stroke-width="${r * 2}" stroke-linecap="round"/>`)
      parts.push(`<circle cx="${X(m.x)}" cy="${Y(m.y)}" r="${r * 1.5}" fill="${c.rail}"/>`)
    } else if (m.kind === 'domino') {
      parts.push(`<rect x="${X(m.x - DOMINO_HT)}" y="${Y(m.y + DOMINO_HW)}" width="${DOMINO_HT * 2}" height="${DOMINO_HW * 2}" rx="0.06" fill="${c.domino ?? '#fbf7ee'}" stroke="${ink}" stroke-width="0.06" transform="rotate(${-m.fall} ${X(m.x)} ${Y(m.y)})"/>`)
    } else if (m.kind === 'button') {
      parts.push(`<circle cx="${X(m.x)}" cy="${Y(m.y)}" r="${m.r}" fill="${c.button ?? '#d8402f'}" stroke="${ink}" stroke-width="0.08"/>`)
      parts.push(`<circle cx="${X(m.x)}" cy="${Y(m.y)}" r="${m.r * 0.55}" fill="rgba(255,255,255,0.35)"/>`)
    } else if (m.kind === 'wheel') {
      // The escapement wheel at rest in its first notch: spokes round a jewelled hub.
      for (let k = 0; k < m.arms; k++) {
        const a = ((m.at + (k * 360) / m.arms) * Math.PI) / 180
        parts.push(`<line x1="${X(m.x)}" y1="${Y(m.y)}" x2="${X(m.x + Math.cos(a) * m.length)}" y2="${Y(m.y + Math.sin(a) * m.length)}" stroke="${c.bar}" stroke-width="${WHEEL_ARM_R * 2}" stroke-linecap="round"/>`)
      }
      parts.push(`<circle cx="${X(m.x)}" cy="${Y(m.y)}" r="${WHEEL_HUB}" fill="${c.bar}" stroke="${ink}" stroke-width="0.06"/>`)
      parts.push(`<circle cx="${X(m.x)}" cy="${Y(m.y)}" r="0.16" fill="${c.ring}"/>`)
    } else if (m.kind === 'pendulum') {
      // The bob's swing, dotted, and the bob held at the end of it.
      const ux = Math.cos((m.dir * Math.PI) / 180)
      const uy = Math.sin((m.dir * Math.PI) / 180)
      parts.push(`<line x1="${X(m.x - ux * m.amp)}" y1="${Y(m.y - uy * m.amp)}" x2="${X(m.x + ux * m.amp)}" y2="${Y(m.y + uy * m.amp)}" stroke="${c.ring}" stroke-width="0.14" stroke-dasharray="0.05 0.3" stroke-linecap="round"/>`)
      parts.push(`<circle cx="${X(m.x + ux * m.amp)}" cy="${Y(m.y + uy * m.amp)}" r="${m.r}" fill="${c.bar}" stroke="${c.ring}" stroke-width="0.1"/>`)
    } else if (m.kind === 'bell') {
      parts.push(`<circle cx="${X(m.x)}" cy="${Y(m.y)}" r="${m.r}" fill="${c.bell ?? '#e0b54a'}" stroke="${ink}" stroke-width="0.08"/>`)
    }
  }
  const px = X(level.pocket.x)
  const py = Y(level.pocket.y)
  if (place) {
    // The bullseye every Day Trip's pocket wears.
    parts.push(`<circle cx="${px}" cy="${py}" r="${POCKET_R + 0.42}" fill="${c.ring}"/>`)
    parts.push(`<circle cx="${px}" cy="${py}" r="${POCKET_R + 0.28}" fill="#fff8ec"/>`)
    parts.push(`<circle cx="${px}" cy="${py}" r="${POCKET_R + 0.14}" fill="${c.ring}"/>`)
  } else parts.push(`<circle cx="${px}" cy="${py}" r="${POCKET_R + 0.08}" fill="${c.ring}"/>`)
  parts.push(`<circle cx="${px}" cy="${py}" r="${POCKET_R - 0.06}" fill="${c.hole}"/>`)
  parts.push(`<circle cx="${X(level.ball.x)}" cy="${Y(level.ball.y)}" r="${BALL_R}" fill="#d5dbdd" stroke="#7f898d" stroke-width="0.1"/>`)
  return `<svg viewBox="0 0 ${vw.toFixed(2)} ${vh.toFixed(2)}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${parts.join('')}</svg>`
}
