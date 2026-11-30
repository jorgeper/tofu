import { icon } from "./icon.ts";

/** Which page numbers a pager shows: the first, the last, and the ones around the current page, with a gap
 *  where pages are left out. pageList(5, 10) is [1, "gap", 4, 5, 6, "gap", 10]. */
export function pageList(page: number, pages: number): (number | "gap")[] {
  const shown = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  // A gap of one page is that page: "1 2 3" reads better than "1 … 3".
  for (const n of [2, pages - 1]) if (shown.has(n - 1) && shown.has(n + 1)) shown.add(n);
  const sorted = [...shown].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  for (const n of sorted) {
    const last = out[out.length - 1];
    if (typeof last === "number" && n - last > 1) out.push("gap");
    out.push(n);
  }
  return out;
}

export type PagerOptions = {
  page: number;
  pages: number;
  /** Links to each page, for a server-drawn list. */
  href?: (page: number) => string;
  /** Or a press goes to the page here, for a list drawn in the page. */
  onPage?: (page: number) => void;
};

/** Fills a <nav class="t-pager"> with Previous, the page numbers and Next. On a phone the numbers give way
 *  to "Page 3 of 10". */
export function drawPager(nav: HTMLElement, { page, pages, href, onPage }: PagerOptions) {
  nav.classList.add("t-pager");
  if (!nav.hasAttribute("aria-label")) nav.setAttribute("aria-label", "Pages");
  const go = (n: number, label: string, cls: string, current = false): HTMLElement => {
    const link = href ? document.createElement("a") : document.createElement("button");
    link.className = cls;
    link.textContent = label;
    if (cls.includes("t-pager-prev") || cls.includes("t-pager-next")) {
      // The words go on a phone, where the arrows say enough.
      const word = document.createElement("span");
      word.className = "t-pager-word";
      word.textContent = label;
      link.replaceChildren(word);
      link.setAttribute("aria-label", `${label} page`);
      if (cls.includes("prev")) link.prepend(icon("chevron-left", 16));
      else link.append(icon("chevron-right", 16));
    }
    const off = n < 1 || n > pages || current;
    if (link instanceof HTMLAnchorElement) {
      if (!off) link.href = href!(n);
    } else {
      link.type = "button";
      if (!off) link.addEventListener("click", () => onPage?.(n));
    }
    if (current) link.setAttribute("aria-current", "page");
    else if (off) link.setAttribute("aria-disabled", "true");
    return link;
  };
  const prev = go(page - 1, "Previous", "t-btn small quiet t-pager-prev");
  prev.setAttribute("rel", "prev");
  const next = go(page + 1, "Next", "t-btn small quiet t-pager-next");
  next.setAttribute("rel", "next");
  const numbers = document.createElement("span");
  numbers.className = "t-pager-pages";
  for (const n of pageList(page, pages)) {
    if (n === "gap") {
      const gap = document.createElement("span");
      gap.className = "t-pager-gap";
      gap.textContent = "…";
      numbers.append(gap);
    } else {
      const link = go(n, String(n), "t-pager-page", n === page);
      link.setAttribute("aria-label", `Page ${n}`);
      numbers.append(link);
    }
  }
  const now = document.createElement("span");
  now.className = "t-pager-now";
  now.textContent = `Page ${page} of ${pages}`;
  nav.replaceChildren(prev, numbers, now, next);
}
