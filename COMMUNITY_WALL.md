# Community wall: message wall + sticker wall

Two boards on the inside of the shop's right wall:

- **ചുമരെഴുത്ത് · Message wall** (cork board): players stick a small sticky note (English, up to 80 characters, optional name, 5 colours) anywhere on the board. Notes can overlap; newer ones always sit on top. The newest 70 stay up. Press **E** to write one, or tap a note to read it.
- **സ്റ്റിക്കർ ചുമര് · Sticker wall** (plywood): players upload a PNG sticker (shown 13.5–18 cm tall), add their name, and tap where it goes. Big PNGs are shrunk to fit automatically. The name isn't printed on the wall: it shows when someone points at (or hovers over) the sticker. Stickers show up straight away. Players can drag **their own** stickers around later (their browser keeps a secret key for each one). The newest 80 are on the wall.

Rules the server enforces (change them in `server/lib.ts` → `LIMITS`):

| | Limit |
|---|---|
| Message | English only (letters, numbers, punctuation, emoji), 2–80 characters, name up to 16; no links, no phone numbers, word filter (`BLOCKED` list) |
| Messages per player | 1 every 2 minutes, 20 a day |
| Sticker file | PNG only (checked from the file itself, not the name), up to 256 KB, 16–512 px per side |
| Sticker size on the wall | 13.5 or 18 cm tall (player's choice), never wider than 54 cm |
| Stickers per player | 1 every 5 minutes, 5 a day |
| Moving stickers | owner only (set `MOVE_STICKERS = 'anyone'` in `server/lib.ts` to let everyone move every sticker) |

No IP addresses are stored: rate limits use a salted hash that changes every day.

It only works on your Cloudflare Pages site. The claude.ai copy (and `npm run dev`) show a short "only works on the game's website" note instead.

## Set it up on Cloudflare (about 5 minutes, once)

Everything is free-tier and needs **no payment method**: notes, stickers and the sticker images all live in one D1 database (free: 5 GB; a sticker is at most 256 KB).

### 1. Create the database (D1)
Dashboard → **Storage & Databases → D1 SQL Database → Create database**
- Name: `oru-chaya-db` → **Create**

### 2. Create the tables
In the new database → **Console** tab → paste the whole of [`schema.sql`](schema.sql) → **Execute**.
Check with `SELECT name FROM sqlite_master WHERE type='table';`: you should see `messages`, `stickers` and `sticker_images`.

(Or from your computer: `npx wrangler login`, then `npm run db:init`.)

### 3. Connect it to the Pages project
Workers & Pages → your project → **Settings → Bindings → Add → D1 database**
- Variable name `DB` → database `oru-chaya-db`

### 4. Add two secrets
Same project → **Settings → Variables and Secrets → Add** (type: **Secret**)
- `ADMIN_TOKEN`: a long password only you know (for the admin page)
- `IP_SALT`: any long random text (mash the keyboard; you never need it again)

### 5. Redeploy
Deployments → **Retry deployment** on the latest one (or push a commit). Bindings only apply to new deployments.

Build settings stay the same (build command `npm run build`, output `dist`). Cloudflare picks up the `functions/` folder automatically.

### 6. Check it
- `https://<your-site>/api/guestbook` should show `{"messages":[],...}`
- In the game, press **E** on either board.

## Moderation
Open `https://<your-site>/admin.html`, paste your `ADMIN_TOKEN`. You can **Hide** (and show again) or **Delete** any message or sticker. To block more words, add them to `BLOCKED` in `server/lib.ts`.

## Files
- `functions/api/guestbook.ts`: GET/POST messages
- `functions/api/stickers/index.ts`: GET list / POST upload
- `functions/api/stickers/[id].ts`: GET image / PATCH move
- `functions/api/admin/index.ts`: admin list / hide / show / delete
- `server/lib.ts`: limits, filters, image checks (shared)
- `schema.sql`: the D1 tables
- `public/admin.html`: moderation page
- `src/community/`, `src/ui/CommunityPanel.ts`: the boards and the in-game panel
