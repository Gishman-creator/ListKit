CREATE TABLE IF NOT EXISTS terms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  is_open INTEGER NOT NULL DEFAULT 1,     -- 1 for the current term only; every other term is read-only
  locked_at INTEGER,                      -- set while a parent reviews: nobody can add or change items
  created_at INTEGER NOT NULL
);

-- Everyone who uses ListKit, plus the shared list.
CREATE TABLE IF NOT EXISTS children (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT UNIQUE,                       -- siblings only; everyone else signs in with email or Google
  email TEXT,                             -- lower case; unique (index in setup.mjs)
  password_hash TEXT,
  google_id TEXT,                         -- the Google account they connected
  role TEXT NOT NULL DEFAULT 'sibling',   -- sibling, organizer or parent
  permissions TEXT NOT NULL DEFAULT '',    -- what a parent may do, such as view,decline,lock
  is_shared INTEGER NOT NULL DEFAULT 0,   -- the All list: things bought once for everyone
  created_at INTEGER NOT NULL,
  removed_at INTEGER
);

-- Who has a list in a term: siblings, and the organizer if they want one. The shared list is in every term.
CREATE TABLE IF NOT EXISTS term_people (
  term_id TEXT NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  child_id TEXT NOT NULL REFERENCES children(id),
  PRIMARY KEY (term_id, child_id)
);

CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY,
  name_rw TEXT NOT NULL DEFAULT '',
  name_en TEXT NOT NULL DEFAULT '',
  alias TEXT NOT NULL DEFAULT '',         -- the name used on the old spreadsheet, for search
  category TEXT NOT NULL,
  price INTEGER NOT NULL DEFAULT 0,       -- recommended price for one piece, 0 when nobody knows it yet
  price_by TEXT,                          -- the sibling who found that price, NULL when the organizer set it
  created_at INTEGER NOT NULL,
  removed_at INTEGER
);

CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  term_id TEXT NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  child_id TEXT NOT NULL REFERENCES children(id),
  material_id TEXT NOT NULL REFERENCES materials(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),  -- for one piece, in RWF
  priced_at INTEGER NOT NULL,
  declined_qty INTEGER NOT NULL DEFAULT 0, -- how many of qty won't be bought
  created_at INTEGER NOT NULL,
  price_was INTEGER,                      -- the price before someone else changed it, NULL when nobody did
  price_by TEXT,                          -- who changed it
  UNIQUE (term_id, child_id, material_id)
);
CREATE INDEX IF NOT EXISTS items_by_material ON items (material_id, priced_at DESC);

-- One working invitation link per person. Only its hash is kept.
CREATE TABLE IF NOT EXISTS invites (
  child_id TEXT PRIMARY KEY REFERENCES children(id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS join_attempts (
  ip TEXT PRIMARY KEY,                    -- an address, or the account being tried
  tries INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
