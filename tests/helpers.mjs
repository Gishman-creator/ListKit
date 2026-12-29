// Starts the built app on a throwaway database with made-up people. Your own database is never touched.
import { createClient } from "@libsql/client"
import { execFileSync, spawn } from "node:child_process"
import { createHash, randomBytes } from "node:crypto"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { chromium } from "playwright-core"

const root = fileURLToPath(new URL("..", import.meta.url))
export const sha = (s) => createHash("sha256").update(s).digest("hex")

export async function startApp(port) {
  const dir = mkdtempSync(join(tmpdir(), "listkit-test-")), url = `http://localhost:${port}`
  const file = `file:${join(dir, "test.db").replaceAll("\\", "/")}`
  const env = {
    ...process.env, TURSO_DATABASE_URL: file, TURSO_AUTH_TOKEN: "", APP_URL: url, GOOGLE_CLIENT_ID: "test-client", GOOGLE_CLIENT_SECRET: "test-secret",
    ORGANIZER_NAME: "Test Organizer", ORGANIZER_EMAIL: "organizer@example.com", NODE_ENV: "production",
  }
  const db = createClient({ url: file })
  // the app and the tests share one file, which Turso never has to: let them read while the other writes, and wait their turn
  await db.execute("PRAGMA journal_mode = WAL")
  const q = async (sql, args = [], tries = 40) => {
    try {
      return (await db.execute({ sql, args })).rows
    } catch (e) {
      if (e.code !== "SQLITE_BUSY" || !tries) throw e
      await new Promise((r) => setTimeout(r, 50))
      return q(sql, args, tries - 1)
    }
  }
  await db.executeMultiple(readFileSync(join(root, "scripts/schema.sql"), "utf8"))
  // Papa and Mama start with the roles of an older version, so setup.mjs has to turn them into parents
  await db.batch([
    "INSERT INTO children (id, name, is_shared, created_at) VALUES ('all', 'All', 1, 1)",
    "INSERT INTO children (id, name, email, role, created_at) VALUES ('boss', 'Test Organizer', 'organizer@example.com', 'organizer', 2), ('dad', 'Papa', 'dad@example.com', 'father', 3), ('mum', 'Mama', 'mum@example.com', 'viewer', 4)",
    "INSERT INTO children (id, name, code, role, created_at) VALUES ('aline', 'Aline', 'AAABBB', 'sibling', 5), ('eric', 'Eric', 'CCCDDD', 'sibling', 6), ('keza', 'Keza', 'EEEFFF', 'sibling', 7)",
    "INSERT INTO terms (id, name, is_open, created_at) VALUES ('old', '1st term', 0, 1), ('now', '2nd term', 1, 2)",
    "INSERT INTO term_people SELECT t.id, c.id FROM terms t, children c WHERE c.role = 'sibling' AND c.is_shared = 0",
  ], "write")
  execFileSync(process.execPath, ["scripts/setup.mjs"], { cwd: root, env, stdio: "pipe" })
  const item = (id, term, child, material, qty, price, no = 0) => q("INSERT INTO items (id, term_id, child_id, material_id, qty, price, priced_at, declined_qty, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)", [id, term, child, material, qty, price, no, Number(id.slice(1))])
  await item("i1", "now", "aline", "m01", 1, 100000)
  await item("i2", "now", "aline", "m27", 2, 20000)
  await item("i3", "now", "aline", "m12", 1, 200)
  await item("i4", "now", "eric", "m27", 1, 25000)
  await item("i5", "now", "eric", "m13", 1, 500, 1)
  await item("i6", "old", "aline", "m27", 1, 15000)
  const log = []
  const server = spawn(process.execPath, ["--import", pathToFileURL(join(root, "tests/google.mjs")).href, "node_modules/next/dist/bin/next", "start", "-p", String(port)], { cwd: root, env })
  server.stdout.on("data", (d) => log.push(String(d)))
  server.stderr.on("data", (d) => log.push(String(d)))
  for (let i = 0; ; i++) {
    if (await fetch(`${url}/join`).then((r) => r.ok, () => false)) break
    if (i > 100) throw new Error(`The app didn't start:\n${log.join("")}`)
    await new Promise((r) => setTimeout(r, 200))
  }
  return {
    url, q, log,
    /** Signs someone in without the form. */
    async session(id, lasts = 3_600_000) {
      const token = randomBytes(24).toString("hex")
      await q("INSERT INTO sessions VALUES (?, ?, ?)", [sha(token), id, Date.now() + lasts])
      return token
    },
    async invite(id, lasts = 3_600_000) {
      const token = randomBytes(24).toString("hex")
      await q("INSERT INTO invites VALUES (?1, ?2, ?3) ON CONFLICT (child_id) DO UPDATE SET token_hash = ?2, expires_at = ?3", [id, sha(token), Date.now() + lasts])
      return token
    },
    async stop() {
      server.kill()
      await new Promise((r) => server.once("exit", r))
      db.close()
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
      } catch {} // Windows can hold the file a little longer; it is in the temporary folder
    },
  }
}

/** Uses the Chrome or Edge already on this computer. */
export async function openBrowser() {
  for (const channel of ["chrome", "msedge", "chromium"]) {
    try {
      return await chromium.launch({ channel, headless: true })
    } catch {}
  }
  throw new Error("The browser tests need Chrome or Edge.")
}
/** A page signed in as someone, that keeps every error it sees in `page.problems`. */
export async function openAs(app, browser, id, options = {}) {
  const context = await browser.newContext({ baseURL: app.url, viewport: { width: 1280, height: 900 }, permissions: ["clipboard-read", "clipboard-write"], ...options })
  context.setDefaultTimeout(8000)
  if (id) await context.addCookies([{ name: "listkit-person", value: await app.session(id), url: app.url }])
  const page = await context.newPage(), go = page.goto.bind(page)
  // a press only counts once the page has started up
  page.goto = async (path) => { const r = await go(path); await page.waitForFunction(() => Object.keys(document.querySelector("button, a") ?? {}).some((k) => k.startsWith("__react"))).catch(() => {}); return r }
  page.problems = []
  page.on("pageerror", (e) => page.problems.push(`error: ${e.message}`))
  page.on("console", (m) => m.type() === "error" && page.problems.push(`console: ${m.text()}`))
  page.on("response", (r) => r.status() >= 500 && page.problems.push(`${r.status()} ${r.url()}`))
  return page
}
