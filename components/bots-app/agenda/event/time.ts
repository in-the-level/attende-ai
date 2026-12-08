import type { Language } from "lib/i18n/translations/profile"

/** "00:00", "00:15", … "23:45": the time selects' grid. */
export const QUARTER_HOURS: readonly string[] = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`)

/** The 15-minute grid plus `value` when it is off the grid (an event saved at 10:07 still shows its time). */
export function timeOptions(value: string): string[] {
  if (!value || QUARTER_HOURS.includes(value)) return [...QUARTER_HOURS]
  return [...QUARTER_HOURS, value].sort()
}

/** "HH:mm" as the user reads it: 12-hour clock in English ("9:30 AM"), 24-hour in Portuguese and Spanish ("09:30"). */
export function formatTime(value: string, language: Language): string {
  const [h = 0, m = 0] = value.split(":").map(Number)
  const mm = String(m).padStart(2, "0")
  if (language !== "english") return `${String(h).padStart(2, "0")}:${mm}`
  return `${h % 12 === 0 ? 12 : h % 12}:${mm} ${h < 12 ? "AM" : "PM"}`
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isEmail = (value: string): boolean => EMAIL_RE.test(value)

/** Splits typed or pasted text into emails (comma, semicolon, space or newline separated), trimmed. */
export const splitEmails = (text: string): string[] =>
  text
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)

/** Adds `text`'s emails to `emails`, skipping ones already there (case-insensitive). */
export function addEmails(emails: string[], text: string): string[] {
  const seen = new Set(emails.map((e) => e.toLowerCase()))
  const out = [...emails]
  for (const email of splitEmails(text)) {
    if (seen.has(email.toLowerCase())) continue
    seen.add(email.toLowerCase())
    out.push(email)
  }
  return out
}
