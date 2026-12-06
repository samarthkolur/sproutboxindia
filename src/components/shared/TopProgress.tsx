"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const MAX_VISIBLE_MS = 10000;

/**
 * Should a click on this link show the loading bar? Only for a same-site link
 * that goes to a different page or query, opened in this tab.
 */
export function startsNavigation(
  link: Pick<HTMLAnchorElement, "href" | "target" | "hasAttribute" | "closest">,
  click: Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">,
  here: Pick<Location, "href" | "origin" | "pathname" | "search">
) {
  if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false;
  if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return false;
  if (link.closest("[data-no-global-loading]")) return false;
  const url = new URL(link.href, here.href);
  if (url.origin !== here.origin) return false;
  return url.pathname !== here.pathname || url.search !== here.search;
}

// Thin bar at the top of the viewport. Starts the moment an internal link is
// clicked and ends when the new page (or ?tab=) is on screen.
//
// The click listener runs in the CAPTURE phase on purpose: next/link calls
// preventDefault() on every click it handles, so a bubbling listener that
// skipped prevented clicks never saw a single <Link> navigation.
export function TopProgress() {
  const pathname = usePathname();
  const search = useSearchParams()?.toString();
  const [active, setActive] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setActive(false);
    if (timeout.current) clearTimeout(timeout.current);
  }, [pathname, search]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
      if (!link || !startsNavigation(link, event, window.location)) return;
      setActive(true);
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = setTimeout(() => setActive(false), MAX_VISIBLE_MS);
    }

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      if (timeout.current) clearTimeout(timeout.current);
    };
  }, []);

  if (!active) return null;

  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-leaf/25"
    >
      <div className="h-full w-1/3 animate-progress-sweep rounded-full bg-leaf shadow-[0_0_8px_rgb(var(--c-leaf))] motion-reduce:w-full motion-reduce:animate-none" />
    </div>
  );
}
