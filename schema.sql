-- Oru Chaya community wall (Cloudflare D1)
-- Apply with:  npx wrangler d1 execute oru-chaya-db --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  body        TEXT    NOT NULL,
  x           REAL    NOT NULL DEFAULT 0.5, -- 0..1 across the cork board
  y           REAL    NOT NULL DEFAULT 0.5, -- 0..1 down the board
  rot         REAL    NOT NULL DEFAULT 0,   -- radians
  color       INTEGER NOT NULL DEFAULT 0,   -- sticky-note colour (0-4)
  created_at  INTEGER NOT NULL,           -- ms since epoch
  ip_hash     TEXT    NOT NULL,           -- salted, rotates daily; only used for rate limits
  hidden      INTEGER NOT NULL DEFAULT 0  -- 1 = removed by the admin
);
CREATE INDEX IF NOT EXISTS messages_wall ON messages (hidden, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_rate ON messages (ip_hash, created_at);

CREATE TABLE IF NOT EXISTS stickers (
  id          TEXT    PRIMARY KEY,        -- uuid; the image itself is in sticker_images
  name        TEXT    NOT NULL DEFAULT 'A visitor', -- shown only when someone hovers over the sticker
  mime        TEXT    NOT NULL,           -- image/png
  w           INTEGER NOT NULL,
  h           INTEGER NOT NULL,
  x           REAL    NOT NULL,           -- 0..1 across the wall
  y           REAL    NOT NULL,           -- 0..1 down the wall
  rot         REAL    NOT NULL DEFAULT 0, -- radians
  size        REAL    NOT NULL DEFAULT 0.18, -- height on the wall in metres (13.5–18 cm)
  created_at  INTEGER NOT NULL,
  ip_hash     TEXT    NOT NULL,
  edit_hash   TEXT,                       -- sha-256 of the secret key the poster's browser keeps (lets them move it later)
  hidden      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS stickers_wall ON stickers (hidden, created_at DESC);
CREATE INDEX IF NOT EXISTS stickers_rate ON stickers (ip_hash, created_at);

-- the sticker PNGs themselves (kept apart so listing stickers stays light)
CREATE TABLE IF NOT EXISTS sticker_images (
  id          TEXT    PRIMARY KEY,        -- same id as in stickers
  data        BLOB    NOT NULL            -- the PNG (max 256 KB)
);
