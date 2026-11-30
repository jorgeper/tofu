/* `bun run fonts`: copies tofu's fonts into src/fonts/ and writes src/fonts.css, from the Fontsource packages
   (dev dependencies only). Nunito for words, Manrope for big titles, JetBrains Mono for code, all variable (every weight in one file)
   and all under the SIL Open Font License. Each alphabet is its own file, and a browser downloads only the
   ones a page uses. */

import { mkdir, rm } from "node:fs/promises";

const fonts = [
  { pkg: "nunito", family: "Nunito" },
  { pkg: "manrope", family: "Manrope" },
  { pkg: "jetbrains-mono", family: "JetBrains Mono" },
];

const out = new URL("../src/fonts/", import.meta.url);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const faces: string[] = [];
for (const { pkg, family } of fonts) {
  const dir = new URL(`../node_modules/@fontsource-variable/${pkg}/`, import.meta.url);
  const version = (await Bun.file(new URL("package.json", dir)).json()).version;
  const css = await Bun.file(new URL("index.css", dir)).text();
  for (const m of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
    const body = m[1]!;
    const file = body.match(/url\(\.\/files\/([^)]+)\)/)![1]!;
    await Bun.write(new URL(file, out), Bun.file(new URL(`files/${file}`, dir)));
    const weight = body.match(/font-weight:\s*([^;]+);/)![1]!;
    const range = body.match(/unicode-range:\s*([^;]+);/)![1]!;
    faces.push(`@font-face {
  font-family: "${family}";
  font-style: normal;
  font-weight: ${weight};
  font-display: swap;
  src: url("./fonts/${file}") format("woff2");
  unicode-range: ${range};
}`);
  }
  await Bun.write(new URL(`OFL-${pkg}.txt`, out), Bun.file(new URL("LICENSE", dir)));
  console.log(`${family}: from @fontsource-variable/${pkg} ${version}`);
}

await Bun.write(
  new URL("../src/fonts.css", import.meta.url),
  `/* Tofu's fonts, shipped with tofu so no page asks another site for them: Nunito for words, Manrope for big titles
   and JetBrains Mono for code. Written by scripts/fonts.ts (bun run fonts), so change that, not this. Licences are in fonts/. */

${faces.join("\n\n")}
`,
);
