// What the global loading card should do for a click.
//  "page"   a link to another page or query on this site: stay up until it arrives
//  "action" a button or other link: show briefly (it may not change page)
//  null     nothing (new tab, other site, same page, mail/phone links)
export type LoadingKind = "page" | "action" | null;

export function linkLoadingKind(href: string, target: string, here: { href: string; origin: string; pathname: string; search: string }): LoadingKind {
  if (target && target !== "_self") return null;
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return null;
  let url: URL;
  try {
    url = new URL(href, here.href);
  } catch {
    return null;
  }
  if (url.origin !== here.origin) return null;
  if (url.pathname === here.pathname && url.search === here.search) return null;
  return "page";
}
