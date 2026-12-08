"use client"

import { useCallback } from "react"
import { useUserLanguage } from "context/UserLanguageContext"
import { agendaEntries, AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { ShellEntry, translateShellEntry } from "lib/i18n/translations/attende/shellTranslator"

const ENTRIES: Record<string, ShellEntry> = agendaEntries

export function useAgendaT() {
  const { userLanguage } = useUserLanguage()
  const t = useCallback(
    (key: AgendaTranslationKey, replacements?: Record<string, string | number>) => translateShellEntry(ENTRIES, userLanguage, key, replacements),
    [userLanguage]
  )
  return { t, language: userLanguage }
}

export type AgendaT = ReturnType<typeof useAgendaT>["t"]
