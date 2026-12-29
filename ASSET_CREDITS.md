# Asset Credits — ഒരു ചായ (Oru Chaya)

Every externally sourced asset is listed here. All are under licences that permit
redistribution and modification in this project.

## External assets

| Asset | Type | Creator | Source | Licence | Modifications | Where it is used |
|---|---|---|---|---|---|---|
| Radio programmes: Grama Dhwani, Janatha Tharangam, Keralavani, Malanad Radio (18 clips) | Audio (MP3) | Supplied by the project owner (original sources not recorded) | — | Rights held/confirmed by the project owner | Converted to mono 32 kHz 64 kbps and loudness-normalised so stations play at an even level | The shop radio's four stations (`public/assets/stations/`) |
| Shutter closing sound | Sound effect (MP3) | Supplied by the project owner (original source not recorded) | — | Rights held/confirmed by the project owner | Trimmed into two clips: full close with locking clunk (6.7 s) and rattle-only for opening (4.1 s); mono, loudness-normalised | Rolling shutter open/close (`public/assets/sfx/`) |
| Manjari (Regular, Bold) | Font (woff2, Malayalam + Latin subsets) | Santhosh Thottingal / Swathanthra Malayalam Computing | https://fonts.google.com/specimen/Manjari | SIL Open Font License 1.1 | Subset files as served by Google Fonts, self-hosted | All UI text, subtitles, and Malayalam text painted onto signboards, posters, newspaper, calendar |
| Bright Chalk | Font (converted TTF → woff2, no glyph changes) | Misti's Fonts | https://mistifonts.com/bright-chalk/ | Free for personal / non-commercial use (used by the project owner in this non-commercial game) | Converted to woff2 | "Day N" and the day's list on the saved postcard |
| Gochi Hand | Font (woff2, Latin subset) | Huerta Tipográfica | https://fonts.google.com/specimen/Gochi+Hand | SIL Open Font License 1.1 | Subset file as served by Google Fonts, self-hosted | Fallback handwriting on the postcard if Bright Chalk can't load |
| Shop signboard, founder's photo, bus-stop sign, bus-stop ad, inside poster | Images (PNG) | Supplied by the project owner | — | Rights held/confirmed by the project owner | Converted to PNG; the poster scaled to 1024 × 1024 | `public/assets/sign/`, `public/assets/photo/`, `public/assets/posters/` |
| Postcard design | Image (SVG → JPG background) | K H Arjun (project owner) | — | Owner's own work | Per-day parts ("Day 1", list placeholder, photo placeholder) removed and rendered to `public/assets/postcard/postcard.jpg`; source in `design/postcard.svg` | Background of the saved end-of-day postcard |
| three.js 0.170 | Library | three.js authors | https://github.com/mrdoob/three.js | MIT | None (npm package) | Rendering, geometry utils |

Earlier versions used 7 CC0 models and 10 CC0 textures from Poly Haven and a CC0 banana from
Kenney's Food Kit. These have all been replaced by procedural versions generated in code (see below),
and the files have been removed from the project.

## Original work made for this project (no external source)

Custom-modelled in code (procedural Three.js geometry), as the identity-defining objects:

- The two eating tables (wooden frame with a waxed-cloth top).
- The chaayakada structure: ഓല (woven coconut-palm) wall panels and layered thatch roof, wooden posts, rafters, eave fringe, gables, barred windows, laterite plinth.
- Glass snack cabinet and all snacks: pazhampori, parippu vada, uzhunnu vada, bonda, chilli baji, egg puffs.
- Tea glasses (with liquid level and foam), aluminium tea kettle, milk pan, tea "sock" strainer, stove & gas cylinder, steel tumblers, candy jars, weighing scale, cash tin, money.
- The vintage valve radio ("NILA · 1974"), with working needle and glowing dial.
- People (11 regulars + passers-by), autorickshaw, private bus, scooters, bicycles, car.
- Coconut palms, banana plants, rubber plantation, bushes, distant hills, houses, compound walls, gates, electric poles & wires with street lamps, bus stop, roadside shrine, milestone.

Procedural props (`src/world/procedural/ProcModels.ts`, `src/world/bananaMesh.ts`), built from primitives,
lathes and extrusions at start-up: the plastic monobloc chairs, the painted pew-style benches, the ceiling fan,
the wicker basket, the plastic bottle crates, the brass water pot, the wooden snack crate with its hinged lid,
and the banana (a five-sided curved finger, cloned 187 times into the hanging bunch at the shop front).

Procedural surface textures (`src/world/procedural/ProcTextures.ts`), generated at start-up from seeded,
seamlessly tiling noise: each writes a colour map and a height field that is turned into a normal map.
Asphalt, red earth, cut laterite, concrete floor, lime-plastered wall, corrugated iron, rolling shutter,
weathered planks, varnished counter wood and palm bark.

Procedural canvas textures (generated at runtime): palm-leaf weave and thatch, all
signboards, fictional political/film/soap posters, newspaper, March-2019 calendar,
old photograph, price board, credit (പറ്റ്) board, "കടം ഇല്ല" notice, clock faces,
fried-snack surfaces, clouds.

All other audio is synthesised at runtime with the Web Audio API (apart from the shutter sound and radio programmes above):
radio static and tuning, rain on palm-leaf vs. metal roof, crows, birds, crickets, traffic,
horns, bicycle bells, kettle, pouring, glass clinks, crunching, sipping, shutter, fan.
NPC voices are stylised formant "babble" shaped by each Malayalam line (no TTS).
No copyrighted songs are used.

All dialogue (Malayalam and English), radio captions and newspaper text are original.
Party names, brands, the film "Mazhathulli", the bus and shop names are fictional.
