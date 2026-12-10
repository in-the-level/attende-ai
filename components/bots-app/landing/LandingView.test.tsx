import { fireEvent, render, screen, within } from "@testing-library/react"
import type { SignupPlan } from "lib/attende/signup/plans"
import { LandingView } from "./LandingView"
import { fitTier } from "./sections/Plans"

let language: "english" | "portuguese" | "spanish" = "english"
jest.mock("context/UserLanguageContext", () => ({
  useUserLanguage: () => ({ userLanguage: language, setUserLanguage: jest.fn() }),
}))
jest.mock("./fonts", () => ({ lpDisplay: { variable: "font-lp" } }))

const plan = (tier: SignupPlan["tier"], amount: number): SignupPlan => ({
  slug: `attende-${tier}`,
  tier,
  name: tier,
  limits: {},
  prices: [{ currency: "usd", interval: "month", amount }],
})
const PLANS = [plan("essencial", 4900), plan("profissional", 9900), plan("escala", 24900)]

beforeEach(() => {
  language = "english"
})

describe("LandingView", () => {
  it("leads with the promise and sends every main CTA to signup", () => {
    render(<LandingView plans={PLANS} />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Whoever replies first gets the customer.")
    expect(screen.getByText(/You set it up yourself, in minutes/)).toBeInTheDocument()
    const hrefs = screen.getAllByRole("link", { name: /Try it free/ }).map((l) => l.getAttribute("href"))
    expect(hrefs).toEqual(
      expect.arrayContaining(["/signup", "/signup?plan=essencial", "/signup?plan=profissional", "/signup?plan=escala"])
    )
  })

  it("walks through the three setup steps and switches the screen on click", () => {
    render(<LandingView plans={PLANS} />)
    const steps = screen.getByRole("button", { name: /Connect your number/ }).closest("ol") as HTMLElement
    expect(within(steps).getAllByRole("button")).toHaveLength(3)
    fireEvent.click(screen.getByRole("button", { name: /Choose who answers/ }))
    expect(screen.getByRole("figure", { name: "Step 2 of 3: Choose who answers" })).toBeInTheDocument()
  })

  it("says what the AI does, including booking into the app's Agenda", () => {
    render(<LandingView plans={PLANS} />)
    expect(screen.getByRole("heading", { name: "Books into your calendar" })).toBeInTheDocument()
    expect(screen.getByText(/creates the appointment in the app's Agenda/)).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Steps aside when it should" })).toBeInTheDocument()
  })

  it("prices the plans in USD from the catalog, with the tier limits", () => {
    render(<LandingView plans={PLANS} />)
    expect(within(screen.getByTestId("price-essencial")).getByText("$49")).toBeInTheDocument()
    expect(within(screen.getByTestId("price-profissional")).getByText("$99")).toBeInTheDocument()
    expect(within(screen.getByTestId("price-escala")).getByText("$249")).toBeInTheDocument()
    const escala = document.querySelector('[data-tier="escala"]') as HTMLElement
    expect(within(escala).getByText("20,000 AI replies per month")).toBeInTheDocument()
    expect(within(escala).getByText("10 WhatsApp / social lines")).toBeInTheDocument()
  })

  it("recommends the smallest plan that covers the replies and lines picked", () => {
    render(<LandingView plans={PLANS} />)
    const fit = () => document.querySelector("[data-fit]")?.getAttribute("data-tier")
    expect(fit()).toBe("essencial")
    fireEvent.change(screen.getByLabelText("AI replies per month"), { target: { value: "7" } }) // 5,000
    expect(fit()).toBe("profissional")
    fireEvent.change(screen.getByLabelText("Numbers and profiles connected"), { target: { value: "3" } }) // 4 lines
    expect(fit()).toBe("escala")
    expect(screen.getByText("The Escala plan covers this")).toBeInTheDocument()
  })

  it("never invents a price when the catalog is unavailable", () => {
    render(<LandingView />)
    expect(screen.getAllByText("Price shown at checkout")).toHaveLength(3)
    expect(document.querySelector("#planos")?.textContent).not.toMatch(/\$\s?\d/)
  })

  it("offers the done-for-you path as a separate product, in a new tab", () => {
    render(<LandingView plans={PLANS} />)
    const block = screen.getByTestId("done-for-you")
    expect(within(block).getByRole("heading", { name: "Rather have us set it all up?" })).toBeInTheDocument()
    const link = within(block).getByRole("link", { name: /Talk to the team/ })
    expect(link).toHaveAttribute("href", "https://app.jsynq.com/book/9-G9NmnQAkk")
    expect(link).toHaveAttribute("target", "_blank")
  })

  it("opens one FAQ answer at a time", () => {
    render(<LandingView plans={PLANS} />)
    const first = screen.getByRole("button", { name: "Do I need someone to set it up?" })
    const currency = screen.getByRole("button", { name: "What currency am I charged in?" })
    expect(first).toHaveAttribute("aria-expanded", "true")
    fireEvent.click(currency)
    expect(currency).toHaveAttribute("aria-expanded", "true")
    expect(first).toHaveAttribute("aria-expanded", "false")
  })

  it("renders in Portuguese, mockups included", () => {
    language = "portuguese"
    render(<LandingView plans={PLANS} />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Quem responde primeiro fica com o cliente.")
    expect(screen.getByRole("heading", { name: "Prefere que a gente monte tudo?" })).toBeInTheDocument()
    expect(within(screen.getByTestId("price-essencial")).getByText(/US\$\s?49/)).toBeInTheDocument()
    expect(screen.getAllByText("Recepção Lumi responde nesta conversa.").length).toBeGreaterThan(0)
  })
})

describe("fitTier", () => {
  it("picks by the tier limits", () => {
    expect(fitTier(1000, 1).id).toBe("essencial")
    expect(fitTier(1001, 1).id).toBe("profissional")
    expect(fitTier(500, 3).id).toBe("profissional")
    expect(fitTier(5000, 4).id).toBe("escala")
    expect(fitTier(999999, 99).id).toBe("escala")
  })
})
