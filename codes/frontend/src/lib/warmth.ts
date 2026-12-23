// How warm a share is, from a cool sky to a dawn: the ring on the home page, the flow of marks and the average wear it.
const [COOL, WAY] = [236, 166]
const [LOW, HIGH] = [0.2, 0.8]
/** The hue of a share between 0 and 1, in degrees. */
export const warmHue = (share: number) => Math.round(COOL + Math.min(1, Math.max(0, (share - LOW) / (HIGH - LOW))) * WAY)
const STEP = 5
/** The class of its colour in styles/hues.css. How light and how strong it is comes from the theme. */
export const warm = (share: number) => `hue-warm-${Math.round((warmHue(share) - COOL) / STEP)}`
const DAWN = 0.7
/** Along a road: as warm, up to a pink dawn. Past that a mark mixed with a dark ground turns brown. */
export const warmOnRoad = (share: number) => warm(share * DAWN)
