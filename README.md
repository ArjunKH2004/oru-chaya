<img src="public/assets/sign/signboard.png" alt="Oru Chaya signboard" width="100%" />

# ഒരു ചായ · Oru Chaya

*A little tea shop in Kerala.*

Ideated by K H Arjun ([kharjun.pages.dev](https://kharjun.pages.dev)) · developed by Claude.
Feedback: [instagram.com/a.rjunnn._](https://instagram.com/a.rjunnn._/)

A first-person 3D browser game (Three.js + TypeScript + Vite) about spending one
ordinary day running a roadside chaayakada. People come for tea, stay for
conversations, argue about absolutely everything, and somehow know everyone
else's business. Serving people is not the goal; it's just what happens.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/
```

## Controls

| Input | Action |
|---|---|
| W A S D / mouse | Walk / look (click to capture the mouse) |
| Shift | Hurry |
| E | Interact: pick up, pour, serve, pay, sit, read, switch, open shutter |
| 1–4 | Reply when someone speaks to you (never pauses the world) |
| F | Eat / drink what you're holding |
| R | Put back what you're holding |
| Z / X | Conversation log: scroll to older / newer lines |
| Q | Radio: tune to the next station (when nearby) · `[` `]` volume |
| T (hold) | Let the day drift faster |
| Middle mouse / C (hold) | Zoom in (scroll while holding to zoom more or less) |
| K | Skip the Day 1 tutorial |
| Space | Hop / stand up · Esc pause & settings |

**Controller** (any Xbox-style pad: plug it in and press a button): left stick walks
(click L3 to hurry), right stick looks, **A** interact, **B** put back / back out of menus,
**X** eat or drink, **Y** tune the radio, **D-pad** replies 1–4 (and moves through menus),
**L1/R1** conversation log, hold **L2** to zoom and **R2** to speed up time, **Start** pause,
**Select** conversation log. Hints switch to controller buttons automatically.
Settings → **Controls** picks Automatic, Keyboard & mouse, Controller or Touch.

On phones and tablets: left thumb walks (floating joystick), right thumb looks, tap
anything to use it. One big action button, plus side buttons for Eat/Drink, Put back,
the radio (tune + volume), Stand up and Put down the paper, and ⏩ (faster),
❚❚ (pause) and 💬 (conversation log) at the top.

An **orders card** on the side always shows who's waiting and for what, most
impatient first.

## A day

**Day 1 starts with a lesson.** As soon as you open the shutter, Vasu Mash (a retired
teacher) comes in for one chaya and one pazhampori, and pays with a ₹50 note. A banner
at the top walks you through taking the order, pouring, serving, the snack cabinet and
giving change. Nobody else comes in until he leaves, and the clock runs at quarter
speed meanwhile. Skip it with **K** (or the button on phones). It only happens once.

A whole day takes about **15 real minutes**: the shop opens at 06:50 and closing time
is 19:36 (around the 15-minute mark). From then on nobody new comes in; the people
still there finish up and head home. The shop never closes by itself: once the last
customer has gone, close the shutter to end the day. Hold T to let the day drift faster.

06:50 — you're inside, shutter down, tube light on. Open the shutter (E), switch on
the fan, turn on the radio. The bus pulls up at 07:10 and its conductor wants a
kattan before it leaves. Take a glass from the tray, set it under the kettle
(choose chaya / kattan / kaapi), watch the pour, carry it over, hand it over.
Snacks are already fried — they sit in the glass cabinet; take them from behind the
counter. What's left is what you see. When something runs out, *say so*; customers
pick something else (or notice that you're lying). Restock from the crate, wash used
glasses at the basin, wipe the counter, read the paper, sit and eat a pazhampori.

Regulars keep their own routines (Vasu Mash with the newspaper, Shaji the auto
driver, Kunjappan and Mathai who disagree about everything, Leela chechi with the
gossip, Postman Babu, the college students, quiet Sreedharan in the corner at
dusk). They talk among themselves (~70% casual, ~20% teasing, ~10% genuinely heated),
sometimes ask you things, and remember your answers across days (your hometown,
whose side you took, whether you said it wouldn't rain). In an argument you can
calm them down, say "you came for tea", take a side — or keep pouring.

The evening monsoon shower changes everything: people run in to shelter, umbrellas,
puddles, wet road reflections, rain louder on the tin awning than on the thatch,
more tea. Night falls, the street lamps come on, the shop glows. After 19:36 close the shutter and get a
postcard of the day. Progress is just familiarity; the next day continues.

Need a breather? Pull the shutter down any time during the day (once nobody's
inside): the day carries on, but nobody new comes in. People who turn up wait
outside for a bit, grumble, and wander off. Open it again whenever you're ready.

Up to 10 customers are in and around the shop at once. When it's packed, regulars
come by a little later; anyone waiting (for the shutter, out of the rain, or for a
free spot at the counter) gets their own place to stand.

## The owner

The shop belongs to **Arjun**, a multidisciplinary designer from Thiruvananthapuram; you're the shopkeeper who runs it for him.
From Day 2 he comes every other day (Days 2, 4, 6…), off the afternoon bus at about 3:30, sits in the corner with a kattan and a pazhampori, and stays till closing. He's the owner, so he never pays.
He chats with the regulars and Appu about everyday things (the bus, the rain, cricket, films, a wedding), asks you about business,
pitches the odd idea, makes the occasional dry remark, and in between just sits there sketching, on his phone, or looking at the road.
Around the shop: his photo (with two Kairali second-show tickets tucked in the frame), the Figma Config India 2026 photo from Bengaluru
with his badge hanging on it, his "ideas (v37)" list, a sketchbook on the radio shelf, and his designer ad at the bus stop.
Character: `src/data/npcs.ts` (`arjun`), conversations `c_arjun_*` / `p_arjun_*` in `src/data/conversations.ts`, lines in `src/data/dialogue.ts` (`OWNER_*`).

## Savings and a helper

Each day's takings go into the shop's **savings** (shown on the cash tin), carried from day to
day. Once you have ₹300 saved, press **E** on the cash tin to **hire Appu**. He then works beside
you, pouring and serving teas and water, collecting and washing used glasses, and restocking the
snack cabinet, while you take orders, hand out snacks, chat and handle the money. His wage, ₹100 a
day, is paid from savings when you close up (if there isn't enough, he leaves). Let him go from
the cash tin any time. The postcard shows what he did and what's left in savings.

## Spectator mode

Like Minecraft's game modes, you pick one on the main menu before you play:
**🧑‍🍳 Shopkeeper** (you run the shop) or **👁 Spectator**. The pause menu can switch mid-day. In Spectator the computer runs the
chaayakada: a shopkeeper opens the shutter, takes orders, pours tea, fetches snacks, takes the
money, restocks, washes glasses and closes up at night, while you float around invisibly and
pass through walls. **WASD** fly · **Space / Shift** up / down · **Ctrl** faster · **scroll** sets
flying speed · **left-click** someone to see through their eyes (**Shift** to leave). Switching back
puts you where the shopkeeper was standing.

**Name tags**, Minecraft style, float above everyone (Settings → Name tags to turn them off). In
Spectator the shopkeeper's gold "Shopkeeper (you)" tag shows through walls, so you can always find him.

## Continue where you left off

The day autosaves every few seconds, and again when you close the tab, switch away
or quit from the pause menu. Next time you open the game the menu says
**Continue · തുടരാം** (with the day and time you stopped at) and puts you back in the
shop: same time, shutter, lights, fan, radio station, snacks left, decoction, and
everything the postcard remembers about today. Customers who were mid-visit and
whatever was in your hands don't survive the break; used glasses are tidied back
onto the tray. **Start today again from the morning** throws the unfinished day away.

Saves live in the browser's localStorage, so they stay on that device and browser.

## The radio

Four stations, each playing its own programme from `public/assets/stations/<station>/`
on a running clock, so tuning in lands you mid-broadcast: Grama Dhwani (89.6),
Janatha Tharangam (94.2), Keralavani (99.4) and Malanad Radio (104.8). To change a
station's programme, replace its MP3s and update `stations.json` (file + duration).
When a station plays the last item of its programme, the radio turns the dial on to the next
station by itself. Station names and frequencies are in `src/audio/Radio.ts`.

## Every day is different

Regulars arrive at different times, sometimes skip a visit or drop in at an odd
hour, stay for different lengths and occasionally order something unusual.
Random walk-in customers (new face, name and order each time) come in
throughout the day, more in the morning and evening rush.

## Community wall

Two boards inside the shop: a **message wall** of small overlapping sticky notes, and a
**sticker wall** where visitors stick a small PNG sticker (and can move their own later).
They're stored in Cloudflare D1 (no payment method needed) through Pages Functions (`functions/`), so they
only work on the Cloudflare site. Setup and moderation: **[COMMUNITY_WALL.md](COMMUNITY_WALL.md)**.

## Make it yours

Drop images into `public/assets/` and the game picks them up; without them it
draws its own.

- **Signboard:** `public/assets/sign/signboard.png`, 4:1 (e.g. 2048 × 512)
- **Owner's photo** (the muthalali; you play his shopkeeper) on the back wall: `public/assets/photo/photo.png`, 4:5 (e.g. 800 × 1000)
- **Posters:** `public/assets/posters/`: `soda.png` inside the shop (square, e.g. 1024 × 1024),
  `busstop-ad.png` in the bus stop shelter (13:6, e.g. 2000 × 923) and `busstop-sign.png`
  above it (4:1, e.g. 1024 × 256)
- **Postcard:** the saved postcard (PNG, 1600 × 1000) is drawn on
  `public/assets/postcard/postcard.jpg`, rendered from `design/postcard.svg` with the
  per-day parts taken out (`design/postcard-base.svg`). The game adds the day's photo
  in the tilted frame, "Day N" and the day's list in Bright Chalk.

## Hosting

**Link previews:** sharing the link on WhatsApp, Instagram, X, Discord etc. shows
`public/og-image.jpg` (1200 × 630). In Cloudflare Pages → Settings → Variables, add
`SITE_URL` = your site's address (e.g. `https://oru-chaya.pages.dev`) so the preview tags
use the full address; without it the build uses the deployment's own address.


`npm run build && node scripts/host.mjs` produces `hosted/`: a single page with the
game inlined plus its assets, suitable for a static host or a claude.ai artifact.
All 3D props and surface textures are generated in code at start-up
(`src/world/procedural/`), so there are no model or texture files to ship.

## Architecture

```
src/
  main.ts                 boot, fonts, loading, menus, touch
  core/      Game (loop & wiring), SceneManager, InputManager, InteractionManager
             (centre-ray prompts), Collision, Save (localStorage memory), Resume
             (mid-day autosave), Events, Timers
  player/    Player (first-person controller), PlayerHands (carry up to 4, eat/drink)
  world/     Layout (all positions + nav graph), Chaayakada, Environment, Vegetation
             (instanced), Traffic, Lighting (sky/sun/fog), Weather, TimeSystem,
             Steam, Textures (procedural canvas), Materials, Assets (procedural props & textures), Build
  npc/       NPC, CharacterModel, NPCManager (routines/orders/rain), NPCNavigation
             (Dijkstra waypoints), ConversationSystem (talk, questions, arguments)
  gameplay/  TeaSystem, FoodSystem, OrderSystem, MoneySystem, ShopRoutine, DayLog, Items
  audio/     AudioManager, Synth (sfx), AmbientAudio, Radio, DialogueAudio
  ui/        UI (prompt, subtitles, quick replies, log), OrderPanel, TouchControls,
             Menus, MemoryScreen (postcard)
  data/      npcs, foods, conversations, dialogue, newspaper, stories, randomPeople
```

Content is data-driven: add people in `data/npcs.ts` and conversations in
`data/conversations.ts` (roles, conditions, player choices, flags, replies).

Debug from the console: `__game.time.minutes = 16*60`, `__game.weather.forced = 'rain'`,
`__game.simulate(60)`. To start over: main menu → "Start over from Day 1".

See `ASSET_CREDITS.md` for every asset and its licence.
