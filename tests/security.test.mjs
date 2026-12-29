// Tries to get past ListKit without its buttons: every server action is called directly, as each kind of person.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { after, before, test } from "node:test"
import { startApp } from "./helpers.mjs"

let app
before(async () => { app = await startApp(3201) })
after(() => app?.stop())

const manifest = JSON.parse(readFileSync(new URL("../.next/server/server-reference-manifest.json", import.meta.url), "utf8")).node
const idOf = (name) => Object.entries(manifest).find(([, v]) => v.exportedName === name)?.[0]
const PAGE = { boss: "/organizer/people", dad: "/parent", mum: "/parent", aline: "/me", eric: "/me", keza: "/me" }
const tokens = {}
const cookieFor = async (who) => (who ? `listkit-person=${(tokens[who] ??= await app.session(who))}` : "")
/** Returns "ok", or why it was refused. */
async function act(who, name, args, headers = {}) {
  const id = idOf(name)
  assert.ok(id, `no action called ${name}`)
  const r = await fetch(app.url + (PAGE[who] ?? "/join"), {
    method: "POST", redirect: "manual", body: JSON.stringify(args),
    headers: { "next-action": id, "content-type": "text/plain;charset=UTF-8", origin: app.url, cookie: await cookieFor(who), ...headers },
  })
  const body = await r.text()
  if (/"ok":true/.test(body)) return "ok"
  return body.match(/"ok":false,"error":"([^"]*)"/)?.[1] ?? `status ${r.status}`
}
const get = async (path, who, cookie) => fetch(app.url + path, { redirect: "manual", headers: { cookie: cookie ?? (await cookieFor(who)) } })
const dump = async () => JSON.stringify([await app.q("SELECT * FROM items ORDER BY id"), await app.q("SELECT * FROM terms ORDER BY id"), await app.q("SELECT * FROM materials ORDER BY id"), await app.q("SELECT * FROM children ORDER BY id"), await app.q("SELECT * FROM term_people ORDER BY 1, 2"), await app.q("SELECT * FROM invites")])

const pick = [{ materialId: "m11", qty: 1, price: 100 }]
const ACTIONS = {
  addItems: ["now", ["aline"], pick], updateItem: ["i3", 5, 5], removeItem: ["i3"], setDeclines: [[{ id: "i3", no: 1 }]], setLocked: ["now", true],
  updateMaterial: ["m11", { rw: "x", en: "x", category: "books", price: 1 }], removeMaterial: ["m11"], createMaterial: [{ rw: "", en: "Forged", category: "books", price: 1 }],
  addPerson: [{ name: "Evil", email: "evil@example.com", role: "organizer" }], updatePerson: ["aline", { name: "Aline", email: "evil@example.com", role: "organizer" }],
  inviteLink: ["dad"], setInTerm: ["aline", false], replaceCode: ["eric"], removePerson: ["eric"], setPermission: ["dad", "edit", true],
  createTerm: ["Forged", [], null], renameTerm: ["now", "Forged"], makeCurrent: ["old"], deleteTerm: ["old"],
}
const MAY = { dad: ["setDeclines", "setLocked"], mum: ["addItems", "updateItem", "removeItem", "createMaterial"], aline: ["createMaterial"], nobody: [] }

test("an older database: father and viewer became parents who can do what they could before", async () => {
  const rows = await app.q("SELECT id, role, permissions FROM children WHERE id IN ('dad', 'mum') ORDER BY id")
  assert.deepEqual(rows.map((r) => [r.id, r.role, r.permissions]), [["dad", "parent", "view,decline,lock"], ["mum", "parent", "view,edit,shared"]])
})

for (const [who, allowed] of Object.entries(MAY))
  test(`${who} can't use actions meant for others`, async () => {
    const was = await dump()
    for (const [name, args] of Object.entries(ACTIONS))
      if (!allowed.includes(name)) assert.notEqual(await act(who === "nobody" ? null : who, name, args), "ok", `${who} got through ${name}`)
    assert.equal(await dump(), was, "something changed")
  })

test("a sibling can't touch another sibling's list", async () => {
  const was = await dump()
  assert.notEqual(await act("eric", "myUpdateItem", ["i2", 1, 1]), "ok")
  assert.notEqual(await act("eric", "myRemoveItem", ["i2"]), "ok")
  assert.notEqual(await act("eric", "myUpdateItem", ["i5", 1, 1]), "ok", "changed something declined")
  assert.notEqual(await act("eric", "myRemoveItem", ["i5"]), "ok", "removed something declined")
  assert.notEqual(await act("aline", "myAddItems", ["old", pick]), "ok", "added to a past term")
  assert.notEqual(await act("dad", "myAddItems", ["now", pick]), "ok", "a parent added to a list as if it were their own")
  assert.equal(await dump(), was)
})
test("each permission allows its own actions and nothing else", async () => {
  await app.q("INSERT INTO items (id, term_id, child_id, material_id, qty, price, priced_at, declined_qty, created_at) VALUES ('i7', 'now', 'all', 'm05', 1, 100, 1, 0, 7)")
  // each one is asked to do everything; what works must be exactly this
  const tries = {
    addToSibling: ["addItems", ["now", ["keza"], pick]], addToAll: ["addItems", ["now", ["all"], pick]], editSibling: ["updateItem", ["i3", 1, 200]], editAll: ["updateItem", ["i7", 1, 100]],
    decline: ["setDeclines", [[{ id: "i3", no: 0 }]]], lock: ["setLocked", ["now", false]], price: ["updateMaterial", ["m60", { rw: "", en: "Sixty", category: "other", price: 5 }]], permission: ["setPermission", ["mum", "lock", true]],
    invite: ["inviteLink", ["mum"]], term: ["renameTerm", ["now", "Forged"]],
  }
  const works = { "": [], view: [], edit: [], "view,edit": ["addToSibling", "editSibling"], "view,shared": ["addToAll", "editAll"], "view,decline": ["decline"], "view,lock": ["lock"], "view,materials": ["price"] }
  for (const [stored, expected] of Object.entries(works)) {
    await app.q("UPDATE children SET permissions = ? WHERE id = 'dad'", [stored])
    const got = []
    for (const [name, [action, args]] of Object.entries(tries)) if ((await act("dad", action, args)) === "ok") got.push(name)
    assert.deepEqual(got, expected, `with “${stored}”`)
  }
  // both at once, but only one is allowed: the sibling's list must stay as it was
  await app.q("DELETE FROM items WHERE material_id = 'm11'")
  await app.q("UPDATE children SET permissions = 'view,shared' WHERE id = 'dad'")
  assert.equal(await act("dad", "addItems", ["now", ["all", "keza"], pick]), "ok")
  assert.deepEqual((await app.q("SELECT child_id FROM items WHERE material_id = 'm11'")).map((r) => r.child_id), ["all"])
  await app.q("DELETE FROM items WHERE id = 'i7' OR material_id = 'm11'")
  for (const p of ["admin", "__proto__", null, ["edit"]]) assert.notEqual(await act("boss", "setPermission", ["dad", p, true]), "ok", String(p))
  assert.notEqual(await act("boss", "setPermission", ["aline", "edit", true]), "ok", "a sibling was given a permission")
  await app.q("UPDATE children SET permissions = '' WHERE id = 'dad'")
  for (const p of ["/parent", "/parent/table", "/parent/child/aline", "/parent/declined", "/parent/materials"]) {
    const html = await (await get(p, "dad")).text()
    assert.ok(!/Aline|Eric|Keza/.test(html), `${p} shows the lists to a parent who may not see them`)
  }
  await app.q("UPDATE children SET permissions = 'edit,lock' WHERE id = 'aline'")
  assert.notEqual(await act("aline", "updateItem", ["i4", 1, 1]), "ok", "a sibling used a permission")
  await app.q("UPDATE children SET permissions = '' WHERE id = 'aline'")
  await app.q("UPDATE children SET permissions = 'view,decline,lock' WHERE id = 'dad'")
})
test("changed prices: who may, bad numbers, and what is remembered", async () => {
  const now = async () => { const r = (await app.q("SELECT price, price_was, price_by, declined_qty FROM items WHERE id = 'i3'"))[0]; return [r.price, r.price_was, r.price_by, r.declined_qty] }
  const set = (who, price) => act(who, "setDeclines", [[{ id: "i3", no: 0, price }]])
  assert.deepEqual(await now(), [200, null, null, 0])
  for (const who of ["mum", "aline", null]) assert.notEqual(await set(who, 100), "ok", `${who} declined a price`)
  for (const bad of [-1, 1.5, 1e12, "5", null, {}]) assert.notEqual(await set("dad", bad), "ok", String(bad))
  assert.deepEqual(await now(), [200, null, null, 0])
  assert.equal(await act("dad", "setLocked", ["now", true]), "ok")
  assert.equal(await set("dad", 150), "ok", "it should work while locked, like declining")
  assert.equal(await act("dad", "setLocked", ["now", false]), "ok")
  assert.deepEqual(await now(), [150, 200, "dad", 0])
  assert.equal(await set("boss", 120), "ok")
  assert.deepEqual(await now(), [120, 200, "boss", 0], "the first price is what counts")
  assert.equal(await act("aline", "myUpdateItem", ["i3", 1, 130]), "ok")
  assert.deepEqual(await now(), [130, 200, "aline", 0], "a sibling hid that the price was changed")
  assert.equal(await set("dad", 200), "ok")
  assert.deepEqual(await now(), [200, null, null, 0])
  assert.equal(await act("aline", "myUpdateItem", ["i3", 1, 210]), "ok")
  assert.deepEqual(await now(), [210, null, null, 0], "their own change was marked")
  assert.equal(await act("aline", "myUpdateItem", ["i3", 1, 0]), "ok")
  assert.equal(await act("mum", "updateItem", ["i3", 1, 200]), "ok")
  assert.deepEqual(await now(), [200, null, null, 0], "a missing price that was filled in was marked")
  assert.notEqual(await act("dad", "setDeclines", [[{ id: "i6", no: 0, price: 1 }]]), "ok", "changed a past term")
})
test("a sibling sees the All list but can't change it", async () => {
  await app.q("INSERT INTO items (id, term_id, child_id, material_id, qty, price, priced_at, declined_qty, created_at) VALUES ('i8', 'now', 'all', 'm05', 1, 4321, 1, 0, 8)")
  assert.match(await (await get("/me", "aline")).text(), /4,321/)
  assert.notEqual(await act("aline", "myUpdateItem", ["i8", 5, 5]), "ok")
  assert.notEqual(await act("aline", "myRemoveItem", ["i8"]), "ok")
  await app.q("DELETE FROM items WHERE id = 'i8'")
})
test("a parent who may only edit can't change what was declined", async () => {
  assert.notEqual(await act("mum", "updateItem", ["i5", 9, 9]), "ok")
  assert.notEqual(await act("mum", "removeItem", ["i5"]), "ok")
})
test("nothing changes in a past term, even for the organizer", async () => {
  assert.notEqual(await act("boss", "updateItem", ["i6", 9, 9]), "ok")
  assert.notEqual(await act("boss", "removeItem", ["i6"]), "ok")
  assert.notEqual(await act("dad", "setDeclines", [[{ id: "i6", no: 1 }]]), "ok")
})
test("while locked, declining works but nobody can edit", async () => {
  assert.equal(await act("dad", "setLocked", ["now", true]), "ok")
  const was = await dump()
  assert.notEqual(await act("boss", "updateItem", ["i3", 9, 9]), "ok")
  assert.notEqual(await act("mum", "addItems", ["now", ["aline"], pick]), "ok")
  assert.notEqual(await act("aline", "myAddItems", ["now", pick]), "ok")
  assert.notEqual(await act("aline", "myRemoveItem", ["i3"]), "ok")
  assert.equal(await dump(), was)
  assert.equal(await act("dad", "setDeclines", [[{ id: "i3", no: 1 }]]), "ok")
  assert.equal(await act("dad", "setDeclines", [[{ id: "i3", no: 0 }]]), "ok")
  assert.equal(await act("dad", "setLocked", ["now", false]), "ok")
})
test("bad numbers, wrong types and SQL in the input are refused", async () => {
  const was = await dump()
  for (const [qty, price] of [[-1, 5], [0, 5], [1.5, 5], [1, -5], [1e9, 5], [1, 1e12], ["1", "5"], [null, null], [{}, []]])
    assert.notEqual(await act("aline", "myUpdateItem", ["i3", qty, price]), "ok", `${qty} × ${price}`)
  assert.notEqual(await act("aline", "myUpdateItem", ["i3' OR '1'='1", 1, 1]), "ok")
  assert.notEqual(await act("aline", "myAddItems", ["now", null]), "ok")
  assert.notEqual(await act("aline", "myAddItems", ["now", [{ materialId: "x' --", qty: 1, price: 1 }]]), "ok")
  assert.notEqual(await act("boss", "addPerson", [{ name: "X", email: "x@example.com", role: "admin" }]), "ok")
  assert.equal(await dump(), was)
})
test("the last organizer can't be removed or lose the role", async () => {
  assert.notEqual(await act("boss", "removePerson", ["boss"]), "ok")
  assert.notEqual(await act("boss", "updatePerson", ["boss", { name: "B", email: "organizer@example.com", role: "parent" }]), "ok")
})
test("requests sent by another website are refused", async () => {
  const was = await dump()
  assert.notEqual(await act("boss", "removeMaterial", ["m11"], { origin: "https://evil.example" }), "ok")
  assert.equal(await dump(), was)
})
test("text people type can't run as code", async () => {
  assert.equal(await act("aline", "createMaterial", [{ rw: "", en: "<img src=x onerror=alert(1)>", category: "books", price: 1 }]), "ok")
  const html = await (await get("/organizer/materials", "boss")).text()
  assert.ok(!html.includes("<img src=x"), "it was put in the page as it was")
})

test("pages send away anyone who shouldn't be there", async () => {
  for (const p of ["/me", "/settings", "/organizer", "/organizer/people", "/parent", "/parent/table"]) assert.match((await get(p)).headers.get("location") ?? "", /\/join$/, p)
  for (const p of ["/organizer", "/organizer/people", "/organizer/terms", "/organizer/materials", "/parent", "/parent/child/eric"]) assert.match((await get(p, "aline")).headers.get("location") ?? "", /\/me$/, p)
  for (const [who, base] of ["dad", "mum"].map((w) => [w, "/parent"])) for (const p of ["people", "materials", "terms"]) {
    const r = await get(`${base}/${p}`, who), html = await r.text()
    assert.ok(r.status === 404 || !/AAABBB|Open term|New material/.test(html), `${who} saw ${p}`)
  }
})
test("nobody receives data they shouldn't have", async () => {
  const mine = await (await get("/me", "aline")).text()
  for (const secret of ["Eric", "CCCDDD", "EEEFFF", "@example.com", "Papa"]) assert.ok(!mine.includes(secret), `a sibling's page holds ${secret}`)
  for (const [who, p] of [["dad", "/parent"], ["mum", "/parent/table"], ["mum", "/parent/child/aline"]]) {
    const html = await (await get(p, who)).text()
    for (const secret of ["AAABBB", "CCCDDD", "aline@", "organizer@example.com", "scrypt$"]) assert.ok(!html.includes(secret), `${p} holds ${secret}`)
  }
  assert.ok(!(await (await get("/organizer/people", "boss")).text()).includes("scrypt$"))
})
test("sessions: made-up, expired and signed-out ones don't work", async () => {
  const to = async (token) => (await get("/me", null, `listkit-person=${token}`)).headers.get("location")
  assert.match(await to("made-up"), /join/)
  assert.match(await to(await app.session("keza", -1000)), /join/)
  const token = await app.session("keza")
  assert.equal(await to(token), null)
  assert.equal(await act("boss", "replaceCode", ["keza"]), "ok")
  assert.match(await to(token), /join/, "still signed in after the code was replaced")
  delete tokens.keza
})
test("invitation links: made-up, expired and used ones don't work", async () => {
  const works = async (t) => !(await (await get(`/invite/${t}`)).text()).includes("This link doesn’t work")
  assert.equal(await works("made-up"), false)
  assert.equal(await works(await app.invite("mum", -1000)), false)
  const first = await app.invite("mum"), second = await app.invite("mum")
  assert.equal(await works(first), false, "an older link still works")
  assert.equal(await works(second), true)
  await app.q("DELETE FROM invites")
})

/* ---------- Google ---------- */
async function google(start, who, { cookie = "", state, nonce } = {}) {
  const jar = new Map(cookie ? [cookie.split("=")] : [])
  const go = async (path) => {
    const r = await fetch(app.url + path, { redirect: "manual", headers: { cookie: [...jar].map((c) => c.join("=")).join("; ") } })
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(";")[0].split("="); if (v) jar.set(k, v); else jar.delete(k) }
    return r.headers.get("location") ?? ""
  }
  const u = new URL(await go(start), app.url)
  assert.equal(u.host, "accounts.google.com")
  const code = Buffer.from(JSON.stringify({ nonce: nonce ?? u.searchParams.get("nonce"), ...who })).toString("base64url")
  return go(`/api/auth/google/callback?state=${state ?? u.searchParams.get("state")}&code=${code}`)
}
test("Google sign-in refuses strangers and tampering", async () => {
  const boss = { sub: "g-boss", email: "organizer@example.com", name: "Boss" }
  assert.match(await google("/api/auth/google", { sub: "g-x", email: "stranger@example.com" }), /error=unknown/)
  for (const [bad, options] of [[{ ...boss, email_verified: false }], [{ ...boss, aud: "other" }], [{ ...boss, iss: "https://evil.example" }], [{ ...boss, exp: 1 }], [boss, { nonce: "bad" }], [boss, { state: "bad" }]])
    assert.match(await google("/api/auth/google", bad, options), /error=google/)
  assert.match(await google("/api/auth/google", boss), /\/organizer\?welcome/)
  assert.match(await google("/api/auth/google", { ...boss, sub: "g-evil" }), /error=unknown/, "another Google account with the same email got in")
  assert.match(await google("/api/auth/google?link=1", boss, { cookie: await cookieFor("aline") }), /error=taken/)
  const link = await app.invite("mum")
  assert.match(await google(`/api/auth/google?invite=${link}`, { sub: "g-n", email: "nope@example.com" }), /error=other-email/)
  assert.match(await google(`/api/auth/google?invite=${link}`, { sub: "g-mum", email: "mum@example.com" }), /\/parent\?welcome/)
  assert.doesNotMatch(await google(`/api/auth/google?invite=${link}`, { sub: "g-mum", email: "mum@example.com" }), /welcome/, "the link worked twice")
})

test("the browser is told to protect the page", async () => {
  for (const p of ["/", "/join", "/sw.js", "/invite/x"]) {
    const h = (await get(p)).headers
    assert.match(h.get("content-security-policy") ?? "", /frame-ancestors 'none'/, p)
    assert.equal(h.get("x-content-type-options"), "nosniff")
    assert.equal(h.get("x-powered-by"), null)
  }
  for (const p of ["/.env.local", "/data/family.local.json", "/data/materials.json", "/docs/changes.txt", "/scripts/schema.sql"]) assert.equal((await get(p)).status, 404, p)
})

/* ---------- guessing: last, because it fills up the limits ---------- */
async function form(name, fields, ip) {
  const body = new FormData()
  for (const [k, v] of Object.entries(fields)) body.set(`_1_${k}`, v)
  body.set("0", '[null,"$K1"]')
  const r = await fetch(`${app.url}/join`, { method: "POST", redirect: "manual", body, headers: { "next-action": idOf(name), origin: app.url, "x-forwarded-for": ip } })
  return { text: await r.text(), cookie: r.headers.get("set-cookie") ?? "" }
}
test("a code opens a session that scripts can't read", async () => {
  const r = await form("join", { code: "AAABBB" }, "10.0.0.1")
  assert.match(r.cookie, /listkit-person=.*HttpOnly.*SameSite=lax/i)
  assert.doesNotMatch((await form("join", { code: "ZZZZZZ" }, "10.0.0.1")).cookie, /listkit-person/)
})
test("guessing codes stops after 10 tries, and faking addresses only helps up to 300", async () => {
  await app.q("DELETE FROM join_attempts")
  for (let i = 0; i < 10; i++) await form("join", { code: "ZZZZZZ" }, "10.0.0.2")
  assert.match((await form("join", { code: "AAABBB" }, "10.0.0.2")).text, /Too many tries/)
  await app.q("UPDATE join_attempts SET tries = 300 WHERE ip = 'code:everyone'")
  assert.match((await form("join", { code: "AAABBB" }, "10.9.9.9")).text, /Too many tries/)
  await app.q("DELETE FROM join_attempts")
})
test("guessing a password stops after 10 tries from any address, and says the same for unknown emails", async () => {
  const wrong = /don’t match/
  assert.match((await form("signIn", { email: "nobody@example.com", password: "whatever1" }, "10.1.0.99")).text, wrong)
  for (let i = 0; i < 10; i++) assert.match((await form("signIn", { email: "dad@example.com", password: `guess-${i}xx` }, `10.1.0.${i}`)).text, wrong)
  assert.match((await form("signIn", { email: "dad@example.com", password: "guess-more" }, "10.1.0.50")).text, /Too many tries/)
})
