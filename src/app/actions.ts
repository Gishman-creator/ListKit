"use server"

import { randomInt, randomUUID } from "node:crypto"
import { refresh } from "next/cache"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { cleanEmail, createInvite, emailTaken, nameFromEmail } from "@/lib/auth"
import { all, db, one, run } from "@/lib/db"
import { endSession, getPerson, mayTry, startSession } from "@/lib/session"
import { inTerm } from "@/lib/data"
import { canHaveList, homeOf, PERSON_ROLES, ROLE_INFO, type PersonRole, CATEGORIES, CODE_ALPHABET, CODE_LENGTH, cleanCode, type Category, type Decline, type Lang, type Pick, type Result } from "@/lib/types"

/*
 * Every action checks who is asking, from their session and never from the page.
 *  - my…  : a person's own list.
 *  - the rest: for the roles named in only().
 */
async function only(...roles: PersonRole[]): Promise<(Result & { ok: false }) | null> {
  const me = await getPerson()
  if (!me) return { ok: false, error: "Your session has ended. Sign in again." }
  return roles.includes(me.role) ? null : { ok: false, error: `You are signed in as ${me.name}, who can’t change this.` }
}

const PAST = "This can’t be changed. The lists are locked for review, or the term is over."
const EDITABLE = "SELECT id FROM terms WHERE is_open = 1 AND locked_at IS NULL"
const fail = (error: string): Result => ({ ok: false, error })
const YEAR = 365 * 24 * 60 * 60
const text = (v: unknown, max = 80) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "")
const whole = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null
const okQty = (v: unknown) => whole(v, 1, 9_999)
const okPrice = (v: unknown) => whole(v, 0, 100_000_000)
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 500) : [])
const done = (): Result => {
  refresh()
  return { ok: true }
}

/* ---------- choices remembered on this device ---------- */

export async function setLang(lang: Lang) {
  ;(await cookies()).set("listkit-lang", lang === "rw" ? "rw" : "en", { path: "/", maxAge: YEAR, sameSite: "lax" })
  refresh()
}
export async function setTerm(id: string) {
  const jar = await cookies()
  // The current term is the default, so only a past one needs remembering, and only until the browser closes.
  if ((await one("SELECT is_open FROM terms WHERE id = ?", [String(id)]))?.is_open) jar.delete("listkit-term")
  else jar.set("listkit-term", String(id), { path: "/", sameSite: "lax" })
  refresh()
}

/* ---------- signing in with a code: siblings only ---------- */

export async function join(_: string | null, form: FormData): Promise<string | null> {
  const code = cleanCode(text(form.get("code")))
  if (code.length !== CODE_LENGTH) return `Enter all ${CODE_LENGTH} characters of your code.`
  const attempt = await mayTry()
  if (!attempt.allowed) return "Too many tries. Wait ten minutes, then try again."
  const person = await one("SELECT id, role FROM children WHERE code = ? AND role = 'sibling' AND removed_at IS NULL AND is_shared = 0", [code])
  if (!person) return "That code doesn’t match anyone. Check it, or ask the organizer for a new one."
  await attempt.forget()
  await startSession(String(person.id))
  redirect(`${homeOf(person.role as PersonRole)}?welcome=1`)
}
export async function leave() {
  await endSession()
  redirect("/")
}

/* ---------- items ---------- */

async function mySelf() {
  const me = await getPerson()
  return me && canHaveList(me.role) ? me : null
}

async function isEditable(termId: string) {
  return Boolean(await one(`${EDITABLE} AND id = ?`, [termId]))
}

/**
 * One recommended price per material, never for fees. A price a sibling types becomes the one offered to the next.
 * What the organizer or a viewer types on one list only fills a gap; they change recommended prices on the Materials page.
 */
const recommend = (materialId: string, price: number, foundBy: string | null) => ({
  sql: `UPDATE materials SET price = ?1, price_by = ?2 WHERE id = ?3 AND category <> 'fees' AND ?1 > 0 AND price <> ?1 AND (?2 IS NOT NULL OR price = 0)`,
  args: [price, foundBy, materialId],
})

async function insertPicks(termId: string, childIds: string[], picks: Pick[], foundBy: string | null = null): Promise<Result> {
  if (!Array.isArray(picks) || !picks.length || picks.length > 200 || !childIds.length) return fail("Choose at least one material.")
  const now = Date.now()
  const rows = picks.map((p) => ({ id: String(p?.materialId), qty: okQty(p?.qty), price: okPrice(p?.price) }))
  if (rows.some((r) => r.qty === null || r.price === null)) return fail("Check the quantities and prices.")
  const known = new Set((await all("SELECT id FROM materials WHERE removed_at IS NULL")).map((r) => r.id))
  if (rows.some((r) => !known.has(r.id))) return fail("One of those materials was removed. Choose again.")
  await db().batch([
    ...childIds.flatMap((child) =>
      rows.map((r, i) => ({
        // Something already on the list is left as it is, so nobody can undo a decline by adding it again.
        sql: `INSERT INTO items (id, term_id, child_id, material_id, qty, price, priced_at, created_at)
              SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE ?2 IN (${EDITABLE}) ON CONFLICT (term_id, child_id, material_id) DO NOTHING`,
        args: [randomUUID(), termId, child, r.id, r.qty, r.price, now, now + i],
      }))
    ),
    ...rows.map((r) => recommend(r.id, r.price!, foundBy)),
  ], "write")
  return done()
}

export async function myAddItems(termId: string, picks: Pick[]): Promise<Result> {
  const me = await mySelf()
  if (!me) return fail("Your session has ended. Sign in again.")
  if (!(await isEditable(String(termId)))) return fail(PAST)
  if (!(await one("SELECT 1 FROM term_people WHERE term_id = ? AND child_id = ?", [String(termId), me.id]))) return fail("You don’t have a list in this term.")
  return insertPicks(String(termId), [me.id], picks, me.id)
}
export async function addItems(termId: string, childIds: string[], picks: Pick[]): Promise<Result> {
  const denied = await only("organizer", "viewer")
  if (denied) return denied
  const wanted = ids(childIds)
  const real = new Set((await all(`SELECT id FROM children c WHERE removed_at IS NULL AND ${inTerm("?")}`, [String(termId)])).map((r) => r.id))
  if (!(await isEditable(String(termId)))) return fail(PAST)
  return insertPicks(String(termId), wanted.filter((id) => real.has(id)), picks)
}

// Something declined in full stays declined in full when its quantity changes.
const UPDATE = `UPDATE items SET qty = ?1, declined_qty = CASE WHEN declined_qty = qty THEN ?1 ELSE min(declined_qty, ?1) END, priced_at = CASE WHEN price <> ?2 THEN ?3 ELSE priced_at END, price = ?2
  WHERE id = ?4 AND term_id IN (${EDITABLE})`
const MINE = ` AND child_id = ?5 AND declined_qty = 0`
/** Only the organizer may change something Father has declined. */
const KEEP_DECLINES = async () => ((await getPerson())?.role === "organizer" ? "" : " AND declined_qty = 0")
const LOCKED = "This can’t be changed any more. It may have been declined, the lists may be locked for review, or the term is over."

export async function myUpdateItem(id: string, qty: number, price: number): Promise<Result> {
  const me = await mySelf()
  if (!me) return fail("Your session has ended. Sign in again.")
  if (okQty(qty) === null || okPrice(price) === null) return fail("Check the quantity and price.")
  const before = await one("SELECT material_id, price FROM items WHERE id = ? AND child_id = ?", [String(id), me.id])
  if (!before || !(await run(UPDATE + MINE, [qty, price, Date.now(), String(id), me.id]))) return fail(LOCKED)
  if (before.price !== price) {
    const r = recommend(String(before.material_id), price, me.id)
    await run(r.sql, r.args)
  }
  return done()
}
export async function updateItem(id: string, qty: number, price: number): Promise<Result> {
  const denied = await only("organizer", "viewer")
  if (denied) return denied
  if (okQty(qty) === null || okPrice(price) === null) return fail("Check the quantity and price.")
  return (await run(UPDATE + (await KEEP_DECLINES()), [qty, price, Date.now(), String(id)])) ? done() : fail("This can’t be changed. It was removed, the lists are locked, or the term is over.")
}
export async function myRemoveItem(id: string): Promise<Result> {
  const me = await mySelf()
  if (!me) return fail("Your session has ended. Sign in again.")
  const n = await run(
    `DELETE FROM items WHERE id = ? AND child_id = ? AND declined_qty = 0 AND term_id IN (${EDITABLE})`,
    [String(id), me.id]
  )
  return n ? done() : fail(LOCKED)
}
export async function removeItem(id: string): Promise<Result> {
  const denied = await only("organizer", "viewer")
  if (denied) return denied
  const n = await run(`DELETE FROM items WHERE id = ? AND term_id IN (${EDITABLE})` + (await KEEP_DECLINES()), [String(id)])
  return n ? done() : fail(LOCKED)
}

/** Declining is the one thing that changes what counts. `no` is how many pieces are declined: 0 puts it all back. */
export async function setDeclines(changes: Decline[]): Promise<Result> {
  const denied = await only("organizer", "father")
  if (denied) return denied
  const list = (Array.isArray(changes) ? changes : []).slice(0, 500).map((c) => ({ id: String(c?.id), no: whole(c?.no, 0, 9_999) }))
  if (!list.length || list.some((c) => c.no === null)) return fail("Select at least one material.")
  const father = (await getPerson())?.role === "father"
  const results = await db().batch(
    list.map((c) => ({
      // while the lists are locked, only the father decides
      sql: `UPDATE items SET declined_qty = min(qty, ?) WHERE id = ? AND term_id IN (${father ? "SELECT id FROM terms WHERE is_open = 1" : EDITABLE})`,
      args: [c.no, c.id],
    })),
    "write"
  )
  return results.some((r) => r.rowsAffected) ? done() : fail("This can’t be changed. It was removed, the lists are locked, or the term is over.")
}

/** Father only. While locked, nobody can add, change or remove items in the current term. */
export async function setLocked(termId: string, locked: boolean): Promise<Result> {
  const denied = await only("father")
  if (denied) return denied
  const n = await run("UPDATE terms SET locked_at = ? WHERE id = ? AND is_open = 1", [locked ? Date.now() : null, String(termId)])
  return n ? done() : fail("Only the current term can be locked.")
}

/* ---------- materials ---------- */

type MaterialInput = { rw: string; en: string; category: Category; price: number }
const checkMaterial = (m: MaterialInput) => {
  const rw = text(m?.rw), en = text(m?.en)
  return (rw || en) && Object.hasOwn(CATEGORIES, m?.category) ? { rw, en, category: m.category, price: okPrice(m.price) ?? 0 } : null
}

/** Anyone who fills in lists can add something that isn't on the list yet. */
export async function createMaterial(input: MaterialInput): Promise<(Result & { ok: false }) | { ok: true; id: string }> {
  const denied = await only("organizer", "sibling", "viewer")
  if (denied) return denied
  const m = checkMaterial(input)
  if (!m) return { ok: false, error: "Give it a name in at least one language." }
  const same = await one(
    `SELECT id FROM materials WHERE removed_at IS NULL AND ((?1 <> '' AND lower(name_rw) = lower(?1)) OR (?2 <> '' AND lower(name_en) = lower(?2)))`,
    [m.rw, m.en]
  )
  if (same) return { ok: true, id: String(same.id) }
  const id = randomUUID()
  await run("INSERT INTO materials (id, name_rw, name_en, category, price, created_at) VALUES (?, ?, ?, ?, ?, ?)", [id, m.rw, m.en, m.category, m.price, Date.now()])
  refresh()
  return { ok: true, id }
}
export async function updateMaterial(id: string, input: MaterialInput): Promise<Result> {
  const denied = await only("organizer")
  if (denied) return denied
  const m = checkMaterial(input)
  if (!m) return fail("Give it a name in at least one language.")
  await run(
    "UPDATE materials SET name_rw = ?1, name_en = ?2, category = ?3, price_by = CASE WHEN price = ?4 THEN price_by END, price = ?4 WHERE id = ?5",
    [m.rw, m.en, m.category, m.price, String(id)]
  )
  return done()
}
export async function removeMaterial(id: string): Promise<Result> {
  const denied = await only("organizer")
  if (denied) return denied
  await run("UPDATE materials SET removed_at = ? WHERE id = ?", [Date.now(), String(id)])
  return done()
}

/* ---------- people, managed by the organizer ---------- */

const newCode = () => Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("")
async function freshCode() {
  for (;;) {
    const code = newCode()
    if (!(await one("SELECT 1 FROM children WHERE code = ?", [code]))) return code
  }
}
const okRole = (r: unknown) => PERSON_ROLES.find((x) => x === r) ?? null
/** Someone has to be able to run the app. */
const lastOrganizer = async (id: string) =>
  !(await one("SELECT 1 FROM children WHERE role = 'organizer' AND removed_at IS NULL AND id <> ?", [id])) &&
  Boolean(await one("SELECT 1 FROM children WHERE role = 'organizer' AND id = ?", [id]))
const JOIN_CURRENT = "INSERT INTO term_people (term_id, child_id) SELECT t.id, ? FROM terms t WHERE t.is_open = 1 ON CONFLICT DO NOTHING"
const LEAVE_CURRENT = "DELETE FROM term_people WHERE child_id = ? AND term_id IN (SELECT id FROM terms WHERE is_open = 1)"

type PersonInput = { name: string; email: string; role: PersonRole }
/** Siblings need a name, and an email only if they want one. Everyone else is invited by email. */
async function checkPerson(input: PersonInput, id = "") {
  const role = okRole(input?.role), typed = text(input?.email, 254), email = cleanEmail(typed)
  if (!role) return { error: "Choose a role." }
  if (typed && !email) return { error: "That email address doesn’t look right." }
  if (role !== "sibling" && !email) return { error: `The ${ROLE_INFO[role].label.toLowerCase()} signs in with an email. Enter it first.` }
  const name = text(input?.name, 40) || (role !== "sibling" && email ? nameFromEmail(email) : "")
  if (!name) return { error: "Enter a name." }
  if (email && (await emailTaken(email, id))) return { error: "Someone else already uses that email." }
  return { role, email, name }
}

export async function addPerson(input: PersonInput): Promise<(Result & { ok: false }) | { ok: true; name: string; code: string | null; link: string | null }> {
  const denied = await only("organizer")
  if (denied) return denied
  const p = await checkPerson(input)
  if (p.error !== undefined) return { ok: false, error: p.error }
  const code = p.role === "sibling" ? await freshCode() : null, id = randomUUID()
  await db().batch(
    [
      { sql: "INSERT INTO children (id, name, email, code, role, created_at) VALUES (?, ?, ?, ?, ?, ?)", args: [id, p.name, p.email, code, p.role, Date.now()] },
      ...(p.role === "sibling" ? [{ sql: JOIN_CURRENT, args: [id] }] : []),
    ],
    "write"
  )
  const link = p.email ? await createInvite(id) : null
  refresh()
  return { ok: true, name: p.name, code, link }
}
export async function updatePerson(id: string, input: PersonInput): Promise<Result> {
  const denied = await only("organizer")
  if (denied) return denied
  const was = await one("SELECT role, email, code FROM children WHERE id = ? AND is_shared = 0 AND removed_at IS NULL", [String(id)])
  if (!was) return fail("That person was removed.")
  const p = await checkPerson(input, String(id))
  if (p.error !== undefined) return fail(p.error)
  if (p.role !== "organizer" && (await lastOrganizer(String(id)))) return fail("Someone has to be the organizer. Give that role to another person first.")
  const code = p.role === "sibling" ? (was.code ?? (await freshCode())) : null
  const newEmail = (was.email ?? null) !== p.email, me = await getPerson()
  await db().batch(
    [
      { sql: "UPDATE children SET name = ?, role = ?, email = ?, code = ? WHERE id = ?", args: [p.name, p.role, p.email, code, String(id)] },
      // a different email means a different Google account, and an old link was for the old address
      ...(newEmail ? [
        { sql: "UPDATE children SET google_id = NULL, password_hash = CASE WHEN email IS NULL THEN NULL ELSE password_hash END WHERE id = ?", args: [String(id)] },
        { sql: "DELETE FROM invites WHERE child_id = ?", args: [String(id)] },
      ] : []),
      ...(p.role !== was.role && id !== me?.id ? [{ sql: "DELETE FROM sessions WHERE child_id = ?", args: [String(id)] }] : []),
      ...(canHaveList(p.role) ? [] : [{ sql: LEAVE_CURRENT, args: [String(id)] }]),
    ],
    "write"
  )
  return done()
}
/** A link to join, or to choose a new password. The one before it stops working. */
export async function inviteLink(id: string): Promise<(Result & { ok: false }) | { ok: true; link: string }> {
  const denied = await only("organizer")
  if (denied) return denied
  const p = await one("SELECT email FROM children WHERE id = ? AND is_shared = 0 AND removed_at IS NULL", [String(id)])
  if (!p?.email) return { ok: false, error: "Add their email first, with the pencil." }
  return { ok: true, link: await createInvite(String(id)) }
}
/** Whether someone has a list in the current term. Leaving hides their list; it comes back if they return. */
export async function setInTerm(id: string, on: boolean): Promise<Result> {
  const denied = await only("organizer")
  if (denied) return denied
  const p = await one("SELECT role FROM children WHERE id = ? AND is_shared = 0 AND removed_at IS NULL", [String(id)])
  if (!p || !canHaveList(p.role as PersonRole)) return fail("Only siblings and the organizer can have a list.")
  await run(on ? JOIN_CURRENT : LEAVE_CURRENT, [String(id)])
  return done()
}
/** A new code also signs out every device that used the old one. */
export async function replaceCode(id: string): Promise<Result> {
  const denied = await only("organizer")
  if (denied) return denied
  const code = await freshCode()
  await db().batch(
    [
      { sql: "UPDATE children SET code = ? WHERE id = ? AND is_shared = 0 AND role = 'sibling'", args: [code, String(id)] },
      { sql: "DELETE FROM sessions WHERE child_id = ?", args: [String(id)] },
    ],
    "write"
  )
  return done()
}
/** They leave the current term. Past terms keep what they had. */
export async function removePerson(id: string): Promise<Result> {
  const denied = await only("organizer")
  if (denied) return denied
  if (await lastOrganizer(String(id))) return fail("Someone has to be the organizer. Give that role to another person first.")
  await db().batch(
    [
      { sql: "UPDATE children SET removed_at = ?, code = NULL, email = NULL, password_hash = NULL, google_id = NULL WHERE id = ? AND is_shared = 0", args: [Date.now(), String(id)] },
      { sql: LEAVE_CURRENT, args: [String(id)] },
      { sql: "DELETE FROM invites WHERE child_id = ?", args: [String(id)] },
      { sql: "DELETE FROM sessions WHERE child_id = ?", args: [String(id)] },
    ],
    "write"
  )
  return done()
}

/* ---------- terms ---------- */

export async function createTerm(name: string, people: string[], copyFrom: string | null): Promise<Result> {
  const denied = await only("organizer")
  if (denied) return denied
  const clean = text(name, 60)
  if (!clean) return fail("Give the term a name.")
  const id = randomUUID(), now = Date.now()
  await db().batch(
    [
      "UPDATE terms SET is_open = 0",
      { sql: "INSERT INTO terms (id, name, created_at) VALUES (?, ?, ?)", args: [id, clean, now] },
      ...ids(people).map((p) => ({
        sql: "INSERT INTO term_people (term_id, child_id) SELECT ?, id FROM children WHERE id = ? AND removed_at IS NULL AND role IN ('sibling', 'organizer') ON CONFLICT DO NOTHING",
        args: [id, p],
      })),
      ...(copyFrom
        ? [{
            // priced_at is kept, so an old copied price never looks newer than one a sibling has just typed
            sql: `INSERT INTO items (id, term_id, child_id, material_id, qty, price, priced_at, created_at)
                  SELECT lower(hex(randomblob(16))), ?, i.child_id, i.material_id, i.qty - i.declined_qty, i.price, i.priced_at, i.created_at
                  FROM items i JOIN children c ON c.id = i.child_id AND ${inTerm("?")} WHERE i.term_id = ? AND i.declined_qty < i.qty`,
            args: [id, id, String(copyFrom)],
          }]
        : []),
    ],
    "write"
  )
  ;(await cookies()).delete("listkit-term")
  return done()
}
export async function renameTerm(id: string, name: string): Promise<Result> {
  const denied = await only("organizer")
  if (denied) return denied
  const clean = text(name, 60)
  if (!clean) return fail("Give the term a name.")
  await run("UPDATE terms SET name = ? WHERE id = ?", [clean, String(id)])
  return done()
}
/** The chosen term becomes the only one that can be changed. */
export async function makeCurrent(id: string): Promise<Result> {
  const denied = await only("organizer")
  if (denied) return denied
  if (!(await one("SELECT id FROM terms WHERE id = ?", [String(id)]))) return fail("That term no longer exists.")
  await run("UPDATE terms SET is_open = (id = ?)", [String(id)])
  ;(await cookies()).delete("listkit-term")
  return done()
}
export async function deleteTerm(id: string): Promise<Result> {
  const denied = await only("organizer")
  if (denied) return denied
  await db().batch(
    [
      { sql: "DELETE FROM items WHERE term_id = ?", args: [String(id)] },
      { sql: "DELETE FROM term_people WHERE term_id = ?", args: [String(id)] },
      { sql: "DELETE FROM terms WHERE id = ?", args: [String(id)] },
    ],
    "write"
  )
  return done()
}
