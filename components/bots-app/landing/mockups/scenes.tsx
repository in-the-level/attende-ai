"use client"

import { Calendar, DocumentText1, Flash, TickCircle } from "iconsax-react"
import { Check, Handshake, Headset, Target } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { useAttendeAgentsT } from "components/bots-app/agents/useAttendeAgentsT"
import { useAttendeT } from "components/bots-app/nav/useAttendeT"
import { useBotsAppT } from "components/bots-app/useBotsAppT"
import type { ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"
import { MOCK_COPY, type MockCopy, type MockRow } from "../mockCopy"
import { useTimeline } from "../motion"
import {
  AppWindow,
  ChannelMark,
  MockBubble,
  MockComposer,
  MockHandlingBar,
  MockList,
  MockRowItem,
  MockSidebar,
  MockThreadHeader,
  MockTyping,
} from "./parts"

export function useMockCopy(): MockCopy {
  const { language } = useAttendeT()
  return MOCK_COPY[language as ShellLanguage] ?? MOCK_COPY.english
}

/* ------------------------------------------------------------------------------------------------ */
/* Hero: a late-night conversation answered and booked, live in the inbox.                          */
/* ------------------------------------------------------------------------------------------------ */

const HERO_BEATS = [900, 1000, 1500, 1700, 1100, 1400, 1100] as const

export function HeroInbox({ playing }: { playing: boolean }) {
  const copy = useMockCopy()
  const beat = useTimeline(HERO_BEATS, { playing, rest: 4800 })
  const [c1, a1, c2, a2] = copy.hero
  const visible = [beat >= 1 && c1, beat >= 3 && a1, beat >= 4 && c2, beat >= 6 && a2].filter(Boolean) as NonNullable<
    typeof c1
  >[]
  const typing = beat === 2 || beat === 5
  const lastTurn = visible[visible.length - 1]
  const activeRow: MockRow = {
    name: copy.active.name,
    channel: copy.active.channel,
    handling: "ai",
    preview: lastTurn?.text ?? copy.hero[0]!.text,
    time: lastTurn?.time ?? copy.hero[0]!.time,
    unread: beat >= 1 && beat < 3,
  }
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = scroller.current
    if (node && typeof node.scrollTo === "function") node.scrollTo({ top: node.scrollHeight, behavior: "smooth" })
  }, [beat])

  return (
    <div className="relative">
      <AppWindow url={copy.url}>
        <div className="flex h-[520px] sm:h-[560px]">
          <MockSidebar active="inbox" business={copy.business} />
          <MockList>
            <MockRowItem
              key={beat >= 1 ? "on" : "off"}
              row={activeRow}
              selected
              className={beat >= 1 ? "lp-rise" : undefined}
            />
            {copy.rows.slice(0, 4).map((row) => (
              <MockRowItem key={row.name} row={row} />
            ))}
          </MockList>
          <div className="flex min-w-0 flex-1 flex-col bg-background">
            <MockThreadHeader name={copy.active.name} channel={copy.active.channel} />
            <MockHandlingBar handling="ai" agentName={copy.agentName} />
            <div
              ref={scroller}
              className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-4 py-4 sm:px-6"
            >
              <span className="mx-auto rounded-full bg-surface px-2.5 py-0.5 text-caption font-medium text-muted-foreground shadow-sm">
                {copy.today}
              </span>
              {visible.map((turn, index) => (
                <MockBubble key={`${index}-${turn.text}`} turn={turn} />
              ))}
              {typing && <MockTyping />}
            </div>
            <MockComposer />
          </div>
        </div>
      </AppWindow>
      {beat >= HERO_BEATS.length && <BookingToast copy={copy} />}
    </div>
  )
}

/** Floats over the window's edge (outside the thread), so the last reply stays readable. */
function BookingToast({ copy }: { copy: MockCopy }) {
  return (
    <div className="lp-pop absolute -bottom-8 right-3 z-10 w-[min(290px,calc(100%-1.5rem))] rounded-card border border-border bg-surface p-4 shadow-[0_30px_60px_-20px_rgb(23_22_30/0.35)] sm:right-8 lg:-right-10 lg:bottom-24">
      <div className="flex items-center gap-2 text-caption font-semibold text-primary-dark">
        <Calendar size={14} variant="Bold" />
        {copy.booking.added}
      </div>
      <div className="mt-2 flex items-start gap-3">
        <span className="flex w-11 shrink-0 flex-col items-center rounded-control bg-primary-clean py-1.5 text-primary-dark">
          <span className="text-[10px] font-bold uppercase tracking-wide">{copy.booking.day}</span>
          <span className="text-lead font-semibold leading-tight">{copy.booking.time.slice(0, 5)}</span>
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-copy font-semibold text-foreground">{copy.booking.service}</span>
          <span className="truncate text-label text-muted-foreground">{copy.booking.who}</span>
          <span className="text-caption text-muted-foreground">{copy.booking.time}</span>
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------------------------------------ */
/* Setup, step 1: scan the QR code, the number connects.                                              */
/* ------------------------------------------------------------------------------------------------ */

/** A QR-looking pattern (finder squares + deterministic modules). Decorative, encodes nothing. */
function FakeQr({ className }: { className?: string }) {
  const cells = useMemo(() => {
    const size = 25
    const out: [number, number][] = []
    let seed = 7
    const finder = (x: number, y: number) => (x < 8 && y < 8) || (x > size - 9 && y < 8) || (x < 8 && y > size - 9)
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff
        if (!finder(x, y) && seed % 100 < 46) out.push([x, y])
      }
    }
    return out
  }, [])
  const eye = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} rx={1.4} fill="currentColor" />
      <rect x={x + 1} y={y + 1} width={5} height={5} rx={1} fill="white" />
      <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.6} fill="currentColor" />
    </g>
  )
  return (
    <svg viewBox="0 0 25 25" className={className} aria-hidden shapeRendering="crispEdges">
      <rect width={25} height={25} fill="white" />
      {cells.map(([x, y]) => (
        <rect key={`${x}.${y}`} x={x} y={y} width={1} height={1} fill="currentColor" />
      ))}
      {eye(0, 0)}
      {eye(18, 0)}
      {eye(0, 18)}
    </svg>
  )
}

export function ConnectScene({ playing }: { playing: boolean }) {
  const copy = useMockCopy()
  const { t } = useBotsAppT()
  const nav = useAttendeT().t
  const beat = useTimeline([2600], { playing, rest: 3200 })
  const connected = beat >= 1
  return (
    <AppWindow url={copy.url.replace("/inbox", "/lines")}>
      <div className="flex h-[440px]">
        <MockSidebar active="lines" business={copy.business} rail />
        <div className="relative flex min-w-0 flex-1 flex-col bg-background p-5 sm:p-6">
          <span className="text-title font-semibold text-foreground">{nav("navLines")}</span>
          <div className="mt-4 grid grid-cols-2 gap-3 opacity-40">
            <div className="h-20 rounded-card border border-border bg-surface" />
            <div className="h-20 rounded-card border border-border bg-surface" />
          </div>
          <div className="bg-overlay/30 absolute inset-0" />
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-modal border border-border bg-surface p-5 shadow-[var(--bots-shadow-lift)] sm:inset-x-8 sm:p-6">
            {connected ? (
              <div key="ok" className="lp-pop flex flex-col items-center gap-3 py-6 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-primary-clean text-primary-dark">
                  <TickCircle size={30} variant="Bold" />
                </span>
                <span className="text-title font-semibold text-foreground">
                  {t("connectSuccessTitle", { name: "WhatsApp" })}
                </span>
                <span className="max-w-xs text-copy text-muted-foreground">{t("connectSuccessBody")}</span>
              </div>
            ) : (
              <div key="qr" className="flex items-center gap-5">
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <span className="text-lead font-semibold text-foreground">{t("connectQrTitle")}</span>
                  <ol className="flex flex-col gap-2 text-label text-neutral-700">
                    {(["connectQrStep1", "connectQrStep2", "connectQrStep3"] as const).map((key, i) => (
                      <li key={key} className="flex gap-2">
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-foreground">
                          {i + 1}
                        </span>
                        <span>{t(key)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="relative hidden shrink-0 overflow-hidden rounded-control border border-border bg-white p-2 sm:block">
                  <FakeQr className="size-[150px] text-[#17161e]" />
                  <span className="lp-scan absolute inset-x-2 top-2 h-0.5 bg-primary shadow-[0_0_12px_rgb(69_173_126)]" />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppWindow>
  )
}

/* ------------------------------------------------------------------------------------------------ */
/* Setup, step 2: pick a ready-made agent and answer a question about the business.                  */
/* ------------------------------------------------------------------------------------------------ */

const TEMPLATES = [
  {
    key: "sdr",
    Icon: Target,
    tone: "bg-info-clean text-info-darkest",
    outcome: "templateOutcomeSdr",
    role: "templateRoleSdr",
  },
  {
    key: "closer",
    Icon: Handshake,
    tone: "bg-warning-clean text-warning-darkest",
    outcome: "templateOutcomeCloser",
    role: "templateRoleCloser",
  },
  {
    key: "receptionist",
    Icon: Headset,
    tone: "bg-primary-clean text-primary-dark",
    outcome: "templateOutcomeReceptionist",
    role: "templateRoleReceptionist",
  },
] as const

function useTypewriter(text: string, run: boolean, speed = 28): string {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!run) {
      setCount(0)
      return
    }
    if (count >= text.length) return
    const timer = window.setTimeout(() => setCount((c) => c + 1), speed)
    return () => window.clearTimeout(timer)
  }, [count, run, speed, text.length])
  return text.slice(0, run ? count : 0)
}

export function PickScene({ playing }: { playing: boolean }) {
  const copy = useMockCopy()
  const { t } = useAttendeAgentsT()
  const beat = useTimeline([900, 900, 3800], { playing, rest: 2600 })
  const selected = beat >= 1 ? "receptionist" : null
  const typed = useTypewriter(copy.setup.answer, beat >= 2)
  const done = beat >= 3
  return (
    <AppWindow url={copy.url.replace("/inbox", "/ai-agents/new")}>
      <div className="flex h-[440px]">
        <MockSidebar active="agents" business={copy.business} rail />
        <div className="flex min-w-0 flex-1 flex-col gap-4 bg-background p-5 sm:p-6">
          <span className="text-title font-semibold text-foreground">{t("pickerTitle")}</span>
          <div className="grid grid-cols-3 gap-2.5">
            {TEMPLATES.map((tpl) => {
              const on = selected === tpl.key
              return (
                <div
                  key={tpl.key}
                  className={cn(
                    "flex flex-col gap-2 rounded-card border bg-surface p-3 transition-all duration-500",
                    on ? "border-primary-dark shadow-[0_0_0_3px_rgb(var(--color-primary-dark)/0.12)]" : "border-border"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={cn("flex size-8 items-center justify-center rounded-control", tpl.tone)}>
                      <tpl.Icon className="size-4" />
                    </span>
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center rounded-full border transition-colors",
                        on ? "border-primary-dark bg-primary-dark text-white" : "border-neutral-200 text-transparent"
                      )}
                    >
                      <Check className="size-3" />
                    </span>
                  </div>
                  <span className="text-label font-semibold leading-tight text-foreground">{t(tpl.outcome)}</span>
                  <span className="hidden truncate text-caption text-muted-foreground sm:block">{t(tpl.role)}</span>
                </div>
              )
            })}
          </div>
          <div
            className={cn(
              "flex flex-col gap-2 transition-opacity duration-500",
              beat >= 2 ? "opacity-100" : "opacity-30"
            )}
          >
            <span className="text-label font-semibold text-foreground">{copy.setup.questionLabel}</span>
            <span className="min-h-[64px] rounded-control border border-input bg-surface px-3 py-2.5 text-copy text-foreground">
              {typed}
              {beat === 2 && (
                <span className="ml-px inline-block h-4 w-px translate-y-0.5 animate-pulse bg-foreground" />
              )}
            </span>
          </div>
          <div
            className={cn(
              "flex flex-wrap items-center gap-2 transition-opacity duration-500",
              done ? "opacity-100" : "opacity-0"
            )}
          >
            <span className="text-caption font-semibold text-muted-foreground">{copy.setup.docsLabel}</span>
            {copy.knowledge.docs.slice(0, 2).map((doc) => (
              <span
                key={doc}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-caption text-foreground"
              >
                <DocumentText1 size={12} />
                {doc}
              </span>
            ))}
          </div>
        </div>
      </div>
    </AppWindow>
  )
}

/* ------------------------------------------------------------------------------------------------ */
/* Setup, step 3: switch it on; it answers on the connected channels.                                */
/* ------------------------------------------------------------------------------------------------ */

export function LiveScene({ playing }: { playing: boolean }) {
  const copy = useMockCopy()
  const nav = useAttendeT().t
  const beat = useTimeline([1000, 900, 1300], { playing, rest: 3600 })
  const on = beat >= 1
  return (
    <AppWindow url={copy.url.replace("/inbox", "/ai-agents")}>
      <div className="flex h-[440px]">
        <MockSidebar active="agents" business={copy.business} rail />
        <div className="grid min-w-0 flex-1 gap-4 bg-background p-5 sm:grid-cols-[1fr_1fr] sm:p-6">
          <div className="flex flex-col gap-4">
            <span className="text-title font-semibold text-foreground">{nav("navAgents")}</span>
            <div className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-control bg-primary-clean text-primary-dark">
                  <Headset className="size-5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-copy font-semibold text-foreground">{copy.agentName}</span>
                  <span
                    className={cn(
                      "text-caption font-semibold transition-colors",
                      on ? "text-primary-dark" : "text-muted-foreground"
                    )}
                  >
                    {on ? copy.setup.on : "—"}
                  </span>
                </span>
                <span
                  className={cn(
                    "relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300",
                    on ? "bg-primary-dark" : "bg-neutral-200"
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform duration-300",
                      on ? "translate-x-[22px]" : "translate-x-0.5"
                    )}
                  />
                </span>
              </div>
              <div className="flex flex-col gap-2 border-t border-border pt-3">
                <span className="text-caption font-semibold text-muted-foreground">{copy.setup.channels}</span>
                <span className="flex gap-2">
                  {(["whatsapp", "instagram"] as const).map((ch) => (
                    <span
                      key={ch}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-caption font-medium transition-colors",
                        on ? "border-primary/40 text-foreground" : "border-border text-muted-foreground"
                      )}
                    >
                      <ChannelMark channel={ch} className="size-4" />
                      {ch === "whatsapp" ? "WhatsApp" : "Instagram"}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          </div>
          <div className="hidden flex-col gap-3 rounded-card border border-border bg-surface p-4 sm:flex">
            <span className="flex items-center gap-1.5 text-caption font-semibold text-muted-foreground">
              <Flash size={12} variant="Bold" className="text-primary-dark" />
              {copy.setup.preview}
            </span>
            {beat >= 2 && <MockBubble turn={copy.setup.previewTurns[0]!} />}
            {beat === 2 && <MockTyping />}
            {beat >= 3 && <MockBubble turn={copy.setup.previewTurns[1]!} />}
          </div>
        </div>
      </div>
    </AppWindow>
  )
}

/* ------------------------------------------------------------------------------------------------ */
/* What it does: four focused views.                                                                  */
/* ------------------------------------------------------------------------------------------------ */

/** Messages land through the night; every one is already answered by the AI. */
export function ReplyScene({ playing }: { playing: boolean }) {
  const copy = useMockCopy()
  const rows = [
    ...copy.rows.filter((r) => r.handling === "ai"),
    {
      ...copy.rows[0]!,
      name: copy.active.name,
      preview: copy.hero[3]!.text,
      time: copy.hero[3]!.time,
      channel: "whatsapp" as const,
    },
  ]
  const beat = useTimeline([500, 700, 700, 700, 700], { playing, rest: 3400 })
  const shown = rows.slice(0, Math.min(beat, rows.length)).reverse()
  return (
    <SceneCard>
      <ul className="flex min-h-[318px] flex-col gap-0.5">
        {shown.map((row) => (
          <MockRowItem key={row.name} row={row} className="lp-rise" />
        ))}
      </ul>
    </SceneCard>
  )
}

/** It answers from the documents and answers the owner gave it. */
export function KnowledgeScene({ playing }: { playing: boolean }) {
  const copy = useMockCopy()
  const beat = useTimeline([400, 1300, 900], { playing, rest: 4200 })
  return (
    <SceneCard>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 rounded-control bg-muted p-3">
          <span className="text-caption font-semibold text-muted-foreground">{copy.knowledge.docsTitle}</span>
          <span className="flex flex-wrap gap-1.5">
            {copy.knowledge.docs.map((doc) => (
              <span
                key={doc}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-caption text-foreground"
              >
                <DocumentText1 size={12} />
                {doc}
              </span>
            ))}
          </span>
        </div>
        <div className="flex min-h-[220px] flex-col gap-3">
          {beat >= 1 && <MockBubble turn={copy.knowledge.turns[0]!} />}
          {beat === 2 && <MockTyping />}
          {beat >= 3 && <MockBubble turn={copy.knowledge.turns[1]!} />}
        </div>
      </div>
    </SceneCard>
  )
}

/** A week of the Agenda; the new booking drops into the free slot. */
export function AgendaScene({ playing }: { playing: boolean }) {
  const copy = useMockCopy()
  const nav = useAttendeT().t
  const beat = useTimeline([900], { playing, rest: 4000 })
  const hours = [8, 9, 10, 11, 12, 13]
  const top = (h: number) => (h - 8) * 44
  const event = (e: MockCopy["agenda"]["fresh"], fresh: boolean) => (
    <div
      key={`${e.day}-${e.start}`}
      className={cn(
        "absolute inset-x-0.5 overflow-hidden rounded-md border-l-[3px] px-1.5 py-1",
        fresh
          ? "lp-pop border-primary-dark bg-primary-dark text-white shadow-[0_8px_20px_-8px_rgb(31_122_90/0.6)]"
          : "border-primary bg-primary-clean text-foreground"
      )}
      style={{ top: top(e.start) + 1, height: e.length * 44 - 2 }}
    >
      <span className="block truncate text-[11px] font-semibold leading-tight">{e.title}</span>
      <span
        className={cn("block truncate text-[10px] leading-tight", fresh ? "text-white/80" : "text-muted-foreground")}
      >
        {e.who}
      </span>
    </div>
  )
  return (
    <SceneCard>
      <div className="flex items-center justify-between pb-3">
        <span className="flex items-center gap-2 text-copy font-semibold text-foreground">
          <Calendar size={16} variant="Bold" className="text-primary-dark" />
          {nav("navAgenda")}
        </span>
        <span className="rounded-full border border-border px-2.5 py-0.5 text-caption text-muted-foreground">
          {copy.agenda.title}
        </span>
      </div>
      <div className="grid grid-cols-[34px_repeat(6,minmax(0,1fr))] border-t border-border">
        <span />
        {copy.agenda.days.map((d) => (
          <span
            key={d}
            className="border-l border-border py-1.5 text-center text-caption font-semibold text-muted-foreground"
          >
            {d}
          </span>
        ))}
        <div className="relative" style={{ height: hours.length * 44 }}>
          {hours.map((h) => (
            <span key={h} className="absolute right-1.5 text-[10px] text-muted-foreground" style={{ top: top(h) - 6 }}>
              {String(h).padStart(2, "0")}
            </span>
          ))}
        </div>
        {copy.agenda.days.map((d, day) => (
          <div key={d} className="relative border-l border-border" style={{ height: hours.length * 44 }}>
            {hours.map((h) => (
              <span key={h} className="absolute inset-x-0 border-t border-border/70" style={{ top: top(h) }} />
            ))}
            {copy.agenda.events.filter((e) => e.day === day).map((e) => event(e, false))}
            {beat >= 1 && copy.agenda.fresh.day === day && event(copy.agenda.fresh, true)}
          </div>
        ))}
      </div>
    </SceneCard>
  )
}

/** The customer asks for a person: the conversation moves to the team and the AI steps back. */
export function HandoffScene({ playing }: { playing: boolean }) {
  const copy = useMockCopy()
  const beat = useTimeline([400, 1200, 1200, 1300], { playing, rest: 3800 })
  return (
    <SceneCard flush>
      <MockThreadHeader name={copy.handoff.name} channel="whatsapp" />
      <MockHandlingBar handling={beat >= 3 ? "human" : "ai"} agentName={copy.agentName} />
      <div className="flex min-h-[250px] flex-col gap-3 bg-background p-4">
        {beat >= 1 && <MockBubble turn={copy.handoff.turns[0]!} />}
        {beat >= 2 && <MockBubble turn={copy.handoff.turns[1]!} />}
        {beat >= 4 && <MockBubble turn={copy.handoff.human} />}
      </div>
    </SceneCard>
  )
}

function SceneCard({ children, flush = false }: { children: React.ReactNode; flush?: boolean }) {
  return (
    <div className={cn("lp-window overflow-hidden rounded-[18px] bg-surface", !flush && "p-4 sm:p-5")}>{children}</div>
  )
}
