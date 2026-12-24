// A small local web server with no dependencies.
//   node server.mjs [--port 8080] [--no-open]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function answer(req, res) {
  let name;
  try {
    name = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  const file = path.join(ROOT, name === "/" ? "index.html" : name);
  const inside = path.relative(ROOT, file);
  // nothing outside this folder, and no hidden files such as .git
  if (inside.startsWith("..") || path.isAbsolute(inside) || inside.split(path.sep).some((p) => p.startsWith("."))) {
    res.writeHead(404).end("Not found");
    return;
  }
  fs.stat(file, (err, s) => {
    if (err || !s.isFile()) {
      res.writeHead(404).end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
      "Content-Length": s.size,
      "Cache-Control": "no-cache",
    });
    if (req.method === "HEAD") res.end();
    else fs.createReadStream(file).pipe(res);
  });
}

/** Starts on the first free port from `port` on. Only this computer can reach it. */
export function start(port = 8080) {
  return new Promise((ok, no) => {
    const server = http.createServer(answer);
    let tries = 0;
    server.on("error", (e) => {
      if (e.code === "EADDRINUSE" && tries++ < 20) server.listen(++port, "127.0.0.1");
      else no(e);
    });
    server.on("listening", () => ok({ server, url: `http://localhost:${server.address().port}/` }));
    server.listen(port, "127.0.0.1");
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv.indexOf("--port");
  const { url } = await start(at > 0 ? +process.argv[at + 1] : +process.env.PORT || 8080);
  console.log(`\n  Gaze tracker is running:  ${url}\n  Use Chrome or Edge. Press Ctrl+C to stop.\n`);
  if (!process.argv.includes("--no-open") && !process.env.CI) {
    const [cmd, args] =
      process.platform === "win32"
        ? ["cmd", ["/c", "start", "", url]]
        : process.platform === "darwin"
          ? ["open", [url]]
          : ["xdg-open", [url]];
    spawn(cmd, args, { stdio: "ignore", detached: true })
      .on("error", () => {})
      .unref();
  }
}
