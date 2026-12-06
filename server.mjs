import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("dist");
const port = Number(process.env.PORT || 10000);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

const config = JSON.stringify({
  url: process.env.VITE_SUPABASE_URL || "",
  publishableKey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY || ""
});

createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    let file = path.resolve(root, "." + pathname);
    if (!file.startsWith(root + path.sep) && file !== path.join(root, "index.html")) {
      res.writeHead(403).end("Forbidden");
      return;
    }

    try {
      const info = await stat(file);
      if (info.isDirectory()) file = path.join(file, "index.html");
    } catch {
      file = path.join(root, "index.html");
    }

    let body = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    if (path.basename(file) === "index.html") {
      body = body.toString("utf8").replace("</head>", `<script>window.__CHESSGOATED_CONFIG__=${config};</script></head>`);
    }

    res.writeHead(200, {
      "Content-Type": types[ext] || "application/octet-stream",
      "Cache-Control": ext === ".html" ? "no-store" : "public, max-age=31536000, immutable"
    });
    res.end(body);
  } catch {
    res.writeHead(500).end("Server error");
  }
}).listen(port, "0.0.0.0", () => {
  console.log("ChessGoated listening on " + port);
});
