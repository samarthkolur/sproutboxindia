import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/admin/dashboard", search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

import { TopProgress, startsNavigation } from "./TopProgress";

function Page() {
  return (
    <>
      <TopProgress />
      {/* Like next/link: the link's own handler cancels the browser navigation. */}
      <a href="/admin/feedback" onClick={(e) => e.preventDefault()}>Feedback</a>
      <a href="/admin/feedback?tab=restaurants" onClick={(e) => e.preventDefault()}>Restaurant tab</a>
      <a href="/admin/dashboard">Here</a>
      <a href="https://example.com/x">Elsewhere</a>
      <a href="/admin/qc" target="_blank">New tab</a>
    </>
  );
}

describe("TopProgress", () => {
  beforeEach(() => {
    nav.pathname = "/admin/dashboard";
    nav.search = "";
    window.history.replaceState({}, "", "/admin/dashboard");
  });

  it("shows on a next/link-style click, even though the link prevented default", () => {
    render(<Page />);
    expect(screen.queryByRole("progressbar")).toBeNull();
    fireEvent.click(screen.getByText("Feedback"));
    expect(screen.getByRole("progressbar", { name: "Loading page" })).toBeInTheDocument();
  });

  it("goes away when the new page arrives, including a ?tab= change", () => {
    const { rerender } = render(<Page />);
    fireEvent.click(screen.getByText("Restaurant tab"));
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    nav.search = "tab=restaurants";
    rerender(<Page />);
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("stays hidden for the current page, other sites, new tabs and modifier clicks", () => {
    render(<Page />);
    fireEvent.click(screen.getByText("Here"));
    fireEvent.click(screen.getByText("Elsewhere"), { button: 0 });
    fireEvent.click(screen.getByText("New tab"));
    fireEvent.click(screen.getByText("Feedback"), { ctrlKey: true });
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("gives up after 10 seconds if the page never changes", () => {
    vi.useFakeTimers();
    render(<Page />);
    fireEvent.click(screen.getByText("Feedback"));
    act(() => vi.advanceTimersByTime(10_001));
    expect(screen.queryByRole("progressbar")).toBeNull();
    vi.useRealTimers();
  });
});

describe("startsNavigation", () => {
  const here = { href: "https://x.app/a?b=1", origin: "https://x.app", pathname: "/a", search: "?b=1" };
  const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
  const link = (href: string, extra: Partial<{ target: string; download: boolean; optOut: boolean }> = {}) => ({
    href,
    target: extra.target ?? "",
    hasAttribute: (name: string) => name === "download" && Boolean(extra.download),
    closest: () => (extra.optOut ? ({} as Element) : null),
  });

  it("is true only for another page or query on this site", () => {
    expect(startsNavigation(link("https://x.app/c"), click, here)).toBe(true);
    expect(startsNavigation(link("https://x.app/a?b=2"), click, here)).toBe(true);
    expect(startsNavigation(link("https://x.app/a?b=1#top"), click, here)).toBe(false);
    expect(startsNavigation(link("https://other.app/c"), click, here)).toBe(false);
    expect(startsNavigation(link("https://x.app/c", { download: true }), click, here)).toBe(false);
    expect(startsNavigation(link("https://x.app/c", { optOut: true }), click, here)).toBe(false);
    expect(startsNavigation(link("https://x.app/c"), { ...click, button: 1 }, here)).toBe(false);
  });
});
