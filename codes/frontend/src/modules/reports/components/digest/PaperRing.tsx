// A ring drawn with lines, for paper: printers and PDF readers do not agree on the turning gradient of the one on screen.
const WAY = 'M18.89 81.11A44 44 0 1 1 81.11 81.11'

export const PaperRing = ({ share, hue }: { share: number; hue: string }) => (
  <svg className="paper-ring" viewBox="0 0 100 100" style={{ '--b': hue }} aria-hidden="true">
    <path d={WAY} />
    <path d={WAY} pathLength="100" strokeDasharray={`${share * 100} 200`} />
  </svg>
)
