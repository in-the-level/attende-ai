import { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "auth"
import { BOTS_BRAND, BOTS_ROUTES } from "components/bots-app/brand"
import { LandingView } from "components/bots-app/landing/LandingView"
import { fetchPricingPlans } from "lib/attende/fetchPricingPlans"

export const metadata: Metadata = {
  title: { absolute: `${BOTS_BRAND.name} · AI customer service on WhatsApp and Instagram` },
  description: "AI customer service on WhatsApp and Instagram that you set up yourself, in minutes. 7-day free trial.",
}

/** Visitors get the landing page; signed-in users go straight to the app (same target as /login). */
export default async function Page() {
  const [session, plans] = await Promise.all([auth(), fetchPricingPlans()])
  if (session?.user) redirect(BOTS_ROUTES.bots)
  return <LandingView plans={plans} />
}
