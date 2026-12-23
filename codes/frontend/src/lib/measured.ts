// The one way a number of the data reaches the style sheets: as a variable. What it does there, a width, a place or a
// turn, is written in CSS (styles/measures.css has the usual ones), so no component holds a style.
type Measure = number | `url(${string})` | undefined

/** Attributes for an element: `{ v: 0.4 }` is `--v: 0.4` in CSS. What is undefined is left out. */
export const measured = (values: Readonly<Record<string, Measure>>) => ({
  style: Object.fromEntries(Object.entries(values).flatMap(([name, value]) => (value === undefined ? [] : [[`--${name}`, value]]))),
})
