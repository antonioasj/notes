import type { EventColor } from '@shared/types'

/** Written out in full so Tailwind can find every class name. */
export const eventColors: Record<EventColor, { chip: string; block: string; dot: string; swatch: string }> = {
  sky: {
    chip: 'bg-sky-500/20 text-sky-100',
    block: 'bg-sky-500/20 border-sky-400 text-sky-50 hover:bg-sky-500/30',
    dot: 'bg-sky-400',
    swatch: 'bg-sky-500'
  },
  emerald: {
    chip: 'bg-emerald-500/20 text-emerald-100',
    block: 'bg-emerald-500/20 border-emerald-400 text-emerald-50 hover:bg-emerald-500/30',
    dot: 'bg-emerald-400',
    swatch: 'bg-emerald-500'
  },
  amber: {
    chip: 'bg-amber-500/20 text-amber-100',
    block: 'bg-amber-500/20 border-amber-400 text-amber-50 hover:bg-amber-500/30',
    dot: 'bg-amber-400',
    swatch: 'bg-amber-500'
  },
  rose: {
    chip: 'bg-rose-500/20 text-rose-100',
    block: 'bg-rose-500/20 border-rose-400 text-rose-50 hover:bg-rose-500/30',
    dot: 'bg-rose-400',
    swatch: 'bg-rose-500'
  },
  violet: {
    chip: 'bg-violet-500/20 text-violet-100',
    block: 'bg-violet-500/20 border-violet-400 text-violet-50 hover:bg-violet-500/30',
    dot: 'bg-violet-400',
    swatch: 'bg-violet-500'
  }
}
