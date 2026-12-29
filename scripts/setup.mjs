// Creates the tables and loads the starting data. Safe to run again: it never overwrites what is there.
//   npm run db:setup
import { createClient } from "@libsql/client"
import { randomInt } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"

const url = process.env.TURSO_DATABASE_URL
if (!url) {
  console.error("TURSO_DATABASE_URL is empty. Fill in .env.local first (see README.md).")
  process.exit(1)
}
const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined })
const file = (name) => new URL(`../${name}`, import.meta.url)
const json = (name) => JSON.parse(readFileSync(file(name), "utf8"))
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
const code = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")
const count = async (table) => Number((await db.execute(`SELECT count(*) n FROM ${table}`)).rows[0].n)

await db.executeMultiple(readFileSync(file("scripts/schema.sql"), "utf8"))
console.log("Tables are ready.")

// Databases made by an earlier version get the newer columns. Each step runs once.
const has = async (table, column) => Boolean((await db.execute({ sql: "SELECT 1 FROM pragma_table_info(?) WHERE name = ?", args: [table, column] })).rows.length)
if (!(await has("materials", "price"))) {
  await db.batch([
    "ALTER TABLE materials ADD COLUMN price INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE materials ADD COLUMN price_by TEXT",
    ...json("data/materials.json").filter((m) => m.price).map((m) => ({ sql: "UPDATE materials SET price = ? WHERE id = ?", args: [m.price, m.id] })),
    // anything the family added later starts with the newest price somebody gave it
    `UPDATE materials SET price = coalesce((SELECT i.price FROM items i WHERE i.material_id = materials.id AND i.price > 0 ORDER BY i.priced_at DESC LIMIT 1), 0)
     WHERE price = 0 AND category <> 'fees'`,
  ], "write")
  console.log("Added recommended prices.")
}
if (!(await has("items", "declined_qty"))) {
  await db.batch([
    "ALTER TABLE items ADD COLUMN declined_qty INTEGER NOT NULL DEFAULT 0",
    "UPDATE items SET declined_qty = qty WHERE declined = 1",
    "ALTER TABLE items DROP COLUMN declined",
  ], "write")
  console.log("Declines can now cover part of a quantity.")
}
if (!(await has("children", "role"))) {
  const people = existsSync(file("data/family.local.json")) ? json("data/family.local.json").children : []
  await db.batch([
    "ALTER TABLE children ADD COLUMN role TEXT NOT NULL DEFAULT 'sibling'",
    "INSERT INTO term_people (term_id, child_id) SELECT t.id, c.id FROM terms t, children c WHERE c.is_shared = 0 AND c.removed_at IS NULL",
    ...people.filter((p) => p.role).flatMap((p) => [
      { sql: "INSERT INTO children (id, name, code, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO NOTHING", args: [p.id, p.name, code(), Date.now()] },
      { sql: "UPDATE children SET role = ? WHERE id = ?", args: [p.role, p.id] },
    ]),
  ], "write")
  console.log("People now have roles.")
}

if (!(await has("terms", "locked_at"))) {
  await db.execute("ALTER TABLE terms ADD COLUMN locked_at INTEGER")
  console.log("Lists can now be locked for review.")
}

if (!(await has("children", "email"))) {
  await db.batch([
    "ALTER TABLE children ADD COLUMN email TEXT",
    "ALTER TABLE children ADD COLUMN password_hash TEXT",
    "ALTER TABLE children ADD COLUMN google_id TEXT",
    "UPDATE children SET code = NULL WHERE role <> 'sibling'",
  ], "write")
  console.log("People can sign in with email or Google. Codes are now for siblings only.")
}
if (!(await has("children", "permissions"))) {
  await db.execute("ALTER TABLE children ADD COLUMN permissions TEXT NOT NULL DEFAULT ''")
  console.log("Parents can now have permissions.")
}
if (!(await has("items", "price_was"))) {
  await db.batch(["ALTER TABLE items ADD COLUMN price_was INTEGER", "ALTER TABLE items ADD COLUMN price_by TEXT"], "write")
  console.log("A price can now be declined, and shows who changed it.")
}
await db.batch([
  "CREATE UNIQUE INDEX IF NOT EXISTS children_email ON children (email)",
  "CREATE UNIQUE INDEX IF NOT EXISTS children_google ON children (google_id)",
], "write")

const now = Date.now()
if (!(await count("materials"))) {
  const materials = json("data/materials.json")
  await db.batch(materials.map((m, i) => ({
    sql: "INSERT INTO materials (id, name_rw, name_en, alias, category, price, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    args: [m.id, m.rw, m.en, m.alias, m.category, m.price, now + i],
  })), "write")
  console.log(`Added ${materials.length} materials.`)
}

if (!(await count("children")) && !(await count("terms")) && existsSync(file("data/family.local.json"))) {
  const { children, terms } = json("data/family.local.json")
  await db.batch([
    ...children.map((c, i) => ({
      sql: "INSERT INTO children (id, name, code, role, is_shared, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      args: [c.id, c.name, c.shared || (c.role ?? "sibling") !== "sibling" ? null : code(), c.role ?? "sibling", c.shared ? 1 : 0, now + i],
    })),
    ...terms.map((t, i) => ({ sql: "INSERT INTO terms (id, name, created_at) VALUES (?, ?, ?)", args: [t.id, t.name, now + i] })),
    "INSERT INTO term_people (term_id, child_id) SELECT t.id, c.id FROM terms t, children c WHERE c.is_shared = 0 AND c.role IN ('sibling', 'organizer')",
    ...terms.flatMap((t, i) => t.items.map((x) => ({
      sql: "INSERT INTO items (id, term_id, child_id, material_id, qty, price, priced_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      args: [`${t.id}-${x.child}-${x.material}`, t.id, x.child, x.material, x.qty, x.price, now + i, now + i],
    }))),
  ], "write")
  console.log(`Added ${children.length} lists and ${terms.length} terms from the spreadsheets.`)
}
// Father and viewer became one role, parent. Each keeps exactly what they could do before.
await db.batch([
  "UPDATE children SET role = 'parent', permissions = 'view,decline,lock' WHERE role = 'father'",
  "UPDATE children SET role = 'parent', permissions = 'view,edit,shared' WHERE role = 'viewer'",
  // the All list, for what is bought once for all the siblings
  { sql: "INSERT INTO children (id, name, is_shared, created_at) SELECT 'all', 'All', 1, ? WHERE NOT EXISTS (SELECT 1 FROM children WHERE is_shared = 1)", args: [now] },
], "write")
// Only one term is current: the newest open one.
await db.execute("UPDATE terms SET is_open = 0 WHERE is_open = 1 AND id <> (SELECT id FROM terms WHERE is_open = 1 ORDER BY created_at DESC LIMIT 1)")
// The main organizer comes from .env.local, so they can sign in with Google without being invited.
// Once their email is in the database this does nothing. Other organizers are added on the People page.
const email = (process.env.ORGANIZER_EMAIL ?? "").trim().toLowerCase(), name = (process.env.ORGANIZER_NAME ?? "").trim()
const organizers = Number((await db.execute("SELECT count(*) n FROM children WHERE role = 'organizer' AND removed_at IS NULL")).rows[0].n)
if (email && !(await db.execute({ sql: "SELECT 1 FROM children WHERE email = ?", args: [email] })).rows.length) {
  const first = (await db.execute("SELECT id FROM children WHERE role = 'organizer' AND email IS NULL AND removed_at IS NULL ORDER BY created_at LIMIT 1")).rows[0]
  if (first || !organizers) await db.execute(first
    ? { sql: "UPDATE children SET email = ?1, name = CASE WHEN ?2 = '' THEN name ELSE ?2 END WHERE id = ?3", args: [email, name, first.id] }
    : { sql: "INSERT INTO children (id, name, email, role, created_at) VALUES (lower(hex(randomblob(16))), ?, ?, 'organizer', ?)", args: [name || email.split("@")[0], email, now] })
  if (first || !organizers) console.log("The organizer from .env.local can sign in.")
}
db.close()
