import './fonts/fonts.css'
import './ui/styles.css'
import { adopt, CARRY_KEY, legacyRedirect } from './carry'
import { SAVE_KEY } from './game/save'
import { Game } from './game/game'
import { WorkshopRenderer } from './render/scene'

function storage(): Storage | null {
  try {
    const s = window.localStorage
    const k = 'deadcenter:probe'
    s.setItem(k, '1')
    s.removeItem(k)
    return s
  } catch {
    return null
  }
}

/** Something failed after the game started: say so plainly, with a way back, instead of freezing silently. */
function reportFailure(err: unknown) {
  console.error(err)
  if (document.getElementById('failure')) return
  const box = document.createElement('div')
  box.id = 'failure'
  box.className = 'failure'
  box.setAttribute('role', 'alert')
  box.innerHTML = '<p>Something went wrong on the workbench.</p><button type="button" class="btn">Reload</button>'
  box.querySelector('button')!.addEventListener('click', () => location.reload())
  document.body.appendChild(box)
}
window.addEventListener('error', (e) => {
  // Resource load errors (a missing image) bubble as plain Events; only real script errors stop play.
  if (e.error) reportFailure(e.error)
})
window.addEventListener('unhandledrejection', (e) => reportFailure(e.reason))

async function boot() {
  const store = storage()
  // The game's old addresses hand the player (and their save) to the current one before doing anything else.
  const next = legacyRedirect(location, store?.getItem(SAVE_KEY) ?? null)
  if (next) {
    location.replace(next)
    return
  }
  // Arriving with a save from an old address: keep it if this address has no progress of its own, and tidy the URL.
  if (location.hash.startsWith(`#${CARRY_KEY}=`)) {
    adopt(store, location.hash)
    history.replaceState(null, '', location.pathname + location.search)
  }
  const app = document.getElementById('app')!
  const canvas = document.getElementById('stage') as HTMLCanvasElement
  try {
    await Promise.race([Promise.all([document.fonts.load('700 30px "Space Mono"'), document.fonts.load('900 30px "Big Shoulders Display"')]), new Promise((r) => setTimeout(r, 1200))])
  } catch {
    /* fonts are a nicety */
  }

  let renderer: WorkshopRenderer
  try {
    const lowPower = Math.min(screen.width, screen.height) < 500
    renderer = new WorkshopRenderer(canvas, { lowPower })
  } catch (err) {
    console.error(err)
    app.dataset.state = 'error'
    document.getElementById('fallback')!.hidden = false
    return
  }

  const game = new Game(renderer, store)
  const params = new URLSearchParams(location.search)
  game.lowRes = params.has('test')
  game.start(params)
  if (params.has('test')) (window as unknown as { __deadCenter: unknown }).__deadCenter = game.debug()

  let raf = 0
  let last = performance.now()
  const frame = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    game.tick(dt)
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)

  // Pause the loop while hidden; physics is precomputed, so playback resumes exactly where it was.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf)
    else {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  })

  let pending = 0
  const resize = () => {
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame(() => game.onResize())
  }
  window.addEventListener('resize', resize)
  window.addEventListener('orientationchange', resize)
  window.visualViewport?.addEventListener('resize', resize)
  new ResizeObserver(resize).observe(document.getElementById('arena')!)
}

void boot()
