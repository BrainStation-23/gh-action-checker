import { useCallback, useState } from "react";
/** The width of an element, kept current. */
export function useWidth<Box extends HTMLElement>(): [(node: Box | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(0);
  const watch = useCallback((node: Box | null) => {
    if (!node) return undefined;
    setWidth(Math.round(node.clientWidth));
    const observer = new ResizeObserver(([entry]) => { if (entry) setWidth(Math.round(entry.contentRect.width)); });
    observer.observe(node);
    return () => { observer.disconnect(); };
  }, []);
  return [watch, width];
}
