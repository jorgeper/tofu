/* `bun run demo`: serves the demo pages on this machine and opens them in the browser. Bun builds the pages'
   scripts and styles as they are asked for, and reloads the page when a file changes.
   PORT=4000 bun run demo picks the port; --no-open leaves the browser alone. */

import index from "../demo/index.html";
import notes from "../demo/notes.html";
import settings from "../demo/settings.html";

const icon = Bun.file(new URL("../src/icon.svg", import.meta.url));

function serve(port: number) {
  return Bun.serve({
    port,
    hostname: "localhost",
    development: { hmr: true, console: true },
    routes: {
      "/": index,
      "/notes": notes,
      "/settings": settings,
      "/icon.svg": new Response(icon, { headers: { "content-type": "image/svg+xml" } }),
    },
    fetch: () => new Response("Not found", { status: 404 }),
  });
}

const wanted = Number(process.env.PORT ?? 3000);
let server: ReturnType<typeof serve>;
try {
  server = serve(wanted);
} catch {
  // That port is taken: any free one will do.
  server = serve(0);
}

console.log(`\n  🧊 tofu demo: ${server.url}\n`);

if (!process.argv.includes("--no-open")) {
  const opener = process.platform === "darwin" ? ["open"] : process.platform === "win32" ? ["cmd", "/c", "start", ""] : ["xdg-open"];
  try {
    Bun.spawn([...opener, server.url.href], { stdout: "ignore", stderr: "ignore" });
  } catch {
    // No browser to open here (a server, say): the address above is enough.
  }
}
