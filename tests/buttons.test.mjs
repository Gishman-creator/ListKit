// Presses every kind of button on every page, on a computer and on a phone, and checks that ListKit can be installed.
import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { openAs, openBrowser, startApp } from "./helpers.mjs"

let app, browser
before(async () => { [app, browser] = await Promise.all([startApp(3203), openBrowser()]) })
after(async () => { await browser?.close(); await app?.stop() })
const sees = (page, text) => page.getByText(text).first().waitFor()

const PAGES = {
  boss: ["/organizer", "/organizer/child/aline", "/organizer/declined", "/organizer/table", "/organizer/materials", "/organizer/people", "/organizer/terms", "/settings"],
  dad: ["/parent", "/parent/child/aline", "/parent/declined", "/parent/table"], mum: ["/parent", "/parent/child/aline", "/parent/declined", "/parent/table"], aline: ["/me", "/settings"],
}
const PARTS = 'button, a[href], [role="tab"], [role="combobox"], [role="checkbox"]'
const OVER = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'
const clean = async (page) => { assert.deepEqual(page.problems, []); await page.context().close() }
const read = (e) => (e.getAttribute("aria-label") || e.textContent || "").trim()
const settle = (page) => page.waitForTimeout(150)
/** Presses one of each kind of control, and looks for errors. The page is opened again whenever a press changed it. */
async function pressAll(who, options) {
  const seen = new Set()
  let pressed = 0
  for (const path of who ? PAGES[who] : ["/", "/join"]) {
    const page = await openAs(app, browser, who, options)
    // Google's own page is not ours to test
    await page.route(/accounts\.google\.com|\/api\/auth\/google/, (r) => r.fulfill({ body: "Google" }))
    const open = async () => { await page.goto(path); await settle(page) }
    await open()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${path} is wider than the screen`)
    const all = await page.locator(PARTS).evaluateAll((list) => list.map((e, i) => ({ i, on: !!e.offsetParent && !e.disabled && getComputedStyle(e).visibility !== "hidden", label: (e.getAttribute("aria-label") || e.textContent || "").trim() })))
    for (const { i, on, label } of all) {
      const kind = `${path}|${label.replace(/^(Edit|Remove|Rename|Delete|Copy|Select|Change the price of|New code for|Invitation link for|New sign-in link for)\b.*/, "$1")}`
      if (!on || seen.has(kind) || label === "Leave" || label.startsWith("Not ")) continue
      seen.add(kind)
      const target = page.locator(PARTS).nth(i)
      const same = async () => new URL(page.url()).pathname === path && (await target.count()) && (await target.isVisible()) && (await target.evaluate(read)) === label && !(await page.locator(OVER).count())
      if (!(await same())) await open()
      if (!(await same())) continue // pressing something else took it away for good
      const at = page.problems.length
      await target.click({ timeout: 4000 }).catch((e) => page.problems.push(`can't be pressed: ${String(e.message).split("\n")[0]}`))
      await page.waitForTimeout(150)
      if (await page.getByText(/Something went wrong|Application error|This page couldn/).count()) page.problems.push("the error page showed")
      page.problems.splice(at, Infinity, ...page.problems.slice(at).map((p) => `${who} ${path} “${label}”: ${p}`))
      if (await page.locator(OVER).count()) { await page.keyboard.press("Escape"); await page.waitForTimeout(200) }
      pressed++
    }
    await clean(page)
  }
  console.log(`# ${who ?? "nobody"}, ${options ? "phone" : "computer"}: ${pressed} controls pressed`)
}
const PHONE = { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }
const jobs = [["boss"], ["boss", PHONE], ["dad"], ["dad", PHONE], ["mum"], ["mum", PHONE], ["aline"], ["aline", PHONE], [null], [null, PHONE]]
test("every button on every page works", { concurrency: 2 }, async (t) => {
  // two at a time, so an ordinary computer keeps up
  const worker = async () => { for (let job; (job = jobs.shift()); ) await t.test(`${job[0] ?? "signed out"}, ${job[1] ? "phone" : "computer"}`, () => pressAll(...job)) }
  await Promise.all([worker(), worker()])
})

/* ---------- installing ---------- */
const ANDROID = { viewport: { width: 390, height: 844 }, userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36" }
const IPHONE = { ...ANDROID, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1" }
test("it can be installed, and says so when there is no connection", async () => {
  const page = await openAs(app, browser)
  await page.goto("/")
  await page.evaluate(() => navigator.serviceWorker.ready)
  const cdp = await page.context().newCDPSession(page), { errors } = await cdp.send("Page.getAppManifest")
  assert.deepEqual(errors, [])
  // a private window can't install anything; every other requirement has to be met
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors")
  assert.deepEqual(installabilityErrors.map((e) => e.errorId).filter((e) => e !== "in-incognito"), [])
  for (const icon of ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png", "/apple-icon.png"]) assert.equal((await page.request.get(icon)).status(), 200, icon)
  await page.reload()
  await page.context().setOffline(true)
  await page.goto("/join").catch(() => {})
  await sees(page, "No connection")
  await page.context().close()
})
test("phones are offered to install it, on the landing page and once signed in", async () => {
  const offer = () => { const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = async () => { window.asked = true; return { outcome: "accepted" } }; dispatchEvent(e) }
  for (const [who, path] of [[null, "/"], ["aline", "/me"], ["boss", "/organizer"]]) {
    const phone = await openAs(app, browser, who, ANDROID), bar = phone.getByRole("complementary", { name: "Install ListKit" })
    await phone.goto(path)
    await phone.waitForTimeout(600)
    await phone.evaluate(offer)
    await bar.getByRole("button", { name: "Install" }).click()
    assert.equal(await phone.evaluate(() => window.asked), true)
    await bar.waitFor({ state: "detached" })
    await phone.evaluate(offer)
    await bar.getByRole("button", { name: "Not now" }).click()
    await bar.waitFor({ state: "detached" })
    await phone.reload()
    await phone.waitForTimeout(600)
    await phone.evaluate(offer)
    assert.equal(await bar.count(), 0, "it came back after Not now")
    await clean(phone)
    const iphone = await openAs(app, browser, who, IPHONE)
    await iphone.goto(path)
    await sees(iphone, "Tap your browser’s Share button")
    await clean(iphone)
  }
  const computer = await openAs(app, browser)
  await computer.goto("/")
  await computer.waitForTimeout(600)
  await computer.evaluate(offer)
  assert.equal(await computer.getByRole("complementary", { name: "Install ListKit" }).count(), 0)
  await clean(computer)
})
