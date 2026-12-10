import { ReactNode } from "react"
import { getMeAction } from "actions/me/getMe"
import { getUserPermissions, type InitialPermissions } from "app/api/permissions"
import { auth } from "auth"
import { DynamicStatsigProvider } from "components/StatSig/dynamic-statsig-provider"
import { botsFlagUser } from "lib/automations/botsFlag"
import { APP_LANGUAGES } from "lib/i18n/translations/attende/locale"
import type { Language } from "lib/i18n/translations/profile"
import { statsigAdapter } from "lib/statsig/jsynqStatsigAdapter"
import "styles/bots-theme.css"
import { BotsProviders } from "./BotsProviders"
import { displayFont } from "./fonts"
import { getCurrentWorkspace } from "./server/currentWorkspace"
import { THEME_BOOT_SCRIPT } from "./themeScript"

const LANGUAGES: readonly Language[] = ["english", "portuguese", "spanish"]

/**
 * Root document of the app (rendered by app/layout.tsx). The first paint needs the session, the current
 * workspace, permissions and the user's language, read here in parallel and handed to the client providers so
 * none of them refetches on mount (no session, permissions or `getMe` requests after the page loads).
 */
export async function BotsRootLayout({ children }: { children: ReactNode }) {
  const session = await auth()

  let initialWorkspace = null
  let initialPermissions: InitialPermissions = null
  let initialLanguage: Language | null = null
  if (session?.user) {
    const [workspace, permissionsData, me] = await Promise.all([
      getCurrentWorkspace(session.user.workspaceId),
      getUserPermissions(),
      getMeAction().catch(() => null),
    ])
    initialWorkspace = workspace
    const saved = me?.success ? me.data?.user?.language : null
    initialLanguage = LANGUAGES.includes(saved as Language) ? (saved as Language) : null
    initialPermissions = permissionsData
      ? { roles: permissionsData.roles, entityByPass: permissionsData.entityByPass ?? null }
      : null
  }

  const Statsig = await statsigAdapter.initialize()
  const datafile = Statsig.getClientInitializeResponse(botsFlagUser(session), { hash: "djb2" })

  return (
    <html lang={APP_LANGUAGES.find((option) => option.id === initialLanguage)?.htmlLang ?? "en"} translate="no" className={displayFont.variable} data-app="bots" data-theme="light" suppressHydrationWarning>
      <head>
        {/* Applies the saved (or system) theme before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <DynamicStatsigProvider datafile={datafile}>
        <body className="min-h-screen bg-muted font-sans text-neutral-700 antialiased">
          <BotsProviders session={session} initialWorkspace={initialWorkspace} initialPermissions={initialPermissions} initialLanguage={initialLanguage}>
            {children}
          </BotsProviders>
        </body>
      </DynamicStatsigProvider>
    </html>
  )
}
