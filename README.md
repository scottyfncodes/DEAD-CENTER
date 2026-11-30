# ONE SHOT

**A collection of impossible little shots.** One ball. One shot. One target.

A browser precision puzzle from [HaveAnApp](https://haveanapp.com), set in a model shop after closing time. Fifty-seven hand-built dioramas, in nineteen collections of three, sit on the bench under one warm desk lamp: most in their own timber with ivory ceramic and brass, and some already turned into places (see below). Pull back, let go, and watch: once the steel ball leaves, you can't touch it. It drops into the pocket or it doesn't.

## After hours

- **The lamp.** Every visit opens in the dark shop. PLAY clicks the desk lamp on, and the camera walks up to the bench.
- **The caption** under the board says what actually happened: a lip-out, a hair short, the same miss twice, three walls on the way in. It keeps quiet on most ordinary misses and never says the same line twice in a row (`src/game/voice.ts`).
- **The cat** sleeps on the plinth's corner. A sink gets an ear twitch; a really bad shot wakes it.
- **BONK.** A particularly bad shot (overhit off an open edge, or ricocheting far from the pocket) earns a hand-inked BONK where it went wrong. It stays rare: never twice within three shots.
- **Sound.** The lamp's pull-chain click, the shop clock ticking quietly while the lamp is on, a wood-block BONK, rubber thwocks, and the cat, once in a while.

The art direction (palette, type, moments and the shot list used for visual review) is in `art-direction/`.

## Places (the approved direction)

Boards are becoming **places**: miniature tabletop playgrounds, each a cutaway diorama with its own palette, props, sounds and words. The page becomes the place while you play it, and the shop cat comes along. The night shop (title, lamp, cat, lettering) stays the game's permanent identity. Direction, decisions and rules: [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md).

- **The Clocktower** (formerly Bent Brass, XV, Nos. 43–45): the inside of an antique clock. Cream enamel, polished brass, dark walnut, oxblood and jewelled pivots. The Horseshoe plays exactly as before; The Hairpin climbs to a weighted escapement wheel that has to be turned over the top; Full Circle's pendulum is let go by a catch under the ball as you shoot, and you time your arrival at the ring's mouth to its beat.
- **Underground** (XVI, Nos. 46–48): a slice of a small mine, worked by lamplight. Packed-earth floor, heavy railway sleepers for rails, timber lagging walls, pit props for posts; each tunnel is a shaft with a stone collar and an adit portal, paired by the same signal lamp; a winding headframe's sheave turns while a shot plays. Geometry, physics and numbers are unchanged.
- **The Playroom** (XIX, Nos. 55–57): the first contraptions. Bigger boards built from toys, where your one shot sets a machine going: buttons, dominoes, bells, a bat, level-crossing barriers and a marble run. Knock-On, Marble Run, Cause & Effect.
- **Day Trips** (Nos. 52–54, from the title): The Boardwalk (seaside), Nowhere in Particular (desert), Blue Plate Special (diner).
- **The Arcade** (formerly Live Rubber, Nos. 40–42): three tabletop pinball cabinets whose kickers are pop bumpers that swell and flash. Geometry, physics and numbers are unchanged.
- **The Village** (the Winter Village, formerly Under Glass, Nos. 37–39): ice that's dark and fast, snow drifts that slow you, stone walls, street lamps and a curling target for a pocket, each board at a different hour. Geometry, physics and numbers are unchanged.
- **The Workbench is a postcard:** each day's board is sent from a place (now including the Village, the Playroom from Thu 10 Dec and the Clocktower from Thu 17 Dec), and the day's first sink earns its stamp. The Collection shows the week's stamps. Adding a place never changes an earlier day's postcard.
- **Cosmetic balls** (Steel, Marble, Gumball, Moon) in the Collection; all roll the same.

Every other collection is still in the shop, unchanged.

## Play

Tap PLAY to switch the lamp on. Pull back from anywhere on the screen and let go. Pull length is power: the arrow grows and the ring round the ball fills as you pull. Move slowly to fine-tune the angle. After a miss, a faint graphite trace shows where the last shot went.

Keyboard: Enter on the title switches the lamp on; arrows aim (Shift for fine steps), Space launches, R resets, G toggles the previous-shot trace, M sound, C the Collection.

## Beyond the Collection

- **The Workbench**: a fresh board every day, the same for everyone. Your first run is your score; the week builds from a gentle Monday to a demanding Sunday, and the Collection shows your streak. Boards are generated ahead of time (`npm run workbench`) and every one is verified by the solver.
- **Mastery**: each piece has two marks beyond solving it: *aced* (sunk on a first attempt) and *dead center* (dropped through the middle of the pocket, within a quarter of its radius). Every piece has a verified dead-center shot (`tests/fixtures/dead-center.json`).
- **Shared shots**: after a sink, Share sends a link with the board and the exact shot (`?piece=the-elbow&shot=46,0.7`). Whoever opens it can watch the shot played back (nothing is recorded) or play it themselves.
- **Felt and slopes**: baize inlays take the pace off a ball; sloped marquetry panels bend a slow one downhill.
- **Glass** (the Village): polished panels where the ball barely slows, so touch matters more than force.
- **Kickers** (the Arcade): brass posts in live-rubber rings. Whatever touches one leaves at kick speed, however gently it arrived.
- **Curved rails** (the Clocktower): arcs of brass to find a way into, or ride round; a ball gliding along a curve keeps its pace, and in the Clocktower the rail rings softly as it does.
- **Clockwork** (the Clocktower): an **escapement wheel** is a real weighted body on a jewelled pivot. The ball's knock turns it, it carries on turning, its bearing slows it and a detent pulls it into the next notch (you hear each tick). A soft ball stalls against a spoke; a firm one turns it over. A **pendulum** swings its bob across your path on a steady beat once its **catch** lets it go; you hear the beat, and the bob is heavy: hit it and you bounce. The wheel's angle through the shot is recorded by the solver and drawn exactly.
- **Tunnels** (Underground): roll over a shaft and the ball drops in, runs under the board, and comes up out of the adit with the matching lamp, heading the way the adit faces.
- **The Grand Tour**: the last three pieces use everything in the shop.
- **Contraptions** (the Playroom): one shot, then the machine. Roll over a **button** and it presses; knock a **domino** hard enough and the row goes; a **bell** rings when it's struck; a **bat** swings and hits whatever is in its way; a **barrier** lifts; a **chute** lifts the ball up its tower and rolls it down the track, faster if it came in faster. Each part passes the action on to the next. The whole machine runs inside the same deterministic solve as the ball, at release, so every board is still verified by the solver, and what you see move is exactly what the physics moved (`src/physics/machine.ts`).

## Naming and saves

The game was called **DEAD CENTER** until December 2026. "Dead center" is still the name of the mastery mark (a ball dropped through the middle of the pocket) and of Board No. 12, and internal identifiers keep the old name so nothing that exists breaks: the save key (`deadcenter:save`), the `dead-center` analytics slug, `npm run dead-center` and the Vercel project (`dead-center`). The GitHub repository is now `scottyfncodes/ONE-SHOT`; the old `DEAD-CENTER` address redirects to it.

**The game lives at https://one-shot-haveanapp.vercel.app.** (`one-shot`, `oneshot` and `one-shot-game` on vercel.app belong to other teams. The address is one constant, `CANONICAL_HOST` in `src/carry.ts`.)

**Saves are bound to the address they were made at**, because browser storage belongs to one origin. So the old addresses (`LEGACY_HOSTS`: `dead-center-omega`, `dead-center-haveanapp`, `dead-center-git-main-haveanapp` and `deadcenter`, all on vercel.app) still serve the game, and on load send the player to the new address with the same board, shot or Workbench day, carrying their save in the URL fragment (`#carry=…`, which browsers never send to a server). The new address validates it with the same `migrate` as any stored save, keeps it if it has no progress of its own, and removes it from the URL. Nothing is deleted at the old address, and an address that already has progress is never overwritten. The redirect is done by the page, not by an HTTP redirect, because only the page can read the old address's storage.

Limitations: a save is carried only when the old address is opened in the same browser and profile that holds it; if the new address already has progress, the old save is not merged into it (it stays safe at the old address); and an app installed to a home screen from an old address is tied to that address and should be reinstalled from the new one.

## Develop

```sh
npm install
npm run dev        # local server
npm run check      # typecheck, unit tests, production build
npm run solve      # verify every stored solution and print its tolerance window
npm run solve -- the-elbow            # search one level for sinking shots
npm run solve -- the-elbow 46 0.77    # describe one shot (contacts, events, outcome)
npm run dead-center -- the-ring       # find and store a dead-center shot for a piece
npm run workbench -- 365              # regenerate the daily boards (deterministic per day)
npm run e2e -- http://localhost:4173  # play every piece in Chromium (desktop + emulated iPhones); needs `npm run preview`
```

## How it is built

| Area | Where | Notes |
|---|---|---|
| Physics | `src/physics/` | Custom deterministic 2D solver at a fixed 240 Hz. Felt panels add rolling drag; slope panels add a downhill pull (a ball only rests on a slope against something); glass removes most rolling resistance; live rubber returns a ball at no less than its kick speed; curved rails are true arcs; tunnels move the ball underground to their exit. Circle vs oriented box, circle and capsule, closest-feature contacts (corners act as points), material restitution and grip, rolling resistance, pocket pull and capture. Steps are far smaller than any wall, so nothing tunnels. |
| Shots | `src/physics/sim.ts` | The whole shot is simulated at release and played back, so frame rate, backgrounding or a slow device never change an outcome. |
| Levels | `src/levels/` | Pure data (`collection.ts`), validation, solution search and tolerance measurement (`validate.ts`). |
| Rendering | `src/render/` | Three.js, orthographic tilted camera turned slightly off square. Every collection has its own lacquered timber (`finishes.ts`) with inlaid stringing and brass corner caps, on a painted plinth with a gilt line and a brass plate, on a dark workbench; procedural grain, baize, slope marquetry and brushed brass (no image files). One shadow-casting desk lamp (switchable, with a faint filament flicker), moonlight from the shop window, and reflections from the shop at night. The cat (`characters.ts`) is built from primitives. A brass burst when a ball drops. Idle motion stops with reduced motion. Handles resize, orientation and WebGL context loss. |
| Input | `src/game/aim.ts` | Drag-back aiming with screen-to-board projection and a "steady hand" fine adjustment for slow movement. |
| Places | `src/themes/` | The Day Trips: one file per place (palette, lighting, how each part is modelled and dressed, its sounds and words); `diorama.ts` holds the shared bones. Physics never reads a theme. |
| Audio | `src/audio/sound.ts` | Web Audio modal synthesis per material (and per place: planks, rope, cactus, stool cushions, chrome), rolling texture, the pocket clunk, the lamp switch, the shop clock, BONK and the cat. No audio files. Vibration only where the browser supports it. |
| Progress | `src/game/save.ts` | Versioned localStorage save with migration. First completions are kept separate from practice bests. |
| Modes | `src/modes/workbench.ts` | Foundation for the daily Workbench (selection by date and records). The Range (endless) would generate levels and accept only those `validate.ts` can solve. |
| Analytics | `src/analytics/pulse.ts` | HaveAnApp Pulse (`data-app="dead-center"`): page views plus `game_start`, `shot_launch`, `game_complete`. No coordinates or personal data. |

Every level's stored solution is replayed by `tests/levels.test.ts`, which also requires at least ±0.3° and ±2% power of tolerance around it, so a physics change that breaks a puzzle fails the build.

Made by HaveAnApp.
