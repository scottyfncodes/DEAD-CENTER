import * as save from './game/save'

/**
 * Moving house without losing the furniture.
 *
 * The game's progress lives in the browser's localStorage, and localStorage belongs to one origin
 * (scheme + host). When the game took the ONE SHOT name it moved to a new address, so a player
 * arriving there fresh would see an empty save even though their progress still sits on the old
 * address. An HTTP redirect cannot carry storage across, so the old addresses keep serving the app
 * and, on load, send the player to the new one with their save in the URL *fragment* (the part after
 * `#`, which the browser never sends to any server). The new address validates it, keeps it if it
 * has no progress of its own, and strips it from the URL.
 *
 * Nothing is ever deleted from the old address, and an address that already has progress is never
 * overwritten.
 */

/** Where the game lives now. */
export const CANONICAL_HOST = 'one-shot-haveanapp.vercel.app'

/** Every address the game has been served at under its earlier name. They hand the save over and redirect. */
export const LEGACY_HOSTS: readonly string[] = ['dead-center-omega.vercel.app', 'dead-center-haveanapp.vercel.app', 'dead-center-git-main-haveanapp.vercel.app', 'deadcenter.vercel.app']

/** The URL fragment key that carries a save: `#carry=<base64url of the save's JSON>`. */
export const CARRY_KEY = 'carry'

/** A save is a few tens of KB at most (a year of daily boards); anything near this is not one. */
export const MAX_CARRY = 400_000

export function isLegacyHost(host: string): boolean {
  return LEGACY_HOSTS.includes(host.toLowerCase())
}

function encode(text: string): string {
  let bin = ''
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decode(text: string): string {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

/** Whether a save has anything worth protecting: a piece played, or a Workbench day. */
export function hasProgress(data: save.SaveData): boolean {
  return Object.values(data.pieces).some((p) => p.launches > 0 || p.firstAttempts !== null || p.completions > 0) || Object.keys(data.daily).length > 0
}

interface Where {
  host: string
  pathname: string
  search: string
  hash: string
}

/**
 * Where a visit to an old address should go: the same board, shot or Workbench day on the new
 * address, carrying the save if there is one. `null` when this is not an old address.
 */
export function legacyRedirect(loc: Where, stored: string | null): string | null {
  if (!isLegacyHost(loc.host)) return null
  let hash = ''
  if (stored) {
    try {
      const data = save.migrate(JSON.parse(stored))
      if (hasProgress(data)) {
        const packed = encode(JSON.stringify(data))
        if (packed.length <= MAX_CARRY) hash = `#${CARRY_KEY}=${packed}`
      }
    } catch {
      /* an unreadable save is not worth blocking the move for */
    }
  }
  return `https://${CANONICAL_HOST}${loc.pathname}${loc.search}${hash}`
}

/** The save a URL fragment carries, validated, or `null` if there is none (or it is not one). */
export function carried(hash: string): save.SaveData | null {
  const m = new RegExp(`^#${CARRY_KEY}=([A-Za-z0-9_-]+)$`).exec(hash)
  if (!m || m[1].length > MAX_CARRY) return null
  try {
    const data = save.migrate(JSON.parse(decode(m[1])))
    return hasProgress(data) ? data : null
  } catch {
    return null
  }
}

/**
 * Take a carried save into this address's storage, if it has none of its own. Returns what happened,
 * and the caller strips the fragment either way.
 */
export function adopt(storage: save.Storage | null, hash: string): 'adopted' | 'kept-own' | 'none' {
  const data = carried(hash)
  if (!data) return 'none'
  if (!storage) return 'none'
  if (hasProgress(save.load(storage))) return 'kept-own'
  save.persist(storage, data)
  return 'adopted'
}
