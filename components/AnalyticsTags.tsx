"use client";

// The site's own analytics loader (owner 2026-11-20: nothing is stamped by
// PageRenderer — the site's own code adds analytics with the owner's
// connected accounts). Renders nothing; on a production build it reads the
// owner's analyticsTags from lib/site-config.json and appends each vendor's
// script to <head> from a useEffect, so a preview (NEXT_PUBLIC_BUILD_ENV
// anything else) loads no tag at all and no tag is ever injected twice.
import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type PlausibleTag = { src?: string; domain?: string };
type AnalyticsTagsConfig = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: PlausibleTag | null;
};

// One injection per browser session, whatever remounts or re-hydrations run
// this effect again: the flag lives at module scope, and the marker attribute
// catches a second copy of the bundle under HMR.
let injected = false;

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    if (injected) return;
    const tags = (siteConfig as { analyticsTags?: AnalyticsTagsConfig | null }).analyticsTags;
    if (!tags) return;
    if (document.querySelector("script[data-shipsite-analytics]")) return;
    injected = true;

    const w = window as unknown as Record<string, unknown> & { dataLayer?: unknown[] };
    const append = (src: string) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.setAttribute("data-shipsite-analytics", "1");
      document.head.appendChild(script);
      return script;
    };

    // GA4 — the ordinary bootstrap as code, never as script text.
    if (typeof tags.ga4 === "string" && tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () {
        (w.dataLayer as unknown[]).push(arguments);
      };
      (w.gtag as (...args: unknown[]) => void)("js", new Date());
      (w.gtag as (...args: unknown[]) => void)("config", tags.ga4);
      append(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }

    // Google Tag Manager.
    if (typeof tags.gtm === "string" && tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      append(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }

    // Microsoft Clarity.
    if (typeof tags.clarity === "string" && tags.clarity) {
      w.clarity =
        (w.clarity as ((...args: unknown[]) => void) & { q?: unknown[] }) ||
        function () {
          const c = w.clarity as { q?: unknown[] };
          c.q = c.q || [];
          c.q.push(arguments);
        };
      append(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }

    // Cloudflare Web Analytics.
    if (typeof tags.cloudflare === "string" && tags.cloudflare) {
      const beacon = append("https://static.cloudflareinsights.com/beacon.min.js");
      beacon.setAttribute("data-cf-beacon", JSON.stringify({ token: tags.cloudflare }));
    }

    // Plausible (self-hosted src from the config, never written here).
    const plausible = tags.plausible;
    if (plausible && typeof plausible.src === "string" && plausible.src) {
      try {
        if (new URL(plausible.src).protocol === "https:") {
          const script = append(plausible.src);
          script.setAttribute("data-domain", plausible.domain || window.location.hostname);
        }
      } catch {
        // An unparseable address contributes no tag.
      }
    }
  }, []);

  return null;
}
