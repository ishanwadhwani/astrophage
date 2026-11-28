// Auth cookie helpers. No imports on purpose, so any module can use them
// without creating an import cycle.

/**
 * Flags for the auth-token cookie.
 * The cookie is set by this page on its own domain and only read by
 * middleware.ts on the same domain, so it is never cross-site.
 * API calls use the Bearer header, not this cookie.
 *   SameSite=Lax : sent on normal navigation, including links from email.
 *   Secure       : only when the page is served over HTTPS, so self-hosted
 *                  installs on plain http (e.g. http://10.0.0.5) still work.
 */
export const authCookieFlags = (protocol?: string): string => {
  const proto =
    protocol ?? (typeof window !== "undefined" ? window.location.protocol : "");
  const secure = proto === "https:" ? "; Secure" : "";
  return `path=/; SameSite=Lax${secure}`;
};

export const AUTH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60; // 7 days

export const clearAuthCookie = (): void => {
  document.cookie = `auth-token=; max-age=0; ${authCookieFlags()}`;
};
