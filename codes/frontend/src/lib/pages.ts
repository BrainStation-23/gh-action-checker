// The pages of the menu.
export interface Place {
  href: string
  /** also the key of its name: nav.<icon> */
  icon: string
}
/** The colour a page is known by, by its icon: on its card, in the menu and on its own head. */
const HUES: Readonly<Record<string, string>> = {
  results: 'hue-chart-1',
  pulse: 'hue-chart-2',
  spark: 'hue-chart-6',
  play: 'hue-blue',
  trend: 'hue-tile-sky',
  report: 'hue-chart-5',
  route: 'hue-chart-4',
  sign: 'hue-tile-sky',
  paper: 'hue-tile-peach',
  api: 'hue-tile-violet',
  user: 'hue-chart-5',
  key: 'hue-chart-3',
}
export const pageHue = (icon: string): string => HUES[icon] ?? 'hue-chart-1'
