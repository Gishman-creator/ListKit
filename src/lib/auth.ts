import "server-only"
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { one, run } from "./db"
import type { PersonRole } from "./types"

/**
 * Where ListKit runs, for links and Google. Never taken from the request, so it can't be faked.
 * On Vercel, an APP_URL that is missing or still says localhost gives way to the project's own address.
 */
export const appUrl = () => {
  const set = (process.env.APP_URL ?? "").trim().replace(/\/+$/, ""), online = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (online && (!set || /^https?:\/\/(localhost|127\.)/.test(set))) return `https://${online}`
  return set || "http://localhost:3100"
}
export const hash = (token: string) => createHash("sha256").update(token).digest("hex")
export const newToken = () => randomBytes(32).toString("base64url")

/* ---------- email and password ---------- */

export const cleanEmail = (v: unknown) => {
  const s = typeof v === "string" ? v.trim().toLowerCase() : ""
  return s.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s) ? s : null
}
/** What an invited person is called until they join. */
export const nameFromEmail = (email: string) => email.split("@")[0].slice(0, 40)
export const badPassword = (p: unknown): string | null =>
  typeof p !== "string" || p.length < 8 ? "Use at least 8 characters for the password." : p.length > 128 ? "That password is too long." : null

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((yes, no) =>
    scrypt(password.normalize("NFKC"), salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (e, key) => (e ? no(e) : yes(key)))
  )
export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `scrypt$${salt.toString("base64")}$${(await derive(password, salt)).toString("base64")}`
}
/** Takes as long for an unknown email as for a wrong password, so neither gives anything away. */
export async function checkPassword(password: string, stored: string | null) {
  const [, salt, key] = (stored ?? "").split("$")
  const got = await derive(password.slice(0, 128), Buffer.from(salt || "AAAAAAAAAAAAAAAAAAAAAA==", "base64"))
  const want = Buffer.from(key || "", "base64")
  return want.length === got.length && timingSafeEqual(want, got)
}

export const emailTaken = async (email: string, exceptId = "") =>
  Boolean(await one("SELECT 1 FROM children WHERE email = ? AND id <> ?", [email, exceptId]))

/* ---------- invitations ---------- */

const WEEK = 7 * 24 * 60 * 60 * 1000
/** One working link per person: a new one replaces the last. Only its hash is stored. */
export async function createInvite(childId: string) {
  const token = newToken()
  await run(
    `INSERT INTO invites (child_id, token_hash, expires_at) VALUES (?1, ?2, ?3)
     ON CONFLICT (child_id) DO UPDATE SET token_hash = ?2, expires_at = ?3`,
    [childId, hash(token), Date.now() + WEEK]
  )
  return `${appUrl()}/invite/${token}`
}
export type Invited = { id: string; name: string; email: string | null; role: PersonRole }
/** Looking does not use the link up, because chat apps open links to make previews. */
export async function getInvite(token: string): Promise<Invited | null> {
  const r = await one(
    `SELECT c.id, c.name, c.email, c.role FROM invites i JOIN children c ON c.id = i.child_id
     WHERE i.token_hash = ? AND i.expires_at > ? AND c.removed_at IS NULL AND c.is_shared = 0`,
    [hash(String(token)), Date.now()]
  )
  return r ? { id: String(r.id), name: String(r.name), email: r.email ? String(r.email) : null, role: r.role as PersonRole } : null
}
/** True for whoever gets there first, so a link works once. */
export const claimInvite = async (token: string) => (await run("DELETE FROM invites WHERE token_hash = ?", [hash(String(token))])) === 1

/* ---------- Google ---------- */

export const googleReady = () => Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim())
const callback = () => `${appUrl()}/api/auth/google/callback`
export type GoogleUser = { sub: string; email: string; name: string }

export function googleUrl(state: string, nonce: string, verifier: string, email?: string | null) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  u.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!.trim(), redirect_uri: callback(), response_type: "code", scope: "openid email profile",
    state, nonce, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", prompt: "select_account",
    ...(email ? { login_hint: email } : {}),
  }).toString()
  return u.toString()
}

/** Swaps the code for who signed in. The answer comes straight from Google over HTTPS, so its claims are checked but not its signature. */
export async function googleUser(code: string, verifier: string, nonce: string): Promise<GoogleUser | null> {
  const id = process.env.GOOGLE_CLIENT_ID!.trim()
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({
      code, client_id: id, client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(), redirect_uri: callback(), grant_type: "authorization_code", code_verifier: verifier,
    }),
  })
  if (!res.ok) {
    console.error("Google sign-in failed:", res.status, ((await res.json().catch(() => null)) as { error?: string } | null)?.error)
    return null
  }
  const { id_token } = (await res.json()) as { id_token?: string }
  const c = JSON.parse(Buffer.from(id_token?.split(".")[1] ?? "", "base64url").toString() || "{}")
  const email = cleanEmail(c.email)
  const good =
    ["https://accounts.google.com", "accounts.google.com"].includes(c.iss) && c.aud === id && c.exp * 1000 > Date.now() && c.nonce === nonce && c.email_verified === true
  return good && email && typeof c.sub === "string" ? { sub: c.sub, email, name: String(c.name ?? "").trim().slice(0, 40) } : null
}
