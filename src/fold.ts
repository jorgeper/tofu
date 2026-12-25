/** Which of a page's own buttons go under three dots where there is room for few. No DOM here: page-buttons.ts
 *  draws with it. A single one stays in sight: the dots would take the room it gives up. */
export function foldable<B extends { keep?: boolean }>(buttons: readonly B[]): B[] {
  const under = buttons.filter((b) => !b.keep);
  return under.length > 1 ? under : [];
}
