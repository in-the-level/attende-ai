import { Inter_Tight } from "next/font/google"

/**
 * Display face of the Attende app and its landing page: page titles and headlines (`font-display`). Body text
 * stays Inter. Exposed as --font-display on <html> by the root layout.
 */
export const displayFont = Inter_Tight({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-display",
  display: "swap",
})
