import { icons } from "./icons.ts";

/** An icon's shapes, each its tag and its attributes: icons.ts keeps them as markup, one self-closing
 *  element after another. An unknown name has none. */
export function iconParts(name: string): [string, [string, string][]][] {
  const markup: string = (icons as Record<string, string>)[name] ?? "";
  return [...markup.matchAll(/<([a-z]+)((?:\s+[a-z][a-z0-9-]*="[^"]*")*)\s*\/>/g)].map((m) => [
    m[1]!,
    [...m[2]!.matchAll(/([a-z][a-z0-9-]*)="([^"]*)"/g)].map((a) => [a[1]!, a[2]!] as [string, string]),
  ]);
}
