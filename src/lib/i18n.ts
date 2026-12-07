export type Locale = "en" | "ar";
export const LOCALE_COOKIE = "lang";
export type Dictionary = Record<string, string>;

export const localeFromCookie = (value: string | undefined): Locale => (value === "ar" ? "ar" : "en");

/** Reading mode, also a cookie so server-rendered pages show it from the first paint. Technical by default. */
export type Audience = "tech" | "plain";
export const AUDIENCE_COOKIE = "audience";
export const audienceFromCookie = (value: string | undefined): Audience => (value === "plain" ? "plain" : "tech");

/** English text is the key; anything without a translation falls back to English, never blank. */
export const translate = (dict: Dictionary | null, s: string) => (dict && dict[s]) || s;
