# Oru Chaya (ഒരു ചായ): portfolio notes

Compiled on 2026-11-30, updated on 2026-12-29. Every statement comes from one of these sources. Each section says which one it uses.

- **Code:** the project folder `/home/user/oru-chaya`. Paths below are relative to it.
- **Live:** the live build at http://kharjun.com/oru-chaya/, checked on 2026-11-30 (usage counts re-read on 2026-12-29).
- **Git:** the GitHub repository `ArjunKH2004/oru-chaya` (branch `main`), cloned on 2026-12-29.
- **Transcript:** the Claude Code session in which the project was built. It is the only record of who asked for what. It is **not** inside the repo.

Terms used throughout:

- **"not found"** means I looked and the information does not exist in any of the sources above.
- **"(unverified)"** marks anything I could not confirm directly.

> **Git history (updated 2026-12-29).** The first version of these notes said there was no git history, because the working folder then was not a repository. The project is now in the GitHub repository `ArjunKH2004/oru-chaya`. Its `main` branch has **51 commits**, all by K H Arjun, dated 2026-11-13 to 2026-12-18 (IST):
>
> - 18 on 2026-11-13, 27 on 11-15, 4 on 11-16 and 1 on 12-18.
> - The messages are GitHub's defaults for web uploads and edits ("Add files via upload", "Update Chaayakada.ts", "Create StickerViewer.ts"). They name files, not reasons.
> - The repository starts on 2026-11-13, three days after work began. The earlier history is only in the transcript and the preview builds.
>
> So the commit log gives dates and which files changed, but not why. Reasons still come from the transcript, and each place that happens is labelled.

---

## 1. Overview

**One-sentence description.** A first-person 3D browser game, set in Kerala, in which you spend an ordinary day running a roadside tea shop (chaayakada): you brew tea, serve snacks, take payment and listen in on, or join, the regulars' conversations.

- The tagline in the code is "A chayakkada social simulation" (`index.html`).
- The About text is: "spend an ordinary day running a roadside chaayakada. People come for tea, stay for conversations, argue about absolutely everything, and somehow know everyone else's business."

**Dates:**

| | Date | Source |
|---|---|---|
| Start | 2026-11-10, 16:00 UTC | The owner uploaded the design brief (`prompt.md`) with the instruction "execute this prompt" (transcript). The oldest files in the project are dated 2026-11-10 16:04 (file modification times). |
| First preview build published | 2026-11-11, 10:01 UTC | Transcript |
| First commit on GitHub | 2026-11-13, 15:42 IST | `96ae90b` "Update Chaayakada.ts" (git) |
| Last game change in git | 2026-11-16 | `b5c6edc` "Update Chaayakada.ts" (+28/−9 lines) and two `index.html` edits (git). The last preview build in the session ("Real Config badge + lanyard") was published on 2026-11-15 at 17:22 UTC. |
| Latest commit | 2026-12-18, 18:07 IST | `c7d4d9c` "Add files via upload": adds `functions/api/stats.ts`, a public endpoint that returns wall totals for the owner's portfolio site (git) |
| Procedural models (not merged) | 2026-12-29 | All props and textures rebuilt in code on a local branch `procedural-assets`; the characters were kept as they were, apart from the shoulder towel. Not pushed to GitHub at the time of writing. See section 6. |
| Live build | Exact date not found | The live site serves `assets/index-p10GYNFQ.js`. Its features match the latest local build: the ID badge, Arjun as owner and the sticker viewer are present. Its file hash differs from the local `dist/` build, so it was built separately. (unverified: whether it is byte-identical in behaviour) |

**Tech stack** (`package.json`, plus installed versions from `node_modules`):

| Part | Package | Version | Licence |
|---|---|---|---|
| 3D engine | three | 0.170.0 | MIT |
| Types | @types/three | 0.170.0 | MIT |
| Language | typescript | 5.9.3 installed (^5.6.0 declared) | Apache-2.0 |
| Build tool | vite | 6.4.6 installed (^6.0.0 declared) | MIT |
| Cloudflare CLI | wrangler | 4.160.1 | MIT OR Apache-2.0 |

- **Runtime:** WebGL through Three.js, and the Web Audio API for all sound playback.
- **Backend:** used only by the community wall.
  - Cloudflare Pages Functions (`functions/api/*`).
  - A Cloudflare D1 (SQLite) database (`schema.sql`) with three tables: `messages`, `stickers` and `sticker_images`.
- **No other runtime libraries.** The only runtime dependency is `three`.

**Third-party assets, fonts, sounds and libraries.** This is the list as written in `ASSET_CREDITS.md` and the in-game About screen, followed by gaps I found.

*3D models and surface textures* (updated 2026-12-29):

- **On `main` (the live build):** seven CC0 1.0 models from Poly Haven (monobloc chair, painted bench, ceiling fan, wicker basket, plastic crate, brass pot, wooden crate) and ten Poly Haven CC0 textures (asphalt, laterite soil, corrugated iron, planks, concrete, metal shutter, palm bark, plaster, red mud, worn table wood), each credited in `ASSET_CREDITS.md` on `main`.
- **On the `procedural-assets` branch:** all seven models and all ten textures are generated in code (`src/world/procedural/`), and the Poly Haven files are deleted. `ASSET_CREDITS.md` on that branch says earlier versions used Poly Haven and Kenney assets.

*Other credited assets:*

- **Banana:** Kenney Food Kit, CC0 1.0, on `main`. On the `procedural-assets` branch the banana is generated in code. Either way it is cloned into a hanging bunch in code.
- **Fonts:**
  - **Manjari:** SIL OFL 1.1, Santhosh Thottingal / Swathanthra Malayalam Computing. It is self-hosted in `public/assets/fonts/`, and `index.html` also loads it from Google Fonts.
  - **Bright Chalk:** Misti's Fonts. Licence as listed: "Free for personal / non-commercial use".
  - **Gochi Hand:** SIL OFL 1.1, Huerta Tipográfica.
- **Radio programmes:** 4 stations, 18 clips. Listed as "Supplied by the project owner (original sources not recorded)". Licence: "Rights held/confirmed by the project owner".
- **Shutter sound:** supplied by the owner, on the same terms.
- **Owner-supplied images:** the signboard, the owner's photo, the bus-stop sign, the bus-stop advert and the inside (soda / "Anjooran") poster.
- **Postcard design:** K H Arjun.
- **three.js:** MIT.

*Sound made in code.* There are no sound files apart from the radio clips and the shutter sound. All other sound is generated in the browser (`src/audio/`).

*Gaps and errors in the credits* (checked against the files in `public/`):

- Not listed in `ASSET_CREDITS.md`:
  - `public/brand/logo.svg` (supplied by the owner in the transcript)
  - `public/assets/loading/1.jpg`–`4.jpg` (loading-screen images, supplied by the owner; original source not found)
  - `public/assets/photo/bengaluru.jpg` (owner-supplied; mentioned only in a README)
  - `public/assets/photo/config-badge.png` and `config-lanyard.svg` (owner-supplied)
  - `og-image.jpg` (the social preview image)
  - `public/assets/sachets/sachet1.png`–`sachet4.png`
- The four sachet images are of real drink brands (Complan, Boost, Milo, Horlicks).
  - The Milo image shows a stock-photo site watermark ("dreamstime").
  - This contradicts the line in `ASSET_CREDITS.md` that "Party names, brands, the film "Mazhathulli", the bus and shop names are fictional".
  - Licence for these images: not found.
- Bright Chalk is listed as non-commercial only. Whether that matters depends on how the project is used.
- Original sources of the radio clips and the shutter sound: not found. The credits say they were not recorded.

---

## 2. Interaction design

**Single-player.** The game is single-player. There is no live multiplayer: no player sees another player in real time. The only shared feature is the community wall (notes and stickers), which every visitor reads from the same database.

### States and screens, in the order a visitor meets them

Source: `index.html`, `src/ui/*`, `src/gameplay/*`.

1. **Loading screen** (`#loading`)
   - Shows the logo, the tagline, a progress bar with a small tea-glass marker, a percentage, and status lines in Malayalam with English (for example "പലഹാരങ്ങൾ നിരത്തുന്നു… (laying out the snacks)").
   - Behind it, owner-supplied photos cross-fade in random order.
2. **Main menu** (`#menu`)
   - The background is a slowly moving, blurred live view of the game world.
   - **Mode cards:** Shopkeeper ("Run the chaayakada yourself: pour tea, serve, chat") or Spectator ("The shop runs itself. Fly around and watch").
   - **Buttons:** Play, Settings, Controls, About, and "Start over from Day 1".
   - **Credit line:** "Ideated by K H Arjun · developed by Claude".
   - **Feedback link:** "Got feedback on the game? Tell me on Instagram".
3. **Day 1 tutorial**
   - Runs on Day 1 only, and can be skipped with K, or Select on a controller.
   - The regular, Vasu Mash, walks the player through it in about eight steps (`src/gameplay/Tutorial.ts`):
     1. open the shutter
     2. take his order
     3. take a glass and pour a chaya at the kettle
     4. hand it over
     5. serve a pazhampori
     6. try the radio and fan
     7. give him the bill
     8. take a ₹50 note and give change
4. **Main loop: one shop day**
   - Runs from 06:50 to closing (19:40 in game time).
   - Customers arrive, sit, order, eat and drink, talk among themselves, pay and leave.
   - The player serves them, keeps stock up, washes glasses, and replies when someone asks them something.
5. **Pause** (`#pause`, Esc)
   - Heading "ചായ ബ്രേക്ക്" (chai break), with the time of day.
   - Buttons: Resume, Spectator mode, Settings, Controls, Back to menu, and the feedback link.
   - Pressing Esc again closes it.
6. **Settings** (`#settings`) and **Controls** (`#controls`, with Keyboard / Controller / Touch tabs). Both open from the menu or pause screen.
7. **About** (`#about`): credits and a short description.
8. **Overlays during play**
   - **Order cards:** top-left.
   - **Conversation column with reply choices:** on the right. On phones, the card sits to the left of the button column.
   - **Conversation log:** Z / X.
   - **Helper (Appu) panel:** pauses the game.
   - **Payment choices**
   - **Community wall panel:** for notes or stickers.
   - **Sticker viewer:** pauses the game and blurs the background. The sticker is shown as a 3D holographic card you can tilt and turn.
9. **End of day: "memory" postcard** (`#memory`)
   - Shown after the player pulls the shutter down at closing time.
   - It shows a picture of the day, the day number, a list of up to 10 things that happened, a closing "moment" line, and "See you tomorrow. / നാളെ കാണാം."
   - **Buttons:** "Open tomorrow" (next day) and "Save postcard" (downloads the card as an image).
   - Name tags are hidden on the postcard.
10. **Next day.** Progress is saved in the browser, so closing the tab and coming back continues the same day.
    - Day 2 brings a one-time offer to hire a helper (see section 3).
    - From then on, the owner character, Arjun, visits every two days.

### Interactions

What the player does, what the system does, and what the player sees or hears. Source: `src/gameplay/*`, `src/world/*` and the interaction prompts in code. No other player sees any of these, because the game is single-player. The exception is the community wall.

| Player action | System response | What the player sees / hears |
|---|---|---|
| Open the shutter (E at the shutter) | Shop opens; customers start arriving | Shutter animation and the recorded shutter sound |
| Pull the shutter down early | Shop closes for a break; no new customers come in | Shutter closes |
| Pull the shutter down at closing time (19:36 or later) | Ends the day, but only once all customers have left. If customers are still inside, a note says so. If Appu was hired, his wage is settled first. | End-of-day postcard |
| Walk up to a waiting customer, press E | Takes the order | Order card appears top-left |
| Take a glass, then use the kettle ("Make a drink") | Choose chaya, kattan (black tea) or kaapi (coffee); pouring takes 3.2 s | Pour animation; the glass in hand fills |
| Hand the item to the customer (E) | Order filled | Customer drinks; card cleared |
| Take a snack from a tray | Picks it up; trays run out | "none left · restock from the crate" |
| Restock from the crate | Refills trays | Trays fill |
| Brew decoction (water, tea tins) | Kettle holds 12 servings | — |
| Collect dirty glasses, wash at the basin | Glasses return to the stack | — |
| Customer asks for the bill | Payment happens in the customer's style: cash, exact change, a note needing change, UPI, or "put it on my account" (credit) | Amount and "received" note; UPI plays a sound |
| Reply when a customer asks the player something | Pick one of up to 4 answers (keys 1–4) | The reply shows directly under the question. Some answers change how much that customer likes you, or later lines. |
| Cash tin (E) | Shows takings and savings; hire Appu, give him jobs, or let him go | Panel opens |
| Radio (E or Q) | Tunes to the next of 4 stations; [ and ] change volume | Station audio through a filtered "old speaker" sound with static |
| Light switch, fan switch | Toggle | Light / fan turns on or off |
| Newspaper, seats | Pick up and read, or sit | — |
| Wipe the counter | Cleans it | — |
| Story items (calendar, owner's photo, Bengaluru photo, ID badge, notice, umbrella, etc.) | Show a short caption | Caption text |
| Eat or drink something yourself (F) / put an item back (R) | — | — |
| Message wall (E) | Opens the notes panel: read notes, or leave one (name + message) | **Shared:** once accepted, every visitor to the live site sees the note on the cork board |
| Sticker wall (E) | Looking at a sticker opens the 3D sticker viewer (arrow keys for next/previous). Anywhere else on the board opens the panel to upload a sticker (PNG). | **Shared:** every visitor sees accepted stickers. The board refreshes every 3 minutes. |
| Spectator: click a person | See through their eyes | Their point of view; Shift leaves it |

### Input methods and control mappings

Source: `index.html` (`#controls`) and `src/core/Input.ts`, `src/gameplay/*`.

Input methods: keyboard and mouse, game controller, and touch. The control scheme can be chosen in Settings, or left on "auto".

**Keyboard and mouse (Shopkeeper)**

| Input | Action |
|---|---|
| W A S D | Walk |
| Shift | Hurry |
| Mouse | Look |
| E | Interact |
| 1–4 | Choose a reply |
| F | Eat or drink |
| R | Put back |
| Z / X | Scroll the conversation log |
| Q | Tune the radio |
| [ and ] | Radio volume |
| T (hold) | Fast time, ×14 |
| Middle mouse or C (hold) | Zoom; scroll changes the zoom |
| Space | Hop, or stand up |
| K | Skip the tutorial |
| Esc | Pause or close |

**Controller**

| Input | Action |
|---|---|
| Left stick (press L3 to hurry) | Walk |
| Right stick (press R3 to hop) | Look |
| A | Interact |
| B | Put back |
| X | Eat |
| Y | Radio |
| D-pad | Replies 1–4 |
| L1 / R1 | Conversation log |
| L2 | Zoom |
| R2 | Fast time |
| Start | Pause |
| Select | Log, or skip the tutorial |

**Touch**

- A floating joystick to walk, and swipe to look.
- Tap to use things, plus an ✋ button and side buttons.
- ⏩ for fast time, 💬 for the conversation log, and ❚❚ to pause.

**Spectator mode**

| Input | Action |
|---|---|
| Keyboard: W A S D | Fly |
| Keyboard: Space / Shift | Up / down |
| Keyboard: Ctrl | Faster |
| Keyboard: scroll wheel | Change speed |
| Keyboard: click someone | See through their eyes; Shift leaves |
| Touch: hold ▲ / ▼ | Up / down |
| Touch: ×speed pill | Speed: 0.5, 1, 2 or 4 |
| Touch: tap a person | See through their eyes; ▼ leaves |

### Settings and defaults

Source: `src/core/Save.ts`.

| Setting | Default | Options |
|---|---|---|
| Graphics quality | medium | low / medium / high |
| Master volume | 0.8 | 0–1 |
| Radio volume | 0.7 | 0–1 |
| Ambient volume | 0.8 | 0–1 |
| Voices volume | 0.9 | 0–1 |
| Language of subtitles and text | ml+en (Malayalam with English) | ml / ml+en / en |
| Look sensitivity | 1 | 0.3–2.5 |
| Invert Y | off | on / off |
| Weather | dynamic | dynamic / clear / monsoon |
| Field of view | 70° | 55–90 |
| Controls | auto | auto / keyboard / controller / touch |
| Game mode | shopkeeper | shopkeeper / spectator |
| Name tags | on | on / off |

---

## 3. Systems and logic

### Core systems

Source: `src/`.

- **Time of day** (`src/core/TimeSystem.ts`)
  - One shop day runs from 06:50 to 19:40 in game time and lasts about 15 real minutes. The code comment says "One compressed day: 15 real minutes from opening (06:50) to closing time (19:40)".
  - Holding T or R2 speeds time up 14 times.
  - The sky colour, sun, streetlights and shop lights follow the clock.
- **Weather** (`src/world/Weather.ts`)
  - The weather is seeded per day, so each day has its own forecast.
  - **Evening shower:**
    - always on Day 1, otherwise a 75% chance
    - starts between 16:00 and 16:54 and lasts 55–95 minutes
    - peak intensity is 0.75–1
  - **Morning drizzle:** 35% chance, some time between 09:30 and 12:30.
  - The number of rain streaks depends on quality: 2,500, 5,000 or 9,000.
  - Weather can be fixed to clear or monsoon in Settings.
- **Customers and NPC behaviour** (`src/npc/NPCManager.ts`, `src/data/npcs.ts`)
  - There are 11 named characters: Rajan, Vasu Mash, Shaji, Kunjappan, Mathai, Leela Chechi, Postman Babu, Anu, Rahul, Sreedharan, and Arjun (the owner).
  - There are also 11 unnamed extras.
  - Each named character has a visiting schedule (how often, how likely, and from which day) and a payment style: cash, exact change, UPI, or sometimes credit.
  - At most 10 customers are in the shop at once.
  - Bus passengers get off at the stop and may stop to look at the bus-stop advert.
  - Characters are built in code from simple shapes (`src/npc/CharacterModel.ts`); no character model files are used.
- **Conversations and dialogue** (`src/npc/ConversationSystem.ts`, `src/data/conversations.ts`)
  - There are 94 scripted conversations, each with roles A / B / C, filled by whichever suitable characters are present.
  - The mix is weighted as follows. A "tension" flag raises the chance of arguments.

    | Type | Weight |
    |---|---|
    | Casual | 0.7 |
    | Tease | 0.2 |
    | Argument | 0.1 |
    | Talking to the player | 0.45 |

  - There is a pause of 8–24 seconds between conversations.
  - Some conversations ask the player a question with 2–4 answers. Answers can change a character's liking for the player or set flags that later lines refer to.
  - Some conversations are about objects in the shop: the photos, the bus-stop advert and the film poster.
  - All dialogue text is in Malayalam with an English translation.
  - Characters speak in a made-up "babble" voice generated in code, not real speech and not text-to-speech. The subtitle carries the meaning.
- **Money** (`src/gameplay/MoneySystem.ts`)
  - Takings come in through the payment styles above.
  - Credit customers can "put it on account".
  - Savings carry over between days.
- **Helper, "Appu"** (`src/gameplay/Helper.ts`, `src/ui/HelperPanel.ts`)
  - On Day 2 the owner tops the player's savings up to ₹300 and offers a helper.
  - Hiring costs ₹300.
  - Appu walks to the shop rather than appearing from nowhere.
  - He takes orders automatically when the player is away from the counter.
  - He does a checklist of jobs the player ticks: drinks, washing, restocking.
  - At closing he asks for a wage. The player chooses an amount from ₹30 to ₹250. The game recommends one based on the work he did: ₹50 plus an amount per job, kept between ₹60 and ₹200. Appu reacts differently depending on what he is paid, and then leaves.
- **The owner, Arjun** (`src/data/npcs.ts`)
  - A self-insert character based on the project owner.
  - He visits every two days, does not pay, and stays until closing.
  - He is kept out of conversations about his own photo and advert.
- **Saving.** Settings and progress are stored in the browser's `localStorage` (`oruchaya.settings.v1`, `oruchaya.save.v1`). This covers the day, flags, NPC relationships, conversation history, credit, savings and helper state.
- **Audio** (`src/audio/`)
  - **Radio** (see section 4).
  - **Ambient**, generated in code. The `AmbientAudio.ts` comment lists "rain on palm-leaf vs metal roof, birds, crows, crickets, fan, kettle, traffic bed". There is also a crowd murmur when the shop is busy. Birds play in the morning and day, crickets at dusk and night.
  - **Dialogue babble** (`DialogueAudio.ts`).
  - **One-shot effects** (`Synth`): pour, coins, UPI and so on, generated in code.
  - **Recorded:** the shutter sound is the only recorded effect.
- **Community wall** (`src/community/`, `functions/api/`, `server/lib.ts`)
  - A cork board of notes and a board of stickers.
  - It loads from the server when the game starts, then refreshes every 3 minutes while online.
  - It shows as offline in local development and in copies without the server.

### Rules that limit what the user can do

Each rule is followed by its reason, where one exists.

- **The shop will not close while customers are inside, and never closes by itself.**
  - Owner's reason (transcript, 2026-11-12): "when it is time to close, customers stop coming, and the shop wont close until all customers are gone … and never close automatically, the player should close it".
  - The shutter can be pulled down early for a break. The owner's request was "the player can close shutter to not let customers in".
- **At most 10 customers at once** (`MAX_CUSTOMERS = 10`). Owner's request: "fix this, only 10 customers at a time".
- **The day is about 15 real minutes.**
  - The owner first asked for "irl 30 minutes should be in-game 1 day", then "ok then make it 15 minutes" (transcript, 2026-11-12).
  - The original brief had said "Target duration: 30–45 minutes".
- **Trays run out and must be restocked from the crate; the kettle decoction runs out after 12 servings.** Reason: not found in comments. The restock hint was added after the owner said "if the eatabls are over, players dont know that they can restock it".
- **Hiring a helper costs ₹300; the wage is limited to ₹30–₹250.** Reason: not found beyond the owner's request for "a range" and a recommended wage.
- **The owner (Arjun) does not pay.** Owner's reason: "he isnt a customer, so he gets free treatment".
- **Who can move items on the wall.**
  - Visitors can move or resize only their own stickers (`MOVE_STICKERS = 'owner'`). Sticker size is limited to 13.5–18 cm on the board.
  - Notes can only be moved by the admin.
  - See moderation below.

### Safety and moderation (community wall)

Sources: `server/lib.ts`, `functions/api/*`, `schema.sql`, `src/ui/CommunityPanel.ts`, `COMMUNITY_WALL.md`.

**Limits**

| Item | Limit |
|---|---|
| Name | 16 characters (required) |
| Message | 80 characters |
| Notes per visitor | 1 every 120 s; 20 per day |
| Stickers per visitor | 1 every 300 s; 5 per day |
| Sticker file | PNG only, checked from the file's real header, not its name; at most 256 KB |
| Sticker size in pixels | 16–512 px on a side |
| Sticker name | Required |
| Wall display | The 70 newest notes and the 80 newest stickers |

**What is blocked**

- **Profanity:** a built-in word list in English, Manglish (Malayalam in Latin letters) and Malayalam script.
- **Non-English text:** messages that are not in the English character set. The owner asked for "messages only english" (transcript, 2026-11-12).
- **Links.**
- **Phone numbers:** runs of 9 or more digits.

**What is stored**

- **Per note:** name, message, position and rotation on the board, colour, time, an IP hash, and a hidden flag.
- **Per sticker:** id, name, image type, width and height, position, rotation, size, time, an IP hash, a hash of an edit key, and a hidden flag. The image itself is stored in `sticker_images`.

**IP hash**

- It is a salted SHA-256 hash of the visitor's IP address plus the date. It changes every day, and only the first 12 bytes are kept.
- It is used only for rate limits. Raw IP addresses are not stored.

**Editing**

- The poster of a sticker keeps an edit key in their own browser, so they can move and resize their own sticker (`functions/api/stickers/[id].ts`, PATCH). A visitor deleting their own sticker: not found. Only the admin deletes.
- Only a hash of that key is stored.

**Admin moderation**

- There is an "🛠 Admin access" button on the wall panel.
- With the correct admin token (a server secret, `ADMIN_TOKEN`), the admin can:
  - see hidden items (up to 300)
  - hide, show or delete any item
  - drag notes and stickers into place
- The owner's request: "Add a button named admin access at the boards, and if correct code, can edit all the stickers".

**Not found**

- Account system or login for visitors.
- Automatic image moderation of sticker pictures (only file type and size are checked).
- Reporting by visitors.

---

## 4. Visual and sound direction

**Colour palette** (hex, from code)

*Interface* (`src/styles.css`):

| Colour | Token | Hex |
|---|---|---|
| Paper | `--paper` | #f4ead2 |
| Ink | `--ink` | #2b2118 |
| Accent (dark red) | `--accent` | #8a2f22 |
| Leaf green | `--leaf` | #2f5a2a |
| Page background | — | #0d0b08 |
| Loading-bar amber | — | #f3b13a |

*Sky* (`src/world/Lighting.ts`). Each time of day has a zenith and a horizon colour:

| Time | Zenith | Horizon | Notes |
|---|---|---|---|
| 05:30 | #0b1530 | #2a2a48 | |
| 06:30 | #4d6f9f | #f2b27a | sun #ffb070 |
| 08:00 | #5d8fc7 | #cfe1ee | |
| 12:00 | #4b86c9 | #d8e8f0 | |
| 16:00 | #5a8cc4 | #e3e2d6 | |
| 17:48 | #56688f | #f5a46a | |
| 18:42 | #2b2f55 | #c9665a | |
| 19:36 | #0d1430 | #2b2440 | |
| night | #060a1a | #141826 | |

- Hemisphere light: #cfe4ff / #6b5a3a.
- Fog: #cfdce6, from 30 to 160 m.

**Typefaces**

- **Manjari:** Malayalam and Latin, used for all interface text.
- **Bright Chalk:** chalkboard text.
- **Gochi Hand:** handwritten notes on the wall. The fallbacks are 'Segoe Print', 'Bradley Hand' and 'Comic Sans MS'.

**Art style**

- Stylised low-poly. People are built from simple shapes with "slightly exaggerated proportions: big heads, chunky hands" (comment in `src/npc/CharacterModel.ts`). Two reworks of the people were tried on 2026-12-29 and dropped at the owner's request; the original characters stay.
- Props and surfaces: realistic CC0 scanned models and textures from Poly Haven on `main`; code-generated versions matched to the same colours on the `procedural-assets` branch.
- Signs, posters and photos are owner-supplied images.
- The setting is a roadside Kerala tea shop with a tiled roof, a bus stop, palms and a road.

**Lighting**

- One sun that moves with the clock, a hemisphere light, streetlights, and indoor tube lights that the player switches on and off.
- ACES filmic tone mapping.
- Soft shadows (PCF soft), switched off on low quality.
- The pixel-ratio cap is 1, 1.5 or 2, depending on quality.

**Camera**

- First person, with a field of view of 70° by default (55–90 adjustable), near clip 0.03 and far clip 600.
- Hold-to-zoom.
- Spectator mode is a free-flying camera that can also jump into any character's eyes.
- The main menu uses a slow, blurred fly-through of the scene as its background.

**How sound is triggered and controlled**

- **Radio**
  - 4 fictional stations on a running clock: Grama Dhwani 89.6, Janatha Tharangam 94.2, Keralavani 99.4 and Malanad Radio 104.8. If you tune away and come back, the programme has moved on.
  - Audio passes through an "old speaker" filter chain with static.
  - When a station's programme ends, it moves to the next station. Owner's request: "when one radio station finishes playing, it automatically changes to nxt station".
  - Tuned with E or Q at the radio; volume with [ and ].
- **Ambient sound:** follows time and weather (rain sound with rain), and is generated in code.
- **Character voices:** a babble generated in code plays when a character speaks a subtitle line, positioned at their head in 3D.
  - Earlier in the project, the owner asked "dont add voices to npcs, revert it" (2026-11-11). Whether the current babble came before or after that request: (unverified).
- **One-shot effects:** pour, coins, UPI chime and so on, generated in code. The shutter uses the recorded sound the owner supplied.
- **Volume:** master, radio, ambient and voices, each 0–1 in Settings.
- **Code comment:** the comment at the top of `AudioManager` says everything is synthesised. That is out of date, because the radio and shutter use recorded files.

---

## 5. Who decided what

**Sources.** The git history (51 commits, all by K H Arjun) shows the owner uploading and editing files on GitHub, but the messages are GitHub defaults and give no reasons. There are no design notes, prompts or decision logs inside the repo. `design/` holds only screenshots and postcard SVGs. The `README.md` and `COMMUNITY_WALL.md` describe setup, not decisions. Credit lines in the code read "Ideated by K H Arjun · developed by Claude".

The evidence below comes from outside the repo:

- **(a)** The design brief `prompt.md` (1,877 lines), which the owner uploaded on 2026-11-10 with "execute this prompt". Who wrote the brief is not recorded: not found.
- **(b)** The owner's 162 typed messages in the session transcript, 2026-11-10 to 2026-11-30.
- **(c)** The assets the owner uploaded.

Quotes are copied exactly, including typos.

### Decisions from the owner

**From the brief** (a):

- The concept, the name, and a first-person 3D chaayakada in Three.js.
- The two named references:
  - "Hey Auto" (lukhmandesigns.com/heyauto)
  - "After School" (afterschool.niyasv.com), whose line "Nowhere to be. A whole village to wander." is quoted in the brief
- Conversation mix "70% casual conversations" (the brief also sets the shares for the other conversation types).
- 8–12 regular characters.
- Food and drink systems, radio, weather, and "Target duration: 30–45 minutes".
- "No XP bars" and a minimal HUD.
- "show a small postcard/memory-style screen", with the guidance: "Take inspiration from After School's postcard concept, but create an original design and implementation."
- An asset credits file, a suggested file structure and a 10-phase build plan.

**From messages** (b), with their dates:

*2026-11-11*

- "dont add voices to npcs, revert it, and focus on the table rendering"
- Supplied the shutter sound: "use this"
- "no fan in the ceiling" (a bug report); "randomize the customers"
- "Ideated by me (K H Arjun - kharjun.pages.dev)m developed by claude" (the credit line)
- Supplied the radio audio: "there are new station names in this zip, along with audio files to play for them"
- "add a feedback link, asking for any game feedbacks, redirecting to my istagram"
- "i want the orders to be displayed always, in a side pop-up or something"
- "simplify the Phone controls, they are too hard, take similar phone games for reference of the HUD"
- "make the convo revisitable via keyboard: z for up, x for down"
- "only 10 customers at a time"
- "flickering, put the poster inside the chayakada"
- "i wanna design a custom postcard, give me a format"

*2026-11-12*

- "if … i close it mid game, and when i open it again i should be able to continue from where i left off"
- "when i press esc, menu appears, when i press esc again, it should go"
- "irl 30 minutes should be in-game 1 day", then "ok then make it 15 minutes"
- "the player can close shutter to not let customers in"
- Supplied the postcard SVG, the signboard, the bus-stop ad, the bus sign and the soda poster
- The closing rule quoted in section 3
- "i wanna add something like a guestbook in the game, like a community wall inside the chayakkada … and i wanna add a sticker wall also, where players can add stickers within specific file type and size"
- "messages only english"
- "increase sticker size proportionally by 50%", "increase 3x", "remove the text stickers"
- "make the female models appear feminine"
- "holding on scroll button of mouse will zoom the player pov"
- "i wanna map controls, if the user is using a controller"
- "if the eatabls are over, players dont know that they can restock it"
- "make upi payments more frequent, and i wanna aadd a upi paymeny sound feect", then "naah revert"
- Radio auto-advance (quoted in section 4)
- "add streetlights"
- "in settings or menu, i wanna show the button mappings for respective control modes"
- "Add a button named admin access at the boards, and if correct code, can edit all the stickers"
- "i wanna add a spectator mode, exactly similar to minecraft"
- Asked "what is the scope of putting multiplayer?", proposed "2 players max can manage a singgle shop, and there are rival shops within the village", then "later". Multiplayer was not built.

*2026-11-13*

- "i wanna add a nametag above the npc head … like in minecraft", "shrink the nametags by 50%"
- "i can buy an employee if i have enough money" (the helper idea)
- "helper isnt there in spectator mode..."
- "i wish the npc to interact with the bus stop ad (which is me marketing myself), and the anjooran poster"
- The Bengaluru photo frame, with its exact caption text supplied
- The 4 sachet designs: "i'll give 4 unique sachet designs"
- "i wan convos related to the two photos too"
- "the person in the photo is the owner, the playable character is a shopkeeper only, not the owner"
- "owner is in thiruvananthapuram (capital) he visited bglr only"
- Move the NPC questions and answers together, "like how an AI model asks questions". "keep the size as how it was, jut move it to right"
- "cup is inverted in hand"
- "nametag shouldnt be shown in the postcard"
- "appu should accept orders automatically … an option to assign appu tasks, like a checklist … he should walk and come to the kada … ask me for thw wage"
- "shopkeeper can decide how much should he give to appu, within a range. the system should recommend a wage based on the amount of work he did, and he'll react differently according to the wage"
- "when day 2 starts, the player will be given sufficient money, and the system will ask if they want appu, with the conditions and costs properly communicated"
- The banana bunch: "using a bana from open sourse and cloing it … make it feel bit crowded to hide the stem, for realism", "banana should be downwards, not up"
- "for menu, i want the blurred environment sohwing effect, like how miecraft menus work"
- Supplied the logo and loading images, and asked for "a new loading screen animation, with photos changing as loading happens"
- "i want the loading screens to be random"

*2026-11-15*

- The sticker viewer: "when pressing e on a sticker, the game pauses, and the player can view a zoomed view of the sticker, with background blurred … make the view 3d, which is interactive using mouse. and add a hologram effect"
- "spectator mode controls for phone version, reference minecrafr pocket edition creative mode controls"
- "I want to add myself, Arjun, as the owner of Oru Chaya. Create a self-insert character based on my actual personality, background and interests … Don't turn every conversation into a discussion about design or make him a caricature … Preserve the current art direction, gameplay and architecture."
- Wrote the exact owner-photo caption text
- "cant close shutter" (a bug report)
- "when sticker is flipped, it should show the inverted version of the sticker"
- "make him appear in an interval of 2 days, he isnt a customer, so he gets free treatment, and he stayed will eod"
- Supplied the Config ID badge image and lanyard SVG

**Decisions the owner chose from options the assistant offered.** These came through multiple-choice questions, with the assistant's recommended option marked.

- Helper pay: "Savings + daily wage (Recommended)"
- Helper jobs: "Drinks + washing + restocking (Recommended)"
- Where to manage the helper: "At the cash tin (Recommended)"
- A Malayalam-typing keyboard for the wall: chosen at first ("A specific keyboard"), then dropped by the owner: "nvm, dont add it"

**Considered and not kept**

- The owner suggested Quaternius 3D character models ("looks good", 2026-11-13). No Quaternius files are in the current build; characters are still built from simple shapes. (unverified: exactly why they were not kept)

### What the AI assistant (Claude, in Claude Code) implemented

The credit line in the game says "developed by Claude". From the transcript, the assistant wrote all of the source code, including:

- The Three.js scene, the world layout and the procedural people.
- Movement, the interaction system, the drink, snack and money logic, and the tutorial.
- The NPC scheduling and navigation.
- The conversation system and all 94 conversations' Malayalam and English text.
- The radio player and its filter chain, and all generated sound.
- Weather, lighting and the sky.
- The save system, settings, the menus, the HUD and the touch and controller schemes.
- Spectator mode, the helper system, the owner character's behaviour, the sticker viewer, the postcard generator and the loading screen.
- The community wall front end, plus the Cloudflare Functions and D1 schema, including the profanity list.
- `ASSET_CREDITS.md`, `README.md` and `COMMUNITY_WALL.md`.

Within the owner's requests, the assistant also set these values and picked these assets:

- Numbers not stated by the owner:
  - wall rate limits and sizes (16 / 80 characters, 120 s / 300 s, 20 / 5 per day, 256 KB, 512 px)
  - the ₹300 hire cost
  - the ₹30–₹250 wage range and the recommendation formula
  - weather odds
  - conversation weights other than the brief's 70% casual
  - the ×14 fast-time rate
- The UI colour tokens and sky colours. The owner's view on these: not found.
- The Poly Haven models and textures, and the Kenney banana.
- On 2026-12-29, at the owner's request ("can you try procedural modeling for all the stuff within the page?"), the assistant replaced those models and textures with code-generated ones. The owner chose to keep their own images (signboard, posters, photos, sachets, logo, loading photos). Two attempts to rework the characters were rejected ("not looking good, try again", "its bad"), and the owner asked to keep the original characters ("keep the old ones itself, which are in the repo").

**What is not clear from the records**

- Who made each commit's changes: every commit is authored by K H Arjun through GitHub's web interface. Whether a commit is the owner's own edit or code copied from the session is not recorded: not found.
- Whether the owner reviewed specific numbers such as the rate limits or the ₹300 hire cost: not found.
- Who wrote the original brief: not found.
- Who made the owner-supplied images (loading photos, sachets): not found. Two exceptions:
  - The postcard design is credited to K H Arjun.
  - The bus-stop advert shows the owner, and the owner calls it "me marketing myself".

---

## 6. Iterations

The commit messages are GitHub defaults and give no reasons (see the note at the top). This timeline uses three sources:

- the dates of the owner's requests in the transcript
- the 92 preview builds published from the session. Only builds 64–91 have labels.
- the git log, for dates and the files changed (from 2026-11-13).

Preview builds published per day: 26 on 2026-11-11, 33 on 11-12, 25 on 11-13, 0 on 11-14, and 8 on 11-15.

| Date | Major changes | Stated reason (quoted where it exists) |
|---|---|---|
| 2026-11-10 | First build from the brief | The brief |
| 2026-11-11 | <ul><li>Owner's radio stations and clips replace the earlier ones</li><li>NPC voices removed ("dont add voices to npcs, revert it")</li><li>Owner's shutter sound, ceiling fan fix, random customers</li><li>Credit line and Instagram feedback link</li><li>Favicon</li><li>Always-visible order cards</li><li>Simpler phone controls</li><li>Z / X conversation log</li><li>Owner's photo frame</li><li>10-customer cap</li><li>Soda poster moved inside</li></ul> | <ul><li>Orders: "i want the orders to be displayed always"</li><li>Phone controls: "they are too hard"</li><li>Log: "the npc convos are so hard to keep in mind"</li><li>Poster: "flickering"</li><li>Some customers stood at the counter doing nothing: "some customers seem to be bugging at the counter"</li></ul> |
| 2026-11-12 | <ul><li>Save and continue</li><li>Esc toggles pause</li><li>Day length set to about 15 minutes</li><li>Shutter rules for closing</li><li>Owner's postcard design, signboard, bus-stop ad and sign, soda poster</li><li>Community message wall and sticker wall with Cloudflare D1; English-only messages; text stickers removed; stickers enlarged</li><li>More feminine female characters</li><li>Mouse zoom</li><li>Controller support and control-mapping screens</li><li>Restock hint</li><li>UPI frequency and sound tried, then reverted</li><li>Radio auto-advance</li><li>Streetlights</li><li>Social preview image</li><li>Admin access button</li><li>Spectator mode</li></ul> | <ul><li>Closing: "the shutter is closing autumatically, do like this … never close automatically"</li><li>Restock: "players dont know that they can restock it"</li><li>Preview image: "not even the favicon is showing as preview img"</li></ul> |
| 2026-11-13 | Builds 64–83: <ul><li>Name tags; Appu in spectator mode and in conversations</li><li>NPCs react to the bus-stop ad and the Anjooran poster</li><li>Bengaluru photo</li><li>Sachet designs</li><li>Conversations about the photos; the photo is the owner, who lives in Thiruvananthapuram</li><li>Chat column on the right (desktop and phone)</li><li>Upright glasses in hand</li><li>No name tags on the postcard</li><li>Appu's jobs, walk-in and wage; Day 2 helper offer</li><li>Banana bunch (Kenney CC0), hanging downwards</li><li>Blurred panorama menu</li><li>Logo and photo loading screen; random loading photos</li></ul> | <ul><li>Chat column: questions and choices were on opposite sides of the screen, "making it difficulty for the player to keep in pace" (transcript wording, partly truncated)</li><li>Helper offer: "the option for hiring appu isnt properly communicated to the player"</li></ul> |
| 2026-11-14 | No builds published. The owner asked "what can we do with the scales?" | — |
| 2026-11-15 | Builds 84–91: <ul><li>3D holographic sticker viewer</li><li>Phone spectator flying controls</li><li>"Arjun, the owner"</li><li>Owner photo caption</li><li>"Fix: shutter never gets stuck"</li><li>Mirrored sticker back</li><li>"Arjun: every 2 days, free, till closing"</li><li>"Real Config badge + lanyard"</li></ul> | <ul><li>Shutter fix came from the owner's report "cant close shutter"</li><li>Arjun pays nothing: "he isnt a customer"</li></ul> |
| 2026-11-16 | Git shows 4 commits: `Chaayakada.ts` (+28/−9) and `index.html` (credit links), plus the Config badge and lanyard files. The owner asked "is it possible to convert this game to a casestudy?" and a separate case-study page was made outside the repo. | — |
| 2026-12-18 | Git: `functions/api/stats.ts` added. It returns `{ notes, stickers }` totals, counting only items the admin has not hidden. | Comment in the file: "for the maker's portfolio (kharjun.com) to show on the project card. Counts only, nothing about who posted." |
| 2026-12-29 | Local branch `procedural-assets` (not on GitHub yet): <ul><li>7 props and 10 textures generated in code; about 3.8 MB of model and texture files removed</li><li>Banana generated in code</li><li>Characters kept as before; the towel on the shoulder now drapes over it instead of sticking out as a flat slab</li><li>Spectator mode can open the message wall and the sticker wall (E, click or tap)</li></ul> | "can you try procedural modeling for all the stuff within the page?"; "change the stuff, and also change character models"; then "keep the old ones itself, which are in the repo"; "fix the cloth in the shoulder though"; "make sure that in spectator mode also we can view the stickers in the sticker wall as well as the sticky notes" |

---

## 7. Usage data

Report numbers only. No message text, names or other personal information is copied here.

**Re-read on 2026-12-29** from the public totals endpoint `kharjun.com/oru-chaya/api/stats` (added 2026-12-18):

| Measure | Count |
|---|---|
| Visible notes on the message wall | 9 |
| Visible stickers on the sticker wall | 15 |

The endpoint returns counts only. The first reading, from 2026-11-30, is kept below for comparison.

Read from the live public API (`kharjun.com/oru-chaya/api`) on 2026-11-30:

| Measure | Count |
|---|---|
| Visible notes on the message wall | 8 (posted 2026-11-12 to 2026-11-17, UTC) |
| Distinct names on those notes | 7 |
| Visible stickers on the sticker wall | 15 (posted 2026-11-12 to 2026-11-14, UTC) |
| Distinct names on those stickers | 13 |

- **Hidden or deleted items:** not found. They can only be read with the admin token, which I do not have.
- **Visitors, sessions, plays or time played:** not found. The project stores no analytics. The only server-side records are the wall items, and the IP hash on them changes daily and exists only for rate limiting.

---

## 8. Screenshots

**Note (2026-12-29):** these files were not kept when the project moved to a new workspace, and they show the `main` build (Poly Haven props). They exist only in the `oru-chaya.zip` sent earlier. Recapture them if the procedural branch is merged.

These were captured from the local development build (`npx vite`) with Playwright at 1920×1080. They are in `portfolio_screenshots/`.

| File | Moment |
|---|---|
| `01_entry_loading_screen.png` | Entry: the loading screen, with an owner-supplied photo, the logo and the progress bar. The progress was set by hand to 38% for the capture. |
| `02_main_menu_blurred_panorama.png` | The main menu over the blurred live scene: mode choice, buttons and credits. |
| `03_main_view_behind_the_counter.png` | The main view in Shopkeeper mode: a morning in the shop with customers. |
| `04_interaction_customer_asks_player_replies.png` | An interaction: a regular asks the player a question from the real conversation `p_anjooran`, and the reply choices appear directly below it. |
| `05_shared_community_wall_placeholder_content.png` | The shared feature: the message wall and the sticker wall. **This is staged.** The local build has no server, so I filled the boards with placeholder notes reading "Sample note 1–5", signed "Sample", and two test stickers (a red circle reading "CHAYA"). It shows **no real visitor's names, messages or stickers**. The framed group photo on the left is the owner-supplied Bengaluru photo, part of the game's set dressing, not a visitor submission. |
| `06_exit_end_of_day_postcard.png` | Exit / end of day: the memory postcard with "Open tomorrow" and "Save postcard". |

**Notes on the captures**

- Some shots were set up through the game's debug handle (`__game`): the clock, the camera position and the conversation were set directly. This made the right moment appear without playing through a full day.
- No live, multiplayer moment exists to capture, because the game is single-player. The community wall (05) is the only shared element.
- The visible characters' names are fictional characters from the code, apart from the owner, Arjun.
- The owner's own photo and advert appear in the game by the owner's choice.
