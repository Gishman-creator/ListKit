import "server-only"
import { createClient, type Client, type InArgs } from "@libsql/client"

const cache = globalThis as unknown as { listkitDb?: Client }

export const isConfigured = () => Boolean(process.env.TURSO_DATABASE_URL)

export function db(): Client {
  const url = process.env.TURSO_DATABASE_URL
  if (!url) throw new Error("TURSO_DATABASE_URL is not set")
  return (cache.listkitDb ??= createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined }))
}

export type Row = Record<string, string | number | null>
export async function all(sql: string, args: InArgs = []) {
  return (await db().execute({ sql, args })).rows as unknown as Row[]
}
export async function one(sql: string, args: InArgs = []) {
  return (await all(sql, args))[0] as Row | undefined
}
export async function run(sql: string, args: InArgs = []) {
  return (await db().execute({ sql, args })).rowsAffected
}
