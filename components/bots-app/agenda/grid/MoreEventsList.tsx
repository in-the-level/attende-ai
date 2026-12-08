"use client"

import { useEffect } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"

export type MoreEventsItem = { id: string; title: string; color: string; onSelect: () => void }

/** "+N more" list for one day: floating card at the click on desktop, bottom sheet on phones. */
export function MoreEventsList({
  open,
  isMobile,
  title,
  position,
  items,
  onClose,
}: {
  open: boolean
  isMobile: boolean
  title: string
  position: { x: number; y: number } | null
  items: MoreEventsItem[]
  onClose: () => void
}) {
  // Desktop card: Escape closes it wherever focus is (the card itself is not focused on open).
  useEffect(() => {
    if (isMobile || !open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [isMobile, open, onClose])

  const list = (
    <div className="flex flex-col gap-0.5 overflow-y-auto">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => {
            onClose()
            item.onSelect()
          }}
          className="flex min-h-9 items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-neutral-10"
        >
          <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
          <span className="truncate text-body-12 text-neutral-700">{item.title}</span>
        </button>
      ))}
    </div>
  )

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
        <SheetContent
          side="bottom"
          className="max-h-[80vh] rounded-t-xl bg-white px-0 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        >
          <SheetHeader className="px-4 text-left">
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
          <div className="px-4">{list}</div>
        </SheetContent>
      </Sheet>
    )
  }

  if (!open || !position) return null
  // Keep the card on screen near the right/bottom edges.
  const left = Math.min(position.x, window.innerWidth - 300)
  const top = Math.min(position.y, window.innerHeight - 340)
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-label={title}
        className="fixed z-50 flex max-h-80 w-72 flex-col gap-1 overflow-hidden rounded-lg border border-neutral-50 bg-white p-2 shadow-[0px_16px_40px_-8px_rgba(29,29,38,0.16)]"
        style={{ top, left }}
      >
        <div className="px-2 pb-1 text-body-12 font-semibold text-neutral-900">{title}</div>
        {list}
      </div>
    </>
  )
}
