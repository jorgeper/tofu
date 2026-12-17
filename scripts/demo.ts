/* `bun run demo`: serves the demo pages on this machine and opens them in the browser. Bun builds the pages'
   scripts and styles as they are asked for, and reloads the page when a file changes.
   PORT=4000 bun run demo picks the port; --no-open leaves the browser alone. HOST=<an address of this
   machine> lets another machine open them, where the default is this machine only. */

import { startDemo } from "./server.ts";

const server = startDemo(Number(process.env.PORT ?? 3000));

console.log(`\n  🧊 tofu demo: ${server.url}\n`);

if (!process.argv.includes("--no-open")) {
  const opener = process.platform === "darwin" ? ["open"] : process.platform === "win32" ? ["cmd", "/c", "start", ""] : ["xdg-open"];
  try {
    Bun.spawn([...opener, server.url.href], { stdout: "ignore", stderr: "ignore" });
  } catch {
    // No browser to open here (a server, say): the address above is enough.
  }
}
