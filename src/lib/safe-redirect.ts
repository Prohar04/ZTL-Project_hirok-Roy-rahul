/** Returns `next` only if it is a path on this site, so links cannot redirect users elsewhere. */
export function safeRedirectPath(next: string | null, fallback = "/") {
  if (!next?.startsWith("/")) return fallback;
  const base = "http://localhost";
  try {
    const url = new URL(next, base);
    const path = url.pathname + url.search + url.hash;
    // "/..//evil.com" normalises to "//evil.com", which a browser treats as another host.
    return url.origin === base && !path.startsWith("//") ? path : fallback;
  } catch {
    return fallback;
  }
}
