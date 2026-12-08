import type { ReactNode } from "react"

/**
 * Editor control sizes: inline fields (date, time, pickers) are 36px (h-9), full-width rows (title,
 * people) 40px (h-10), all with the same 1px neutral-50 border.
 */
export const FIELD_BUTTON_CLASS =
  "flex h-9 min-w-0 items-center gap-2 rounded-md border border-neutral-50 bg-white px-2.5 text-left text-body-13 text-neutral-800 hover:bg-neutral-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"

/** Full-width text field (title, guests, description). */
export const FIELD_INPUT_CLASS =
  "w-full rounded-md border border-neutral-50 bg-white px-3 text-body-13 text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-900"

/** Small section label above a field group. */
export function FieldLabel({ children, htmlFor, id }: { children: ReactNode; htmlFor?: string; id?: string }) {
  return htmlFor ? (
    <label id={id} htmlFor={htmlFor} className="text-body-12 font-semibold text-neutral-500">
      {children}
    </label>
  ) : (
    <span id={id} className="text-body-12 font-semibold text-neutral-500">
      {children}
    </span>
  )
}
