/* The demo's server: every demo page, built by Bun as it is asked for. Used by `bun run demo` and by
   `bun run shots`. */

import notFound from "../demo/404.html";
import errors from "../demo/errors.html";
import files from "../demo/files.html";
import inbox from "../demo/inbox.html";
import desk from "../demo/desk.html";
import index from "../demo/index.html";
import notes from "../demo/notes.html";
import settings from "../demo/settings.html";

/** The pages, by address: what the screenshots take, too. */
export const pages = ["/", "/notes", "/files", "/settings", "/inbox", "/desk", "/errors"] as const;

const icon = Bun.file(new URL("../src/icon.svg", import.meta.url));

function serve(port: number, hmr: boolean) {
  return Bun.serve({
    port,
    // This machine only, unless HOST names an address of it that others can reach (its tailnet one, say).
    hostname: process.env.HOST ?? "localhost",
    development: hmr ? { hmr: true, console: true } : false,
    routes: {
      "/": index,
      "/notes": notes,
      "/files": files,
      "/settings": settings,
      "/inbox": inbox,
      "/desk": desk,
      "/errors": errors,
      "/icon.svg": new Response(icon, { headers: { "content-type": "image/svg+xml" } }),
      // Anything else is the demo's Not found page.
      "/*": notFound,
    },
  });
}

/** Serves on the port asked for, or on any free one when that is taken. */
export function startDemo(port: number, { hmr = true } = {}) {
  try {
    return serve(port, hmr);
  } catch {
    return serve(0, hmr);
  }
}
