export default function Loading() {
  return (
    <div className="grid animate-pulse gap-7 motion-reduce:animate-none" role="status" aria-label="Loading">
      <div className="notch h-44 bg-muted" />
      <div className="h-12 w-1/2 rounded-lg bg-muted" />
      <div className="h-64 rounded-lg bg-muted" />
    </div>
  )
}
