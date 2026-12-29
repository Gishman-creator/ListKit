"use client"
import type { WorkBook } from "xlsx"

/** Files are made here, in the page, from data the server already allowed this person to see. */

export type SheetFormat = "xlsx" | "xls" | "ods" | "csv"
export type ImageFormat = "png" | "jpg"
type Cell = string | number | null | { value: number; formula: string }
export type Sheet = { name: string; rows: Cell[][] }
type Column = { label: string; number?: boolean }
export type Picture = {
  title: string
  subtitle: string
  total: string
  tables: { title?: string; columns: Column[]; rows: string[][]; foot?: string[] }[]
}

function save(blob: Blob, name: string) {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim()
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

/** 0 → A, 26 → AA */
export const columnName = (n: number): string => (n > 25 ? columnName(Math.floor(n / 26) - 1) : "") + String.fromCharCode(65 + (n % 26))

export async function exportSheets(sheets: Sheet[], file: string, format: SheetFormat) {
  const X = await import("xlsx")
  const book: WorkBook = X.utils.book_new()
  for (const { name, rows } of format === "csv" ? sheets.slice(0, 1) : sheets) {
    // In a CSV, text starting with one of these would run as a formula when opened.
    const plain = (c: Cell) => (typeof c === "object" ? (c?.value ?? null) : typeof c === "string" && format === "csv" && /^[=+\-@\t]/.test(c) ? `'${c}` : c)
    const ws = X.utils.aoa_to_sheet(rows.map((r) => r.map(plain)))
    rows.forEach((r, y) => r.forEach((c, x) => {
      const cell = ws[`${columnName(x)}${y + 1}`]
      if (!cell || typeof plain(c) !== "number") return
      if (format !== "csv") cell.z = "#,##0"
      if (c && typeof c === "object" && c.formula) cell.f = c.formula
    }))
    ws["!cols"] = (rows[0] ?? []).map((_, x) => ({ wch: Math.min(40, Math.max(5, ...rows.map((r) => String(plain(r[x] ?? null) ?? "").length)) + 3) }))
    X.utils.book_append_sheet(book, ws, name)
  }
  const type = { xlsx: "xlsx", xls: "biff8", ods: "ods", csv: "csv" } as const
  const data: ArrayBuffer | string = format === "csv" ? "\ufeff" + X.utils.sheet_to_csv(book.Sheets[book.SheetNames[0]]) : X.write(book, { bookType: type[format], type: "array", compression: true })
  const mime = {
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xls: "application/vnd.ms-excel",
    ods: "application/vnd.oasis.opendocument.spreadsheet", csv: "text/csv;charset=utf-8",
  }
  save(new Blob([data], { type: mime[format] }), `${file}.${format}`)
}

const INK = "#23252c", GREEN = "#154229", PALE = "#f0f4ef", TINT = "#e4efe5", LINE = "#d9e0d9", MUTED = "#5b635f"
const MARK = [[0, 0, 86, 0, 86, 318, 244, 318, 311, 401, 0, 401], [126, 104, 209, 170, 363, 0, 471.5, 0, 216, 282, 126, 209], [325, 221, 471, 401, 363, 401, 268, 284]]

/** Draws the picture. The preview shows exactly what will be saved. */
export async function drawImage(p: Picture): Promise<HTMLCanvasElement> {
  const family = getComputedStyle(document.body).fontFamily
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(font(w, 16))))
  const canvas = document.createElement("canvas")
  const c = canvas.getContext("2d")
  if (!c) throw new Error("no canvas")

  const PAD = 40, GAP = 14, ROW = 36, HEAD = 132
  const measure = (text: string, f: string) => { c.font = f; return c.measureText(text).width }
  const widths = p.tables.map((t) => t.columns.map((col, x) =>
    Math.ceil(Math.max(measure(col.label, font(700, 15)), measure(t.foot?.[x] ?? "", font(700, 15)), ...t.rows.map((r) => measure(r[x] ?? "", font(600, 15))))) + GAP * 2))
  const need = Math.max(...widths.map((w) => w.reduce((a, b) => a + b, 0)))
  const width = Math.ceil(Math.max(640, need + PAD * 2, measure(p.title, font(700, 34)) + measure(p.total, font(700, 34)) + PAD * 2 + 150))
  const height = HEAD + p.tables.reduce((h, t) => h + PAD * 0.8 + (t.title ? 40 : 0) + ROW * (t.rows.length + 1 + (t.foot ? 1 : 0)), 0) + PAD + 24
  const scale = Math.min(2, Math.sqrt(16_000_000 / (width * height))) // phones refuse bigger canvases
  canvas.width = Math.floor(width * scale)
  canvas.height = Math.floor(height * scale)
  c.scale(scale, scale)
  c.textBaseline = "middle"
  const box = (color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h) }
  const write = (text: string, x: number, y: number, f: string, color: string, right = false) => {
    c.font = f; c.fillStyle = color; c.textAlign = right ? "right" : "left"; c.fillText(text, x, y)
  }

  box("#ffffff", 0, 0, width, height)
  box(GREEN, 0, 0, width, HEAD)
  c.fillStyle = "#ffffff"
  for (const points of MARK) {
    c.beginPath()
    for (let i = 0; i < points.length; i += 2) c.lineTo(PAD + points[i] * 0.13, 40 + points[i + 1] * 0.13)
    c.fill()
  }
  write(p.title, PAD + 84, 54, font(700, 30), "#ffffff")
  write(p.subtitle, PAD + 84, 88, font(400, 16), "#ffffff")
  write(p.total, width - PAD, 54, font(700, 30), "#ffd84d", true)
  write("RWF to buy", width - PAD, 88, font(400, 16), "#ffffff", true)

  let y = HEAD
  p.tables.forEach((t, n) => {
    y += PAD * 0.8
    if (t.title) { write(t.title, PAD, y + 14, font(700, 21), INK); y += 40 }
    const inner = width - PAD * 2, spare = inner - widths[n].reduce((a, b) => a + b, 0)
    const w = widths[n].map((v, x) => v + (x === 0 ? spare * 0.4 : (spare * 0.6) / Math.max(1, widths[n].length - 1)))
    const line = (cells: string[], look: { f: string; color: string; bg?: string; last?: boolean }) => {
      if (look.bg) box(look.bg, PAD, y, inner, ROW)
      let x = PAD
      cells.forEach((text, i) => {
        const right = t.columns[i]?.number ?? false
        write(text, right ? x + w[i] - GAP : x + GAP, y + ROW / 2 + 1, look.last && i === cells.length - 1 ? font(700, 15) : look.f, look.color, right)
        x += w[i]
      })
      y += ROW
    }
    line(t.columns.map((v) => v.label), { f: font(700, 15), color: "#ffffff", bg: INK })
    t.rows.forEach((r, i) => { line(r, { f: font(400, 15), color: INK, bg: i % 2 ? PALE : "#ffffff", last: true }); box(LINE, PAD, y - 1, inner, 1) })
    if (t.foot) line(t.foot, { f: font(700, 15), color: GREEN, bg: TINT })
  })
  write("Made with ListKit", PAD, height - 26, font(400, 13), MUTED)

  return canvas
}

export async function saveImage(canvas: HTMLCanvasElement, file: string, format: ImageFormat) {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, format === "jpg" ? "image/jpeg" : "image/png", 0.93))
  if (!blob) throw new Error("no image")
  save(blob, `${file}.${format}`)
}
export const exportImage = async (p: Picture, file: string, format: ImageFormat) => saveImage(await drawImage(p), file, format)
