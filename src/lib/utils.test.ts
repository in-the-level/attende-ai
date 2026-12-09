import { cn } from "./utils"

describe("cn with the design tokens", () => {
  it("reads the type scale tokens as font sizes, never as colours", () => {
    expect(cn("text-primary-foreground", "text-copy")).toBe("text-primary-foreground text-copy")
    expect(cn("text-foreground", "text-title")).toBe("text-foreground text-title")
    expect(cn("text-caption", "text-lead")).toBe("text-lead")
  })

  it("lets a radius token and a stock radius replace each other", () => {
    expect(cn("rounded-modal", "rounded-none")).toBe("rounded-none")
    expect(cn("rounded-lg", "rounded-card")).toBe("rounded-card")
    expect(cn("rounded-t-modal", "rounded-t-none")).toBe("rounded-t-none")
  })
})
