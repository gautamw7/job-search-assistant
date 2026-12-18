import { useEffect, useState } from "react";

const isVisible = () => document.visibilityState !== "hidden";

/** False while the window or tab is hidden. Used to pause background polling. */
export function usePageVisible(): boolean {
  const [visible, setVisible] = useState(isVisible);
  useEffect(() => {
    const onChange = () => setVisible(isVisible());
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  return visible;
}
