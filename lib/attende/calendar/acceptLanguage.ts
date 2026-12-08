import type { ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"

const BY_PREFIX: Record<string, ShellLanguage> = { pt: "portuguese", en: "english", es: "spanish" }

/** First supported language of an `Accept-Language` header (by q), default Portuguese. */
export function languageFromAcceptLanguage(header: string | null | undefined): ShellLanguage {
  const ranked = (header ?? "")
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";")
      const q = Number(params.find((p) => p.trim().startsWith("q="))?.split("=")[1] ?? 1)
      return { prefix: (tag ?? "").trim().toLowerCase().split("-")[0] ?? "", q: Number.isFinite(q) ? q : 0, index }
    })
    .filter((entry) => entry.q > 0 && BY_PREFIX[entry.prefix])
    .sort((a, b) => b.q - a.q || a.index - b.index)
  return ranked[0] ? BY_PREFIX[ranked[0].prefix]! : "portuguese"
}
