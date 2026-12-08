"use client"

import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useAgendaT } from "../useAgendaT"
import { FieldLabel } from "./fields"
import { isEmail, splitEmails } from "./time"

type Props = {
  emails: string[]
  onEmailsChange: (next: string[]) => void
  /** Text typed but not yet turned into a chip; the submit reads it too. */
  draft: string
  onDraftChange: (next: string) => void
}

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

/** Outside guests by email: typed (Enter, comma, space or leaving the field) or pasted, shown as chips; invalid ones in red. */
export function GuestEmailsField({ emails, onEmailsChange, draft, onDraftChange }: Props) {
  const { t } = useAgendaT()
  const commit = () => {
    if (!draft.trim()) return
    onEmailsChange(addEmails(emails, draft))
    onDraftChange("")
  }

  return (
    <div className="flex flex-col gap-2">
      <FieldLabel htmlFor="agenda-guests">{t("agendaFieldGuests")}</FieldLabel>
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-neutral-50 bg-white px-1.5 py-1 focus-within:border-neutral-900">
        {emails.map((email) => {
          const valid = isEmail(email)
          return (
            <span
              key={email}
              title={valid ? undefined : t("agendaGuestInvalid")}
              className={cn(
                "flex h-7 max-w-full items-center gap-1 rounded-full border pl-2.5 pr-0.5 text-body-12",
                valid ? "border-neutral-50 bg-neutral-10 text-neutral-800" : "border-error-dark bg-error-clean text-error-darkest"
              )}
            >
              <span className="truncate">{email}</span>
              <button
                type="button"
                onClick={() => onEmailsChange(emails.filter((e) => e !== email))}
                aria-label={t("agendaPeopleRemove", { name: email })}
                className="flex size-6 shrink-0 items-center justify-center rounded-full text-neutral-400 hover:bg-white hover:text-neutral-700"
              >
                <X size={12} aria-hidden />
              </button>
            </span>
          )
        })}
        <input
          id="agenda-guests"
          type="text"
          inputMode="email"
          autoComplete="off"
          value={draft}
          placeholder={emails.length ? undefined : t("agendaGuestsPlaceholder")}
          onChange={(e) => {
            const value = e.target.value
            // A separator typed or pasted ends the email(s) before it.
            if (/[\s,;]$/.test(value)) {
              onEmailsChange(addEmails(emails, value))
              onDraftChange("")
            } else onDraftChange(value)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              commit()
            } else if (e.key === "Backspace" && !draft && emails.length) onEmailsChange(emails.slice(0, -1))
          }}
          onBlur={commit}
          className="h-7 min-w-[160px] flex-1 border-0 bg-transparent px-1.5 text-body-13 text-neutral-900 outline-none placeholder:text-neutral-400"
        />
      </div>
    </div>
  )
}
