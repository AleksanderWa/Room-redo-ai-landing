"use client";

import { useEffect } from "react";
import { captureEvent } from "@/lib/analytics";
import { shouldRedirectToAppStore } from "@/lib/iosRedirect";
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
      })
    ) {
      return;
    }

    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // ignore
    }

    const params = new URLSearchParams(window.location.search);
    const utm: Record<string, string> = {};
    for (const k of UTM_KEYS) {
      const v = params.get(k);
      if (v) utm[k] = v;
    }
    captureEvent(
      "ios_store_redirect",
      { referrer: document.referrer || null, ...utm },
      { send_instantly: true, transport: "sendBeacon" },
    );
    // location.replace: Back from the store must not bounce into a loop.
    window.setTimeout(() => window.location.replace(target), CAPTURE_GRACE_MS);
  }, []);

  return null;
}
