"use client"

import { ArrowUp2 } from "iconsax-react"
import { type ReactNode, useId, useState } from "react"
import { cn } from "@/lib/utils"

type Props = {
  icon: ReactNode
  title: string
  hint?: string
  defaultOpen?: boolean
  children: ReactNode
}

/** A section of the booking page editor: icon, title and hint as a toggle, its fields indented below. */
export function BookingCollapsibleSection({ icon, title, hint, defaultOpen = true, children }: Props) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const id = useId()

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={() => setIsOpen((prev) => !prev)} aria-expanded={isOpen} aria-controls={id} className="flex w-full items-center gap-4">
        <span className="shrink-0 text-neutral-500" aria-hidden>
          {icon}
        </span>
        <div className="flex-1 text-left">
          <p className="text-body-14 font-semibold text-neutral-800">{title}</p>
          {hint && <p className="text-body-12 text-neutral-500">{hint}</p>}
        </div>
        <ArrowUp2 size={16} aria-hidden className={cn("shrink-0 text-neutral-500 transition-transform", !isOpen && "rotate-180")} />
      </button>
      {isOpen && (
        <div id={id} className="flex flex-col gap-5 pl-9">
          {children}
        </div>
      )}
    </div>
  )
}
