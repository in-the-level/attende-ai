import { Inter_Tight } from "next/font/google"

/** Display face of the landing page headlines (body text stays Inter, the app font). */
export const lpDisplay = Inter_Tight({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-lp-display",
  display: "swap",
})
