// Public, read-only JSON API. Never returns wallet addresses. No "list everyone" endpoint.
import { createServer, type Server } from "node:http";
import type { Legitname } from "./service.js";

export function startApi(service: Legitname, port: number): Server {
  const hits = new Map<string, { n: number; t: number }>();
  const server = createServer(async (req, res) => {
    res.setHeader("content-type", "application/json");
    res.setHeader("access-control-allow-origin", "*");
    const ip = req.socket.remoteAddress ?? "?";
    const now = Date.now();
    const h = hits.get(ip);
    if (h && now - h.t < 60_000) {
      if (++h.n > 60) { res.statusCode = 429; res.end(JSON.stringify({ error: "rate_limited" })); return; }
    } else hits.set(ip, { n: 1, t: now });

    try {
      const url = new URL(req.url ?? "/", "http://x");
      if (url.pathname === "/health") { res.end(JSON.stringify({ ok: true })); return; }
      if (url.pathname === "/activity") {
        res.setHeader("cache-control", "public, max-age=10");
        res.end(JSON.stringify(service.activity()));
        return;
      }
      if (url.pathname === "/stats") {
        res.setHeader("cache-control", "public, max-age=30");
        res.end(JSON.stringify(service.stats()));
        return;
      }
      if (url.pathname === "/check") {
        const q = url.searchParams.get("q") ?? "";
        res.end(JSON.stringify(await service.check(q.slice(0, 200))));
        return;
      }
      const m = url.pathname.match(/^\/profile\/([a-z0-9.]{3,23})$/i);
      if (m) { res.end(JSON.stringify(await service.profile(m[1]!, m[1]!))); return; }
      res.statusCode = 404;
      res.end(JSON.stringify({ error: "not_found" }));
    } catch (e) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: "internal" }));
    }
  });
  server.listen(port);
  return server;
}
