// Works out ListKit's version from docs/changes.txt:
//   MAJOR  a breaking change (feat!: or fix!:); MINOR and PATCH go back to 0
//   MINOR  every feat:; PATCH goes back to 0
//   PATCH  everything else (fix, docs, chore, refactor, style, test)
// The first time ListKit goes online is v1.0.0: write that line as "release: ...". Until then it is v0.x.
//
//   npm run version:next -- "feat: what people can now do"     adds the change, then updates the version
//   npm run version:next                                       only works it out again
import { appendFileSync, readFileSync, writeFileSync } from "node:fs"

const file = (name) => new URL(`../${name}`, import.meta.url)
const LINE = /^(\d{4}-\d{2}-\d{2}) ((feat|fix|docs|chore|refactor|style|test|release)(!?): \S.*)$/

const change = process.argv.slice(2).join(" ").trim()
if (change) {
  const now = new Date(), day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-")
  if (!LINE.test(`${day} ${change}`)) {
    console.error('Start with feat:, fix:, docs:, chore:, refactor:, style:, test: or release:, for example "fix: totals on phones".')
    process.exit(1)
  }
  appendFileSync(file("docs/changes.txt"), `${day} ${change}\n`)
}

let v = [0, 0, 0], date = ""
const rows = readFileSync(file("docs/changes.txt"), "utf8").split(/\r?\n/).filter(Boolean).map((line) => {
  const m = line.match(LINE)
  if (!m) throw new Error(`docs/changes.txt has a line that can't be read: ${line}`)
  const [, day, subject, type, breaking] = m
  const major = breaking || (type === "release" && v[0] === 0)
  v = major ? [v[0] + 1, 0, 0] : type === "feat" ? [v[0], v[1] + 1, 0] : [v[0], v[1], v[2] + 1]
  date = day
  return `| v${v.join(".")} | ${type === "release" ? "release" : breaking ? "breaking" : type === "feat" ? "feature" : "fix/other"} | ${day} | ${subject.replaceAll("|", "\\|")} |`
})
const version = v.join(".")
writeFileSync(file("src/lib/app-version.json"), JSON.stringify({ version, date }, null, 2) + "\n")
const pkg = JSON.parse(readFileSync(file("package.json"), "utf8")), lock = JSON.parse(readFileSync(file("package-lock.json"), "utf8"))
pkg.version = lock.version = lock.packages[""].version = version
writeFileSync(file("package.json"), JSON.stringify(pkg, null, 2) + "\n")
writeFileSync(file("package-lock.json"), JSON.stringify(lock, null, 2) + "\n")
writeFileSync(file("docs/VERSION-HISTORY.md"), `# Version history

Current version: **v${version}**. Made by \`npm run version:next\` from \`docs/changes.txt\`; don't edit it by hand. The rules are in \`scripts/version.mjs\`.

| Version | Kind | Date | Change |
|---|---|---|---|
${rows.reverse().join("\n")}
`)
console.log(`v${version}`)
