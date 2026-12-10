"use client"

import { Calendar, Cpu, Filter, Flash, Home2, Lock1, MessageText1, Mobile, Profile, SearchNormal1 } from "iconsax-react"
import { Instagram, MessageCircle } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useAttendeInboxT } from "components/bots-app/inbox/useAttendeInboxT"
import { useAttendeT } from "components/bots-app/nav/useAttendeT"
import { BrandMark } from "../../BrandMark"
import type { MockRow, MockTurn } from "../mockCopy"

/**
 * Static look-alikes of the app's own components (inbox/ConversationRow, inbox/MessageBubble, inbox/HandlingBar,
 * nav/PrimaryNav), drawn with the same tokens and the same product strings. Decorative: the whole mockup is
 * labelled once by its figure, so nothing inside is announced twice.
 */

export function AppWindow({ url, children, className }: { url: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("lp-window relative overflow-hidden rounded-[18px] bg-surface", className)}>
      <div className="flex h-10 items-center gap-3 border-b border-border bg-background px-4">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
        </span>
        <span className="mx-auto flex h-6 min-w-0 max-w-[280px] flex-1 items-center justify-center gap-1.5 rounded-md bg-muted px-3 text-caption text-muted-foreground">
          <Lock1 size={11} aria-hidden className="shrink-0" />
          <span className="truncate">{url}</span>
        </span>
        <span className="w-[42px]" aria-hidden />
      </div>
      {children}
    </div>
  )
}

const NAV = [
  { id: "home", icon: Home2, key: "navHome" },
  { id: "inbox", icon: MessageText1, key: "navInbox" },
  { id: "funnel", icon: Filter, key: "navFunnel" },
  { id: "agenda", icon: Calendar, key: "navAgenda" },
  { id: "agents", icon: Cpu, key: "navAgents" },
  { id: "lines", icon: Mobile, key: "navLines" },
] as const

export type MockNavId = (typeof NAV)[number]["id"]

/** The app's side menu: full on wide mockups, icon rail on compact ones. */
export function MockSidebar({
  active,
  business,
  rail = false,
}: {
  active: MockNavId
  business: string
  rail?: boolean
}) {
  const { t } = useAttendeT()
  return (
    <aside
      className={cn(
        "hidden shrink-0 flex-col border-r border-border bg-surface py-4 lg:flex",
        rail ? "w-[60px] items-center px-2" : "w-[196px] px-3"
      )}
    >
      <div className={cn("mb-5 flex h-8 items-center", rail ? "justify-center" : "px-1.5")}>
        <BrandMark withName={!rail} size={rail ? 26 : 36} className={rail ? "" : "origin-left scale-[0.72]"} />
      </div>
      <ul className="flex flex-col gap-0.5">
        {NAV.map((item) => {
          const on = item.id === active
          const Icon = item.icon
          return (
            <li
              key={item.id}
              className={cn(
                "flex h-[34px] items-center gap-2.5 rounded-md text-label font-medium",
                rail ? "w-10 justify-center" : "px-2.5",
                on ? "bg-primary-clean text-primary-dark" : "text-neutral-700"
              )}
            >
              <Icon size={17} variant={on ? "Bold" : "Linear"} className="shrink-0" />
              {!rail && <span className="truncate">{t(item.key)}</span>}
            </li>
          )
        })}
      </ul>
      {!rail && (
        <div className="mt-auto flex items-center gap-2 rounded-control border border-border px-2.5 py-2">
          <span className="flex size-6 items-center justify-center rounded-md bg-primary-dark text-[11px] font-bold text-white">
            {business.slice(0, 1)}
          </span>
          <span className="truncate text-label font-semibold text-foreground">{business}</span>
        </div>
      )}
    </aside>
  )
}

const AVATAR_TONES = [
  "bg-primary-clean text-primary-dark",
  "bg-info-clean text-info-darkest",
  "bg-warning-clean text-warning-darkest",
  "bg-error-clean text-error-darkest",
]

function initials(name: string): string | null {
  const parts = name
    .replace(/^@/, "")
    .split(/[\s._-]+/)
    .filter((p) => /^\p{L}/u.test(p))
  if (!parts.length) return null
  return `${parts[0]![0] ?? ""}${parts.length > 1 ? parts[parts.length - 1]![0] ?? "" : ""}`.toUpperCase()
}

export function MockAvatar({
  name,
  channel,
  size = "md",
}: {
  name: string
  channel?: "whatsapp" | "instagram"
  size?: "md" | "sm"
}) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const letters = initials(name)
  return (
    <span className="relative shrink-0">
      <span
        className={cn(
          "flex items-center justify-center rounded-full font-semibold",
          size === "md" ? "size-[38px] text-caption" : "size-8 text-[11px]",
          AVATAR_TONES[h % AVATAR_TONES.length]
        )}
      >
        {letters ?? <Profile size={16} variant="Bold" />}
      </span>
      {channel && (
        <ChannelMark channel={channel} className="absolute -bottom-0.5 -right-1 size-4 ring-2 ring-surface" />
      )}
    </span>
  )
}

export function ChannelMark({ channel, className }: { channel: "whatsapp" | "instagram"; className?: string }) {
  const Icon = channel === "whatsapp" ? MessageCircle : Instagram
  return (
    <span
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-md",
        channel === "whatsapp" ? "bg-primary-clean text-primary-dark" : "bg-info-clean text-info-darkest",
        className
      )}
    >
      <Icon className="size-3" />
    </span>
  )
}

export function HandlingChip({ handling }: { handling: "ai" | "human" }) {
  const { t } = useAttendeInboxT()
  return handling === "ai" ? (
    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-primary-clean px-1.5 py-px text-[10px] font-bold tracking-wide text-primary-dark">
      <Flash size={9} variant="Bold" />
      {t("rowAi")}
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-info-clean px-1.5 py-px text-[10px] font-bold tracking-wide text-info-darkest">
      <Profile size={9} variant="Bold" />
      {t("rowHuman")}
    </span>
  )
}

export function MockRowItem({
  row,
  selected = false,
  className,
}: {
  row: MockRow
  selected?: boolean
  className?: string
}) {
  return (
    <li
      className={cn("flex items-center gap-2.5 rounded-control px-2 py-2.5", selected && "bg-primary-clean", className)}
    >
      <MockAvatar name={row.name} channel={row.channel} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-[13.5px] text-foreground",
              row.unread ? "font-bold" : "font-semibold"
            )}
          >
            {row.name}
          </span>
          <span
            className={cn(
              "shrink-0 text-body-11",
              row.unread ? "font-bold text-primary-dark" : "text-muted-foreground"
            )}
          >
            {row.time}
          </span>
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-[12.5px]",
              row.unread ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {row.preview}
          </span>
          <HandlingChip handling={row.handling} />
          {row.unread && <span className="size-2.5 shrink-0 rounded-full bg-primary" />}
        </span>
      </span>
    </li>
  )
}

/** Conversation list column (title, search, filter chips, rows). */
export function MockList({ children }: { children: ReactNode }) {
  const { t } = useAttendeInboxT()
  return (
    <div className="hidden w-[300px] shrink-0 flex-col border-r border-border bg-surface md:flex">
      <div className="flex flex-col gap-3 px-4 pb-3 pt-4">
        <span className="text-title font-semibold text-foreground">{t("pageTitle")}</span>
        <span className="flex h-9 items-center gap-2 rounded-control border border-input px-3 text-label text-muted-foreground">
          <SearchNormal1 size={14} />
          <span className="truncate">{t("searchPlaceholder")}</span>
        </span>
        <span className="flex gap-1.5 overflow-hidden">
          <span className="whitespace-nowrap rounded-full bg-foreground px-2.5 py-1 text-caption font-semibold text-background">
            {t("filterAll")}
          </span>
          <span className="whitespace-nowrap rounded-full border border-border px-2.5 py-1 text-caption font-medium text-muted-foreground">
            {t("filterAi")}
          </span>
          <span className="whitespace-nowrap rounded-full border border-border px-2.5 py-1 text-caption font-medium text-muted-foreground">
            {t("filterHuman")}
          </span>
        </span>
      </div>
      <ul className="flex flex-col gap-0.5 px-2">{children}</ul>
    </div>
  )
}

/** "Who answers this conversation" strip, as inbox/HandlingBar draws it. */
export function MockHandlingBar({ handling, agentName }: { handling: "ai" | "human"; agentName: string }) {
  const { t } = useAttendeInboxT()
  return (
    <div className="flex items-center gap-3 border-b border-border bg-surface px-4 py-2">
      <span
        key={handling}
        className={cn(
          "lp-rise inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-caption font-semibold",
          handling === "ai" ? "bg-primary-clean text-primary-dark" : "bg-info-clean text-info-darkest"
        )}
      >
        {handling === "ai" ? <Flash size={13} variant="Bold" /> : <Profile size={13} variant="Bold" />}
        {handling === "ai" ? t("handlingAiChip") : t("handlingHumanChip")}
      </span>
      <span className="min-w-0 truncate text-caption text-neutral-700">
        {handling === "ai" ? t("handlingAiDesc", { name: agentName }) : t("handlingHumanDesc")}
      </span>
    </div>
  )
}

export function MockThreadHeader({ name, channel }: { name: string; channel: "whatsapp" | "instagram" }) {
  const { t } = useAttendeInboxT()
  return (
    <div className="flex h-[60px] shrink-0 items-center gap-3 border-b border-border bg-surface px-4">
      <MockAvatar name={name} size="sm" />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-copy font-semibold text-foreground">{name}</span>
        <span className="flex items-center gap-1 text-caption text-muted-foreground">
          <ChannelMark channel={channel} className="size-3.5" />
          {channel === "whatsapp" ? t("channelWhatsapp") : t("channelInstagram")}
        </span>
      </span>
    </div>
  )
}

/** One message, styled like inbox/MessageBubble (contact left on surface, AI green, team blue). */
export function MockBubble({ turn, animate = true }: { turn: MockTurn; animate?: boolean }) {
  const { t } = useAttendeInboxT()
  const out = turn.from !== "contact"
  return (
    <div className={cn("flex flex-col", out ? "items-end" : "items-start", animate && "lp-pop")}>
      <div
        className={cn(
          "max-w-[85%] rounded-card px-[13px] py-[9px] text-copy leading-[1.45] sm:max-w-[78%]",
          turn.from === "contact" && "rounded-bl-[4px] border border-border bg-surface text-foreground",
          turn.from === "ai" && "rounded-br-[4px] bg-primary-dark text-white",
          turn.from === "human" && "rounded-br-[4px] bg-info-dark text-white"
        )}
      >
        <p>{turn.text}</p>
        {turn.time && (
          <span
            className={cn(
              "mt-1 flex items-center justify-end gap-x-1 text-body-11",
              out ? "text-white/80" : "text-muted-foreground"
            )}
          >
            {turn.from === "ai" && (
              <>
                <Flash size={10} variant="Bold" />
                <span className="font-semibold">{t("authorAi")}</span>
                <span>·</span>
              </>
            )}
            {turn.from === "human" && turn.author && (
              <>
                <span className="font-semibold">{turn.author}</span>
                <span>·</span>
              </>
            )}
            <span>{turn.time}</span>
            {out && (
              <>
                <span>·</span>
                <span>{t("statusRead")}</span>
              </>
            )}
          </span>
        )}
      </div>
    </div>
  )
}

export function MockTyping({ tone = "ai" }: { tone?: "ai" | "contact" }) {
  return (
    <div className={cn("lp-pop flex", tone === "ai" ? "justify-end" : "justify-start")}>
      <span
        className={cn(
          "flex items-center gap-1 rounded-card px-3.5 py-3",
          tone === "ai" ? "rounded-br-[4px] bg-primary-dark/90" : "rounded-bl-[4px] border border-border bg-surface"
        )}
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn("lp-dot size-1.5 rounded-full", tone === "ai" ? "bg-white" : "bg-muted-foreground")}
            style={{ animationDelay: `${i * 0.16}s` }}
          />
        ))}
      </span>
    </div>
  )
}

export function MockComposer() {
  const { t } = useAttendeInboxT()
  return (
    <div className="shrink-0 border-t border-border bg-surface px-4 py-3">
      <span className="flex h-10 items-center rounded-control border border-input px-3 text-copy text-muted-foreground">
        {t("composerPlaceholder")}
      </span>
    </div>
  )
}
