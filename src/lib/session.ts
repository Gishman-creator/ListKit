import "server-only"
import { cookies, headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { cache } from "react"
import { appUrl, hash, newToken } from "./auth"
import { one, run } from "./db"
import { homeOf, permissionsOf, ROLES, type Permission, type PersonRole, type Role } from "./types"

const COOKIE = "listkit-person"
const MONTH = 30 * 24 * 60 * 60 // seconds

export type SignedIn = { id: string; name: string; role: PersonRole; can: Permission[]; expiresAt: number }

/** The person on this device, or null. Only the hash of the cookie is stored in the database. */
export const getPerson = cache(async (): Promise<SignedIn | null> => {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null
  const row = await one(
    `SELECT c.id, c.name, c.role, c.permissions, s.expires_at FROM sessions s JOIN children c ON c.id = s.child_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND c.removed_at IS NULL AND c.is_shared = 0`,
    [hash(token), Date.now()]
  )
  return row ? { id: String(row.id), name: String(row.name), role: row.role as PersonRole, can: permissionsOf(row.role as PersonRole, String(row.permissions)), expiresAt: Number(row.expires_at) } : null
})

/**
 * Lets someone into the pages of one role, or sends them where they belong. Every page calls this itself:
 * a layout is not run again on every navigation, so a check only there would not protect the page's data.
 * `need` is null only where someone who may not see the lists is told so.
 */
export async function enter(role: string, need: Permission | null = "view") {
  if (!ROLES.includes(role as Role)) notFound()
  const me = await getPerson()
  if (!me) redirect("/join")
  if (me.role !== role) redirect(homeOf(me.role))
  if (need && !me.can.includes(need)) redirect(homeOf(me.role))
  return me
}

export async function startSession(childId: string) {
  const token = newToken()
  await run("DELETE FROM sessions WHERE expires_at < ?", [Date.now()])
  await run("INSERT INTO sessions (token_hash, child_id, expires_at) VALUES (?, ?, ?)", [
    hash(token), childId, Date.now() + MONTH * 1000,
  ])
  const https = appUrl().startsWith("https:") || (await headers()).get("x-forwarded-proto")?.split(",")[0] === "https"
  ;(await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: https, path: "/", maxAge: MONTH })
}

export async function endSession() {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (token) await run("DELETE FROM sessions WHERE token_hash = ?", [hash(token)])
  jar.delete(COOKIE)
}

export async function endOtherSessions(childId: string) {
  const token = (await cookies()).get(COOKIE)?.value ?? ""
  await run("DELETE FROM sessions WHERE child_id = ? AND token_hash <> ?", [childId, hash(token)])
}

const EVERYONE = "code:everyone"
/**
 * Ten wrong tries per ten minutes, from one address and on one account (`about`). An address can be faked where no
 * trusted proxy sets it, so without an account, as for codes, 300 wrong tries from everywhere together also stop it.
 */
export async function mayTry(about = EVERYONE) {
  const h = await headers()
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local"
  const keys = [ip.slice(0, 64), about], now = Date.now()
  const rows = await Promise.all(keys.map((key) => one(
    `INSERT INTO join_attempts (ip, tries, window_start) VALUES (?1, 1, ?2)
     ON CONFLICT (ip) DO UPDATE SET
       tries = CASE WHEN window_start < ?2 - 600000 THEN 1 ELSE tries + 1 END,
       window_start = CASE WHEN window_start < ?2 - 600000 THEN ?2 ELSE window_start END
     RETURNING tries`,
    [key, now]
  )))
  return {
    allowed: rows.every((r, i) => Number(r?.tries ?? 1) <= (keys[i] === EVERYONE ? 300 : 10)),
    forget: () => Promise.all(keys.filter((key) => key !== EVERYONE).map((key) => run("DELETE FROM join_attempts WHERE ip = ?", [key]))),
  }
}
