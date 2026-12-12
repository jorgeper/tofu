/** The classes of pages (pages.ts), without the page: which class a page and a stack of pages belong to, and
 *  which pages leave together. Nothing here touches the document, so it is tested as it is. */

type Ref = { kind: string; about?: string };
/** What a ref is, as far as its class goes: null when the page is no longer there. */
type Lookup<R extends Ref> = (ref: R) => { class?: string } | null;

/** The class of the page `ref` names, or null: it has none, or is no longer there. */
export const classOf = <R extends Ref>(pages: Lookup<R>, ref: R | undefined): string | null => (ref ? (pages(ref)?.class ?? null) : null);

/** The class a stack of pages belongs to: that of the last page in it that has one. */
export function stackClass<R extends Ref>(pages: Lookup<R>, stack: R[]): string | null {
  for (let i = stack.length - 1; i >= 0; i--) {
    const c = classOf(pages, stack[i]);
    if (c !== null) return c;
  }
  return null;
}

/** The class a stack of pages started with: that of the first page in it that has one. A page of the grid
 *  holds this class, whatever is opened in it after. */
export function firstClass<R extends Ref>(pages: Lookup<R>, stack: R[]): string | null {
  for (const ref of stack) {
    const c = classOf(pages, ref);
    if (c !== null) return c;
  }
  return null;
}

/** The end of `stack` that goes with its last page when that page leaves for a place of its own: the pages of
 *  its class, and those of no class opened among them. A stack of no class goes whole. */
export function classTail<R extends Ref>(pages: Lookup<R>, stack: R[]): R[] {
  const cls = stackClass(pages, stack);
  if (cls === null) return stack;
  let from = stack.length;
  for (let i = stack.length - 1; i >= 0; i--) {
    const c = classOf(pages, stack[i]);
    if (c === cls) from = i;
    else if (c !== null) break;
  }
  return stack.slice(from);
}
