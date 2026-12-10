import localFont from "next/font/local"

// Inter Tight (OFL-1.1), variable weight, latin subset, shipped in the repo.
// next/font/google fetched it at build time and broke the Vercel build when
// Google answered with a font URL Next 14 could not parse.
export const lpDisplay = localFont({
  src: "./fonts/InterTight-latin-wght.woff2",
  weight: "500 600",
  variable: "--font-lp-display",
  display: "swap",
})
