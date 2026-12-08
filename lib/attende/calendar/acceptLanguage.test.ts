import { languageFromAcceptLanguage } from "./acceptLanguage"

describe("languageFromAcceptLanguage", () => {
  it("defaults to pt without a usable header", () => {
    expect(languageFromAcceptLanguage(null)).toBe("portuguese")
    expect(languageFromAcceptLanguage("")).toBe("portuguese")
    expect(languageFromAcceptLanguage("fr-FR,de;q=0.8")).toBe("portuguese")
  })
  it("reads en and es, with regions", () => {
    expect(languageFromAcceptLanguage("en-US,en;q=0.9")).toBe("english")
    expect(languageFromAcceptLanguage("es-MX")).toBe("spanish")
    expect(languageFromAcceptLanguage("pt-BR")).toBe("portuguese")
  })
  it("honours q-values and skips unsupported or q=0", () => {
    expect(languageFromAcceptLanguage("en;q=0.5,es;q=0.9")).toBe("spanish")
    expect(languageFromAcceptLanguage("fr,es;q=0.4")).toBe("spanish")
    expect(languageFromAcceptLanguage("en;q=0,es;q=0.1")).toBe("spanish")
  })
})
