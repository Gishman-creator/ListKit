import { columnName, type Sheet } from "./export"

/**
 * Colours for the spreadsheets. The free SheetJS writes files without any styling, so it makes the file
 * and the parts that hold cells and styles are replaced here. They match the picture export and the app.
 */
const INK = "23252C", GREEN = "154229", PALE = "F0F4EF", TINT = "E4EFE5", LINE = "D9E0D9", MUTED = "5B635F", RED = "BF2F1C", YELLOW = "FFD84D", WHITE = "FFFFFF"
type Look = { bg: string; color: string; bold: boolean; align: "left" | "center" | "right"; border: boolean }
type Drawn = { value: string | number | null; formula?: string; look: number }

/** Every cell of a sheet with the number of its look, and the looks themselves, shared by all sheets of a file. */
function draw(sheets: Sheet[]) {
  const looks: Look[] = []
  const number = (l: Look) => {
    const at = looks.findIndex((o) => JSON.stringify(o) === JSON.stringify(l))
    return at < 0 ? looks.push(l) - 1 : at
  }
  const pages = sheets.map((s) => {
    const wide = s.rows[0].length, end = s.rows.length - 1
    const cells = s.rows.map((r, y) => r.map((c, x): Drawn => {
      const head = y === 0, foot = !!s.total && y === end, last = x === wide - 1, quiet = s.quiet.includes(x)
      const look: Look = {
        bg: head ? (s.red ? RED : INK) : foot ? (last ? GREEN : TINT) : s.changed?.has(`${x},${y}`) ? YELLOW : y % 2 ? WHITE : PALE,
        color: head || (foot && last) ? WHITE : foot ? GREEN : last && s.red ? RED : quiet ? MUTED : INK,
        bold: head || foot || last,
        align: quiet ? "center" : s.left.includes(x) ? "left" : "right",
        border: true,
      }
      return { ...(c && typeof c === "object" ? c : { value: c }), look: number(look) }
    }))
    const widths = s.rows[0].map((_, x) => Math.min(44, Math.max(5, ...cells.map((r) => (typeof r[x].value === "number" ? r[x].value.toLocaleString("en") : r[x].value ?? "").length)) + 3))
    if (s.note) cells.push([], [{ value: null, look: number({ bg: WHITE, color: MUTED, bold: false, align: "left", border: false }) }, { value: s.note, look: number({ bg: WHITE, color: MUTED, bold: false, align: "left", border: false }) }])
    return { name: s.name, cells, widths, wide, freeze: s.freeze }
  })
  return { looks, pages }
}
type Drawing = ReturnType<typeof draw>
type Page = Drawing["pages"][number]

const xml = (v: string) => v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const HEAD = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`

/* ---------- .xlsx ---------- */

function xlsxStyles(looks: Look[]) {
  const side = (n: string) => `<${n} style="thin"><color rgb="FF${LINE}"/></${n}>`
  // the first look, the first two fills and the first border are what Excel uses for untouched cells
  return `${HEAD}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
    + `<fonts count="${looks.length + 1}"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font>${looks.map((l) => `<font>${l.bold ? "<b/>" : ""}<sz val="11"/><color rgb="FF${l.color}"/><name val="Calibri"/><family val="2"/></font>`).join("")}</fonts>`
    + `<fills count="${looks.length + 2}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${looks.map((l) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${l.bg}"/><bgColor indexed="64"/></patternFill></fill>`).join("")}</fills>`
    + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${["left", "right", "top", "bottom"].map(side).join("")}<diagonal/></border></borders>`
    + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
    + `<cellXfs count="${looks.length + 1}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${looks.map((l, i) => `<xf numFmtId="3" fontId="${i + 1}" fillId="${l.border ? i + 2 : 0}" borderId="${l.border ? 1 : 0}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${l.align}" vertical="center"/></xf>`).join("")}</cellXfs>`
    + `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
}
function xlsxSheet(p: Page, first: boolean) {
  const cell = (c: Drawn, x: number, y: number) => {
    const at = `r="${columnName(x)}${y + 1}" s="${c.look + 1}"`
    if (c.value === null) return `<c ${at}/>`
    if (typeof c.value === "string") return `<c ${at} t="inlineStr"><is><t xml:space="preserve">${xml(c.value)}</t></is></c>`
    return `<c ${at}>${c.formula ? `<f>${xml(c.formula)}</f>` : ""}<v>${c.value}</v></c>`
  }
  const corner = `${columnName(p.freeze)}2`
  return `${HEAD}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`
    + `<dimension ref="A1:${columnName(p.wide - 1)}${p.cells.length}"/>`
    + `<sheetViews><sheetView showGridLines="0"${first ? ` tabSelected="1"` : ""} workbookViewId="0"><pane xSplit="${p.freeze}" ySplit="1" topLeftCell="${corner}" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="${corner}" sqref="${corner}"/></sheetView></sheetViews>`
    + `<sheetFormatPr defaultRowHeight="20" customHeight="1"/><cols>${p.widths.map((w, x) => `<col min="${x + 1}" max="${x + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`
    + `<sheetData>${p.cells.map((r, y) => `<row r="${y + 1}" ht="${y ? 20 : 26}" customHeight="1">${r.map((c, x) => cell(c, x, y)).join("")}</row>`).join("")}</sheetData>`
    + `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`
}

/* ---------- .ods ---------- */

function odsContent({ looks, pages }: Drawing) {
  const ns = ["office", "table", "text", "style"].map((n) => `xmlns:${n}="urn:oasis:names:tc:opendocument:xmlns:${n}:1.0"`).join(" ")
    + ` xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:number="urn:oasis:names:tc:opendocument:xmlns:datastyle:1.0" xmlns:of="urn:oasis:names:tc:opendocument:xmlns:of:1.2"`
  const align = { left: "start", center: "center", right: "end" }
  const formula = (f: string) => xml(`of:=${f.replace(/([A-Z]+\d+)(?::([A-Z]+\d+))?/g, (_, a: string, b?: string) => `[.${a}${b ? `:.${b}` : ""}]`)}`)
  const cell = (c: Drawn) => {
    const s = `table:style-name="c${c.look}"`
    if (c.value === null) return `<table:table-cell ${s}/>`
    if (typeof c.value === "string") return `<table:table-cell ${s} office:value-type="string"><text:p>${xml(c.value)}</text:p></table:table-cell>`
    return `<table:table-cell ${s}${c.formula ? ` table:formula="${formula(c.formula)}"` : ""} office:value-type="float" office:value="${c.value}"><text:p>${c.value.toLocaleString("en")}</text:p></table:table-cell>`
  }
  const row = (h: number, name: string) => `<style:style style:name="${name}" style:family="table-row"><style:table-row-properties style:row-height="${h}pt" style:use-optimal-row-height="false"/></style:style>`
  return `<?xml version="1.0" encoding="UTF-8"?>\n<office:document-content ${ns} office:version="1.2"><office:automatic-styles>`
    + `<number:number-style style:name="n"><number:number number:decimal-places="0" number:min-integer-digits="1" number:grouping="true"/></number:number-style>${row(26, "head")}${row(20, "row")}`
    + pages.map((p, n) => p.widths.map((w, x) => `<style:style style:name="w${n}-${x}" style:family="table-column"><style:table-column-properties style:column-width="${(w * 0.2).toFixed(2)}cm"/></style:style>`).join("")).join("")
    + looks.map((l, i) => `<style:style style:name="c${i}" style:family="table-cell" style:data-style-name="n"><style:table-cell-properties style:vertical-align="middle"${l.border ? ` fo:background-color="#${l.bg}" fo:border="0.5pt solid #${LINE}"` : ""} style:text-align-source="fix"/><style:paragraph-properties fo:text-align="${align[l.align]}"/><style:text-properties fo:color="#${l.color}"${l.bold ? ` fo:font-weight="bold"` : ""} fo:font-size="11pt"/></style:style>`).join("")
    + `</office:automatic-styles><office:body><office:spreadsheet>`
    + pages.map((p, n) => `<table:table table:name="${xml(p.name)}">${p.widths.map((_, x) => `<table:table-column table:style-name="w${n}-${x}"/>`).join("")}${p.cells.map((r, y) => `<table:table-row table:style-name="${y ? "row" : "head"}">${r.length ? r.map(cell).join("") : "<table:table-cell/>"}</table:table-row>`).join("")}</table:table>`).join("")
    + `</office:spreadsheet></office:body></office:document-content>`
}

/* ---------- .xls ---------- */

type Rec = { type: number; data: Uint8Array }
const bytes = (...parts: [size: 1 | 2 | 4, value: number][]) => parts.flatMap(([size, v]) => Array.from({ length: size }, (_, i) => Math.floor(v / 256 ** i) % 256))
const rec = (type: number, data: number[]): Rec => ({ type, data: Uint8Array.from(data) })

/** The formulas used here, `A2+C2`, `C2*D2` and `SUM(A2:A9)`, the way .xls stores them ([MS-XLS] 2.5.198). */
function xlsFormula(formula: string) {
  const at = (ref: string) => {
    const [, letters, row] = /^([A-Z]+)(\d+)$/.exec(ref)!
    return { row: Number(row) - 1, col: [...letters].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 + 0xc000 }
  }
  const sum = /^SUM\((\w+):(\w+)\)$/.exec(formula)
  if (sum) {
    const a = at(sum[1]), b = at(sum[2])
    return bytes([1, 0x25], [2, a.row], [2, b.row], [2, a.col], [2, b.col], [1, 0x42], [1, 1], [2, 4])
  }
  // each cell, then the sign that joins it to the ones before
  const sign = formula.includes("*") ? 0x05 : 0x03
  return formula.split(/[+*]/).flatMap((ref, i) => { const { row, col } = at(ref); return [...bytes([1, 0x44], [2, row], [2, col]), ...(i ? [sign] : [])] })
}

/** An .xls file is a row of records. Swaps in our fonts, colours and looks ([MS-XLS] 2.4), and points each cell to its look. */
function xlsBook(book: Uint8Array, { looks, pages }: Drawing) {
  const parts: Rec[][] = [] // the workbook itself, then one part for each sheet
  for (let at = 0; at + 4 <= book.length;) {
    const type = book[at] + book[at + 1] * 256, size = book[at + 2] + book[at + 3] * 256
    if (type === 0x809) parts.push([])
    parts.at(-1)?.push({ type, data: book.slice(at + 4, at + 4 + size) })
    at += 4 + size
  }
  const colors = [...new Set([LINE, ...looks.flatMap((l) => [l.bg, l.color])])], color = (c: string) => 8 + colors.indexOf(c)
  const palette = rec(0x92, [...bytes([2, 56]), ...Array.from({ length: 56 }, (_, i) => [0, 2, 4].map((n) => parseInt((colors[i] ?? "000000").slice(n, n + 2), 16)).concat(0)).flat()])
  const fonts = looks.map((l) => rec(0x31, [...bytes([2, 220], [2, 0], [2, color(l.color)], [2, l.bold ? 700 : 400], [2, 0], [1, 0], [1, 2], [1, 0], [1, 0], [1, 7], [1, 0]), ...new TextEncoder().encode("Calibri")]))
  const xfs = looks.map((l, i) => {
    const font = i + 1 < 4 ? i + 1 : i + 2, line = l.border ? color(LINE) : 0 // number 4 is never used for a font
    return rec(0xe0, bytes([2, font], [2, 3], [2, 1], [1, { left: 1, center: 2, right: 3 }[l.align] + 16], [1, 0], [1, 0], [1, 0xfc],
      [4, l.border ? 0x1111 + line * 2 ** 16 + line * 2 ** 23 : 0], [4, line + line * 2 ** 7 + (l.border ? 2 ** 26 : 0)], [2, (l.border ? color(l.bg) : 64) + 65 * 2 ** 7]))
  })
  const [main, ...sheets] = parts
  let seen = 0, painted = false
  const globals = main.flatMap((r) => {
    if (r.type === 0x31) return [r, ...fonts]
    if (r.type === 0xe0) return ++seen < 16 ? [r] : seen === 16 ? [r, ...xfs] : [] // 16 built-in looks come first
    if (r.type === 0x85 && !painted) { painted = true; return [palette, r] }
    return [r]
  })
  const CELLS = [0x06, 0x201, 0x203, 0x204, 0x205]
  sheets.forEach((s, n) => {
    const page = pages[n]
    for (const r of s) {
      if (CELLS.includes(r.type)) {
        const cell = page.cells[r.data[0] + r.data[1] * 256]?.[r.data[2] + r.data[3] * 256]
        r.data.set(bytes([2, cell ? 16 + cell.look : 15]), 4)
        if (cell?.formula) { // a number becomes a formula with that number as its last result
          const code = xlsFormula(cell.formula)
          r.type = 0x06
          r.data = Uint8Array.from([...r.data.slice(0, 14), ...bytes([2, 0], [4, 0], [2, code.length]), ...code])
        }
      }
      if (r.type === 0x23e) r.data.set(bytes([2, ((r.data[0] + r.data[1] * 256) & ~2) | 0x108]), 0) // no grid lines, frozen
    }
    const view = s.findIndex((r) => r.type === 0x23e)
    if (view >= 0) s.splice(view + 1, 0, rec(0x41, bytes([2, page.freeze], [2, 1], [2, 1], [2, page.freeze], [2, 0])))
  })
  const size = (part: Rec[]) => part.reduce((a, r) => a + 4 + r.data.length, 0)
  let start = size(globals), n = 0
  for (const r of globals) if (r.type === 0x85) { r.data.set(bytes([4, start]), 0); start += size(sheets[n++]) } // where each sheet begins
  const out = new Uint8Array(start)
  let at = 0
  for (const r of [globals, ...sheets].flat()) {
    out.set(bytes([2, r.type], [2, r.data.length]), at)
    out.set(r.data, at + 4)
    at += 4 + r.data.length
  }
  return out
}

export async function styledFile(sheets: Sheet[], format: "xlsx" | "xls" | "ods"): Promise<Uint8Array<ArrayBuffer>> {
  const X = await import("xlsx"), drawing = draw(sheets), book = X.utils.book_new()
  for (const p of drawing.pages) {
    const ws = X.utils.aoa_to_sheet(p.cells.map((r) => r.map((c) => c.value)), { sheetStubs: true })
    ws["!cols"] = p.widths.map((wch) => ({ wch }))
    X.utils.book_append_sheet(book, ws, p.name)
  }
  const plain = new Uint8Array(X.write(book, { bookType: format === "xls" ? "biff8" : format, type: "array" }))
  const file = X.CFB.read(plain, { type: "array" })
  const put = (path: string, data: string | Uint8Array) => X.CFB.utils.cfb_add(file, path, typeof data === "string" ? new TextEncoder().encode(data) : data)
  if (format === "xlsx") {
    put("/xl/styles.xml", xlsxStyles(drawing.looks))
    drawing.pages.forEach((p, i) => put(`/xl/worksheets/sheet${i + 1}.xml`, xlsxSheet(p, !i)))
  } else if (format === "ods") put("/content.xml", odsContent(drawing))
  else put("/Workbook", xlsBook(Uint8Array.from(X.CFB.find(file, "/Workbook").content), drawing))
  return Uint8Array.from(X.CFB.write(file, { type: "array", fileType: format === "xls" ? "cfb" : "zip", compression: true }))
}
