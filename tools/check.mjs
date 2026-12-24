// Runs the real page in a hidden Chrome or Edge and reports whether it works.
//   npm run check                                   the page opens and the face tracker starts
//   npm run check -- clip.mp4                       also reads the clip
//   npm run check -- clip.mp4 --to 30 --out out.mp4 reads the first 30 seconds and saves the finished video
//   add --lang ar for the Arabic page and video
// Needs Node.js 22 or newer. Set CHROME to the browser's path if it is not found.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { start } from "../server.mjs";

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf("--" + name);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const from = +(option("from") ?? 0);
const to = option("to");
const out = option("out");
const lang = option("lang") ?? "en";
const limit = +(option("limit") ?? 600);
const clip = args[0] && path.resolve(args[0]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (typeof WebSocket === "undefined") stop("This check needs Node.js 22 or newer. The program itself does not.");
if (clip && !fs.existsSync(clip)) stop("No such file: " + clip);

function stop(why) {
  console.error("FAILED  " + why);
  process.exit(1);
}
function findBrowser() {
  const { env } = process;
  const list = [
    env.CHROME,
    ...[env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA]
      .filter(Boolean)
      .flatMap((d) => [
        path.join(d, "Google/Chrome/Application/chrome.exe"),
        path.join(d, "Microsoft/Edge/Application/msedge.exe"),
      ]),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge",
  ];
  return list.find((p) => p && fs.existsSync(p));
}

const browser = findBrowser();
if (!browser) stop("Chrome or Edge was not found. Set CHROME to its path.");
const { server, url } = await start(8790);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gaze-check-"));
const child = spawn(
  browser,
  [
    "--headless=new",
    "--remote-debugging-port=0",
    "--user-data-dir=" + path.join(dir, "profile"),
    "--no-first-run",
    "--mute-audio",
    "--window-size=1440,900",
    "about:blank",
  ],
  { stdio: "ignore" },
);

let ws;
async function finish(code) {
  try {
    ws?.send(JSON.stringify({ id: 1e9, method: "Browser.close" }));
  } catch {}
  await Promise.race([new Promise((r) => child.once("exit", r)), sleep(4000)]);
  child.kill();
  server.close();
  await sleep(300);
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {}
  process.exit(code);
}

try {
  // the browser writes the port it chose into its profile
  const portFile = path.join(dir, "profile", "DevToolsActivePort");
  for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await sleep(100);
  await sleep(200);
  const port = fs.readFileSync(portFile, "utf8").split("\n")[0];
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = () => no(Error("no connection to the browser")))));

  let n = 0;
  const waiting = new Map();
  const errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      if (w) m.error ? w[1](Error(m.error.message)) : w[0](m.result);
    } else if (m.method === "Runtime.exceptionThrown") {
      errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    }
  };
  const send = (method, params = {}) =>
    new Promise((ok, no) => {
      waiting.set(++n, [ok, no]);
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const run = async (code) => {
    const r = await send("Runtime.evaluate", {
      expression: `(async()=>{${code}})()`,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (code, seconds, what) => {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(100)) {
      const v = await run(code).catch(() => null);
      if (v) return v;
    }
    const said = await run(
      `return document.getElementById('msg').textContent||document.getElementById('upmsg').textContent`,
    ).catch(() => "");
    throw Error(`${what} took longer than ${seconds} s. The page says: ${said}`);
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("DOM.enable");
  await send("Page.navigate", { url });
  await until(`return typeof __gaze!=='undefined'`, 20, "Opening the page");
  const how = await until(
    `return Chip.on?'graphics chip (fast)':Judge.w||Readers.n?'processor (slower)':''`,
    90,
    "Starting the face tracker",
  );
  console.log("OK  the page opens, the face tracker runs on the " + how);

  await run(`__gaze.lang(${JSON.stringify(lang)})`);
  if ((await run(`return __gaze.state().lang`)) !== lang) throw Error("there is no language " + lang + ". Use en or ar.");

  if (clip) {
    const { root } = await send("DOM.getDocument");
    const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector: "#file" });
    await send("DOM.setFileInputFiles", { nodeId, files: [clip] });
    await until(`return document.body.dataset.view==='trim'`, 60, "Opening the clip");
    if (from || to) await run(`__gaze.part(${from},${to ? +to : "Infinity"})`);
    const t = Date.now();
    await run(`document.getElementById('goread').click()`);
    await until(`return document.body.dataset.view==='edit'&&__gaze.state().phase==='ready'`, limit, "Reading the clip");
    const s = await run(
      `const s=__gaze.state();return {people:s.people.length,shots:s.shots,says:document.getElementById('msg').textContent}`,
    );
    console.log(
      `OK  read in ${((Date.now() - t) / 1000).toFixed(1)} s: ${s.people} people, ${s.shots} shots. The page says: ${s.says}`,
    );

    if (out) {
      const saved = path.join(dir, "saved");
      fs.mkdirSync(saved);
      await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: saved });
      await run(`document.getElementById('export').click()`);
      await until(`return __gaze.state().phase==='ready'&&!!__gaze.state().blob`, limit, "Making the video");
      let file;
      for (let i = 0; i < 300 && !file; i++) {
        await sleep(100);
        file = fs.readdirSync(saved).find((f) => /\.(mp4|webm)$/.test(f));
      }
      if (!file) throw Error("the finished video was not saved");
      fs.copyFileSync(path.join(saved, file), path.resolve(out));
      console.log(`OK  saved ${path.resolve(out)} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB)`);
    }
  }
  if (errors.length) throw Error("errors on the page:\n" + errors.join("\n"));
  await finish(0);
} catch (e) {
  console.error("FAILED  " + e.message);
  await finish(1);
}
