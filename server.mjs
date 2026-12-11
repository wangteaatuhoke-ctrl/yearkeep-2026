// Local dev server — no Netlify account needed.
// Serves public/ and routes /api/* to the same Function handlers that run on
// Netlify. Without NETLIFY_DB_URL the data layer uses its in-memory store,
// so local saves vanish on restart (on Netlify they persist in the database).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import recaps from "./netlify/functions/recaps.mjs";
import recap from "./netlify/functions/recap.mjs";

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml" };
const port = Number(process.env.PORT || 8888);

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  const send = async (response) => {
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  };
  try {
    if (url.pathname === "/api/recaps" || url.pathname.startsWith("/api/recaps/")) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const request = new Request(url, {
        method: req.method,
        headers: req.headers,
        body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks),
      });
      const slug = url.pathname.split("/")[3];
      return send(await (slug ? recap(request, { params: { slug } }) : recaps(request)));
    }
    const path = url.pathname === "/" || url.pathname.startsWith("/r/") ? "/index.html" : url.pathname;
    const file = join("public", normalize(path).replace(/^(\.\.[/\\])+/, ""));
    const data = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not found");
  }
});
server.listen(port, () => console.log(`YearKeep 2026 local → http://localhost:${port}`));
