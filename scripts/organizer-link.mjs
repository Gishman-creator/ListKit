// Makes a sign-in link for every organizer: for when one of them can't sign in.
//   npm run organizer:link
import { createClient } from "@libsql/client"
import { createHash, randomBytes } from "node:crypto"

const db = createClient({ url: process.env.TURSO_DATABASE_URL ?? "", authToken: process.env.TURSO_AUTH_TOKEN || undefined })
const home = (process.env.APP_URL || "http://localhost:3100").trim().replace(/\/+$/, "")
for (const p of (await db.execute("SELECT id, name FROM children WHERE role = 'organizer' AND removed_at IS NULL")).rows) {
  const token = randomBytes(32).toString("base64url")
  await db.execute({
    sql: "INSERT INTO invites (child_id, token_hash, expires_at) VALUES (?1, ?2, ?3) ON CONFLICT (child_id) DO UPDATE SET token_hash = ?2, expires_at = ?3",
    args: [p.id, createHash("sha256").update(token).digest("hex"), Date.now() + 7 * 24 * 60 * 60 * 1000],
  })
  console.log(`${p.name}: ${home}/invite/${token}`)
}
db.close()
