"use client";

import { useSyncExternalStore } from "react";
import { useServerAudience } from "@/components/LocaleProvider";
import { AUDIENCE_COOKIE, audienceFromCookie, type Audience } from "@/lib/i18n";

export type { Audience };
const EVENT = "audience-change";

// One source of truth, a cookie: server-rendered pages (the case studies) read it too, and returning
// visitors see their mode from the first paint. ?view= links set it once (see AudienceToggle).
const read = (): Audience => audienceFromCookie(document.cookie.match(new RegExp(`(?:^|;\\s*)${AUDIENCE_COOKIE}=([^;]*)`))?.[1]);

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("focus", onChange); // another tab may have switched it meanwhile
  return () => { window.removeEventListener(EVENT, onChange); window.removeEventListener("focus", onChange); };
}

export function setAudience(next: Audience) {
  document.cookie = `${AUDIENCE_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  window.dispatchEvent(new Event(EVENT));
}

export function useAudience(): Audience {
  const server = useServerAudience();
  return useSyncExternalStore(subscribe, read, () => server);
}
