# ONE SHOT: Art Direction

**Miniature tabletop playgrounds.** Every board is a little slice of a place, cut out like a diorama: part marble run, part retro arcade toy, part museum model. Same ball, same physics, a different world each time.

## Status: approved

The direction is **approved** (Phase 1). These decisions are settled:

| Decision | |
|---|---|
| **Miniature tabletop playgrounds** | The identity for every board. |
| **The page becomes the place** | While you play a place, its backdrop, inks and accent replace the shop's night. Kept. |
| **The night shop is permanent** | The shop, the lamp, the cat and the lettering (Big Shoulders, Space Mono) are the game's permanent identity: the title, the Collection, and every board not yet converted. The cat visits every place. |
| **Day Trips stay Nos. 52–54** | The Boardwalk, Nowhere in Particular, Blue Plate Special. |
| **The Workbench is a postcard** | One place a day; the day's first sink earns that place's stamp; the Collection shows the week's stamps. |
| **Cosmetic balls are only cosmetic** | Steel, Marble, Gumball, Moon: same size, weight and roll. |
| **The game is called ONE SHOT** | Renamed from DEAD CENTER. "Dead center" stays where it is gameplay: the mastery mark, its voice lines and Board No. 12. Internal ids keep the old name (see the README's *Naming and saves*). |
| **Nothing that plays changes** | Converting a collection never changes its geometry, physics, difficulty, numbering, progression or saves. Tests pin all of it. |

| Phase | Converted | Status |
|---|---|---|
| 1 | Day Trips (Nos. 52–54): Seaside, Desert, Diner | Approved |
| 2 | Live Rubber → **the Arcade** (Nos. 40–42); the Workbench postcard | Approved |
| 3 | Under Glass → **the Village** (the Winter Village, Nos. 37–39); the Village joins the postcards | Approved |
| — | Naming cleanup: converted collections take their place's name | This release |

Collections convert one at a time, each reviewed before the next.

---

## 1. Where After Hours falls short

After Hours gave ONE SHOT a frame: the shop at night, the lamp, the cat, the Big Shoulders wordmark, the dry captions. **Keep all of that.** The problem is what sits *on* the bench.

| What the boards do today | Why they read as a physics demo |
|---|---|
| Every board is a lacquered timber tray with ivory blocks and brass posts. Collections differ only by wood species. | Seventeen collections, one personality. Walnut versus padauk is a connoisseur's difference, not a player's. |
| Everything is under one warm lamp on a dark desk. | Every screenshot is brown-on-navy. Nothing to remember a board by. |
| Obstacles are primitives: blocks, posts, bars. | They are geometry, not *things*. "Pinball" is a wooden tray with two brass kickers in it. |
| The pocket is a dark hole with a brass ring. | The one thing every shot is aimed at has no signature. |
| Board names describe the puzzle ("Three Pins", "The Ledge"). | Accurate, but they describe a test rather than invite you somewhere. |
| The charm lives in the frame: the cat, the captions, BONK. | The boards themselves have none, and boards are 90% of the screen time. |

The craft is high and the frame is charming; the boards are the gap. Minimal mechanics do not require minimal personality.

## 2. The idea: the shop's dioramas are places

The model shop already explains everything. What do model shops make? **Dioramas.** A pier, a canyon, a diner, each a slice of somewhere, cut out and set on a base.

So the frame stays the shop: the title is still the dark bench and the lamp, and the cat still lives there. But when you play a Day Trip, **the page becomes the place**. The sea is behind the pier, the sunset behind the canyon, the mint wall behind the diner. The cat comes along and sleeps on the corner of whichever diorama you're on. Step back to a shop piece and the lamp, the desk and the night come back exactly as they were.

## 3. Five constants: what makes it unmistakably ONE SHOT

1. **The cutaway block.** Every place is the top of a slice of its world. The near face shows the strata: planks over sea over sand; desert rock bands; diner tile, chrome and cherry vinyl. A gap in the rail is a real gap. You see the cut face of the world beneath it.
2. **The bullseye pocket.** Painted target rings in the place's colours: a life ring on the pier, a target in the sand, a bullseye in cherry on the diner floor. The target every shot aims at, drawn on every board.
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

## 9. Phase 2: Live Rubber becomes the Arcade

Live Rubber is three boards about one mechanic: kickers, brass posts in live rubber that return a ball at kick speed however gently it arrives. That mechanic already *is* a pop bumper, so the place chose itself: **three tabletop pinball cabinets in an arcade.**

**Things show what they do.**
- **Kickers are pop bumpers.** A ring of bright live rubber (it swells on a hit) under a lit cap with a star (it pops on toward white and fades). Of everything on the board, only these glow. You can see which things fight back.
- **Blocks are plywood guide walls with a chrome cap.** Matte, pale, plainly wooden: nothing about them suggests bounce. They sound like plywood (*tock*).
- **Rails are the cabinet**, glossy and painted, with chrome side armour along the top, and they knock like a hollow cabinet.
- **The open back of The Trampoline** is a real gap in the cabinet's rail, cut through to the cabinet's layers. Going over it costs you a coin (*clink*): "Insert coin."
- **The printed playfield points at the pocket.** Rays fan out from the target and a dashed halo is printed under each bumper. The print stays low-contrast, so it never competes with the ball.

**Each board is its own cabinet** with the same construction: distinct silhouette, colour and print.

| No. | Board | Cabinet | Playfield | Line at the door |
|---|---|---|---|---|
| 40 | Mind the Gap | Cherry and cream | Night sky, yellow bumpers | *Do not tap the glass.* |
| 41 | Pinball | Teal and chrome | Orange sunburst, coral bumpers | *Flippers sold separately.* |
| 42 | The Trampoline | Mustard with a black trim | Violet, aqua bumpers | *Bumpers may be livelier than they appear.* |

**Dressing and dry humour:** a lit backbox marquee on the far rail with score reels at 000000 and an unlit TILT lamp; a coin door on the cut face (25¢ 25¢, FREE PLAY); a stack of quarters nobody needs; a soda with a bendy straw; SKILL SHOT · 0 PTS printed by the ball. The carpet behind is the arcade's, confetti that hides every spill since 1987.

**Sound:** bumpers fire (a solenoid thunk under a small bell), the cabinet knocks, guide walls tock, a ball off the back drops a coin, and a sink knocks for a replay and chimes. **Words:** "Free play tonight.", "Multiball. Of one.", "Tilt.", "High score's still 000000."

## 10. The Workbench postcard

The daily board is a **postcard from a place**, in turn (`POSTCARD_ERAS`). The board itself (its geometry and its verified shot) is never touched; only where it is, and what's written on the back, changes.

- **The board** is dressed in the day's place, including baize (drifted sand, scrub, a cherry rug, arcade carpet) and slopes (chevrons washed in the place's light). The label reads *The Workbench · Thu 3 Dec · Arcade*, and the back of the card says *Lost a quarter. Wish you were here.*
- **The stamp:** the day's first sink, on the day, earns that place's stamp. The result card says so: *An Arcade stamp for Thu 3 Dec.*
- **The Collection's postcard:** the picture side is today's place (*Greetings from the Arcade*); the back holds the board, today's result, and **the week**: seven small perforated stamps, Monday to Sunday, each in its day's place colour, numbered with the attempts it took. Today is tinted, missed days stay blank, days to come are faint.
- **The title** reads *Workbench · Today's postcard · Arcade*, or *Arcade stamp · sunk in 1* once it's earned.

No new save data: the place comes from the date, and the stamps from the daily records that were already kept.

**Adding a place never moves an old postcard.** Because a day's place is worked out from its date, the rotation is kept in eras. Each new era *continues* the previous one: on its first day it gives the place the old rotation would have, then runs on with the new place included. Nothing changes until the new place's first turn, which is always after its release, and a test checks every earlier date.

| Era | From | Rotation | First new postcard |
|---|---|---|---|
| Phase 2 | Sun 22 Nov 2026 (No. 1) | Seaside, Desert, Diner, Arcade | |
| Phase 3 | Tue 1 Dec 2026 | Seaside, Desert, Diner, Arcade, **Village** | Fri 4 Dec 2026 |

## 11. Phase 3: Under Glass becomes the Village

**The Winter Village**, called **Village** wherever space is short (labels, stamps, navigation). It's a small village in the hour after sunset, and the collection had named it already: *The Rink*, *Black Ice*, *Thin Ice*.

**Things show what they do.**

| Part | In the Village | What it tells you |
|---|---|---|
| Glass (fast) | **Ice**: dark blue-black and glossy, with a cold sheen | Slick and fast. It's dark on purpose, so the silver ball stands out. |
| Baize (slow) | **A snow drift**: smooth, bright, a line of footprints that gives up | The ball will bog down. |
| Blocks | **Dry-stone walls** with a snow cap | Hard. |
| Rails | **Timber fences** with a ridge of snow along the top | The edge of the green. |
| Posts | **Cast-iron street lamps**: the fluted base is the post; the lantern is lit and stays inside its footprint | Hard, ringing; a warm pool of light marks each one. |
| Openings | **The edge of the pond**, cut through snow and earth | You can go over. |
| Pocket | **A curling target** painted on the ice (button, red, white, blue) | The bullseye, in its most natural form. |
| Floor | **Worn setts** with snow in the joints | Ordinary ground, mid-toned and calm. |

**Each board is a different hour** of the same evening, with its own page colour, ice and one detail of its own:

| No. | Board | Hour | Ice | Its own detail | Line at the door |
|---|---|---|---|---|---|
| 37 | The Rink | Early evening | Swept, with skate arcs | Bench with abandoned skates; a string of bulbs over the open end; PLEASE SKATE CLOCKWISE | *Please skate clockwise.* |
| 38 | Black Ice | Night | Near-black | A yellow GRIT bin, full; ICY ROAD sign; a street lamp in its pool of light | *Gritter due Tuesday.* |
| 39 | Thin Ice | Before dawn | Pale, with hairline cracks and trapped bubbles | An ice-fishing stool and bucket, well off the ice; DANGER: THIN ICE | *Thin ice. Proceed anyway.* |

Shared details: a snowman on a far corner (looking the other way), a lost red mitten, a lit cottage window and a thermometer at −4° on the cut face. The cut face shows a pond (ice, dark water, mud) or a lane (tarmac, gravel, earth). Snow falls on the backdrop only, never over the board, and nothing moves.

**Sound: the quietest place in the game.** Fences knock dully with a puff of snow; stone walls tock; lamp posts clang low and die quickly in the cold; railings ting. A fall is a soft flump into a snowbank, and a sink is one strike of a distant church bell. **Words:** "Mind how you go.", "Into the snowbank.", "Someone will find it in spring.", "Steady. It's icy.", "Somebody grit that.", "Kettle's on somewhere."

**Ball visibility, measured.** The ball's mean brightness against its surroundings, from rendered frames with the ball resting on each surface. The approved boards measure 1.2–1.6:1; the ball reads mainly by its highlights and shadow. Every Village surface meets or beats that range:

| Surface | Contrast |
|---|---|
| Black ice (No. 38) | 4.2:1 |
| Swept ice (No. 37) | 2.5–2.8:1 |
| Setts | 2.2–2.3:1 |
| Thin ice (No. 39) | 1.8–2.0:1 |
| Snow drift (No. 38) | 1.6:1 |
| *Approved, for reference: Diner tile 1.6, Boardwalk 1.4, Desert 1.4, Arcade 1.3, Shop walnut 1.2* | |

## 11b. Contraptions: the Playroom (XIX, Nos. 55–57)

The brief: *much larger boards with much more interactive aspects; think mouse trap, marble run.* Decided with the player: **one shot, then the machine.** You still aim and release once; after that the board reacts on its own. The ONE SHOT promise holds (you can't touch it once it leaves), and every board stays deterministic and solver-verified. Phased: a new collection first, as the proof; existing collections convert one at a time afterwards, each reviewed.

**The machine is physics, not animation.** Parts live in the level data (`machine` in `src/levels/types.ts`) and run inside the same solve as the ball, on its clock (`src/physics/machine.ts`, `sim.ts`). The renderer poses every part from the same timing functions, so a barrier is exactly where the ball found it.

- **Button**: pressed when the ball's centre rolls over it.
- **Domino**: a thin wall until it's hit hard enough or fired; it falls the way it faces and stops being a wall late in its fall. A row is a chain of `then`s.
- **Bell**: a solid post that rings, and fires, when struck.
- **Bat**: an arm that swings fast and hits what's in its way (the solver uses the arm's own speed at the contact).
- **Barrier**: a level-crossing arm. A wall until fired; it lifts, and the ball passes under once it's partly up. (A first version swung flat across the board; a long arm then pointed off the far edge. Lifting reads as a barrier and stays on the board.)
- **Chute**: a marble run. The mouth is a hole; the ball rides a clear lift up a tower and down a track on stilts, and rolls out at the bottom. It keeps a share of the pace it came in with, so how hard you hit the run still matters at the end.
- Parts pass the action on with `then` (optionally after a delay). The solve keeps running while anything is still moving, even with the ball at rest: a ball can wait at a barrier for the bell.
- A ball held against a part by a slope rolls along it rather than sticking (the same rule curved rails already had).

**Mastery still takes skill.** A machine that finished every shot the same way would make *dead center* automatic. So the finish always depends on the shot: on Knock-On and Cause & Effect, where the ball comes to rest against the barrier depends on its pace, and that decides how true it drops; on Marble Run, the chute's carry and the final slope do the same.

**The place.** A patch of nursery floor where someone has built a contraption and left it set. Foam play-mat top (soft pastels, so the ball and the bright machinery read over it); plywood strata; red toy-box rails; walls as rows of painted alphabet blocks; pegboard pegs for posts; a primary-coloured bullseye. Machinery: red push buttons, a blue wooden bat, white dominoes with pips, a gold bell, red-and-white barriers with a blinking lamp, yellow-and-blue track on white stilts with clear lift tubes. Dressing: a ring-stacker, a chalkboard (ONE GO EACH), spare blocks; the cat sleeps on the corner as everywhere. Sound: hollow plastic bricks, wooden pegs, a toy-box knock, a bicycle bell, a barrier ratchet, a paddle whack, each domino a slightly different clack, the lift's ratchet and the marble's rattle down the track; the completion is three bars of a toy xylophone; a ball off the edge lands on the rug. Words: *Under the sofa. Gold star.*

**The boards** (16×28 to 18×32: about twice the area of a shop piece; the camera still frames the whole board, and the ball stays legible on a phone):

- **No. 55 · Knock-On** (*Tidy up when you're done.*): round the end of the wall and over the button; seven dominoes go, the last rings the bell, the barrier lifts, and the ball waiting in the pen rolls down the funnel.
- **No. 56 · Marble Run** (*Some assembly required.*): the far half is walled off. Bank into the right-hand mouth: the run carries the ball over the wall into a second run, which drops it on the slope to the cup. The left-hand mouth takes you home.
- **No. 57 · Cause & Effect** (*Batteries not included.*): everything at once. Off the rail, over the button (the bat knocks the first domino; the row runs to the bell) and up the ramp into the run, which carries the ball across the room to wait at the barrier until the bell lifts it.

The Playroom joins the **Workbench postcards** from Tue 8 Dec as an era continuation: nothing through Wed 9 Dec changes; its first postcard is **Thu 10 Dec** (*Made a mess. Wish you were here.*).

**Next, phased:** convert existing collections into contraption places one at a time, each reviewed (Bent Brass and Underground are the natural first candidates: curved rails and tunnels already behave like toy-track and chutes).

## 11c. Bent Brass becomes the Clocktower (XV, Nos. 43–45)

Phase two of contraptions converts an existing collection, and its mechanisms come from what the collection already is: brass rails, pivots, weights and time. **Not** Playroom parts retrofitted.

**The place.** The inside of an antique clock, laid flat in the daylight through its dial. European clockmaking, not steampunk: nothing a clockmaker wouldn't have made. Cream enamel engine-turned like a watch dial (a quiet guilloché); dark walnut rails with a fine brass inlay; walls are polished brass bridges with perlage, held down with blued screws; posts are jewelled pivots (a brass bushing with a ruby); curved rails are bright brass; the pocket is the dial's centre inside a chapter ring with Roman numerals; ramps are inclined enamel plates engraved with downhill chevrons. Oxblood for accents. Dressing: a carriage clock, a loupe, a spare wheel. The cat sleeps on the corner, as everywhere. Sound: a ball starting to ride a brass rail rings softly; escapement ticks brighter the faster the wheel turns; a brass clack on a spoke; a dull, heavy tock off the bob; the pendulum's tick and tock at each end of its swing; a dry click as the catch lets go; one strike of a clock gong when you sink it. Words: *Lost in the works. To the second.* The Collection names it **XV · Clocktower** (id `curves` unchanged).

**The mechanisms (new physics, in the same deterministic solve).**
- **Escapement wheel.** A genuinely weighted body, not a gate behind a hidden threshold: moment of inertia, bearing friction (dry and viscous), and a detent torque that pulls it into a notch, one notch per spoke. The ball and the wheel exchange momentum at every contact (a two-body impulse about the pivot). The solver records the wheel's angle every frame and the renderer draws exactly that. A small click-spring pawl lifts as the wheel climbs out of a notch. Tuned so a knock is solid rather than springy; a first, bouncier version left chaotic pinholes in the solution window.
- **Pendulum.** A heavy bob on a rod from a walnut-and-brass bracket behind the board. It is held at the end of its swing until a **catch** lets it go; then it swings on a fixed period and the ball bounces off it (the bob doesn't notice the ball). Simple harmonic motion: learnable, audible, the same every time.
- **Catch.** A small latch the ball trips. On Full Circle it sits under the ball, so the pendulum is let go at the moment you shoot: nothing that matters moves before the shot, and the timing is entirely yours.

**The boards.**
- **No. 43 · The Horseshoe** (*Wound daily.*): mechanically unchanged: same geometry, physics and solution (a test pins it). Only the look and sound changed. It introduces the place.
- **No. 44 · The Hairpin** (*Mind the escapement.*): the escapement wheel sits in the bend. The board is now a ridge: the right lane climbs to the wheel, the left lane runs down from it to the pocket (gravity, no new parts). Too soft and the ball stalls against a spoke, the wheel turns back and the ball rolls all the way home; firm enough and it ticks the wheel two notches over the top and runs down to the pocket. *Deviation from the proposal:* the ramps were added because, on the flat, a ball the wheel carried over stopped just beyond it, which read as unfair; and the ramp's line was tuned so dead center stays a real mark (52% of sinks on a straight ramp; 27% now, against 24% before).
- **No. 45 · Full Circle** (*Keeps perfect time.*): the ring and its mouth are unchanged; the bob swings across the mouth on a 1.6-second beat once the catch under the ball lets it go. Angle picks the bank off the rails, as before; power decides when you arrive. Arrive as the bob reaches the end of its swing.

**Windows** (the stored solution's contiguous window, walked at 0.02° and 0.2%; the original boards for comparison):

| Board | Before | After | Difficulty |
|---|---|---|---|
| The Horseshoe | ±2.62°, ±20.4% | unchanged | 2 |
| The Hairpin | −1.76/+1.84°, ±11% (63.5°, 0.886) | −2.86/+1.06°, −12.4/+5.2% (72°, 0.89) | 3, unchanged |
| Full Circle | ±0.75°, ±19% (66.0°, 0.812) | ±0.90°, −10.0/+9.4% (66.1°, 0.82) | 4, unchanged |

The Hairpin's window is one solid region (about 69.3–72.2° by 0.78–0.93 power; 97.7% of it sinks, the rest one thin lip-out band). Full Circle's timing band is about 0.75–0.88 power at the right angle: tighter in power than before, as a timing puzzle should be, and in line with the other difficulty-4 boards (The Gauntlet is ±0.50°, ±5%). Dead center: The Hairpin 27% of sinks (24% before), Full Circle 6% (5% before).

**Postcards.** The Clocktower joins the Workbench rotation as an era continuation from Tue 15 Dec: nothing through Wed 16 Dec moves; its first postcard is **Thu 17 Dec** (*Running like clockwork. Wish you were here.*).

**Progress.** Ids, numbers and names are unchanged, so solved status, best attempts, aced and dead-center marks carry over (marks earned on the old Hairpin and Full Circle are kept). An old shared link for 44 or 45 replays its shot on the new board. Every other board is bit-identical to before (every other board's solution and four other shots replayed on the old and new code).

## 11d. Underground becomes a place (XVI, Nos. 46–48)

A visual conversion only, like the Village and the Arcade: geometry, physics, difficulty, stored solutions, numbers and saves are unchanged (a test pins every field that plays). The collection keeps its name: the place is called **Underground**.

**The place.** A slice of a small mine, worked by lamplight. The floor is the gallery's packed earth (warm, mid-toned, flecked with grit and small stones, so the steel ball reads clearly); the board's edge is heavy railway sleepers with iron plates at the joints; walls are timber lagging shored between props, under a cap beam; posts are pit props (bark sides, sawn end grain on top, an iron band); the pocket is a shaft with an iron curb. The cut face is rock strata with a coal seam. The page is the dark of the workings with a warm lamp glow.

**Tunnels made literal.** A mouth is a **shaft**: a dark hole with an iron curb painted in its pair's colour and a ring of flat collar stones (low, so they read as paving, never as a wall). An exit is an **adit**: a timbered tunnel mouth in a low mound of rock, open the way the ball comes out, with a **signal lamp** on its cap in the same colour as its shaft (amber, green, red, in order). On Two Doors the pairing reads at a glance.

**Mechanical personality, no clutter.** A winding headframe stands outside the far corner; its sheave turns two full turns while a shot plays and comes to rest (so a reset never jumps it). An ore tub on a scrap of track and a miner's lamp sit on the other corners, off the board. Nothing in play moves before the shot, and nothing new stands on the playing surface.

**Sound and words.** A dead sleeper thud, hollow lagging, a round pit-prop knock; a ball off the edge goes *down the old workings* with an echo; a sink rings the shaft signal bell twice. *Mind your head. Straight down the shaft.* Taglines: *Authorised persons only. Two ways down. Mind your head.*

**Not changed:** the Workbench postcard rotation (Underground has a postcard line ready, but joining the rotation is left for a later pass), every other collection, and the Grand Tour's tunnels (still the shop's enamel mouths and brass hoods).

## 12. Converting a collection: the playbook

1. **Read the mechanic first.** Choose a place whose everyday objects already behave like it (kickers → pop bumpers). If nothing fits, the place is wrong.
2. **Give each part one honest look:** the thing that kicks looks lively and lit; the thing that's dead looks matte and still; the thing that's open is a real gap.
3. **Same construction, different object per board:** the cutaway block, rails, bullseye and plate stay; colour, print and props change per board.
4. **Every part sounds like its object;** the fall and the bell belong to the place.
5. **Pin the geometry, numbers and shots in tests before touching the look.**
6. **Check it on a phone,** in motion, including a hit, a sink and a miss.

## 13. How it is built

- `src/themes/`: one file per place. A theme supplies its palette, lighting, plan colours, sounds, words and a `build()` that draws the board. Physics never reads a theme.
- `src/themes/diorama.ts`: the shared bones (cutaway block, rails on their own slices of ground, the bullseye, the name plate). This keeps the family together.
- `src/render/kit.ts`: modelling and procedural-texture helpers (strata, signs, lathe profiles). Everything is generated in code: no image files, nothing to licence.
- `src/render/scene.ts`: a board with a theme is built by its place, in daylight; any other board is built as before, in the shop. Switching restores the lamp, desk, plinth and tone mapping exactly.

- `src/themes/arcade.ts`: the Arcade. Each board's cabinet (`CABINETS`); a pop bumper hands the renderer its ring and lamp, so a hit makes it swell and flash.
- `src/themes/village.ts`: the Village. Each board's hour (`HOURS`): page colour, kind of ice, ground under the cut face, sign and detail.
- `src/themes/diorama.ts`: every place can draw baize, slopes and ice (glass) panels in its own materials.
- `src/modes/workbench.ts`: `placeFor(date)`, `POSTCARD_ERAS`, `POSTCARD_LINES`, `weekOf(date)`.

## 14. Open items

- **Collection names vs place names: resolved.** A collection turned into one place is named exactly as that place is everywhere else: **XIII · Village** (formerly Under Glass) and **XIV · Arcade** (formerly Live Rubber), matching the label, stamp and postcard. Internal ids (`glass`, `rubber`), numerals, board numbers, saves, stamps and postcard history are unchanged; a test keeps place and collection names aligned for every future conversion. The mechanic subtitle suggested earlier was left out, to keep the Collection's design as it is. **Day Trips** keeps its name: it is three different places, not one. Unconverted collections keep their shop names. The share, search and install descriptions now say fifty-seven pieces (fifty-four before the Playroom), with a test against the real count.

## 15. Next, after the Phase 3 review

1. **Convert the remaining collections, by mechanic** (each takes its place's name in the Collection when it converts): Baize → a **miniature garden** (lawn and flowerbeds that slow you, flowerpot posts); On the Tilt → a **ski slope**; Bent Brass → done, as the **Clocktower** (11c); Underground → done, as a place (11d). The timber collections without a single mechanic stay in the shop as the Workshop, one deliberate place among many.
2. **More postcard places** as collections convert, so the week stays varied.
3. **Ambient beds per place** (surf, wind, diner murmur, arcade hum), very low and off by default.
