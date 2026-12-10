# Design tokens

One small token set for the Attende app (`[data-app="bots"]`). Every screen, modal, sheet and menu takes
its colors, corners and type from here, so light and dark always match and nothing looks out of place.

Identity (shared with the landing page): a warm paper ground, white cards, ink for the main action, the emerald
only for selection, status and progress, and Inter Tight for page titles. Separate with space before reaching for
a border: the side menu and the page header sit on the ground, with no plane of their own.

- Source: `styles/bots-theme.css` (CSS variables, RGB channels) → `tailwind.config.js` (class names).
- `src/lib/utils.ts` registers the size and radius tokens with tailwind-merge, so `cn()` never drops them.
- The brand palette (`primary-*`, `success-*`, `error-*`, `neutral-*`) is unchanged; these tokens sit on top of it.

## Color

| Token (class) | Use | Light | Dark |
| --- | --- | --- | --- |
| `bg-background` | page ground (paper, same as the landing) | `250 250 247` | `12 14 16` |
| `bg-surface` (`bg-card`, `bg-popover`) | cards, modals, sheets, menus, inputs | `255 255 255` | `21 24 28` |
| `bg-muted` | inset panels, hover, table heads, skeletons | `243 243 239` | `30 34 40` |
| `text-foreground` | main text and titles | `23 22 30` | `236 238 242` |
| `text-muted-foreground` | secondary text, hints, placeholders | `98 96 106` | `160 167 178` |
| `border-border` | hairlines around and between surfaces | `232 231 226` | `40 45 52` |
| `border-input` | form control edges | `212 211 205` | `62 68 78` |
| `ring-ring` | focus ring (brand glow) | `69 173 126` | same |
| `bg-overlay` | behind modals and sheets (brand ink, not black) | `7 12 11 / .44` | `/ .62` |
| `bg-foreground` + `text-background` | main action (`actionClass({ variant: "primary" })`, `Button`) | ink + paper | near-white + graphite |
| `bg-primary-dark` / `text-primary-dark` | the accent: selection, status, progress (not the main action) | brand green | light green |
| `bg-destructive` + `text-destructive-foreground` | destructive action | `200 36 36` + white | `239 98 98` + ink |

Rules:

- Never `slate-*`, `gray-*`, `bg-black/…`, `bg-white` or `dark:` color pairs in components. The dark theme
  redefines the variables, so one class works in both themes.
- Modals, sheets and alert dialogs get their surface, border, radius, shadow and overlay from the primitives
  in `components/ui/` (`dialog`, `alert-dialog`, `sheet`). Don't override them per screen.
- One main action per view (`actionClass({ variant: "primary" })`). Destructive confirmations use
  `variant: "danger"` (or `buttonVariants({ variant: "destructive" })`).

## Radius

| Class | Value | Use |
| --- | --- | --- |
| `rounded-control` | 10px | buttons, inputs, selects, menu items, chips that act like buttons |
| `rounded-card` | 14px | cards, panels, popovers, inset blocks |
| `rounded-modal` | 20px | dialogs, alert dialogs, sheet edges |
| `rounded-full` | — | avatars, pills, status dots |

## Type scale

| Class | Size / line | Use |
| --- | --- | --- |
| `text-caption` | 12 / 16 | meta, counters, badges |
| `text-label` | 13 / 18 | labels, small buttons, table text |
| `text-copy` | 14 / 20 | body text, inputs, default buttons |
| `text-lead` | 16 / 24 | intros, section titles inside a card |
| `text-title` | 18 / 26 | modal title, card title |
| `text-headline` | 22 / 28 | page title (with `font-display`), wizard step heading |
| `text-display` | 28 / 34 | hero numbers, the start screen greeting |

Weights: 400 for text, 600 (`font-semibold`) for titles, labels and buttons. No arbitrary `text-[NNpx]`.

Font: Inter for everything; `font-display` (Inter Tight, `components/bots-app/fonts.ts`) for page titles
(`PageLayout`, `PageHeading`) and the landing headlines.

## Spacing

A 4px grid (Tailwind's default scale), with a few fixed rhythms:

- Page gutters: `px-4 sm:px-6 lg:px-8`; page header at least 72px high.
- Cards: `p-5` (dense) or `p-6`; wizard card `p-5 sm:p-8`.
- Modals: `p-6`, footer `gap-2`.
- Stacks: `gap-2` inside a field, `gap-3` between related items, `gap-4`/`gap-6` between groups, `gap-8`+
  between sections.
- Control heights: `h-8` (sm), `h-10` (md), `h-11` (lg, primary actions in flows).
