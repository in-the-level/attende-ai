import { render, screen, within } from "@testing-library/react"
import type { SignupPlan } from "lib/attende/signup/plans"
import { LandingView } from "./LandingView"

let language: "english" | "portuguese" | "spanish" = "english"
jest.mock("context/UserLanguageContext", () => ({
  useUserLanguage: () => ({ userLanguage: language, setUserLanguage: jest.fn() }),
}))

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
  it("states the self-serve promise and sends the main CTAs to signup", () => {
    render(<LandingView plans={PLANS} />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("that you set up yourself")
    const signupHrefs = screen
      .getAllByRole("link", { name: /Start 7-day free trial|Start free/ })
      .map((l) => l.getAttribute("href"))
    expect(signupHrefs).toEqual(
      expect.arrayContaining(["/signup", "/signup?plan=essencial", "/signup?plan=profissional", "/signup?plan=escala"])
    )
  })

  it("shows the three steps and what the AI does, including booking through the Agenda", () => {
    render(<LandingView plans={PLANS} />)
    expect(screen.getAllByRole("listitem").filter((li) => li.closest("ol"))).toHaveLength(3)
    expect(screen.getByRole("heading", { name: "Books appointments" })).toBeInTheDocument()
    expect(screen.getByText(/straight into the app's Agenda/)).toBeInTheDocument()
  })

  it("prices the plans in USD from the catalog, with the tier limits", () => {
    render(<LandingView plans={PLANS} />)
    expect(within(screen.getByTestId("price-essencial")).getByText("$49")).toBeInTheDocument()
    expect(within(screen.getByTestId("price-profissional")).getByText("$99")).toBeInTheDocument()
    expect(within(screen.getByTestId("price-escala")).getByText("$249")).toBeInTheDocument()
    const escala = document.querySelector('[data-tier="escala"]') as HTMLElement
    expect(within(escala).getByText("20,000 AI replies per month")).toBeInTheDocument()
  })

  it("never invents a price when the catalog is unavailable", () => {
    render(<LandingView />)
    expect(screen.getAllByText("Price shown at checkout")).toHaveLength(3)
    expect(document.body.textContent).not.toMatch(/\$\s?\d/)
  })

  it("offers the done-for-you path as a separate product, in a new tab", () => {
    render(<LandingView plans={PLANS} />)
    const block = screen.getByTestId("done-for-you")
    expect(within(block).getByRole("heading", { name: "Rather have us set it up for you?" })).toBeInTheDocument()
    const link = within(block).getByRole("link")
    expect(link).toHaveAttribute("href", "https://app.jsynq.com/book/9-G9NmnQAkk")
    expect(link).toHaveAttribute("target", "_blank")
  })

  it("renders in Portuguese", () => {
    language = "portuguese"
    render(<LandingView plans={PLANS} />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("que você mesmo configura em minutos")
    expect(screen.getByRole("heading", { name: "Prefere que a gente monte para você?" })).toBeInTheDocument()
    expect(within(screen.getByTestId("price-essencial")).getByText(/US\$\s?49/)).toBeInTheDocument()
  })
})
