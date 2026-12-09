"use client"

import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"
import { DropdownContent, DropdownItem, DropdownPortal } from "components/ui/dropdown-menu"

/** Standard menu surface (portalled, white, bordered). Own copy so this app does not depend on the automations module. */
const CONTENT_CLASS =
  "z-[400] min-w-[220px] rounded-card border border-border bg-surface p-1.5 shadow-[var(--bots-shadow-lift)]"
const ITEM_CLASS =
  "flex cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-label text-foreground outline-none transition-colors focus:bg-muted data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"

export function MenuContent({ className, ...props }: ComponentProps<typeof DropdownContent>) {
  return (
    <DropdownPortal>
      <DropdownContent sideOffset={8} className={cn(CONTENT_CLASS, className)} {...props} />
    </DropdownPortal>
  )
}

export function MenuItem({ className, danger, ...props }: ComponentProps<typeof DropdownItem> & { danger?: boolean }) {
  return <DropdownItem className={cn(ITEM_CLASS, danger && "text-destructive focus:bg-error-clean", className)} {...props} />
}
