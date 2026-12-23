// React has the browser take a picture of the whole window for every page that holds a <ViewTransition>, also when none of
// them has anything to move. A picture holds the window still and has the style of the whole page worked out twice, so React
// gets one only when something travels: the root says `moving` then (lib/router.tsx). Without it React changes the page at
// once, the way it does in a browser that cannot take pictures. The app's own calls pass a function and always go through.
type Start = typeof document.startViewTransition

export function picturesOnlyWhenMoving(): void {
  if (!('startViewTransition' in document)) return
  const start: Start = document.startViewTransition.bind(document)
  document.startViewTransition = asked => {
    if (typeof asked === 'object' && !document.documentElement.classList.contains('moving')) throw new Error('nothing travels')
    return start(asked)
  }
}
