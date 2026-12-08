/** Colors for colleagues on the grid and in the Pessoas tab (canvas `Main`). */
export const COLLEAGUE_COLORS = [
  "#7C5CC4",
  "#C2477F",
  "#0F7C7A",
  "#315A80",
  "#45AD7E",
  "#5296D5",
  "#CA8A04",
  "#D9603B",
  "#8B5E3C",
  "#6B6A80",
] as const

/** A stable color per person (same id, same color, wherever it shows: tab row, grid, side by side). */
export function colleagueColor(userId: string): string {
  let hash = 0
  for (let i = 0; i < userId.length; i++) hash = (hash * 31 + userId.charCodeAt(i)) >>> 0
  return COLLEAGUE_COLORS[hash % COLLEAGUE_COLORS.length] ?? COLLEAGUE_COLORS[0]
}
