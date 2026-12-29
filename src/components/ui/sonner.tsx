"use client"

import { CircleCheck, Info, Loader2, OctagonX, TriangleAlert } from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

/** Ink, a yellow accent and the logo's cut corner. It sits just under the top bar. */
const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="light"
    offset={{ top: 76 }}
    mobileOffset={{ top: 76, left: 16, right: 16 }}
    style={{ "--width": "24rem" } as React.CSSProperties}
    icons={{
      success: <CircleCheck className="size-5" />,
      info: <Info className="size-5" />,
      warning: <TriangleAlert className="size-5" />,
      error: <OctagonX className="size-5" />,
      loading: <Loader2 className="size-5 animate-spin" />,
    }}
    toastOptions={{
      unstyled: true,
      classNames: {
        toast: "notch-sm flex min-h-14 w-full items-center gap-3 bg-foreground py-3 pr-7 pl-4 font-sans text-base text-background sm:w-96",
        icon: "shrink-0 text-highlight",
        content: "min-w-0 flex-1",
        title: "leading-snug font-semibold",
        description: "text-sm text-background/80",
        actionButton: "h-9 shrink-0 cursor-pointer rounded-md bg-highlight px-3 text-sm font-bold text-foreground outline-none hover:bg-highlight/85 focus-visible:ring-3 focus-visible:ring-white",
        error: "bg-destructive! [&_[data-icon]]:text-white!",
      },
    }}
    {...props}
  />
)

export { Toaster }
