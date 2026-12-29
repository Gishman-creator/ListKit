import { money, type Item } from "@/lib/types"

/** Says that someone else changed the price, who, and what it was. */
export function PriceNote({ item }: { item: Item }) {
  return item.changed && (
    <p className="mt-1 w-fit rounded bg-highlight px-1.5 text-sm text-foreground">Price changed by {item.changed.by}, was <s>{money(item.changed.was)}</s></p>
  )
}
