import "server-only"
import { cookies } from "next/headers"
import { cache } from "react"
import { all, db, type Row } from "./db"
import { type Category, type Child, type Item, type Lang, type Material, type OwnPrice, permissionsOf, type Person, type PersonRole, type Term } from "./types"

const toItem = (r: Row): Item => ({
  id: String(r.id), childId: String(r.child_id), materialId: String(r.material_id),
  qty: Number(r.qty), price: Number(r.price), no: Number(r.declined_qty),
  changed: r.price_was === null ? null : { was: Number(r.price_was), by: String(r.price_by_name ?? "someone") },
})
const toMaterial = (r: Row): Material => ({
  id: String(r.id), rw: String(r.name_rw), en: String(r.name_en), alias: String(r.alias), category: r.category as Category,
  price: Number(r.price), priceBy: (r.price_by_name as string | null) ?? null, removed: Boolean(r.removed_at),
})

export const getLang = cache(async (): Promise<Lang> => ((await cookies()).get("listkit-lang")?.value === "rw" ? "rw" : "en"))

/** All terms, newest first, and the one being looked at. */
export const getTerms = cache(async () => {
  const terms = (await all("SELECT * FROM terms ORDER BY created_at DESC")).map(
    (r): Term => ({ id: String(r.id), name: String(r.name), open: Boolean(r.is_open), locked: Boolean(r.is_open && r.locked_at) })
  )
  const chosen = (await cookies()).get("listkit-term")?.value
  return { terms, term: terms.find((t) => t.id === chosen) ?? terms.find((t) => t.open) ?? terms[0] ?? null }
})

export type Workspace = {
  children: Child[]
  materials: Material[]
  items: Item[]
  prices: OwnPrice[]
}

/** Everything one term needs. With `onlyFor`, just that sibling's list and the All list, and nobody else's fees. */
export async function getWorkspace(termId: string | null, onlyFor?: string): Promise<Workspace> {
  const [children, materials, items, prices] = await db().batch(
    [
      { sql: `SELECT id, name, role, is_shared FROM children c WHERE ${inTerm("?")} ORDER BY is_shared DESC, created_at`, args: [termId] },
      // removed materials stay readable on lists that already use them
      "SELECT m.*, c.name price_by_name FROM materials m LEFT JOIN children c ON c.id = m.price_by ORDER BY m.created_at",
      {
        sql: `SELECT i.*, b.name price_by_name FROM items i JOIN children c ON c.id = i.child_id AND ${inTerm("i.term_id")} LEFT JOIN children b ON b.id = i.price_by
              WHERE i.term_id = ? ${onlyFor ? "AND (i.child_id = ? OR c.is_shared = 1)" : ""} ORDER BY i.created_at`,
        args: onlyFor ? [termId, onlyFor] : [termId],
      },
      {
        // fees are private to each child, so a sibling only ever receives their own
        sql: `SELECT i.material_id, i.child_id, i.price FROM items i JOIN materials m ON m.id = i.material_id
              WHERE i.price > 0 AND m.category = 'fees' ${onlyFor ? "AND i.child_id = ?" : ""} ORDER BY i.priced_at DESC`,
        args: onlyFor ? [onlyFor] : [],
      },
    ],
    "read"
  )
  return {
    children: (children.rows as unknown as Row[])
      .filter((r) => !onlyFor || r.id === onlyFor || r.is_shared)
      .map((r) => ({ id: String(r.id), name: String(r.name), shared: Boolean(r.is_shared), role: r.role as PersonRole })),
    materials: (materials.rows as unknown as Row[]).filter((r) => !r.removed_at || items.rows.some((i) => i.material_id === r.id)).map(toMaterial),
    items: (items.rows as unknown as Row[]).map(toItem),
    prices: (prices.rows as unknown as Row[]).map((r) => ({ materialId: String(r.material_id), childId: String(r.child_id), price: Number(r.price) })),
  }
}

/** SQL that keeps the lists belonging to a term. Someone who has since left still shows in the terms they were part of. */
export const inTerm = (term: string) =>
  `(c.is_shared = 1 OR EXISTS (SELECT 1 FROM term_people p WHERE p.child_id = c.id AND p.term_id = ${term}))`

/** Everyone who uses ListKit. `inTerm` says whether they have a list in the given term. */
export async function getPeople(termId: string | null): Promise<Person[]> {
  return (
    await all(
      `SELECT c.*, EXISTS (SELECT 1 FROM term_people p WHERE p.child_id = c.id AND p.term_id = ?) in_term FROM children c
       WHERE c.removed_at IS NULL AND c.is_shared = 0 ORDER BY c.role = 'sibling', c.role, c.created_at`,
      [termId]
    )
  ).map((r) => ({ id: String(r.id), name: String(r.name), role: r.role as PersonRole, can: permissionsOf(r.role as PersonRole, String(r.permissions)), code: String(r.code ?? ""), email: String(r.email ?? ""), joined: Boolean(r.password_hash || r.google_id), inTerm: Boolean(r.in_term) }))
}
