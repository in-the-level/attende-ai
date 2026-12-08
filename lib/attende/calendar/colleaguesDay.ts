/** A timed block in one day column, in minutes from the column's (view zone) midnight. */
export type DayBlockInput = { id: string; startMin: number; endMin: number }

/** Where a block sits: `top`/`height` in px from the first shown hour, `left`/`width` in % of the column. */
export type DayBlockLayout = { id: string; top: number; height: number; left: number; width: number }

export type DayColumnOptions = {
  /** First minute shown at the top of the column (e.g. 8 * 60). */
  fromMin: number
  pxPerHour: number
  /** Short blocks are drawn at least this tall; overlaps are measured on the drawn height. */
  minHeight?: number
}

/**
 * Lays out one person's day column (side-by-side view): blocks that overlap (directly or through a
 * chain) share the column's width in sub-columns; each block takes the first sub-column that is
 * free at its start. Input order does not matter; the output follows the input order.
 */
export function layoutDayColumn(blocks: DayBlockInput[], options: DayColumnOptions): DayBlockLayout[] {
  const { fromMin, pxPerHour, minHeight = 18 } = options
  const pxPerMin = pxPerHour / 60
  const minMinutes = minHeight / pxPerMin

  const items = blocks.map((block, index) => {
    const start = block.startMin
    const end = Math.max(block.endMin, start)
    return { block, index, start, drawnEnd: Math.max(end, start + minMinutes), sub: 0 }
  })
  const sorted = [...items].sort((a, b) => a.start - b.start || b.drawnEnd - a.drawnEnd || a.index - b.index)

  const widths = new Map<number, number>()
  let cluster: typeof items = []
  let clusterEnd = -Infinity
  let subEnds: number[] = []
  const flush = () => {
    for (const item of cluster) widths.set(item.index, subEnds.length)
    cluster = []
    subEnds = []
    clusterEnd = -Infinity
  }
  for (const item of sorted) {
    if (cluster.length > 0 && item.start >= clusterEnd) flush()
    let sub = subEnds.findIndex((end) => end <= item.start)
    if (sub === -1) {
      sub = subEnds.length
      subEnds.push(item.drawnEnd)
    } else subEnds[sub] = item.drawnEnd
    item.sub = sub
    cluster.push(item)
    clusterEnd = Math.max(clusterEnd, item.drawnEnd)
  }
  flush()

  return items.map((item) => {
    const columns = widths.get(item.index) ?? 1
    const width = 100 / columns
    return {
      id: item.block.id,
      top: (item.start - fromMin) * pxPerMin,
      height: Math.max(minHeight, (item.block.endMin - item.start) * pxPerMin),
      left: item.sub * width,
      width,
    }
  })
}

/**
 * The hours a day column shows: `defaultFrom`–`defaultTo` (08–20), widened to whole hours so every
 * block of the day fits. Minutes in, hours out.
 */
export function dayHourRange(
  blocks: Pick<DayBlockInput, "startMin" | "endMin">[],
  defaultFrom = 8,
  defaultTo = 20
): { fromHour: number; toHour: number } {
  let fromHour = defaultFrom
  let toHour = defaultTo
  for (const block of blocks) {
    fromHour = Math.min(fromHour, Math.max(0, Math.floor(block.startMin / 60)))
    toHour = Math.max(toHour, Math.min(24, Math.ceil(block.endMin / 60)))
  }
  return { fromHour, toHour }
}
