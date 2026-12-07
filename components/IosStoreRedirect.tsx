"use client";

import { useEffect } from "react";
import { captureEvent } from "@/lib/analytics";
import { isDocumentLoadOf, sanitizeReferrer, shouldRedirectToAppStore } from "@/lib/iosRedirect";
import { appStoreCampaignUrl } from "@/lib/site";

const SESSION_KEY = "roomredo_ios_redirected";

// Upper bound on waiting for the analytics event before leaving the page. The
// event goes out via sendBeacon, which survives navigation, so this is a short
// grace period rather than a wait for a response.
const CAPTURE_GRACE_MS = 250;

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "v"];

/**
 * Home page only: sends iOS visitors (TikTok / Instagram in-app browsers,
 * Safari) straight to the App Store listing, since almost all installs come
 * from the store. Never on articles (a user-agent redirect on content pages
 * risks a "sneaky redirect" flag) and never for bots, Android or desktop.
 * Escape hatches: `?stay=1`, an own-site referrer, once per session.
 * Renders nothing. Does nothing while the app is not live (no store URL).
 */
export default function IosStoreRedirect() {
  useEffect(() => {
    const target = appStoreCampaignUrl("ios-redirect");
    if (!target) return;

    // Only a real document load of the home page redirects. Reaching "/" by
    // tapping the logo on an article is client-side navigation: the navigation
    // entry still points at the article.
    const navEntry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const isDocumentLoad = isDocumentLoadOf(navEntry?.name, window.location.href);

    let alreadyRedirected = false;
    try {
      alreadyRedirected = sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      // sessionStorage can be unavailable (private mode): fall through.
    }

    if (
      !shouldRedirectToAppStore({
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints,
        search: window.location.search,
        referrer: document.referrer,
        siteHost: window.location.hostname,
        alreadyRedirected,
        isDocumentLoad,
      })
    ) {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const utm: Record<string, string> = {};
    for (const k of UTM_KEYS) {
      const v = params.get(k);
      if (v) utm[k] = v;
    }
    captureEvent(
      "ios_store_redirect",
      { referrer: sanitizeReferrer(document.referrer), ...utm },
      { send_instantly: true, transport: "sendBeacon" },
    );
    // location.replace: Back from the store must not bounce into a loop.
    // Cleared on unmount so a link tapped during the grace period isn't hijacked.
    // The session flag is written only when we actually leave, so a cancelled
    // run (Strict Mode, early navigation) doesn't use up the session.
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        // ignore
      }
      window.location.replace(target);
    }, CAPTURE_GRACE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return null;
}
