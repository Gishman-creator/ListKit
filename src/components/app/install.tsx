"use client"
import { Download, X } from "lucide-react"
import { useEffect, useSyncExternalStore } from "react"
import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"

type InstallEvent = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> }
let offer: InstallEvent | null = null
const listeners = new Set<() => void>()
const tell = (e: InstallEvent | null) => {
  offer = e
  listeners.forEach((l) => l())
}
const install = () => {
  const e = offer
  tell(null) // an offer can be used once
  void e?.prompt()
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

/** In the root layout: browsers make their offer once, soon after the first page loads, wherever that is. */
export function InstallReady() {
  useEffect(() => {
    const keep = (e: Event) => {
      e.preventDefault()
      tell(e as InstallEvent)
    }
    const gone = () => tell(null)
    addEventListener("beforeinstallprompt", keep)
    addEventListener("appinstalled", gone)
    navigator.serviceWorker?.register("/sw.js", { updateViaCache: "none" }).catch(() => {}) // the app works without it
    return () => {
      removeEventListener("beforeinstallprompt", keep)
      removeEventListener("appinstalled", gone)
    }
  }, [])
  return null
}

type State = "ready" | "installed" | "apple" | "menu"
const state = (): State =>
  matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone ? "installed"
    : offer ? "ready"
    : /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "apple" : "menu"

const HOW: Record<State, string> = {
  ready: "",
  installed: "ListKit is installed on this device.",
  apple: "Tap your browser’s Share button, then Add to Home Screen.",
  menu: "Open your browser’s menu and choose Install app or Add to Home screen. If neither is there, open ListKit in Chrome or Edge.",
}

/** A button where the browser allows one, otherwise how to do it by hand. `quiet` shows only the button. */
export function InstallApp({ quiet, className }: { quiet?: boolean; className?: string }) {
  const now = useSyncExternalStore(subscribe, state, () => null)
  if (!now || (quiet && now !== "ready")) return null
  if (now !== "ready") return <p>{HOW[now]}</p>
  return (
    <Button variant="outline" size={quiet ? "lg" : "default"} className={className} onClick={install}><Download aria-hidden /> Install app</Button>
  )
}

const LATER = "listkit-install-later"
const MONTH = 30 * 24 * 60 * 60 * 1000
const bar = (): "ready" | "apple" | null => {
  const now = state(), ua = navigator.userAgent
  const phone = /Android|Mobi/.test(ua) || now === "apple"
  // pages opened inside another app, such as Instagram, can't be installed from there
  if (!phone || (now !== "ready" && now !== "apple") || /FBAN|FBAV|Instagram|Line\//.test(ua)) return null
  try {
    if (Date.now() - Number(localStorage.getItem(LATER) ?? 0) < MONTH) return null
  } catch {}
  return now
}

/** On phones: offers to install ListKit, only where that works and it isn't installed yet. Closing it hides it for a month. */
export function InstallBar() {
  const now = useSyncExternalStore(subscribe, bar, () => null)
  if (!now) return null
  return (
    <aside aria-label="Install ListKit" className="flex items-center gap-3 bg-highlight py-2 pr-2 pl-4 text-foreground">
      <p className="min-w-0 flex-1 leading-snug"><b>Install ListKit</b> <span className="block text-sm">{now === "ready" ? "Open it from your home screen, like any other app." : HOW.apple}</span></p>
      {now === "ready" && <Button onClick={install}>Install</Button>}
      <IconButton label="Not now" onClick={() => {
        try {
          localStorage.setItem(LATER, String(Date.now()))
        } catch {}
        listeners.forEach((l) => l())
      }}><X /></IconButton>
    </aside>
  )
}
