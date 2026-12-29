"use client";

// The site's shared chrome: the skip link, the header and the footer every
// page renders. The look lives in app/globals.css; nav, footer groups, brand
// mark and footer note come from the config each page passes in. The header
// reads the pathname itself, so aria-current never depends on the page.
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Brand, Footer, Header } from "@/components/Layout";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

// The header brand, as the approved home drawing carries it.
// The header brand, as the site's own name (the config title minus its
// qualifier), so the wordmark matches the page's h1.
const BRAND_NAME = "YouTube Language Learning Transcript Tool";

const clean = (path: string) => path.replace(/\/+$/, "") || "/";

function isCurrent(current: string | undefined, href: string): boolean {
  if (!current) return false;
  const here = clean(current);
  const target = clean(href);
  if (target === "/") return here === "/";
  return here === target || here.startsWith(`${target}/`);
}

export function SiteHeader({
  config,
  currentPath,
}: {
  config: SiteConfig;
  currentPath?: string;
}) {
  const pathname = usePathname();
  const ui = uiStringsFor(config.language ?? "en");
  const here = currentPath ?? pathname ?? undefined;
  return (
    <>
      <a className="ss-skip-link" href="#main">
        {ui.skipToContent}
      </a>
      <Header
        brand={
          <Brand
            name={BRAND_NAME}
            logo={
              config.brandLogo ? (
                <img
                  className="brand-logo"
                  src={config.brandLogo}
                  alt=""
                  width={32}
                  height={32}
                />
              ) : undefined
            }
          />
        }
        links={config.nav.map((item) => (
          <a
            key={item.href}
            href={item.href}
            aria-current={isCurrent(here, item.href) ? "page" : undefined}
          >
            {item.label}
          </a>
        ))}
        menuLabel={ui.menuLabel}
      />
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <Footer smallprint={config.footerNote ?? undefined}>
      {(config.footerGroups ?? []).map((group) => (
        <nav key={group.title} className="ss-footer-group" aria-label={group.title}>
          <h2>{group.title}</h2>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </Footer>
  );
}
