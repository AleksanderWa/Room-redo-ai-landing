// Decides whether a home-page visitor is sent straight to the App Store.
// Pure (no DOM access) so it can be unit-tested; the client component feeds it
// the browser's values.

export type IosRedirectInput = {
  userAgent: string;
  maxTouchPoints: number;
  /** `location.search`, e.g. "?stay=1". */
  search: string;
  referrer: string;
  /** Our own hostname, to detect in-site navigation. */
  siteHost: string;
  /** Whether this browser session already redirected once. */
  alreadyRedirected: boolean;
  /** Whether the home page is the real document load (not reached by Next.js
   * client-side navigation, where `document.referrer` stays stale). */
  isDocumentLoad: boolean;
};

const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|pagespeed/i;

/** iPhone, iPad and iPod. iPadOS 13+ reports a Mac user agent, so a "Mac" with
 * a multi-touch screen is an iPad. */
export function isIosDevice(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

export function isBot(userAgent: string): boolean {
  return BOT_RE.test(userAgent);
}

function isOwnReferrer(referrer: string, siteHost: string): boolean {
  if (!referrer) return false;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    return host === siteHost.replace(/^www\./, "");
  } catch {
    return false;
  }
}

/** True when the document the browser originally loaded is the current page.
 * `navigationUrl` is the navigation timing entry's `name` (the URL of the real
 * document load); it does not change on client-side route changes. Compared on
 * the full URL minus the fragment, so landing on "/?stay=1", opening an article
 * and tapping the logo ("/") is not a document load of "/". Unknown (no entry)
 * is treated as a document load; the referrer check still applies. */
export function isDocumentLoadOf(navigationUrl: string | undefined, currentHref: string): boolean {
  if (!navigationUrl) return true;
  try {
    const nav = new URL(navigationUrl);
    const cur = new URL(currentHref);
    nav.hash = "";
    cur.hash = "";
    return nav.href === cur.href;
  } catch {
    return true;
  }
}

/** Origin + pathname of a referrer, without query string or fragment. */
export function sanitizeReferrer(referrer: string): string | null {
  if (!referrer) return null;
  try {
    const u = new URL(referrer);
    return u.origin + u.pathname;
  } catch {
    return null;
  }
}

export function shouldRedirectToAppStore(input: IosRedirectInput): boolean {
  if (input.alreadyRedirected) return false;
  if (!input.isDocumentLoad) return false;
  if (isBot(input.userAgent)) return false;
  if (!isIosDevice(input.userAgent, input.maxTouchPoints)) return false;
  if (new URLSearchParams(input.search).get("stay") === "1") return false;
  if (isOwnReferrer(input.referrer, input.siteHost)) return false;
  return true;
}
