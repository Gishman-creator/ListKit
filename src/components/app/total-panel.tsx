import { Mark } from "@/components/logo"
import { declinedOf, kept, money, plural, totalOf, type Item } from "@/lib/types"

/** An outlined button on the green panel. */
export const GHOST = "h-13 border-white/50 bg-transparent px-5 text-base text-white hover:bg-white/15 hover:text-white aria-expanded:bg-white/15 aria-expanded:text-white"

/** The number everyone is here for. Only what isn't declined counts. */
export function TotalPanel({ label, items, children }: { label: string; items: Item[]; children?: React.ReactNode }) {
  const buy = kept(items), no = declinedOf(items)
  return (
    <section className="notch relative overflow-hidden bg-primary p-5 pb-7 text-primary-foreground sm:p-7 sm:pb-9">
      <Mark tone="light" className="absolute -right-10 -bottom-16 h-64 opacity-[0.07]" />
      <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <p className="text-white/80">{label}</p>
          <p className="mt-1 text-[clamp(2.25rem,9vw,4.25rem)] leading-none wide">
            {money(totalOf(buy))} <span className="text-base font-semibold tracking-normal text-white/80">RWF</span>
          </p>
          <p className="mt-3 text-white/90">
            {plural(buy.length, "material")} to buy
            {no.length > 0 && <span className="text-highlight">, {no.length} declined ({money(totalOf(no))} RWF not counted)</span>}
          </p>
        </div>
        {children && <div className="flex flex-wrap gap-2 pr-6">{children}</div>}
      </div>
    </section>
  )
}
