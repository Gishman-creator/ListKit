import { ArrowRight } from "lucide-react"
import Link from "next/link"
import { InstallApp, InstallBar } from "@/components/app/install"
import { GHOST } from "@/components/app/total-panel"
import { Demo } from "@/components/landing/demo"
import { Logo, Mark, Version } from "@/components/logo"
import { Button } from "@/components/ui/button"

const JOBS = [
  { who: "The organizer", does: "Opens a term, invites each person and sets their role.", look: "bg-foreground text-white" },
  { who: "Each sibling", does: "Signs in with a code or an email, then adds what they need with prices.", look: "bg-highlight text-foreground" },
  { who: "A parent", does: "Looks through every list and declines what won’t be bought.", look: "bg-primary text-white" },
]
const WORDS = [["Inkweto", "Shoes"], ["Agasokozo", "Comb"], ["Isabune yo koga", "Bath soap"], ["Umukasi", "Scissors"], ["Amashuka", "Bedsheets"], ["Umukandara", "Belt"]]
const PRICES = [
  { name: "Aline", price: "650", note: "typed it first" },
  { name: "Eric", price: "650", note: "kept Aline’s price" },
  { name: "Keza", price: "600", note: "found it cheaper" },
]

export default function Landing() {
  return (
    <>
      <InstallBar />
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <Link href="/"><Logo className="text-2xl [&_svg]:h-9" /></Link>
        <Button nativeButton={false} render={<Link href="/join" />}>Sign in</Button>
      </header>
      <main>
        <section className="relative overflow-hidden bg-primary text-white">
          <Mark tone="light" className="absolute top-8 left-[49%] h-[125%] opacity-[0.08]" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-20">
            <div>
              <h1 className="text-[clamp(2.6rem,6.4vw,5.25rem)] leading-[0.98] wide">One school list for the whole family</h1>
              <p className="mt-6 max-w-lg text-lg text-white/90 sm:text-xl">Every child adds what they need for the term. A parent declines what can wait. The total keeps up by itself.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button size="lg" className="bg-highlight text-foreground hover:bg-highlight/85" nativeButton={false} render={<Link href="/join" />}>Sign in <ArrowRight aria-hidden /></Button>
                <Button size="lg" variant="outline" className="border-white/50 bg-transparent text-white hover:bg-white/15 hover:text-white" nativeButton={false} render={<Link href="/join?with=code" />}>Enter my code</Button>
              </div>
            </div>
            <Demo />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-8 lg:py-24">
          <h2 className="max-w-2xl text-3xl leading-tight wide sm:text-5xl">Everyone does their own part</h2>
          <div className="mt-10 grid gap-3 md:grid-cols-3">
            {JOBS.map((j) => (
              <div key={j.who} className={`notch min-h-44 p-6 pb-10 ${j.look}`}>
                <h3 className="text-2xl wide">{j.who}</h3>
                <p className="mt-3 text-lg">{j.does}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-secondary">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:gap-20 lg:py-24">
            <div>
              <h2 className="text-3xl leading-tight wide sm:text-5xl">In Kinyarwanda or in English</h2>
              <p className="mt-4 max-w-md text-lg">Choose the language for the materials. Searching works in both, whichever one is showing.</p>
            </div>
            <ul className="border-t-2 border-foreground">
              {WORDS.map(([rw, en]) => (
                <li key={en} className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-foreground/25 py-3">
                  <span className="text-xl wide sm:text-3xl" lang="rw">{rw}</span>
                  <span className="text-lg sm:text-xl">{en}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-8 lg:grid-cols-2 lg:gap-20 lg:py-24">
          <ol className="grid gap-3 lg:order-none" aria-label="Example: one notebook, three siblings">
            {PRICES.map((p, i) => (
              <li key={p.name} className={`notch flex items-center gap-4 p-5 pr-9 ${i === 2 ? "bg-highlight" : "bg-muted"}`} style={{ marginLeft: `${i * 6}%` }}>
                <span className="flex-1"><b className="block text-lg">{p.name}</b>{p.note}</span>
                <span className="text-3xl wide">{p.price}</span>
              </li>
            ))}
          </ol>
          <div>
            <h2 className="text-3xl leading-tight wide sm:text-5xl">The price is already there</h2>
            <p className="mt-4 max-w-md text-lg">When one sibling has priced a notebook, the next one gets that price filled in. They can keep it or type their own.</p>
          </div>
        </section>
      </main>
      <footer className="bg-foreground text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-10 sm:px-8">
          <p className="flex items-baseline gap-3"><Logo tone="light" className="text-2xl [&_svg]:h-9" /><Version className="text-white/80" /></p>
          <div className="flex flex-wrap gap-3">
            <InstallApp quiet className={GHOST} />
            <Button size="lg" className="bg-highlight text-foreground hover:bg-highlight/85" nativeButton={false} render={<Link href="/join" />}>Sign in</Button>
          </div>
        </div>
      </footer>
    </>
  )
}
