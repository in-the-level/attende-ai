"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

type Props = {
  value: number
  onChange: (value: number) => void
  min: number
  disabled?: boolean
  className?: string
  /** Shown while the typed text is not a whole number of at least `min`. */
  invalidMessage: string
  "aria-label"?: string
}

export const COMPACT_INPUT_CLASS =
  "min-h-[28px] rounded-[4px] border border-neutral-50 bg-white px-3 py-1 text-body-12 text-neutral-900 outline-none focus:border-neutral-900 disabled:cursor-not-allowed disabled:opacity-60"

/**
 * Whole-number field that only reports valid values: clearing it never sends 0 to the page. Invalid
 * text stays local, with a message, and reverts on blur.
 */
export function BookingIntegerInput({ value, onChange, min, disabled, className, invalidMessage, "aria-label": ariaLabel }: Props) {
  const [text, setText] = useState(String(value))

  // Outside changes (checkbox toggles) replace the typed text.
  useEffect(() => {
    setText((current) => (Number(current) === value ? current : String(value)))
  }, [value])

  const parsed = Number(text)
  const valid = text.trim() !== "" && Number.isInteger(parsed) && parsed >= min

  return (
    <div className="flex flex-col gap-1">
      <input
        type="number"
        inputMode="numeric"
        min={min}
        step={1}
        disabled={disabled}
        value={text}
        aria-label={ariaLabel}
        aria-invalid={!valid || undefined}
        onChange={(e) => {
          const next = e.target.value
          setText(next)
          const n = Number(next)
          if (next.trim() !== "" && Number.isInteger(n) && n >= min) onChange(n)
        }}
        onBlur={() => {
          if (!valid) setText(String(value))
        }}
        className={cn(COMPACT_INPUT_CLASS, className)}
      />
      {!valid && !disabled && <p className="text-body-11 text-error-dark">{invalidMessage}</p>}
    </div>
  )
}
