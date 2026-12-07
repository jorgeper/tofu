/** Where dictated words go in a field: between the text before the cursor and the text after it, with a space
 *  on each side where the words would otherwise run into what is there. Gives the field's new value and where
 *  the cursor goes, just after the words. */
export function placeWords(before: string, words: string, after: string): { value: string; caret: number } {
  const said = words.trim();
  if (!said) return { value: before + after, caret: before.length };
  const lead = before && !/\s$/.test(before) ? " " : "";
  const tail = after && !/^\s/.test(after) ? " " : "";
  const upTo = before + lead + said;
  return { value: upTo + tail + after, caret: upTo.length };
}
