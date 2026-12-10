import localFont from "next/font/local"

/**
 * Display face of the Attende app and its landing page: page titles and headlines (`font-display`). Body text
 * stays Inter. Exposed as --font-display on <html> by the root layout.
 *
 * Inter Tight (OFL-1.1), variable weight, latin subset, shipped in the repo: next/font/google fetched it at build
 * time and broke the Vercel build when Google answered with a font URL Next 14 could not parse.
 */
export const displayFont = localFont({
  src: "./landing/fonts/InterTight-latin-wght.woff2",
  weight: "500 600",
  variable: "--font-display",
  display: "swap",
})
