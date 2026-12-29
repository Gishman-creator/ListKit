/** The roles that look at the whole family. A sibling only has their own page, /me. */
export const ROLES = ["organizer", "father", "viewer"] as const
export type Role = (typeof ROLES)[number]
export const PERSON_ROLES = ["sibling", ...ROLES] as const
export type PersonRole = (typeof PERSON_ROLES)[number]
export type Mode = PersonRole
export const ROLE_INFO: Record<PersonRole, { label: string; about: string }> = {
  sibling: { label: "Sibling", about: "Fills in their own list" },
  organizer: { label: "Organizer", about: "Runs everything, and can have a list too" },
  father: { label: "Father", about: "Sees every list and declines" },
  viewer: { label: "Viewer", about: "Sees every list, and adds or removes materials" },
}
export const homeOf = (r: PersonRole) => (r === "sibling" ? "/me" : `/${r}`)
/** Siblings, and the organizer if they want to, can have a list in a term. */
export const canHaveList = (r: PersonRole) => r === "sibling" || r === "organizer"
/** Who can change other people's lists. A viewer, like a sibling, can't touch what Father has declined. */
export const editsLists = (r: PersonRole) => r === "organizer" || r === "viewer"
export type Lang = "en" | "rw"

/** Only the open term is current. Every other term can be looked at but not changed. */
export type Term = { id: string; name: string; open: boolean; locked: boolean }
/** Father locks the lists while he reviews. Declining still works then, but only for him. */
export const canEdit = (t: Term | null) => Boolean(t?.open && !t.locked)
export type Child = { id: string; name: string; shared: boolean; role: PersonRole }
export type Person = { id: string; name: string; role: PersonRole; code: string; email: string; joined: boolean; inTerm: boolean }
export type Material = { id: string; rw: string; en: string; alias: string; category: Category; price: number; priceBy: string | null; removed: boolean }
export type Item = {
  id: string
  childId: string
  materialId: string
  /** How many were asked for. */
  qty: number
  /** How many of those are declined, from 0 to all of them. */
  no: number
  price: number
}
/** The part of an item that will be bought, or the part that was declined. */
export type Part = Item & { count: number; declined: boolean }
/** What a child paid for a fee before. Everything else has one recommended price, on the material. */
export type OwnPrice = { materialId: string; childId: string; price: number }
export type Decline = { id: string; no: number }
export type Pick = { materialId: string; qty: number; price: number }
export type Result = { ok: true } | { ok: false; error: string }

export const CATEGORIES = {
  fees: { en: "Fees and transport", rw: "Amafaranga n'ingendo" },
  books: { en: "Notebooks and registers", rw: "Amakayi n'amarejisitiri" },
  writing: { en: "Pens and tools", rw: "Ibikoresho byo kwandika" },
  hygiene: { en: "Hygiene", rw: "Isuku" },
  clothes: { en: "Clothes and shoes", rw: "Imyenda n'inkweto" },
  bedding: { en: "Bags and bedding", rw: "Ibikapu n'ibyo kuryamira" },
  other: { en: "Other", rw: "Ibindi" },
} as const
export type Category = keyof typeof CATEGORIES
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[]

/** Fees differ for every child, so a sibling's fee is never suggested to another. */
export const isPersonal = (c: Category) => c === "fees"

export const nameOf = (m: Material, lang: Lang) => m[lang] || m.en || m.rw || m.alias
export const otherNameOf = (m: Material, lang: Lang) => {
  const other = lang === "en" ? m.rw : m.en
  return other && other !== nameOf(m, lang) ? other : ""
}
export const matches = (m: Material, q: string) => {
  const text = `${m.rw} ${m.en} ${m.alias}`.toLowerCase()
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => text.includes(w))
}
export const money = (n: number) => n.toLocaleString("en-US")
export const totalOf = (parts: Part[]) => parts.reduce((s, i) => s + i.count * i.price, 0)
export const kept = (items: Item[]): Part[] => items.filter((i) => i.no < i.qty).map((i) => ({ ...i, count: i.qty - i.no, declined: false }))
export const declinedOf = (items: Item[]): Part[] => items.filter((i) => i.no).map((i) => ({ ...i, count: i.no, declined: true }))
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

export const CODE_LENGTH = 6
/** No 0/O or 1/I/L, so a code read aloud or copied by hand can't be mistaken. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH)
