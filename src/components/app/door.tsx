import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { Logo, Mark } from "@/components/logo"
import { Button } from "@/components/ui/button"

/** The page around signing in and joining. */
export function Door({ title, text, error, children }: { title: string; text: string; error?: string; children?: React.ReactNode }) {
  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-primary lg:block" aria-hidden>
        <Mark tone="light" className="absolute top-1/2 left-1/2 h-[46vh] -translate-x-1/2 -translate-y-1/2" />
      </section>
      <section className="flex flex-col p-6 sm:p-10">
        <div className="flex items-center justify-between gap-3">
          <Link href="/"><Logo /></Link>
          <Button variant="outline" nativeButton={false} render={<Link href="/" />}><ArrowLeft aria-hidden /> Back</Button>
        </div>
        <div className="mx-auto my-auto w-full max-w-md py-12">
          <h1 className="text-4xl wide">{title}</h1>
          <p className="mt-3 mb-8 text-lg text-muted-foreground">{text}</p>
          {error && <p role="alert" className="mb-6 rounded-lg bg-highlight px-4 py-3 font-semibold">{error}</p>}
          {children}
        </div>
      </section>
    </main>
  )
}
