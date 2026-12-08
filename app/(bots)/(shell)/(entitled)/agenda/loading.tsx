export default function AgendaLoading() {
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="h-10 w-1/2 animate-pulse rounded-xl bg-neutral-10" aria-hidden />
      <div className="h-[480px] animate-pulse rounded-xl bg-neutral-10" aria-hidden />
    </div>
  )
}
