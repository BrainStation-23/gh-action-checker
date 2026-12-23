// The colour a page is known by, by its icon: on its card, in the menu and on its own head.
const HUES: Readonly<Record<string, string>> = {
  results: 'var(--chart-1)',
  pulse: 'var(--chart-2)',
  spark: 'var(--chart-6)',
  play: 'var(--blue)',
  trend: 'var(--tile-sky)',
  report: 'var(--chart-5)',
  route: 'var(--chart-4)',
  sign: 'var(--tile-sky)',
  paper: 'var(--tile-peach)',
  api: 'var(--tile-violet)',
}
export const pageHue = (icon: string): string => HUES[icon] ?? 'var(--chart-1)'
