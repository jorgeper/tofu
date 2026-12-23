/** Which of a bar's links go to the page this is. */

/** One answer for each link. The path must be the page's own (a slash at its end does not matter), and when the
 *  link has a query, the page's address must have all of it: `?space=home` is not the page at `?space=work`.
 *  What else the address has (a sort, a search) does not matter. Of the links that match, those that name the
 *  most of the address win, so a plain `/` is not also the page at `/?space=home` when a link says that. */
export function currentLinks(hrefs: string[], here: string): boolean[] {
  const page = new URL(here);
  const named = hrefs.map((href) => matched(new URL(href, page), page));
  const most = Math.max(...named);
  return named.map((n) => n >= 0 && n === most);
}

/** How many parts of the page's query the link names, or -1 when it goes to another page. */
function matched(link: URL, page: URL): number {
  if (link.origin !== page.origin || path(link) !== path(page)) return -1;
  const asks = [...link.searchParams];
  return asks.every(([key, value]) => page.searchParams.getAll(key).includes(value)) ? asks.length : -1;
}

function path(url: URL): string {
  return url.pathname.replace(/\/$/, "");
}
