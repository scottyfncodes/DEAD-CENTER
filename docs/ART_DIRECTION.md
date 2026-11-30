# Dead Center: Art Direction Reset

**Miniature tabletop playgrounds.** Every board is a little slice of a place, cut out like a diorama: part marble run, part retro arcade toy, part museum model. Same ball, same physics, a different world each time.

This proposes the identity, explains the system behind it, and sets the rules for building more. The three **Day Trips** (Nos. 52–54) are the proof. The 51 shop pieces are unchanged until the direction is approved.

---

## 1. Where After Hours falls short

After Hours gave Dead Center a frame: the shop at night, the lamp, the cat, the Big Shoulders wordmark, the dry captions. **Keep all of that.** The problem is what sits *on* the bench.

| What the boards do today | Why they read as a physics demo |
|---|---|
| Every board is a lacquered timber tray with ivory blocks and brass posts. Collections differ only by wood species. | Seventeen collections, one personality. Walnut versus padauk is a connoisseur's difference, not a player's. |
| Everything is under one warm lamp on a dark desk. | Every screenshot is brown-on-navy. Nothing to remember a board by. |
| Obstacles are primitives: blocks, posts, bars. | They are geometry, not *things*. "Pinball" is a wooden tray with two brass kickers in it. |
| The pocket is a dark hole with a brass ring. | The one thing the game is named after has no signature. |
| Board names describe the puzzle ("Three Pins", "The Ledge"). | Accurate, but they describe a test rather than invite you somewhere. |
| The charm lives in the frame: the cat, the captions, BONK. | The boards themselves have none, and boards are 90% of the screen time. |

The craft is high and the frame is charming; the boards are the gap. Minimal mechanics do not require minimal personality.

## 2. The idea: the shop's dioramas are places

The model shop already explains everything. What do model shops make? **Dioramas.** A pier, a canyon, a diner, each a slice of somewhere, cut out and set on a base.

So the frame stays the shop: the title is still the dark bench and the lamp, and the cat still lives there. But when you play a Day Trip, **the page becomes the place**. The sea is behind the pier, the sunset behind the canyon, the mint wall behind the diner. The cat comes along and sleeps on the corner of whichever diorama you're on. Step back to a shop piece and the lamp, the desk and the night come back exactly as they were.

## 3. Five constants: what makes it unmistakably Dead Center

1. **The cutaway block.** Every place is the top of a slice of its world. The near face shows the strata: planks over sea over sand; desert rock bands; diner tile, chrome and cherry vinyl. A gap in the rail is a real gap. You see the cut face of the world beneath it.
2. **The bullseye pocket.** Painted target rings in the place's colours: a life ring on the pier, a target in the sand, a bullseye in cherry on the diner floor. The game's name, drawn on every board.
3. **Chunky painted rails.** Soft, rounded, toy-scaled, one solid colour. The edge of a toy.
4. **An enamel name plate** on the cut face, in Big Shoulders, like the label on a museum model.
5. **Matte painted-toy materials under daylight.** Saturated but soft colour, high roughness, neutral tone mapping, bright reflections. Painted wood, clay and enamel; never a simulation.

And from the shop, carried everywhere: **the cat**, **Big Shoulders and Space Mono**, **the caption's dry voice**, **the camera's 9° diorama turn**.

## 4. The variables: what each place brings

| | Each place chooses |
|---|---|
| **Place** | One setting you can name in a word: Seaside, Desert, Diner. |
| **Palette** | A backdrop (the page *becomes* the place), one accent, one ink, one paper. |
| **Floor** | A flat, low-contrast pattern: planks, rippled sand, checker tile. |
| **Skins** | What each physical part *is* here. Posts are rope-wrapped pilings, barrel cacti, diner stools; blocks are mesas or counters; bars are ropes, fences, chrome rails. |
| **Dressing** | Two to four props that tell the joke: a sign, a gull, a neon light, ketchup. |
| **Sound** | Each part has its own voice (a rope twangs, a cactus thups, a stool cushion boings, a plank knocks), plus how a ball leaves the board (a splash) and the completion bell (a bell buoy, a wind chime, a diner service bell). |
| **Words** | A line at the door under the name (*No lifeguard on duty.*), and its own caption lines for greetings, falls, patience and long ricochets. |

## 5. Readability rules (non-negotiable)

- **A collider looks exactly like its footprint.** A stool's cushion *is* the post's radius. A counter's top *is* the block. A barrel cactus is a circle from above. The camera looks down, so tops are what read; this is why the desert has barrel cacti, not saguaros.
- **Dressing lives outside the playing surface**: on rail corners or beyond the far rail. Tall props go on the far corners, rising into empty space; near corners take only low things (a bucket, a coffee cup, the cat).
- **The floor pattern stays low-contrast.** The ball, the pocket and the obstacles are always the strongest contrasts.
- **Words stay readable.** Accent colours are for marks and stamps; text uses the place's ink. Every text colour pair is at least 4.5:1.
- **One joke per prop.** If a board needs a fifth prop, it needs a better one of the first four.

## 6. Feedback

- **Sink:** the rim glows, a ring and a burst of glints in the place's accent leave the pocket, and the place's bell plays.
- **Result:** on a Day Trip, the shop's brass medallion becomes a **postage stamp** from the place, perforated and slapped on at an angle: *Sunk in 1 · Seaside*. Boards are places; finishing one earns a stamp from your trip. It scales naturally to the daily board ("today's postcard") without a points economy.
- **The Collection** draws each Day Trip's plan in its own colours on its own backdrop, so the shelf reads as a set of places.

## 7. Cosmetic balls

Four looks, one ball, chosen at the top of the Collection: **Steel** (*The original. Reliable.*), **Marble** (*Lost in 1987. Found.*), **Gumball** (*Do not chew.*), **Moon** (*Smaller than advertised.*). Same size, weight and roll, in the shop and on every trip.

## 8. The Day Trips

| No. | Board | Place | The shot | Window |
|---|---|---|---|---|
| 52 | **The Boardwalk** | Seaside | A rope between two pilings blocks the straight line. Bank off the *left* rail: the right rail has a gap to the sea exactly where the easy bank lands. A gull watches from a piling. | 7.1° × 50% |
| 53 | **Nowhere in Particular** | Desert | Up the left, off the far rail, then off the rock *behind* the pocket and back down into it. | 2.0° × 40% |
| 54 | **Blue Plate Special** | Diner | Off the right rail and the far rail, dropping in behind the counter. The stools guard the short way. | 2.3° × 48% |

All three are verified on the unchanged physics, meet the same tolerance floor as every other piece, and have stored dead-center shots. Reach them from **Day Trips** on the title, or the end of the Collection.

## 9. How it is built

- `src/themes/`: one file per place. A theme supplies its palette, lighting, plan colours, sounds, words and a `build()` that draws the board. Physics never reads a theme.
- `src/themes/diorama.ts`: the shared bones (cutaway block, rails on their own slices of ground, the bullseye, the name plate). This keeps the family together.
- `src/render/kit.ts`: modelling and procedural-texture helpers (strata, signs, lathe profiles). Everything is generated in code: no image files, nothing to licence.
- `src/render/scene.ts`: a board with a theme is built by its place, in daylight; any other board is built as before, in the shop. Switching restores the lamp, desk, plinth and tone mapping exactly.

## 10. Next, once approved

1. **Re-home the shop's collections into places**, keeping their mechanics: Live Rubber becomes an **Arcade Toy** (pinball bumpers, neon rails, real bumper sounds); Baize a **Miniature Garden** (lawn felt, flowerpot posts, hose bars); Under Glass a **Snowy Village** (ice panels, snowman posts, ski bars); Underground a **Subway** (tunnel mouths as station entrances). The Workshop stays as one deliberate place among many.
2. **The Workbench as Today's Postcard:** one place a day, one stamp, a row of stamps for the week.
3. **Ambient beds per place** (surf, wind, diner murmur), very low and off by default.
