import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"

export function Nothing({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <Empty className="border-2 border-dashed py-12">
      <EmptyHeader>
        <EmptyTitle className="text-xl wide">{title}</EmptyTitle>
        <EmptyDescription className="text-base">{text}</EmptyDescription>
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  )
}
