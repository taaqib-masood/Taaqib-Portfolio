"use client";

import { useEffect, useState } from "react";

/**
 * True while the page scrolls down past `threshold`; false again on any scroll up or near the top.
 * Lets fixed page controls step aside so they never sit on top of what the visitor is reading.
 */
export function useHideOnScroll(threshold = 120) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8) return; // ignore jitter
      setHidden(y > last && y > threshold);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return hidden;
}
