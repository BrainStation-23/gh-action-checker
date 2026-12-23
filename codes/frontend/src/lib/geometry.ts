// The shapes every drawing measures with.
export interface Size {
  width: number
  height: number
}
export interface Position {
  x: number
  y: number
}
export interface Rect extends Position, Size {}
/** from one place on a line to another */
export type Span = readonly [from: number, to: number]
