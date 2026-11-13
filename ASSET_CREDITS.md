# Asset Credits — ഒരു ചായ (Oru Chaya)

Every externally sourced asset is listed here. All are under licences that permit
redistribution and modification in this project.

## External assets

| Asset | Type | Creator | Source | Licence | Modifications | Where it is used |
|---|---|---|---|---|---|---|
| Plastic Monobloc Chair 01 | Model (glTF) | Kuutti Siitonen | https://polyhaven.com/a/plastic_monobloc_chair_01 | CC0 1.0 | Re-tinted red/blue/green per chair; textures downscaled 1k→512 | Verandah plastic chairs (V1–V4) |
| Painted Wooden Bench | Model (glTF) | Kirill Sannikov | https://polyhaven.com/a/painted_wooden_bench | CC0 1.0 | Stretched to 1.7–1.9 m length; textures downscaled | Benches inside the shop |
| Ceiling Fan | Model (glTF) | Ulan Cabanilla | https://polyhaven.com/a/ceiling_fan | CC0 1.0 | Blade node animated in code; textures downscaled | Ceiling fan (blades spin with inertia) |
| Wicker Basket 01 | Model (glTF) | Kuutti Siitonen | https://polyhaven.com/a/wicker_basket_01 | CC0 1.0 | Textures downscaled | Basket beside the snack crate |
| Plastic Crate 02 | Model (glTF) | Fabi_G | https://polyhaven.com/a/plastic_crate_02 | CC0 1.0 | Textures downscaled | Stacked crates in the kitchen corner |
| Brass Pot 01 | Model (glTF) | Rico Cilliers | https://polyhaven.com/a/brass_pot_01 | CC0 1.0 | Scaled 0.9; textures downscaled | Drinking-water pot (interactive: pour water) |
| Wooden Crate 02 | Model (glTF) | James Ray Cock, Jurita Burger | https://polyhaven.com/a/wooden_crate_02 | CC0 1.0 | Scaled 0.62, lid node animated; textures downscaled | Snack reserve crate (lid opens when restocking) |
| Asphalt 02 | Texture (diffuse + normal) | Rob Tuytel | https://polyhaven.com/a/asphalt_02 | CC0 1.0 | Tinted, tiled; darkens & becomes glossy when wet | Main road and side road |
| Red Laterite Soil Stones | Texture (diffuse + normal) | Amal Kumar | https://polyhaven.com/a/red_laterite_soil_stones | CC0 1.0 | Tinted warmer; diffuse + normal at 512px | Laterite compound walls, shop plinth |
| Rusty Corrugated Iron | Texture (diffuse + normal) | Charlotte Baglioni | https://polyhaven.com/a/rusty_corrugated_iron | CC0 1.0 | Tinted, metalness lowered | Verandah awning, roof patches, bus-stop roof |
| Weathered Planks | Texture (diffuse + normal) | Dario Barresi, Dimitrios Savva | https://polyhaven.com/a/weathered_planks | CC0 1.0 | Tinted | Counter front |
| Concrete Floor Worn 001 | Texture (diffuse + normal) | Dimitrios Savva, Rico Cilliers | https://polyhaven.com/a/concrete_floor_worn_001 | CC0 1.0 | Tinted; slightly wets in rain | Shop floor / verandah slab |
| Rusty Metal Shutter | Texture (diffuse + normal) | Charlotte Baglioni | https://polyhaven.com/a/rusty_metal_shutter | CC0 1.0 | Tinted lighter, metalness lowered | Rolling shutters |
| Palm Tree Bark | Texture (diffuse + normal) | Dimitrios Savva, Rico Cilliers | https://polyhaven.com/a/palm_tree_bark | CC0 1.0 | Tiled along trunk | Coconut palm trunks |
| Worn Plaster Wall | Texture (diffuse + normal) | Dimitrios Savva | https://polyhaven.com/a/worn_plaster_wall | CC0 1.0 | Tinted per house | House walls (several colour tints) |
| Red Dirt Mud 01 | Texture (diffuse + normal) | Rob Tuytel | https://polyhaven.com/a/red_dirt_mud_01 | CC0 1.0 | Tiled 40× | Ground / roadside soil |
| Wood Table Worn | Texture (diffuse + normal) | Dimitrios Savva, Rico Cilliers | https://polyhaven.com/a/wood_table_worn | CC0 1.0 | Tinted | Counter top, small side table |
| Radio programmes: Grama Dhwani, Janatha Tharangam, Keralavani, Malanad Radio (18 clips) | Audio (MP3) | Supplied by the project owner (original sources not recorded) | — | Rights held/confirmed by the project owner | Converted to mono 32 kHz 64 kbps and loudness-normalised so stations play at an even level | The shop radio's four stations (`public/assets/stations/`) |
| Shutter closing sound | Sound effect (MP3) | Supplied by the project owner (original source not recorded) | — | Rights held/confirmed by the project owner | Trimmed into two clips: full close with locking clunk (6.7 s) and rattle-only for opening (4.1 s); mono, loudness-normalised | Rolling shutter open/close (`public/assets/sfx/`) |
| Manjari (Regular, Bold) | Font (woff2, Malayalam + Latin subsets) | Santhosh Thottingal / Swathanthra Malayalam Computing | https://fonts.google.com/specimen/Manjari | SIL Open Font License 1.1 | Subset files as served by Google Fonts, self-hosted | All UI text, subtitles, and Malayalam text painted onto signboards, posters, newspaper, calendar |
| Bright Chalk | Font (converted TTF → woff2, no glyph changes) | Misti's Fonts | https://mistifonts.com/bright-chalk/ | Free for personal / non-commercial use (used by the project owner in this non-commercial game) | Converted to woff2 | "Day N" and the day's list on the saved postcard |
| Gochi Hand | Font (woff2, Latin subset) | Huerta Tipográfica | https://fonts.google.com/specimen/Gochi+Hand | SIL Open Font License 1.1 | Subset file as served by Google Fonts, self-hosted | Fallback handwriting on the postcard if Bright Chalk can't load |
| Shop signboard, founder's photo, bus-stop sign, bus-stop ad, inside poster | Images (PNG) | Supplied by the project owner | — | Rights held/confirmed by the project owner | Converted to PNG; the poster scaled to 1024 × 1024 | `public/assets/sign/`, `public/assets/photo/`, `public/assets/posters/` |
| Postcard design | Image (SVG → JPG background) | K H Arjun (project owner) | — | Owner's own work | Per-day parts ("Day 1", list placeholder, photo placeholder) removed and rendered to `public/assets/postcard/postcard.jpg`; source in `design/postcard.svg` | Background of the saved end-of-day postcard |
| three.js 0.170 | Library | three.js authors | https://github.com/mrdoob/three.js | MIT | None (npm package) | Rendering, glTF loading, geometry utils |

Poly Haven assets were downloaded via the Poly Haven public API at 1k resolution, then
downscaled to 512×512 JPEG (quality 78) to keep the download small. Paths:
`public/assets/models/<name>/` and `public/assets/textures/<name>_{diff,nor}.jpg`.

## Original work made for this project (no external source)

Custom-modelled in code (procedural Three.js geometry), as the identity-defining objects:

- The two eating tables (wooden frame with a waxed-cloth top).
- The chaayakada structure: ഓല (woven coconut-palm) wall panels and layered thatch roof, wooden posts, rafters, eave fringe, gables, barred windows, laterite plinth.
- Glass snack cabinet and all snacks: pazhampori, parippu vada, uzhunnu vada, bonda, chilli baji, egg puffs.
- Tea glasses (with liquid level and foam), aluminium tea kettle, milk pan, tea "sock" strainer, stove & gas cylinder, steel tumblers, candy jars, weighing scale, cash tin, money.
- The vintage valve radio ("NILA · 1974"), with working needle and glowing dial.
- People (11 regulars + passers-by), autorickshaw, private bus, scooters, bicycles, car.
- Coconut palms, banana plants, rubber plantation, bushes, distant hills, houses, compound walls, gates, electric poles & wires with street lamps, bus stop, roadside shrine, milestone.

Banana model: "banana" from the Food Kit by Kenney (www.kenney.nl), CC0 1.0. Its geometry is baked into
`src/world/bananaMesh.ts` and cloned 187 times into the hanging bunch at the shop front.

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
