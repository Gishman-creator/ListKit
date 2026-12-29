"use client"
import { Copy, Download, FileSpreadsheet, Image as ImageIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { drawImage, exportImage, exportSheets, saveImage, type ImageFormat, type Picture, type Sheet, type SheetFormat } from "@/lib/export"
import { declinedOf, kept, money, nameOf, totalOf, type Item, type Lang, type Material, type Part } from "@/lib/types"

const SHEETS: [SheetFormat, string][] = [["xlsx", "Excel"], ["xls", "Older Excel"], ["ods", "OpenDocument"], ["csv", "CSV"]]
const IMAGES: [ImageFormat, string][] = [["png", "PNG image"], ["jpg", "JPEG image"]]

type Props = { file: string; picture: () => Picture; sheets?: () => Sheet[]; copy?: () => void; className?: string }
export function ExportMenu({ file, picture, sheets, copy, className }: Props) {
  const [busy, setBusy] = useState(false)
  const go = async (make: () => Promise<void>, ext: string) => {
    setBusy(true)
    try {
      await make()
      toast.success(`${file}.${ext} downloaded`)
    } catch {
      toast.error("The file couldn’t be made. Try another format.")
    } finally {
      setBusy(false)
    }
  }
  const item = "gap-3 py-2.5 text-base"
  return (
    <DropdownMenu>
      <DropdownMenuTrigger disabled={busy} render={<Button variant="outline" className={className} />}><Download aria-hidden /> {busy ? "Making the file" : "Export"}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {sheets && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-sm">Spreadsheet</DropdownMenuLabel>
              {SHEETS.map(([f, label]) => (
                <DropdownMenuItem key={f} className={item} onClick={() => void go(() => exportSheets(sheets(), file, f), f)}><FileSpreadsheet aria-hidden /> {label} <span className="ml-auto text-muted-foreground">.{f}</span></DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-sm">Image</DropdownMenuLabel>
          {IMAGES.map(([f, label]) => (
            <DropdownMenuItem key={f} className={item} onClick={() => void go(() => exportImage(picture(), file, f), f)}><ImageIcon aria-hidden /> {label} <span className="ml-auto text-muted-foreground">.{f}</span></DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        {copy && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className={item} onClick={copy}><Copy aria-hidden /> Copy to paste in a sheet</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** One person's list as an image: what will be bought, then what was declined. */
export function ListExport({ name, term, lang, items, materials, className }: { name: string; term: string; lang: Lang; items: Item[]; materials: Material[]; className?: string }) {
  const picture = (): Picture => {
    const label = new Map(materials.map((m) => [m.id, nameOf(m, lang)]))
    const buy = kept(items), no = declinedOf(items)
    const table = (parts: Part[], title?: string) => ({
      title,
      columns: [{ label: "Material" }, { label: "How many", number: true }, { label: "Price for one", number: true }, { label: "Amount", number: true }],
      rows: parts.map((i) => [label.get(i.materialId) ?? "", String(i.count), money(i.price), money(i.count * i.price)]),
      foot: ["Total", "", "", money(totalOf(parts))],
    })
    return { title: name, subtitle: term, total: money(totalOf(buy)), tables: [table(buy), ...(no.length ? [table(no, "Declined")] : [])] }
  }
  return items.length ? <ImagePreview file={`${name}, ${term}`} title={name} picture={picture} className={className} /> : null
}

/** Shows the image first, then saves the very same one. */
function ImagePreview({ file, title, picture, className }: { file: string; title: string; picture: () => Picture; className?: string }) {
  const [open, setOpen] = useState(false)
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const show = async () => {
    setCanvas(null)
    setOpen(true)
    try {
      setCanvas(await drawImage(picture()))
    } catch {
      setOpen(false)
      toast.error("The image couldn’t be made. Try again.")
    }
  }
  const save = (format: ImageFormat) => canvas && saveImage(canvas, file, format)
    .then(() => { setOpen(false); toast.success(`${file}.${format} downloaded`) }, () => toast.error("The image couldn’t be saved. Try the other format."))
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" className={className} onClick={show}><Download aria-hidden /> Export</Button>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Export {title}’s list</DialogTitle>
          <DialogDescription>This is how the image will look.</DialogDescription>
        </DialogHeader>
        <DialogBody className="bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element -- made in the browser, nothing to optimize */}
          {canvas ? <img src={canvas.toDataURL()} alt={`Preview of ${title}’s list`} className="mx-auto w-full max-w-lg border bg-white" /> : <p className="py-24 text-center text-muted-foreground">Making the preview</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" disabled={!canvas} onClick={() => save("jpg")}><ImageIcon aria-hidden /> Save as JPEG</Button>
          <Button disabled={!canvas} onClick={() => save("png")}><ImageIcon aria-hidden /> Save as PNG</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
