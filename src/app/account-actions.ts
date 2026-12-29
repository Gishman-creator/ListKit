"use server"

import { refresh } from "next/cache"
import { redirect } from "next/navigation"
import { badPassword, checkPassword, cleanEmail, emailTaken, getInvite, hashPassword, claimInvite } from "@/lib/auth"
import { one, run } from "@/lib/db"
import { endOtherSessions, getPerson, mayTry, startSession } from "@/lib/session"
import { homeOf, type PersonRole, type Result } from "@/lib/types"

/* Signing in with email, accepting an invitation, and what people change about their own account. */

const fail = (error: string): Result => ({ ok: false, error })
const done = (): Result => {
  refresh()
  return { ok: true }
}
const cleanName = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, 40) : "")
const ENDED = "Your session has ended. Sign in again."
const TAKEN = "Someone else already uses that email."
const SLOW = "Too many tries. Wait ten minutes, then try again."

export async function signIn(_: string | null, form: FormData): Promise<string | null> {
  const email = cleanEmail(form.get("email")), password = String(form.get("password") ?? "")
  if (!email || !password) return "Enter your email and password."
  const attempt = await mayTry(`email:${email}`)
  if (!attempt.allowed) return SLOW
  const p = await one("SELECT id, role, password_hash FROM children WHERE email = ? AND removed_at IS NULL", [email])
  if (!(await checkPassword(password, (p?.password_hash as string | null) ?? null)) || !p) return "That email and password don’t match."
  await attempt.forget()
  await startSession(String(p.id))
  redirect(`${homeOf(p.role as PersonRole)}?welcome=1`)
}

/** Joining with an email and password. Google skips this: see api/auth/google/callback. */
export async function acceptInvite(token: string, _: string | null, form: FormData): Promise<string | null> {
  const p = await getInvite(token)
  if (!p) return "This link has expired or was already used. Ask the organizer for a new one."
  const name = cleanName(form.get("name")), email = p.email ?? cleanEmail(form.get("email")), password = String(form.get("password") ?? "")
  if (!name) return "Enter your name."
  if (!email) return "Enter your email."
  const bad = badPassword(password)
  if (bad) return bad
  if (await emailTaken(email, p.id)) return TAKEN
  const hashed = await hashPassword(password)
  if (!(await claimInvite(token))) return "This link was already used."
  await run("UPDATE children SET name = ?, email = ?, password_hash = ? WHERE id = ?", [name, email, hashed, p.id])
  await run("DELETE FROM sessions WHERE child_id = ?", [p.id])
  await startSession(p.id)
  redirect(`${homeOf(p.role)}?welcome=1`)
}

export async function saveName(name: string): Promise<Result> {
  const me = await getPerson()
  if (!me) return fail(ENDED)
  const clean = cleanName(name)
  if (!clean) return fail("Enter your name.")
  await run("UPDATE children SET name = ? WHERE id = ?", [clean, me.id])
  return done()
}

/** Changes the email, the password or both. Someone who has a password must give it first. */
export async function saveSignIn(input: { email: string; password: string; current: string }): Promise<Result> {
  const me = await getPerson()
  if (!me) return fail(ENDED)
  const row = (await one("SELECT email, password_hash FROM children WHERE id = ?", [me.id]))!
  const email = cleanEmail(input?.email), password = typeof input?.password === "string" ? input.password : ""
  if (!email) return fail("Enter an email address.")
  if (password || !row.password_hash) {
    // a new email is only useful with a way to sign in
    const bad = password ? badPassword(password) : row.email === email ? "Enter a new password." : null
    if (bad) return fail(bad)
  }
  if (row.password_hash) {
    const attempt = await mayTry(`password:${me.id}`)
    if (!attempt.allowed) return fail(SLOW)
    if (!(await checkPassword(String(input.current ?? ""), String(row.password_hash)))) return fail("Your current password isn’t right.")
    await attempt.forget()
  }
  if (await emailTaken(email, me.id)) return fail(TAKEN)
  await run("UPDATE children SET email = ?, password_hash = coalesce(?, password_hash) WHERE id = ?", [email, password ? await hashPassword(password) : null, me.id])
  if (password) await endOtherSessions(me.id)
  return done()
}

export async function disconnectGoogle(): Promise<Result> {
  const me = await getPerson()
  if (!me) return fail(ENDED)
  const n = await run("UPDATE children SET google_id = NULL WHERE id = ? AND (password_hash IS NOT NULL OR code IS NOT NULL)", [me.id])
  return n ? done() : fail("Set a password first, so you can still sign in.")
}

export async function signOutOthers(): Promise<Result> {
  const me = await getPerson()
  if (!me) return fail(ENDED)
  await endOtherSessions(me.id)
  return done()
}
