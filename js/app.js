{
  const $ = (i) => document.getElementById(i),
    mkc = (w, h, o) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return [c, c.getContext("2d", o)];
    };
  const cv = $("cv"),
    cx = cv.getContext("2d");
  const [tiny, tx] = mkc(32, 18, { willReadFrequently: true });
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";
  const D = 180 / Math.PI,
    FONT = '"Instrument Sans","IBM Plex Sans Arabic",Arial,sans-serif',
    hyp = Math.hypot,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, k) => a + (b - a) * k;
  const fmt = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"),
    told = new Map(),
    /* writes a text that can be written again when the language changes. s is the English text, or a function that gives the text */
    tell = (id, s, ...values) => {
      const words = typeof s === "function" ? s : () => (s ? tr(s, ...values) : "");
      told.set(id, words);
      $(id).textContent = words();
    },
    say = (s) => tell("msg", s);
  const RL = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7],
    RR = [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249],
    KEEP = [...RL, ...RR, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477];
  const AT = Object.fromEntries(KEEP.map((v, i) => [v, i]));

  /* ---------- choices ---------- */
  const EYES = {
    hazel: ["Hazel", "#e2a763", "#6f927c"],
    steel: ["Steel", "#cfdcdd", "#6c93a6"],
    moss: ["Moss", "#c9c37a", "#5c9a74"],
    umber: ["Umber", "#f0a673", "#96604a"],
  };
  const LINES = { "#ffffff": "White", "#f2bd78": "Amber", "#a8d5b5": "Sage", "#a6cfe4": "Steel", "#ff9f86": "Coral" };
  /* plate, text, quiet text, bar track */
  const CARDS = {
    dark: ["Dark", "rgba(11,14,13,.84)", "#f3f5f1", "#a9b2ac", "rgba(255,255,255,.15)"],
    light: ["Light", "rgba(245,246,243,.94)", "#131615", "#59625d", "rgba(19,22,21,.14)"],
    clear: ["Clear", "rgba(11,14,13,.42)", "#ffffff", "#dfe4e0", "rgba(255,255,255,.24)"],
  };
  const STY = { thin: "Solid", dots: "Dotted", point: "Dot only" },
    WEIGHTS = { fine: ["Fine", 0.7], medium: ["Medium", 1], bold: ["Bold", 1.45] },
    SHOW = { eyes: "Eyes box", nums: "Measurements box", face: "Face marks" };
  const opt = {
    lang: /^ar\b/i.test(navigator.language) ? "ar" : "en",
    eye: "hazel",
    line: "#ffffff",
    card: "dark",
    style: "thin",
    weight: "medium",
    eyes: true,
    nums: true,
    face: true,
  };
  try {
    const o = JSON.parse(localStorage.gazeOpt2 || "{}");
    for (const k in opt) if (typeof o[k] === typeof opt[k]) opt[k] = o[k];
  } catch {}
  if (!Words.names[opt.lang]) opt.lang = "en";
  Words.now = opt.lang;
  if (!EYES[opt.eye]) opt.eye = "hazel";
  if (!CARDS[opt.card]) opt.card = "dark";
  if (!STY[opt.style]) opt.style = "thin";
  if (!WEIGHTS[opt.weight]) opt.weight = "medium";
  if (!LINES[opt.line]) opt.line = "#ffffff";
  const set = (k, v) => {
    /* a video that is being made keeps one look from its first frame to its last */
    if (phase === "export" && k !== "eye") return;
    opt[k] = v;
    if ((k === "eyes" || k === "nums") && phase === "ready" && plan.length) makePlan();
    try {
      localStorage.gazeOpt2 = JSON.stringify(opt);
    } catch {}
    paint();
    redraw();
  };
  const btn = (label, on, fn, c) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-pressed", on);
    if (c) {
      b.style.setProperty("--c", c);
      b.setAttribute("aria-label", label);
      b.title = label;
    } else b.textContent = label;
    b.onclick = fn;
    return b;
  };
  const tog = (label, on, fn) => {
    const b = btn(label, on, fn);
    b.removeAttribute("aria-pressed");
    b.setAttribute("role", "switch");
    b.setAttribute("aria-checked", on);
    return b;
  };
  function fill(el, list, anew) {
    const old = [...el.children];
    if (!anew && old.length === list.length && old.every((o, i) => o.textContent === list[i].textContent)) {
      old.forEach((o, i) => {
        for (const a of ["aria-pressed", "aria-checked"]) if (list[i].hasAttribute(a)) o.setAttribute(a, list[i].getAttribute(a));
        o.onclick = list[i].onclick;
      });
      return;
    }
    const i = old.indexOf(document.activeElement);
    el.replaceChildren(...list);
    if (i >= 0) el.children[i]?.focus();
  }
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  function paint(anew) {
    document.documentElement.dataset.eye = opt.eye;
    const E = EYES[opt.eye];
    F("set", { i: rgb(E[1]), o: rgb(E[2]) });
    fill(
      $("irises"),
      Object.entries(EYES).map(([k, v]) => {
        const b = btn(
          tr(v[0]),
          opt.eye === k,
          () => {
            set("eye", k);
            if (plan.length) strip();
            burst(1);
          },
          v[1],
        );
        b.style.setProperty("--a", v[1]);
        b.style.setProperty("--b", v[2]);
        return b;
      }),
      anew,
    );
    fill(
      $("lines"),
      Object.entries(LINES).map(([k, v]) => btn(tr(v), opt.line === k, () => set("line", k), k)),
      anew,
    );
    fill(
      $("cards"),
      Object.entries(CARDS).map(([k, v]) => btn(tr(v[0]), opt.card === k, () => set("card", k))),
    );
    fill(
      $("styles"),
      Object.entries(STY).map(([k, v]) => btn(tr(v), opt.style === k, () => set("style", k))),
    );
    fill(
      $("weights"),
      Object.entries(WEIGHTS).map(([k, v]) => btn(tr(v[0]), opt.weight === k, () => set("weight", k))),
    );
    fill(
      $("shows"),
      Object.entries(SHOW).map(([k, v]) => tog(tr(v), opt[k], () => set(k, !opt[k]))),
    );
    for (const id of ["lang", "langs"])
      fill(
        $(id),
        Object.entries(Words.names).map(([k, v]) => {
          const b = btn(v, opt.lang === k, () => speak(k));
          b.lang = k;
          return b;
        }),
      );
  }

  /* ---------- the iris and the three screens ---------- */
  const body = document.body,
    still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let send = null,
    worker = null,
    R = 300,
    over = false,
    hot = false,
    moved = 0,
    far = 0,
    lastP = [0, 0];
  const waiting = [];
  function F(m, ...a) {
    send ? send(m, ...a) : waiting.push([m, ...a]);
  }
  {
    const c = $("field"),
      begin = (fn) => {
        send = fn;
        for (const [m, ...a] of waiting.splice(0)) fn(m, ...a);
      };
    const here = () => {
      try {
        const f = Field(c);
        begin(f ? (m, ...a) => f[m](...a) : () => {});
      } catch (e) {
        console.error(e);
        begin(() => {});
      }
    };
    try {
      const w = Field.worker();
      let done = false;
      const no = () => {
          if (!done) {
            done = true;
            w.terminate();
            here();
          }
        },
        k = setTimeout(no, 1500);
      w.onerror = no;
      w.onmessage = (e) => {
        if (done) return;
        clearTimeout(k);
        if (!e.data) return no();
        done = true;
        const o = c.transferControlToOffscreen();
        w.postMessage(["init", o], [o]);
        begin((m, ...a) => w.postMessage([m, ...a]));
      };
      w.postMessage(["ping"]);
    } catch {
      here();
    }
  }
  F("calm", still);
  const mid = () => [innerWidth / 2, innerHeight / 2],
    burst = (s) => F("ripple", ...mid(), s);
  function lean(x, y) {
    F("set", { l: [x, y] });
    const st = document.documentElement.style;
    st.setProperty("--lx", x.toFixed(1) + "px");
    st.setProperty("--ly", y.toFixed(1) + "px");
    const n = hyp(x, y) || 1,
      k = Math.min(5, n * 0.16) / n;
    st.setProperty("--mx", (x * k).toFixed(1) + "px");
    st.setProperty("--my", (y * k).toFixed(1) + "px");
  }
  function aim() {
    const v = body.dataset.view,
      w = innerWidth,
      h = innerHeight;
    let c = mid();
    if (v === "hero" || v === "up") {
      R = v === "hero" ? Math.min(w * 0.445, h * 0.35) : Math.min(w * 0.46, h * 0.375);
      document.documentElement.style.setProperty("--R", R + "px");
      const k = R * (over ? 0.9 : hot ? 1.045 : 1);
      F("set", { c, h: [k, k], p: 2, e: over ? 0.7 : hot ? 0.35 : 0.12, k: 0, g: 0, a: 1 });
    } else if (v === "scan" || v === "trim") {
      const r = $(v === "scan" ? "box" : "trimbox").getBoundingClientRect(),
        q = w < 600 ? 14 : 26;
      c = [r.left + r.width / 2, r.top + r.height / 2];
      F("set", { c, h: [r.width / 2 + q, r.height / 2 + q], p: 9, e: 0.45, k: v === "scan" ? 1 : 0, a: 1 });
    } else F("set", { h: [w * 0.8, h * 0.8], a: 0, k: 0 });
  }
  function view(v) {
    if (v !== "edit") Full.set(false);
    body.dataset.view = v;
    $("hero").inert = v !== "hero";
    $("up").inert = v !== "up";
    aim();
  }
  /* the video slides from the pupil to its place on the desk */
  async function morph(v) {
    if (!document.startViewTransition || still || document.hidden) return view(v);
    const t = document.startViewTransition(() => view(v));
    t.ready.catch(() => {});
    t.finished.catch(() => {});
    await t.updateCallbackDone;
  }
  const size = () => {
    F("size", innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
    aim();
  };
  addEventListener("resize", size);
  addEventListener("pointermove", (e) => {
    const v = body.dataset.view;
    if (v === "edit") return;
    const x = e.clientX,
      y = e.clientY;
    moved = performance.now();
    F("ptr", x, y, v === "scan" ? 0.6 : 1);
    far += hyp(x - lastP[0], y - lastP[1]);
    lastP = [x, y];
    if (far > 150) {
      far = 0;
      F("ripple", x, y, 0.34);
    }
    if (v !== "scan" && v !== "trim") {
      const [a, b] = mid(),
        dx = x - a,
        dy = y - b,
        n = hyp(dx, dy) || 1,
        k = R * 0.1 * Math.min(1, n / (R * 1.5));
      lean((dx / n) * k, (dy / n) * k);
    }
  });
  document.documentElement.addEventListener("pointerleave", () => F("ptr", ...lastP, 0));
  addEventListener("pointerdown", (e) => {
    if (body.dataset.view !== "edit") F("ripple", e.clientX, e.clientY, 1);
  });
  /* left alone, the eye looks around by itself */
  let beat = 0;
  setInterval(() => {
    const v = body.dataset.view;
    if (still || document.hidden || v === "edit" || v === "scan" || v === "trim" || performance.now() - moved < 2600) return;
    const a = Math.random() * 6.28,
      k = R * 0.1 * (Math.random() < 0.25 ? 0 : 1);
    lean(Math.cos(a) * k, Math.sin(a) * k * 0.7);
    if (++beat % 3 === 0) burst(0.5);
  }, 1500);
  $("start").onpointerenter = () => {
    hot = true;
    aim();
  };
  $("start").onpointerleave = () => {
    hot = false;
    aim();
  };
  $("start").onclick = (e) => {
    hot = false;
    burst(1.5);
    view("up");
    if (!e.detail) $("file").focus({ preventScroll: true });
  };
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && body.dataset.view === "up") view("hero");
  });

  /* ---------- engine ---------- */
  let pct = 0,
    phase = "empty",
    ready = false;
  const wake = () =>
    (async () => {
      let got = 0;
      ready = false;
      const get = async (p) => {
        const r = await fetch(p);
        if (!r.ok) throw Error(p);
        const rd = r.body.getReader(),
          a = [];
        for (;;) {
          const { done, value } = await rd.read();
          if (done) break;
          a.push(value);
          got += value.length;
          pct = Math.min(99, Math.round((got / Readers.total) * 100));
          if (phase === "load") status(tr("Loading the tracker"), pct);
        }
        return new Blob(a).arrayBuffer();
      };
      get.again = () => {
        got = 0;
      };
      await Readers.start(KEEP, get);
      ready = true;
    })();
  let engine = wake();
  engine.catch((e) => {
    console.error(e);
    oops("The tracker couldn't start here. Try an up-to-date Chrome or Edge.");
  });
  function status(t, p, l = "") {
    $("st").textContent = t;
    $("pc").textContent = Math.round(p) + "%";
    $("live").textContent = l;
    $("read").setAttribute("aria-valuenow", Math.round(p));
    F("set", { g: p / 100 });
  }
  function oops(t) {
    tell("upmsg", t);
    $("upmsg").classList.add("oops");
    view("up");
  }

  let W = 0,
    H = 0,
    U = 1,
    G = 1,
    FPS = 30,
    clip = null,
    tiles = [],
    small = [],
    tracks = [],
    shots = [],
    FT = [],
    DT = [],
    PT = [],
    people = [],
    faces = 0,
    sel = -1,
    plan = [],
    begin = 0,
    endAt = 0,
    cur = 0,
    job = 0,
    url = null,
    blob = null,
    source = null,
    ext = "mp4",
    actx = null,
    adest = null,
    rec = null;
  /* where the frame being drawn comes from: the player, or one decoded frame */
  let pic = video;

  /* eye direction inside the head: iris offset between the corners, blended with the model's own look scores */
  function eyes(f) {
    const m = f.m,
      b = f.bs,
      P = (k) => [f.p[2 * AT[k]], f.p[2 * AT[k] + 1]],
      n = hyp(m[0], m[1]) || 1,
      ax = [m[0] / n, -m[1] / n];
    const off = (o, i, c) => {
      const A = P(o),
        B = P(i),
        I = P(c),
        w = hyp(A[0] - B[0], A[1] - B[1]) || 1;
      const u = [(A[0] - B[0]) / w, (A[1] - B[1]) / w],
        s = u[0] * ax[0] + u[1] * ax[1] < 0 ? -1 : 1,
        ux = u[0] * s,
        uy = u[1] * s,
        ix = I[0] - (A[0] + B[0]) / 2,
        iy = I[1] - (A[1] + B[1]) / 2;
      return [(ix * ax[0] + iy * ax[1]) / (w * 0.4), w, (ix * uy - iy * ux) / (w * 0.4)];
    };
    const [l, lw, lv] = off(33, 133, 468),
      [r, rw, rv] = off(263, 362, 473),
      gv = (lv * lw * lw + rv * rw * rw) / (lw * lw + rw * rw),
      geo = (l * lw * lw + r * rw * rw) / (lw * lw + rw * rw); /* the eye nearer the lens is wider and counts more */
    const shut = (b.eyeBlinkLeft + b.eyeBlinkRight) / 2,
      bl = (b.eyeLookOutLeft - b.eyeLookInLeft + (b.eyeLookInRight - b.eyeLookOutRight)) / 2;
    /* far away the irises cannot be read, there the head alone shows the direction */
    const near = f.far ? 0 : clamp((f.s * G - 26) / 40, 0, 1);
    return {
      ex: near * (0.6 * Math.asin(clamp(geo, -0.8, 0.8)) + 0.4 * bl * 0.75),
      ey:
        near *
        (0.4 * (((b.eyeLookUpLeft + b.eyeLookUpRight - (b.eyeLookDownLeft + b.eyeLookDownRight)) / 2) * 0.6 + 0.35 * shut) +
          0.72 * (gv - 0.05)),
      blink: shut * near,
      j: b.jawOpen + b.mouthFunnel * 0.5 + b.mouthLowerDownLeft * 0.5,
    };
  }
  function makeTiles() {
    const m = Math.min(W, H),
      grid = (s) => {
        const o = [],
          nx = Math.max(1, Math.ceil((W - s) / (s * 0.6)) + 1),
          ny = Math.max(1, Math.ceil((H - s) / (s * 0.6)) + 1);
        for (let j = 0; j < ny; j++)
          for (let i = 0; i < nx; i++)
            o.push([nx > 1 ? ((W - s) * i) / (nx - 1) : (W - s) / 2, ny > 1 ? ((H - s) * j) / (ny - 1) : (H - s) / 2, s]);
        return o;
      };
    tiles = [[Math.min(0, (W - H) / 2), Math.min(0, (H - W) / 2), Math.max(W, H)], ...grid(m)];
    small = grid(m * 0.6);
  }

  /* every frame with its time. The file is decoded directly; anything else is stepped through in the player */
  async function* pictures(a, z, soft) {
    if (clip) {
      for await (const f of Clip.frames(clip, a, z - 0.001, soft)) yield [f.timestamp / 1e6, f];
      return;
    }
    for (let i = 0, t; (t = a + i / FPS) < z - 0.001; i++) {
      await seek(Math.min(video.duration - 0.001, t + 0.4 / FPS));
      yield [t, await createImageBitmap(video)];
    }
  }
  /* the small picture of a frame, for finding cuts */
  const dots = (f, d) => {
    if (d) return d;
    tx.drawImage(f, 0, 0, 32, 18);
    return tx.getImageData(0, 0, 32, 18).data;
  };

  /* one person inside one shot */
  function sight(f, x, s) {
    /* something here was already found not to be a face: a new sighting starts with that against it */
    const no = (shots[s].no || []).some((q) => hyp(q[0] - f.x, q[1] - f.y) < 0.7 * q[2]),
      t = { shot: s, at: new Map(), sure: no ? [0.1, 0.1] : [], keys: [], best: null, pic: null };
    put(t, x, f);
    shots[s].live.push(t);
    tracks.push(t);
    return t;
  }
  function put(t, x, f) {
    if (x.i >= t.end) return;
    const e = eyes(f);
    t.at.set(x.i, {
      T: x.t,
      p: f.p,
      x: f.x,
      y: f.y,
      s: f.s,
      box: f.box,
      m: f.m,
      dir: aim3(f.m, e.ex, e.ey),
      id: [f.skin, f.hair, f.cloth, f.geo],
      far: !!f.far,
      ...e,
    });
    let j = t.keys.length;
    while (j && t.keys[j - 1] > x.i) j--;
    t.keys.splice(j, 0, x.i);
  }
  function around(t, i) {
    const K = t.keys;
    let a = 0,
      b = K.length;
    while (a < b) {
      const m = (a + b) >> 1;
      K[m] < i ? (a = m + 1) : (b = m);
    }
    return [K[a - 1], K[a]];
  }
  /* where this person should be in frame i, from the nearest frames already read */
  function guess(t, i) {
    const [a, b] = around(t, i),
      A = t.at.get(a),
      B = t.at.get(b);
    if (!A || !B) return A || B;
    const k = (i - a) / (b - a);
    return { x: mix(A.x, B.x, k), y: mix(A.y, B.y, k), s: mix(A.s, B.s, k) };
  }
  const taken = (i, f, me) =>
    tracks.some((o) => {
      if (o === me) return false;
      const q = o.at.get(i);
      return q && hyp(q.x - f.x, q.y - f.y) < 0.45 * Math.max(q.s, f.s);
    });
  /* a face does not jump or shrink within a moment; when it seems to, something else was taken for it, and the next try decides */
  const head = (f) => unit([f.m[8], f.m[9], f.m[10]]);
  function steady(t, i, f) {
    const q = guess(t, i),
      [a, b] = around(t, i),
      soon = Math.min(i - (a ?? -1e9), (b ?? 1e9) - i) <= 0.21 * FPS,
      far = soon ? 0.3 : 0.62,
      grow = soon ? 1.24 : 1.8;
    return hyp(f.x - q.x, f.y - q.y) < far * q.s && f.s / q.s < grow && q.s / f.s < grow;
  }
  /* how far the head seems to have turned since the nearest reading */
  function swing(t, i, f) {
    const [a, b] = around(t, i),
      k = b === undefined || i - a < b - i ? a : b;
    return k === undefined ? 0 : angle(head(t.at.get(k)), head(f));
  }
  /* people far away, as in a wide view of a studio. Not needed while someone fills the picture. part: how large the pieces are in
     which the picture is searched; 0 searches only along the heads of those already found, where the others sit too */
  async function distant(x, s, part = 0.3) {
    const m = Math.min(W, H),
      live = shots[s].live;
    /* the fine search is for wide views, where nobody is near enough to be read closely */
    const fine = part && part < 0.3,
      large = Math.max(0, ...live.map((t) => (fine && isFar(t) ? 0 : t.at.get(t.keys.at(-1))?.s || 0)));
    if (x.id !== job || large > (fine ? 0.11 : 0.3) * m) return;
    let area = [W, H, m * part];
    if (!part) {
      const q = live.map((t) => guess(t, x.i)).filter((o) => o && o.s < 0.2 * m);
      if (!q.length) return;
      const z = med(q.map((o) => o.s));
      area = [
        W,
        H,
        clamp(4.8 * z, 0.12 * m, 0.3 * m),
        Math.min(...q.map((o) => o.y)) - 1.6 * z,
        Math.max(...q.map((o) => o.y)) + 1.6 * z,
      ];
    }
    const L = await Judge.ask(() => (x.gone ? null : { f: x.f, find: area, g: G }), true),
      fresh = (L || []).filter(
        (q) =>
          !shots[s].live.some((t) => {
            const a = guess(t, x.i);
            return a && hyp(a.x - q[0], a.y - q[1]) < 0.6 * Math.max(a.s, q[2] * 1.25);
          }),
      );
    await Promise.all(
      fresh.map(async (q) => {
        const z = q[2] * 3;
        if (q[2] * G >= FAR) {
          const L = await sweep(x, [[q[0] - z / 2, q[1] - z / 2, z]], s);
          if (q[2] * G >= SOFT || L.some((f) => hyp(f.x - q[0], f.y - q[1]) < 0.7 * Math.max(f.s, q[2]))) return;
        }
        const f = await afar(x, q);
        if (f) settle(x, f, s);
      }),
    );
  }
  /* below FAR pixels a face is read by the turn of the head alone; up to SOFT pixels too, when the picture is too soft for the eyes */
  const FAR = 48,
    SOFT = 110,
    isFar = (t) => {
      const a = t.at.get(t.keys.at(-1));
      return !Judge.off && !!a && (a.s * G < FAR || a.far);
    },
    afar = (x, q) => Judge.ask(() => (x.gone ? null : { f: x.f, far: [q[0], q[1], q[2]], g: G }), true);
  function settle(x, f, s) {
    if (x.id !== job || taken(x.i, f)) return;
    const old = shots[s].live.find(
      (t) =>
        !t.at.has(x.i) &&
        ((q) => hyp(q.x - f.x, q.y - f.y) < 0.7 * Math.max(q.s, f.s) && q.s / f.s < 1.7 && f.s / q.s < 1.7)(guess(t, x.i)),
    );
    if (!old) sight(f, x, s);
    else if (steady(old, x.i, f) && (f.far || swing(old, x.i, f) < 18)) put(old, x, f);
  }
  const scan = async (x, list) =>
    (await Promise.all(list.map((c) => Readers.ask(() => (x.gone ? null : { f: x.f, crop: c, g: G })))))
      .flatMap((r) => r || [])
      .sort((a, b) => b.s - a.s);
  async function sweep(x, list, s, seen) {
    const found = await (seen || scan(x, list));
    for (const f of found) if (Judge.off || f.s * G >= FAR) settle(x, f, s);
    return found;
  }
  /* read each person in these frames; the crop is placed from the newest position when a reader is free */
  async function look(t, x, scale, dx = 0, dy = 0) {
    let q;
    const r = await Readers.ask(() => {
      if (x.gone) return null;
      q = guess(t, x.i);
      const z = q.s * scale;
      return { f: x.f, crop: [q.x - z / 2 + dx * q.s, q.y - z / 2 + dy * q.s, z], g: G };
    });
    let b = null,
      bd = 1e9;
    for (const f of r || []) {
      const d = hyp(f.x - q.x, f.y - q.y);
      if (d < bd && steady(t, x.i, f) && !taken(x.i, f, t)) {
        bd = d;
        b = f;
      }
    }
    return b;
  }
  const follow = (list, scale) =>
    Promise.all(
      list.map(async ([t, x]) => {
        const w = guess(t, x.i),
          turn = async () => {
            if (scale !== 2) return;
            const f = await afar(x, [w.x, w.y, w.s]);
            if (f && !t.at.has(x.i) && steady(t, x.i, f) && !taken(x.i, f, t)) put(t, x, f);
          };
        if (w && w.s * G < FAR && !Judge.off) return turn();
        let b = await look(t, x, scale);
        if (t.at.has(x.i)) return;
        if (!b) return w && w.s * G < SOFT && isFar(t) ? turn() : null;
        /* a large turn only counts when a second, tighter look sees it too; otherwise the look that fits the moment before is kept */
        if (swing(t, x.i, b) > 18) {
          const first = b;
          b = null;
          for (const z of [0.85, 0.75]) {
            const c = await look(t, x, scale * z);
            if (!c) continue;
            if (angle(head(first), head(c)) < 14) {
              b = first;
              break;
            }
            if (swing(t, x.i, c) < 18) b = c;
          }
          if (t.at.has(x.i)) return;
        }
        if (b) put(t, x, b);
      }),
    );
  /* a hand can pass for a face in one moment, not in many: the whole track is judged by all its checks together */
  const SPOTS = [33, 133, 362, 263, 468, 473].flatMap((n) => [2 * AT[n], 2 * AT[n] + 1]),
    trust = (t) => (t.sure.length ? t.sure.reduce((a, b) => a + b, 0) / t.sure.length : (t.soft ?? 1)),
    real = (t) => trust(t) > 0.68;
  async function judge(t, b, S) {
    const has = b.filter((x) => t.at.has(x.i)),
      old = t.sure.length,
      look = (x) =>
        x
          ? Judge.ask(() => {
              const a = t.at.get(x.i);
              return x.gone || !a ? null : { f: x.f, sure: [a.x, a.y, a.s, ...SPOTS.map((n) => a.p[n])], g: G };
            })
          : null;
    let got = await Promise.all(
      old && trust(t) > (isFar(t) ? 1.1 : 1.2)
        ? [look(has[has.length >> 1])]
        : [look(has[0]), look(has.length > 1 && has.at(-1))],
    );
    if (got.some((v) => v !== null && v < 1.2) && has.length > 2)
      got.push(await look(has[has.length >> (got.length > 1 ? 1 : 2)]));
    got = got.filter((v) => v !== null);
    /* the first moments after a cut are often blurred: a poor verdict there is only kept until there is a better one */
    if (b[0].t - S.t0 < 0.6) {
      const good = got.filter((v) => v > 0.68);
      if (got.length && !good.length) t.soft = Math.max(...got);
      got = good;
    }
    /* a real face went away and something else was followed instead: those readings go */
    if (old > 1 && got.length > 1 && real(t) && Math.max(...got) < 0.4) {
      t.end = b[0].i;
      for (const i of t.keys) if (i >= t.end) t.at.delete(i);
      t.keys = t.keys.filter((i) => t.at.has(i));
      S.live = S.live.filter((q) => q !== t);
      return;
    }
    t.sure.push(...got);
    if (t.sure.length && !real(t) && (t.sure.length > 2 || has.length < 4)) {
      const i = tracks.indexOf(t);
      if (i >= 0) tracks.splice(i, 1);
      S.live = S.live.filter((q) => q !== t);
      const a = t.at.get(t.keys.at(-1));
      if (a) (S.no ??= []).push([a.x, a.y, a.s]);
    }
  }
  /* hair, collar, chest, shoulders and eyes as a few colours, each against the skin, to know someone again from far away */
  const [bust, bx] = mkc(64, 64, { willReadFrequently: true });
  bx.imageSmoothingQuality = "high";
  async function outfit(f, q) {
    const z = 3.2 * q.s,
      X = q.x - z / 2,
      Y = q.y + 0.55 * q.s - z / 2;
    let d;
    if (Chip.on) d = await Chip.ask({ f, bust: [X, Y, z], g: G });
    else {
      bx.fillStyle = "#808080";
      bx.fillRect(0, 0, 64, 64);
      bx.drawImage(f, X * G, Y * G, z * G, z * G, 0, 0, 64, 64);
      d = bx.getImageData(0, 0, 64, 64).data;
    }
    if (!d) return null;
    const at = (u, v, r = 2) => {
        const x = Math.round(32 + u * 20),
          y = Math.round(21 + v * 20),
          L = [[], [], []];
        for (let j = Math.max(0, y - r); j <= Math.min(63, y + r); j++)
          for (let i = Math.max(0, x - r); i <= Math.min(63, x + r); i++)
            for (let k = 0; k < 3; k++) L[k].push(d[4 * (64 * j + i) + k]);
        return L.map(med);
      },
      lg = (c) => c.map((v) => Math.log(Math.max(6, v)));
    const a = [at(-0.2, 0.1), at(0.2, 0.1), at(0, -0.25)],
      skin = lg([0, 1, 2].map((k) => med(a.map((c) => c[k])))),
      L = (c) => lg(c).map((v, k) => v - skin[k]),
      eye = [255, 255, 255];
    for (let j = 15; j < 20; j++)
      for (let i = 24; i < 41; i++) for (let k = 0; k < 3; k++) eye[k] = Math.min(eye[k], d[4 * (64 * j + i) + k]);
    return [
      skin,
      L(at(0, -0.62)),
      L(at(-0.62, 0.55)),
      L(at(0.62, 0.55)),
      L(at(0, 1.15, 3)),
      L(at(-0.75, 1.35, 3)),
      L(at(0.75, 1.35, 3)),
      L(eye),
    ];
  }
  /* the frame in grey, 512 dots along its longer side */
  let gray = null;
  async function grey(x) {
    const k = 512 / Math.max(W, H),
      w = Math.round(W * k),
      h = Math.round(H * k);
    let d;
    if (x.gone) return null;
    if (Chip.on) d = await Chip.ask({ f: x.f, grey: [w, h] });
    else {
      gray ??= mkc(w, h, { willReadFrequently: true });
      if (gray[0].width !== w || gray[0].height !== h) [gray[0].width, gray[0].height] = [w, h];
      gray[1].drawImage(x.f, 0, 0, w, h);
      const p = gray[1].getImageData(0, 0, w, h).data;
      d = new Uint8Array(w * h);
      for (let i = 0; i < d.length; i++) d[i] = 0.3 * p[4 * i] + 0.59 * p[4 * i + 1] + 0.11 * p[4 * i + 2];
    }
    return d && { i: x.i, Y: d, w, h, k };
  }
  const angle = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) * D;
  let turn = 0;
  /* reads one group of frames. ready: everyone is found and read about ten times a second; all: the quick moments are filled in too */
  function group(b, s) {
    const S = shots[s],
      K = Math.max(1, Math.round(FPS / 10)),
      n = b.length,
      mid = b[n >> 1],
      key = b.filter((x, j) => j === 0 || j === n - 1 || (x.i - b[0].i) % K === 0),
      first = b[0].i === S.i;
    const left = () =>
      S.live.flatMap((t) => {
        const far = isFar(t);
        return key.filter((x, j) => !t.at.has(x.i) && (!far || j % 2 === 0 || j === key.length - 1)).map((x) => [t, x]);
      });
    const before = S.done;
    let who = [],
      go;
    const soon = new Promise((r) => (go = r)),
      ready = (async () => {
        if (first) {
          const more = Chip.on ? scan(b[0], small) : null;
          more?.catch(() => {});
          const f = await sweep(b[0], tiles, s);
          if (!f.length || f[0].s < 0.24 * Math.min(W, H)) await sweep(b[0], small, s, more);
          if (!S.live.length && n > 3) {
            await sweep(b[n - 1], tiles.concat(small), s);
            if (!S.live.length && n > 9) await sweep(mid, tiles.concat(small), s);
          }
          /* the first moments after a cut are often blurred, so the search goes on in the middle and at the end */
          await Promise.all([distant(b[0], s), n > 3 ? distant(mid, s, 0.2) : 0]);
          if (n > 3) await distant(b[n - 1], s, 0);
          await follow(left(), 2);
        } else {
          const list = [tiles[turn % tiles.length], small[turn % small.length], small[(turn * 7 + 3) % small.length]];
          turn++;
          const L = left(),
            had = new Set(L.map((q) => q[0])),
            known = follow(L, 2);
          known.then(go, go);
          await Promise.all([
            known,
            before,
            sweep(S.live.length ? mid : b[n - 1], S.live.length ? list : tiles.concat(small), s),
            (S.seen = (S.seen || 0) + 1) < 3 || S.seen % 4 === 0
              ? distant(mid, s, S.seen < 3 ? 0.2 : 0.3)
              : S.live.length > 1 && distant(mid, s, 0),
          ]);
          /* people the group before found while this one was already under way */
          await follow(
            left().filter((q) => !had.has(q[0])),
            2,
          );
          /* everyone who was here is gone: perhaps the picture went over to a wide view */
          if (!S.live.some((t) => t.keys.at(-1) >= b[0].i)) await distant(mid, s);
        }
        await follow(left(), 2.7);
        if (first || S.live.length < 3) await follow(left(), 1.6);
        /* the next group of this shot may start now, with whoever is still here */
        who = S.live.slice();
        S.live = S.live.filter((t) => t.keys.at(-1) >= b[0].i);
      })();
    const all = ready.then(async () => {
      /* the eyes jumped or closed between two readings: read every frame in between, so the moment is exact */
      const more = [];
      for (const t of who)
        if (!isFar(t))
          for (let j = 1; j < key.length; j++) {
            const A = t.at.get(key[j - 1].i),
              B = t.at.get(key[j].i);
            if (!A && !B) continue;
            if (
              !A ||
              !B ||
              angle(A.dir, B.dir) > 6.5 ||
              Math.abs(A.blink - B.blink) > 0.25 ||
              hyp(A.x - B.x, A.y - B.y) > 0.16 * A.s
            )
              for (const x of b) if (x.i > key[j - 1].i && x.i < key[j].i && !t.at.has(x.i)) more.push([t, x]);
          }
      /* two faces: is one of them only in a picture inside the picture? */
      const flat =
        who.filter((t) => t.keys.length > 2).length > 1 && who.some((t) => (t.flat || 0) < 3) && (S.grey?.length || 0) < 12
          ? [b[0], mid, b[n - 1]].map(async (x) => {
              const o = await grey(x);
              if (!o) return;
              (S.grey ??= []).push(o);
              for (const t of who) t.flat = (t.flat || 0) + 1;
            })
          : [];
      const worn = who.map(async (t) => {
        const x = [mid, b[n - 1], b[0]].find((x) => !x.gone && t.at.has(x.i)) || b.find((x) => !x.gone && t.at.has(x.i));
        if (!x) return;
        const o = await outfit(x.f, t.at.get(x.i));
        if (o) (t.fit ??= []).push(o);
      });
      const shots3 = who.map(async (t) => {
        let q = null,
          z = -1;
        for (const x of [b[0], mid, b[n - 1]]) {
          const a = t.at.get(x.i);
          if (!a) continue;
          const v = (a.m[10] || 0) * 2 - a.blink + Math.min(1, (a.s / H) * 2) * 0.5 - 2 * clamp((90 - a.s * G) / 60, 0, 1);
          if (v > z) {
            z = v;
            q = [x, a];
          }
        }
        if (q && z > (t.best ?? -99) + 0.12) {
          t.best = z;
          const p = await Readers.ask(() => (q[0].gone ? null : { f: q[0].f, pic: [q[1].x, q[1].y, q[1].s], g: G }));
          if (p) {
            t.pic?.close?.();
            t.pic = p;
          }
        }
      });
      /* one group after the other is judged, as each verdict builds on those before */
      const before = S.jury,
        verdict = (async () => {
          await before;
          await Promise.all(who.map((t) => judge(t, b, S)));
        })();
      S.jury = verdict.catch(() => {});
      await Promise.all([follow(more, 2), ...shots3, ...worn, ...flat, verdict]);
    });
    ready.then(go, go);
    S.done = ready;
    return { ready, all, soon };
  }

  /* ---------- after the pass: clean up with past and future frames ---------- */
  function soft(T, v, st, sr) {
    return v.map((c, i) => {
      const o = c.map(() => 0);
      let w = 0;
      for (let dir = -1; dir < 2; dir += 2)
        for (let j = dir < 0 ? i : i + 1; j >= 0 && j < T.length; j += dir) {
          const dt = T[j] - T[i];
          if (Math.abs(dt) > st * 3) break;
          let q = 0;
          if (sr) for (let k = 0; k < c.length; k++) q += (v[j][k] - c[k]) ** 2;
          const g = Math.exp((-dt * dt) / (2 * st * st) - (sr ? q / (2 * sr * sr) : 0));
          w += g;
          for (let k = 0; k < c.length; k++) o[k] += v[j][k] * g;
        }
      return w > 1e-9 ? o.map((x) => x / w) : c;
    });
  }
  const med = (a) => {
    const b = a.slice().sort((x, y) => x - y);
    return b.length ? b[b.length >> 1] : 0;
  };
  /* readings about a tenth of a second apart, so moments that were read more closely do not count double */
  const even = (A) => {
    let last = -9;
    return A.filter((a) => a.blink < 0.6 && a.T - last > 0.08 && ((last = a.T), true));
  };
  /* One picture can melt into the next so softly that no cut was noticed. Then everyone who was there goes while others come, all
     within half a second, and that is where a new shot begins */
  function melt() {
    for (let n = 0; n < shots.length; n++) {
      const S = shots[n],
        L = tracks.filter((t) => t.shot === n).sort((a, b) => a.T[0] - b.T[0]),
        k = L.findIndex(
          (t, i) =>
            i && t.T[0] - L[i - 1].T[0] > 0.3 && Math.abs(Math.max(...L.slice(0, i).map((o) => o.T.at(-1))) - t.T[0]) < 0.45,
        );
      if (k < 0) continue;
      const first = L[k].keys[0],
        t0 = (Math.max(...L.slice(0, k).map((o) => o.T.at(-1))) + L[k].T[0]) / 2;
      for (const t of tracks) if (t.shot > n || L.indexOf(t) >= k) t.shot++;
      shots.splice(n + 1, 0, { i: first, t0, t1: S.t1, live: [], grey: S.grey?.filter((q) => q.i >= first) });
      S.t1 = t0;
      S.grey = S.grey?.filter((q) => q.i < first);
    }
  }
  function finish() {
    shots.forEach((s, i) => (s.t1 = shots[i + 1]?.t0 ?? endAt + 1));
    tracks = tracks.filter((t) => t.keys.length && real(t));
    for (const t of tracks) {
      t.a = t.keys.map((i) => t.at.get(i));
      t.T = t.a.map((a) => a.T);
    }
    melt();
    for (const t of tracks) {
      const s = shots[t.shot],
        n = t.T.length;
      /* someone found a moment after the cut was there from the start, as long as the picture stood still */
      const calm = tracks.some(
        (o) =>
          o !== t &&
          o.shot === t.shot &&
          o.keys[0] < t.keys[0] &&
          ((p, q) => hyp(p.x - q.x, p.y - q.y) < 0.6 * q.s)(guess(o, o.keys[0]), guess(o, t.keys[0])),
      );
      t.lo = t.T[0] - s.t0 < (calm ? 1.3 : 0.5) ? s.t0 : t.T[0];
      t.hi = s.t1 - t.T[n - 1] < 0.5 ? s.t1 : t.T[n - 1] + 0.05;
      t.span = t.hi - t.lo;
    }
    tracks = tracks.filter((t) => (t.T.length > 2 && t.span > 0.3) || t.span > 0.5 * (shots[t.shot].t1 - shots[t.shot].t0));
    /* a look that leaves and is back within a sixth of a second is a misreading: people cannot do that */
    for (const t of tracks) {
      const A = t.a,
        T = t.T;
      for (let i = 1; i < A.length - 1; i++) {
        const P = A[i - 1];
        if (angle(P.dir, A[i].dir) < 13) continue;
        for (let j = i + 1; j < A.length && T[j] - T[i - 1] < 0.2; j++) {
          if (angle(P.dir, A[j].dir) > 9) continue;
          const Q = A[j];
          for (let k = i; k < j; k++) {
            const a = A[k],
              u = (T[k] - T[i - 1]) / (T[j] - T[i - 1]),
              l = (p, q) => Array.from(p, (v, n) => mix(v, q[n], u));
            if (a.blink > 0.5) continue;
            A[k] = {
              ...a,
              p: l(P.p, Q.p),
              box: l(P.box, Q.box),
              x: mix(P.x, Q.x, u),
              y: mix(P.y, Q.y, u),
              s: mix(P.s, Q.s, u),
              m: u < 0.5 ? P.m : Q.m,
              ex: mix(P.ex, Q.ex, u),
              ey: mix(P.ey, Q.ey, u),
              dir: unit(l(P.dir, Q.dir)),
            };
          }
          i = j;
          break;
        }
      }
    }
    const rest = (t) => clamp(med(even(t.a).map((a) => a.ey)), -0.14, 0.14) * 0.8;
    const tilt =
      clamp(
        med(
          tracks.flatMap((t) => {
            const r = rest(t);
            return even(t.a).map((a) => aim3(a.m, a.ex, a.ey - r)[1]);
          }),
        ),
        -0.16,
        0.16,
      ) * 0.5;
    for (const t of tracks) {
      const n = t.T.length,
        A = t.a,
        shut = blinks(t),
        ok = A.map((_, i) => !shut[i] && !shut[i - 1] && !shut[i + 1]);
      const bias = rest(t);
      let g = A.map((a) => {
        const v = aim3(a.m, a.ex, a.ey - bias);
        return unit([v[0], v[1] - tilt, v[2]]);
      });
      for (let i = 0; i < n; i++)
        if (!ok[i]) {
          let a = i,
            b = i;
          while (a >= 0 && !ok[a]) a--;
          while (b < n && !ok[b]) b++;
          if (a < 0 && b >= n) continue;
          const p = a < 0 ? b : a,
            q = b >= n ? a : b,
            k = p === q ? 0 : (t.T[i] - t.T[p]) / (t.T[q] - t.T[p]);
          g[i] = g[p].map((v, z) => mix(v, g[q][z], k));
        }
      g = g.map((v, i) =>
        v.map((_, z) => med([g[Math.max(0, i - 1)][z], v[z], g[Math.min(n - 1, i + 1)][z]])),
      ); /* drop one-frame spikes */
      const wide = t.a.filter((a) => a.s * G < FAR).length > n / 2;
      g = wide
        ? soft(t.T, g, 0.3, 0.2).map(unit)
        : soft(t.T, soft(t.T, g, 0.12, 0.085), 0.06, 0.12).map(
            unit,
          ); /* steady while resting; readings far apart never mix, so a jump stays on its frame */
      const geo = soft(
        t.T,
        A.map((a) => [a.x, a.y, a.s, ...a.box]),
        0.05,
        0,
      );
      const jv = A.map((a, i) => [i ? Math.min(4, Math.abs(a.j - A[i - 1].j) / Math.max(0.03, t.T[i] - t.T[i - 1])) : 0]),
        talk = soft(t.T, jv, 0.35, 0);
      t.talk = jv.reduce((s, v) => s + v[0], 0) / n;
      A.forEach((a, i) => {
        a.g = g[i];
        a.shut = shut[i];
        [a.x, a.y, a.s] = geo[i];
        a.box = geo[i].slice(3);
        a.on = talk[i][0] > 0.3;
      });
    }
    rooms();
    who();
    for (const p of people) {
      p.time = p.tr.reduce((s, t) => s + t.span, 0);
      p.talk = p.tr.reduce((s, t) => s + t.talk * t.span, 0) / p.time;
      p.pic = p.tr.filter((t) => t.pic).sort((a, b) => b.best - a.best)[0]?.pic;
    }
    faces = people.length;
    cast();
  }
  /* which faces are only in a picture inside the picture: a film or a photo that is shown next to the speaker */
  function rooms() {
    for (const t of tracks) t.room = 0;
    const area = (r) => (r[2] - r[0]) * (r[3] - r[1]),
      same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 9),
      all = [];
    shots.forEach((S, n) => {
      const L = tracks.filter((t) => t.shot === n);
      S.found = [];
      if (L.length < 2 || !S.grey?.length) return;
      for (const q of S.grey)
        for (const t of L) {
          const o = guess(t, q.i);
          if (!o || q.i < t.keys[0] || q.i > t.keys.at(-1)) continue;
          const r = Logic.inset(
            q.Y,
            q.w,
            q.h,
            [o.x - o.s * 0.48, o.y - o.s * 0.55, o.x + o.s * 0.48, o.y + o.s * 0.5].map((v) => v * q.k),
          );
          if (!r || area(r) > 0.85 * q.w * q.h) continue;
          const f = S.found.find((f) => same(f.r, r));
          if (f) f.n.add(q.i);
          else S.found.push({ r: r.slice(0, 4), n: new Set([q.i]) });
        }
      S.found = S.found.filter((f) => f.n.size > 1).map((f) => f.r);
      for (const r of S.found) if (!all.some((o) => same(o, r))) all.push(r);
    });
    shots.forEach((S, n) => {
      if (!S.grey?.length) return;
      /* the same window in another shot, where the face in it was too small or at its edge */
      for (const r of all)
        if (!S.found.some((o) => same(o, r)) && S.grey.filter((q) => Logic.framed(q.Y, q.w, q.h, r)).length * 2 > S.grey.length)
          S.found.push(r);
      S.found.sort((a, b) => area(a) - area(b));
      const k = S.grey[0].k;
      for (const t of tracks) {
        if (t.shot !== n) continue;
        const x = med(t.a.map((a) => a.x)) * k,
          y = med(t.a.map((a) => a.y)) * k;
        t.room = 1 + S.found.findIndex((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3]);
      }
    });
    for (const S of shots) S.grey = null;
  }
  /* Only people who are in the picture together with someone else count: one person alone has nobody to look at. Someone who is only
     seen in a picture on the screen, or in a short insert, is not one of them either */
  function cast() {
    const groups = new Map(),
      root = new Map(people.map((p) => [p, p])),
      top = (p) => (root.get(p) === p ? p : top(root.get(p))),
      sum = new Map(),
      add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
    for (const t of tracks) {
      const k = t.shot + "/" + t.room;
      groups.has(k) ? groups.get(k).push(t) : groups.set(k, [t]);
    }
    const seen = new Map(),
      spot = new Map(),
      parts = [];
    for (const L of groups.values()) {
      const from = Math.min(...L.map((t) => t.lo)),
        to = Math.max(...L.map((t) => t.hi));
      let both = 0,
        one = null;
      for (let time = from + 0.02; time < to; time += 0.1) {
        const o = L.map((t) => at(t, time)).filter(Boolean),
          P = [...new Set(o.map((q) => q.t.who))];
        if (P.length < 2) continue;
        both += 0.1;
        one = P[0];
        for (const p of P) if (top(p) !== top(one)) root.set(top(p), top(one));
        for (const q of o) {
          add(seen, q.t.who, 0.1);
          (spot.get(q.t.who) || spot.set(q.t.who, []).get(q.t.who)).push(q.x);
        }
      }
      if (both > 0.35) parts.push([one, both, !L[0].room]);
    }
    for (const [p, time, full] of parts) {
      const k = top(p),
        c = sum.get(k) || { time: 0, full: false };
      c.time += time;
      c.full ||= full;
      sum.set(k, c);
    }
    let C = [...sum];
    if (C.some(([, c]) => c.full)) C = C.filter(([, c]) => c.full);
    const most = Math.max(0, ...C.map(([, c]) => c.time)),
      kept = new Set(C.filter(([, c]) => c.time > 0.2 * most || c.time > 6).map(([k]) => k)),
      lone = [];
    /* someone shown alone, for who speaks around a wide view */
    shots.forEach((_, n) => {
      const L = tracks.filter((t) => t.shot === n);
      if (L.length && new Set(L.map((t) => t.who)).size === 1)
        lone.push([Math.min(...L.map((t) => t.lo)), Math.max(...L.map((t) => t.hi)), L[0].who]);
    });
    /* named from left to right, as they sit */
    const sure = (p) => p.tr.reduce((v, t) => v + trust(t) * t.T.length, 0) / p.tr.reduce((v, t) => v + t.T.length, 0);
    people = people
      .filter((p) => kept.has(top(p)) && seen.get(p) > 0.45 && (sure(p) > 0.95 || seen.get(p) > 2.5))
      .sort((a, b) => med(spot.get(a)) - med(spot.get(b)));
    people.forEach((p, i) => (p.n = i));
    tracks = tracks.filter((t) => people.includes(t.who));
    Logic.stir({ tracks, times: FT, dots: DT, at, W });
    Logic.looks({ tracks, times: PT, W, at, lone });
    for (const t of tracks) t.busy = t.eyes ? t.eyes.to.filter(Boolean).length : 0;
    for (const p of people) p.busy = tracks.reduce((v, t) => v + (t.who === p ? t.busy : 0), 0);
    sel = people.length ? EVERY : -1;
  }
  const blinks = (t) => {
    const s = t.a.map((a) => a.blink > 0.5);
    for (let i = 0; i < s.length; i++)
      if (s[i]) {
        let j = i;
        while (s[j + 1]) j++;
        if (t.T[j] - t.T[i] > 0.45) for (let k = i; k <= j; k++) s[k] = t.a[k].blink > 0.78;
        i = j;
      }
    return s;
  };
  const aim3 = (m, x, y) => {
    const e = [Math.sin(x) * Math.cos(y), Math.sin(y), Math.cos(x) * Math.cos(y)];
    return unit([0, 1, 2].map((r) => m[r] * e[0] + m[4 + r] * e[1] + m[8 + r] * e[2]));
  };
  const unit = (v) => {
    const n = hyp(...v) || 1;
    return v.map((x) => x / n);
  };
  /* the same person across camera cuts: colour of the skin, how the hair stands against it, and the proportions of the face.
   Two faces seen together are never the same person */
  function measure() {
    const lg = (c) => c.map((v) => Math.log(Math.max(6, v))),
      avg = (c) => (c[0] + c[1] + c[2]) / 3;
    for (const t of tracks) {
      const A = t.a.filter((a) => a.blink < 0.6),
        use = A.length ? A : t.a,
        mean = (get) => {
          let s = null,
            w = 0;
          for (const a of use) {
            const v = get(a.id);
            if (!v) continue;
            const g = Math.max(0.05, a.m[10]) ** 2;
            w += g;
            s = s ? s.map((q, i) => q + v[i] * g) : v.map((q) => q * g);
          }
          return s && s.map((q) => q / w);
        };
      const skin = [0, 1, 2].map((j) => mean((d) => d[0][j])).filter(Boolean),
        hair = [0, 1].map((j) => mean((d) => d[1][j])).filter(Boolean),
        mid = (L) => (L.length ? [0, 1, 2].map((i) => med(L.map((c) => c[i]))) : [90, 90, 90]),
        s = lg(mid(skin)),
        h = lg(mid(hair));
      t.face = {
        lum: avg(s),
        r: s[0] - s[1],
        b: s[2] - s[1],
        rel: avg(h) - avg(s),
        geo: t.a.filter((a) => a.far).length > 0.08 * t.a.length ? null : mean((d) => d[3])?.map((v) => v * 100),
      }; /* too soft to measure */
      /* from far away: hair, collar, chest, shoulders and eyes, each against the skin */
      t.F = t.fit?.length ? t.fit[0].map((c, i) => c.map((_, k) => med(t.fit.map((f) => f[i][k])))) : null;
    }
  }
  const SP = [0.3, 0.2, 0.4, 0.35, 0.2, 0.5, 0.4, 0.35, 0.25, 0.2, 0.25];
  function match(tracks) {
    const far = (t) => !t.face.geo,
      rms = (p, q) => hyp(...p.map((v, i) => v - q[i])) / 3 ** 0.5,
      X = (t) => med(t.a.map((a) => a.x)),
      Z = (t) => med(t.a.map((a) => a.s));
    /* below 0: probably the same person */
    const face = (p, q) => {
      const a = p.face,
        b = q.face;
      return (
        (2.5 * Math.abs(a.lum - b.lum) +
          hyp(a.r - b.r, a.b - b.b) +
          0.3 * Math.abs(a.rel - b.rel) +
          0.8 * Math.sqrt(a.geo.reduce((s, v, i) => s + ((v - b.geo[i]) / SP[i]) ** 2, 0) / 11)) /
          1.7 -
        1
      );
    };
    const wear = (p, q) => {
      const f = p.F,
        g = q.F;
      if (!f || !g) return 1;
      const d = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => rms(f[i], g[i])),
        c = (v, m) => Math.min(2, v / m);
      return (
        (c(d[0], 0.25) +
          c(d[1], 0.4) +
          c(Math.min(d[2], d[3]), 0.35) +
          c(d[4], 0.4) +
          1.5 * c(Math.min(d[5], d[6]), 0.35) +
          0.7 * c(d[7], 0.45)) /
          6.2 /
          (far(p) && far(q) ? 0.75 : 0.62) -
        1
      );
    };
    const together = (p, q) => p.lo < q.hi - 0.02 && q.lo < p.hi - 0.02,
      n = (t) => t.T.length;
    /* found again in the same place: the same person, whatever the light does */
    const near = (p, q) => {
      if (p.T[0] > q.T[0]) [p, q] = [q, p];
      const E = p.a.at(-1),
        S = q.a[0],
        gap = q.T[0] - p.T.at(-1);
      return (
        Math.abs(p.shot - q.shot) < 2 && gap < 1 && hyp(E.x - S.x, E.y - S.y) < 0.4 * S.s && Math.max(E.s / S.s, S.s / E.s) < 1.25
      );
    };
    const N = tracks.length,
      D = tracks.map((p, i) =>
        tracks.map((q, j) => (i === j ? 0 : near(p, q) ? -0.6 : far(p) || far(q) ? wear(p, q) : face(p, q))),
      ),
      W = tracks.map((p, i) =>
        tracks.map((q, j) => (far(p) && far(q) ? 1.5 : far(p) || far(q) ? 0.5 : 8)),
      ); /* clear faces say the most */
    /* people keep their seats: two views of the same group are laid over each other from left to right, by looks and by the
     distance between the seats, measured in faces */
    const views = [];
    tracks.forEach((t, i) => {
      const v = views.filter((v) => v.some((j) => together(tracks[j], t)));
      if (!v.length) views.push([i]);
      else {
        v[0].push(i, ...v.slice(1).flat());
        for (const o of v.slice(1)) views.splice(views.indexOf(o), 1);
      }
    });
    const groups = views.filter((v) => v.length > 1).map((v) => v.sort((a, b) => X(tracks[a]) - X(tracks[b]))),
      space = (a, b) => Math.abs(X(tracks[a]) - X(tracks[b])) / Math.sqrt(Z(tracks[a]) * Z(tracks[b]));
    for (let g = 1; g < groups.length; g++)
      for (let h = 0; h < g; h++) {
        const A = groups[g].slice(0, 7),
          B = groups[h].slice(0, 7);
        if (![...A, ...B].some((i) => far(tracks[i]))) continue;
        let best = 0,
          M = null;
        const go = (i, j, cost, m) => {
            if (cost < best) {
              best = cost;
              M = m;
            }
            for (let a = i; a < A.length; a++)
              for (let b = j; b < B.length; b++) {
                const l = m.at(-1),
                  gap = l ? 1.1 * Math.abs(Math.log(space(l[0], A[a]) / space(l[1], B[b]))) - 0.2 : 0;
                go(a + 1, b + 1, cost + D0[A[a]][B[b]] - 0.75 + gap, [...m, [A[a], B[b]]]);
              }
          },
          D0 = D;
        const c0 = [];
        go(0, 0, 0, []); /* two seats prove little unless both views are wide */
        const wide = (V) => V.filter((i) => far(tracks[i])).length * 2 > V.length;
        if (!M || M.length < (wide(A) && wide(B) ? 2 : 3)) continue;
        for (const a of A)
          for (const b of B) {
            if (!far(tracks[a]) && !far(tracks[b])) continue;
            c0.push([a, b, M.some((m) => m[0] === a && m[1] === b)]);
          }
        (match.seat ??= []).push(c0);
      }
    for (const c of match.seat || [])
      for (const [a, b, ok] of c) {
        D[a][b] = D[b][a] = D[a][b] + (ok ? -0.9 : 0.9);
        W[a][b] = W[b][a] = 6;
      }
    match.seat = null;
    let C = tracks.map((_, i) => [i]);
    for (;;) {
      let best = 0,
        pair = null;
      const score = (x, y) => {
        if (C[x].some((p) => C[y].some((q) => together(tracks[p], tracks[q])))) return 9;
        let s = 0,
          w = 0,
          fs = 0,
          fw = 0;
        for (const p of C[x])
          for (const q of C[y]) {
            const g = Math.sqrt(n(tracks[p]) * n(tracks[q])) * W[p][q];
            w += g;
            s += g * D[p][q];
            if (!far(tracks[p]) && !far(tracks[q])) {
              fw += g;
              fs += g * D[p][q];
            }
          }
        return fs > 0 ? 9 : s / w;
      };
      const lone = (x) => C[x].length === 1 && far(tracks[C[x][0]]) && W[C[x][0]].every((v) => v < 6);
      for (let x = 1; x < C.length; x++)
        for (let y = 0; y < x; y++) {
          const v = score(x, y);
          if (v >= best) continue;
          if (
            [
              [x, y],
              [y, x],
            ].some(([a, b]) => lone(a) && C.some((_, z) => z !== a && z !== b && score(a, z) < v + 0.12))
          )
            continue;
          best = v;
          pair = [x, y];
        }
      if (!pair) break;
      C[pair[1]].push(...C[pair[0]]);
      C.splice(pair[0], 1);
    }
    return C.map((c) => c.map((i) => tracks[i]));
  }
  function who() {
    measure();
    people = match(tracks).map((tr) => {
      const p = { tr: tr.sort((a, b) => a.T[0] - b.T[0]) };
      for (const t of tr) t.who = p;
      return p;
    });
  }

  function at(t, time) {
    if (time < t.lo - 0.002 || time >= t.hi - 0.002) return null;
    const T = t.T,
      n = T.length;
    let a = 0,
      b = n - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      T[m] <= time ? (a = m) : (b = m);
    }
    const k = clamp((time - T[a]) / (T[b] - T[a] || 1), 0, 1);
    if (T[b] - T[a] > 1 && k > 0.1 && k < 0.9) return null;
    const A = t.a[a],
      B = t.a[b],
      z = k < 0.5 ? A : B,
      l = (p, q) => p.map((v, i) => mix(v, q[i], k));
    return {
      t,
      x: mix(A.x, B.x, k),
      y: mix(A.y, B.y, k),
      s: mix(A.s, B.s, k),
      box: l(A.box, B.box),
      g: unit(l(A.g, B.g)),
      p: l(A.p, B.p),
      shut: z.shut,
      on: z.on,
      far: z.far,
    };
  }
  const scene = (time) => tracks.map((t) => at(t, time)).filter(Boolean);
  /* the frame on screen at this time */
  const idx = (t) => {
    let a = 0,
      b = PT.length - 1;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      PT[m] <= t + 0.004 ? (a = m) : (b = m - 1);
    }
    return a;
  };

  /* What is drawn in each frame, for the person who is followed. Nothing where fewer than two people share the picture, and no line
     while the followed one looks at nobody in it */
  function makePlan() {
    levels();
    if (sel !== EVERY) {
      plan = glances(sel);
      return;
    }
    const each = people.map((p) => glances(p.n, true));
    plan = PT.map((time, i) => {
      const all = each.map((v) => v[i]).filter(Boolean),
        q = all.find((q) => q.to) || all[0];
      return q ? { ...q, all, sc: all.map((q) => q.f) } : null;
    });
  }
  /* where one person looks, frame by frame. alone: only the frames that person is in; otherwise somebody else stands in */
  function glances(who, alone) {
    const plan = PT.map((time, i) => {
      const rooms = new Map();
      for (const o of scene(time)) rooms.has(o.t.room) ? rooms.get(o.t.room).push(o) : rooms.set(o.t.room, [o]);
      const R = [...rooms.values()].filter((L) => new Set(L.map((o) => o.t.who)).size > 1),
        mine = (o) => o.t.who.n === who;
      if (!R.length || (alone && !R.some((L) => L.some(mine)))) return null;
      const sc = R.find((L) => L.some(mine)) || R.reduce((a, b) => (b.length > a.length ? b : a)),
        f = sc.find(mine) || sc.reduce((a, b) => (b.t.busy > a.t.busy ? b : a)),
        E = f.t.eyes,
        to = (E && sc.find((o) => o.t === E.to[i - E.from])) || null,
        p = E?.p[i - E.from];
      return {
        f,
        t: f.t,
        sc,
        time,
        to,
        top: to ? to.t.who.n : null,
        /* everyone else in the picture, and nobody */
        sp: [...sc.filter((o) => o !== f).map((o) => [o.t.who.n, p?.get(o.t) || 0]), [null, p ? p.get(null) || 0 : 1]].sort(
          (a, b) => (a[0] ?? 99) - (b[0] ?? 99),
        ),
      };
    });
    const near = (i, st, fn) => {
      const q = plan[i];
      for (const d of [-1, 1])
        for (let j = d < 0 ? i : i + 1; ; j += d) {
          const z = plan[j];
          if (!z || z.t !== q.t || z.top !== q.top) break;
          const dt = z.time - q.time;
          if (Math.abs(dt) > st * 3) break;
          fn(z, Math.exp((-dt * dt) / (2 * st * st)));
        }
    };
    let last = null;
    plan.forEach((q, i) => {
      if (!q) {
        last = null;
        return;
      }
      q.hold = last && last.t === q.t && last.top === q.top ? last.hold + q.time - last.time : 0;
      last = q;
      if (q.to) q.raw = [q.to.x, q.to.y - q.to.s * 0.12];
      const b = plan[i - 1];
      q.sp0 = b && b.t === q.t ? angle(b.f.g, q.f.g) / Math.max(0.01, q.time - b.time) : 0;
    });
    /* calm while the target stays the same, then one short sweep to the next */
    plan.forEach((q, i) => {
      if (!q?.to) return;
      let w = 0,
        x = 0,
        y = 0;
      near(i, 0.1, (z, g) => {
        w += g;
        x += z.raw[0] * g;
        y += z.raw[1] * g;
      });
      q.fix = [x / w, y / w];
    });
    /* it leaves on the frame where the eyes move and lands within the next one or two */
    plan.forEach((q, i) => {
      if (!q) return;
      let w = 0,
        x = 0,
        y = 0,
        v = 0,
        n = 0,
        on = true;
      for (let j = i; j >= 0; j--) {
        const z = plan[j],
          dt = z ? q.time - z.time : 9;
        if (!z || z.t !== q.t || dt > 0.12) break;
        v += z.sp0;
        n++;
        if (!z.to) on = false;
        if (!on) continue;
        const g = Math.exp(-((dt - 0.02) ** 2) / 0.00157);
        w += g;
        x += z.fix[0] * g;
        y += z.fix[1] * g;
      }
      q.e = q.to ? [x / w, y / w] : null;
      q.speed = v / n;
    });
    /* the line is gone on the very frame where the look ends, and comes in softly. Eyes closed for long: it stays, but quieter */
    for (let i = 0; i < plan.length; i++) {
      const q = plan[i];
      if (!q) continue;
      q.ink = q.to ? 1 : 0;
      if (!q.to) continue;
      let a = i,
        z = i;
      while (plan[a - 1]?.to && plan[a - 1].t === q.t) a--;
      while (plan[z + 1]?.to && plan[z + 1].t === q.t) z++;
      for (let k = i; k <= z; k++) {
        const o = plan[k],
          end = plan[z + 1]?.t === q.t ? (plan[z + 1].time - o.time) / 0.09 : 1;
        o.ink = clamp(Math.min((o.time - plan[a].time + 0.04) / 0.16, end), 0, 1);
      }
      for (let k = i; k <= z; k++) {
        if (!plan[k].f.shut) continue;
        let j = k;
        while (j < z && plan[j + 1].f.shut) j++;
        if (plan[j].time - plan[k].time > 0.45)
          for (let m = k; m <= j; m++)
            plan[m].ink *= 1 - 0.65 * clamp(Math.min(plan[m].time - plan[k].time, plan[j].time - plan[m].time) / 0.15, 0, 1);
        k = j;
      }
      i = z;
    }
    return plan;
  }

  /* ---------- drawing ---------- */
  /* The names of people who sit close together are written at different heights, the same ones through a whole shot */
  function levels() {
    const done = [],
      mid = (t, i) => med(t.a.map((a) => a.box[i])),
      wide = (t) => {
        font(lab(t.who.n), 600, U * 2.1);
        return cx.measureText(lab(t.who.n) + " 100%").width + U * 4.4;
      };
    for (const t of tracks.slice().sort((a, b) => mid(a, 0) - mid(b, 0))) {
      const x = mid(t, 0),
        top = (l) => mid(t, 1) - U * 4.2 * l;
      t.level = 0;
      t.mx = med(t.a.map((a) => a.x));
      while (
        t.level < 4 &&
        done.some(
          ([o, a, b, y]) =>
            o.shot === t.shot && o.room === t.room && o.who !== t.who && a <= x && x < b && Math.abs(y - top(t.level)) < U * 4.1,
        )
      )
        t.level++;
      done.push([t, x, x + wide(t), top(t.level)]);
    }
  }
  /* everyone at once, in place of the number of one person */
  const EVERY = -2;
  /* a person by number, or nobody */
  const lab = (n) => (n === null ? tr("Nobody") : Words.person(n));
  const arabic = (s) => /[\u0600-\u06ff]/.test(s),
    /* Arabic letters are lower than Latin ones of the same size, so they are written a little larger */
    font = (s, w, z) => (cx.font = w + " " + z * (arabic(s) ? 1.14 : 1) + "px " + FONT);
  function text(s, x, y, z, col, al = "left", w = 500) {
    font(s, w, z);
    cx.fillStyle = col;
    cx.textAlign = al;
    /* a number keeps its sign and its unit in place whatever the direction of the page */
    cx.direction = arabic(s) ? "rtl" : "ltr";
    cx.fillText(s, x, y);
  }
  const round = (x, y, w, h, r) => {
    cx.beginPath();
    cx.roundRect(x, y, w, h, r);
  };
  const spot = (x, y, r, col) => {
    cx.fillStyle = col;
    cx.beginPath();
    cx.arc(x, y, r, 0, 7);
    cx.fill();
  };
  function tag(s, x, y, C, strong, dot) {
    const z = U * 2.1;
    const wide = (s) => (font(s, 600, z), cx.measureText(s).width),
      g = strong ? wide(strong) + z * 0.5 : 0,
      b = dot ? z * 0.95 : 0,
      w = wide(s) + g + b + z * 1.3,
      h = z * 1.75;
    x = clamp(x, U, W - w - U);
    y = clamp(y, U, H - h - U);
    cx.fillStyle = C[1];
    round(x, y, w, h, z * 0.4);
    cx.fill();
    /* in Arabic the name is on the right */
    const ar = Words.now === "ar",
      l = x + z * 0.65,
      r = x + w - z * 0.65;
    if (dot) spot(ar ? r - z * 0.3 : l + z * 0.3, y + h / 2, z * 0.3, dot);
    text(s, ar ? r - b : l + b, y + h * 0.67, z, C[2], ar ? "right" : "left", 600);
    if (strong) text(strong, ar ? l : r, y + h * 0.67, z, C[3], ar ? "left" : "right", 500);
  }
  /* four corner marks instead of a full frame */
  function corners(b, col, k = 1) {
    const [x, y, x2, y2] = b,
      l = (x2 - x) * 0.15,
      r = l * 0.45;
    cx.lineCap = "round";
    cx.beginPath();
    for (const [a, c, i, j] of [
      [x, y, 1, 1],
      [x2, y, -1, 1],
      [x2, y2, -1, -1],
      [x, y2, 1, -1],
    ]) {
      cx.moveTo(a, c + j * l);
      cx.lineTo(a, c + j * r);
      cx.quadraticCurveTo(a, c, a + i * r, c);
      cx.lineTo(a + i * l, c);
    }
    cx.strokeStyle = "rgba(8,10,9,.35)";
    cx.lineWidth = U * (0.24 * k + 0.2);
    cx.stroke();
    cx.strokeStyle = col;
    cx.lineWidth = U * 0.24 * k;
    cx.stroke();
  }
  /* a short motion when the result opens or another person is chosen; never in the saved video */
  let fx = null,
    lastE = null;
  function fxGo(open) {
    if (still) {
      fx = null;
      redraw();
      return;
    }
    fx = { t: performance.now(), d: open ? 1000 : 460, from: open ? null : lastE, open };
    const tick = () => {
      if (phase !== "ready") {
        fx = null;
        return;
      }
      if (video.paused) redraw();
      if (fx) requestAnimationFrame(tick);
    };
    tick();
  }
  function draw(time) {
    cx.globalAlpha = 1;
    cx.setLineDash([]);
    cx.drawImage(pic, 0, 0, W, H);
    if (!PT.length) return;
    const i = idx(time),
      q = plan[i],
      C = CARDS[opt.card],
      me = q && q.f;
    /* one person alone, or nobody: the picture stays as it is */
    if (!me) {
      lastE = null;
      return;
    }
    if (q.all) return everyone(q, C);
    const share = (n) => Math.round(q.sp.find((v) => v[0] === n)[1] * 100) + "%",
      seen = q.to && q.ink > 0.4 ? q.to : null;
    if (opt.face) {
      corners(me.box, opt.line);
      tag(lab(me.t.who.n), me.box[0], me.box[1] - U * (5 + 4.2 * me.t.level), C);
      for (const o of q.sc)
        if (o !== me) {
          corners(o.box, o === seen ? opt.line : "rgba(255,255,255,.55)");
          tag(
            lab(o.t.who.n),
            o.box[0],
            o.box[1] - U * (5 + 4.2 * o.t.level),
            C,
            o === seen ? share(o.t.who.n) : o.on ? tr("speaking") : "",
          );
        }
    }
    const P = (k) => [me.p[2 * AT[k]], me.p[2 * AT[k] + 1]],
      L = P(468),
      Rr = P(473),
      m = [(L[0] + Rr[0]) / 2, (L[1] + Rr[1]) / 2];
    let e = q.e || m,
      rise = 0;
    if (fx) {
      const k = Math.min(1, (performance.now() - fx.t) / fx.d),
        z = 1 - (1 - k) ** 4,
        a = fx.from || m;
      e = e.map((v, j) => mix(a[j], v, z));
      if (fx.open) rise = 1 - z;
      if (k >= 1) fx = null;
    }
    lastE = q.to ? e : null;
    cx.lineCap = cx.lineJoin = "round";
    if (q.ink > 0) {
      cx.globalAlpha = q.ink;
      const dx = e[0] - m[0],
        dy = e[1] - m[1],
        n = hyp(dx, dy) || 1,
        r = U * 1.6,
        gap = Math.min(n * 0.5, me.s * 0.2),
        A = [m[0] + (dx / n) * gap, m[1] + (dy / n) * gap],
        B = [e[0] - (dx / n) * r, e[1] - (dy / n) * r];
      /* a matte line that widens gently from the eyes to the target. A thin dark edge, not a glow, keeps it readable on any footage */
      const wt = WEIGHTS[opt.weight][1],
        E = "rgba(8,10,9,.8)",
        ux = dx / n,
        uy = dy / n,
        len = n - gap - r,
        a0 = U * 0.26 * wt,
        a1 = U * 0.56 * wt,
        rim = U * 0.25;
      if (opt.style === "thin" && len > 0) {
        const blade = (p, col) => {
          const g = cx.createLinearGradient(...A, ...B),
            z = Math.min(0.3, (U * 7) / len);
          g.addColorStop(0, col(0));
          g.addColorStop(z, col(1));
          g.addColorStop(1, col(1));
          const a = a0 / 2 + p,
            b = a1 / 2 + p;
          cx.fillStyle = g;
          cx.beginPath();
          cx.moveTo(A[0] - uy * a, A[1] + ux * a);
          cx.lineTo(B[0] - uy * b, B[1] + ux * b);
          cx.lineTo(B[0] + uy * b, B[1] - ux * b);
          cx.lineTo(A[0] + uy * a, A[1] - ux * a);
          cx.fill();
        };
        blade(rim, (k) => "rgba(8,10,9," + 0.8 * k + ")");
        blade(0, (k) => opt.line + (k ? "ff" : "00"));
      }
      /* dots are counted back from the target, so they stay still while the head moves */
      if (opt.style === "dots" && len > 0)
        for (const [p, col] of [
          [rim, E],
          [0, opt.line],
        ]) {
          cx.fillStyle = col;
          for (let d = 0; d < len; d += U * 1.95 * wt ** 0.5) {
            const k = 1 - d / len;
            cx.globalAlpha = q.ink * Math.min(1, (k * len) / (U * 7));
            cx.beginPath();
            cx.arc(B[0] - ux * (d + U * 0.5), B[1] - uy * (d + U * 0.5), (a0 + (a1 - a0) * k) * 0.86 + p, 0, 7);
            cx.fill();
          }
          cx.globalAlpha = q.ink;
        }
      cx.beginPath();
      cx.arc(...e, r, 0, 7);
      cx.fillStyle = "rgba(8,10,9,.3)";
      cx.fill();
      cx.strokeStyle = E;
      cx.lineWidth = U * 0.3 * wt ** 0.5 + rim * 2;
      cx.stroke();
      cx.strokeStyle = opt.line;
      cx.lineWidth = U * 0.3 * wt ** 0.5;
      cx.stroke();
      cx.fillStyle = opt.line;
      cx.beginPath();
      cx.arc(...e, U * 0.48 * wt ** 0.5, 0, 7);
      cx.fill();
      /* the name of the one who is looked at, where it is not already above the head */
      if (!opt.face) {
        const word = lab(q.top),
          pc = share(q.top);
        font(word, 600, U * 2.1);
        const ww = cx.measureText(word + pc).width + U * 4,
          Z = (opt.eyes || opt.nums) && place(q.sp.length),
          left = e[0] < m[0] - r,
          x = left ? e[0] - r * 1.8 - ww + U : e[0] + r * 1.8,
          clash = x < U || x + ww > W - U || (Z && x < Z.mg + Z.w && e[1] > Z.top - U * 2);
        tag(
          word,
          clash ? Math.max(e[0] - ww / 2, Z ? Z.mg + Z.w + U : 0) : x,
          clash ? (e[1] > H * 0.12 ? e[1] - r * 1.8 - U * 3.7 : e[1] + r * 1.8) : e[1] - U * 1.85,
          C,
          pc,
        );
      }
      cx.globalAlpha = 1;
    }
    if (rise) {
      cx.save();
      cx.translate(-U * 50 * rise ** 2, 0);
    }
    boxes(me, q, C, P, L, Rr, i);
    if (rise) cx.restore();
  }
  /* ---- everyone at once: each has a colour of their own for the marks, the line and the row in the box ---- */
  const hue = (n) => {
    const L = [...Object.keys(LINES), "#cbb8ea", "#e2da8c", "#9ad3cd"];
    return L[(L.indexOf(opt.line) + n) % L.length];
  };
  const heads = document.createElement("canvas"),
    hx = heads.getContext("2d");
  heads.width = 144;
  heads.height = 320;
  function everyone(q, C) {
    let k = 1,
      rise = 0;
    if (fx) {
      k = Math.min(1, (performance.now() - fx.t) / fx.d);
      if (fx.open) rise = (1 - k) ** 4;
      if (k >= 1) fx = null;
    }
    lastE = null;
    /* the heads for the box, taken before anything is drawn over them */
    if (opt.eyes) {
      if (heads.height < q.all.length * 80) heads.height = q.all.length * 80;
      hx.imageSmoothingQuality = "high";
      q.all.forEach(({ f }, i) => {
        const h = f.s * 1.7;
        hx.fillStyle = "#0b0d0c";
        hx.fillRect(0, i * 80, 144, 80);
        hx.drawImage(cv, f.x - h * 0.9, f.y - h / 2, h * 1.8, h, 0, i * 80, 144, 80);
      });
    }
    cx.lineCap = cx.lineJoin = "round";
    for (const v of q.all)
      if (v.to && v.ink > 0) {
        cx.globalAlpha = v.ink * k;
        bow(v, hue(v.t.who.n));
      }
    cx.globalAlpha = 1;
    if (opt.face)
      for (const { f } of q.all) {
        const col = hue(f.t.who.n);
        corners(f.box, col);
        tag(lab(f.t.who.n), f.box[0], f.box[1] - U * (5 + 4.2 * f.t.level), C, "", col);
      }
    if (rise) {
      cx.save();
      cx.translate(-U * 60 * rise ** 2, 0);
    }
    table(q, C);
    if (rise) cx.restore();
  }
  /* One line of several. A look to the right runs above the heads and a look to the left below them, so two who look at each other
     get two lines; the more people sit between, the wider the bow, so that lines to the same person lie side by side */
  function bow(q, col) {
    const { f, t, e, to } = q,
      at = (i, j) => (f.p[2 * AT[468] + j] + f.p[2 * AT[473] + j]) / 2,
      m = [at(0, 0), at(0, 1)],
      d = hyp(e[0] - m[0], e[1] - m[1]) || 1,
      ux = (e[0] - m[0]) / d,
      uy = (e[1] - m[1]) / d,
      turn = (deg) => {
        const c = Math.cos(deg / D),
          s = Math.sin(deg / D);
        return [ux * c + uy * s, uy * c - ux * s];
      },
      n = Math.min(
        3,
        new Set(
          tracks
            .filter((o) => o.shot === t.shot && o.room === t.room && o.who !== t.who && o.who !== to.t.who)
            .filter((o) => (o.mx - t.mx) * (o.mx - to.t.mx) < 0)
            .map((o) => o.who),
        ).size,
      ),
      out = turn(10 + 7 * n),
      come = turn(-10 - 7 * n),
      face = turn(180 - 4 - 22 * n),
      gap = Math.min(d * 0.3, f.s * 0.2),
      r = Math.min(d * 0.35, to.s * 0.62),
      A = m.map((v, j) => v + out[j] * gap),
      B = e.map((v, j) => v + face[j] * r),
      len = hyp(B[0] - A[0], B[1] - A[1]) || 1,
      P = [A, A.map((v, j) => v + out[j] * len * 0.36), B.map((v, j) => v - come[j] * len * 0.36), B],
      N = 32,
      L = Array.from({ length: N + 1 }, (_, i) => {
        const a = i / N,
          b = 1 - a;
        return [0, 1].map((j) => b ** 3 * P[0][j] + 3 * b * b * a * P[1][j] + 3 * b * a * a * P[2][j] + a ** 3 * P[3][j]);
      }),
      wt = WEIGHTS[opt.weight][1],
      a0 = U * 0.26 * wt,
      a1 = U * 0.56 * wt,
      rim = U * 0.25,
      dark = "rgba(8,10,9,.8)";
    if (opt.style === "thin") {
      const side = (p, s) =>
        L.map((v, i) => {
          const a = L[Math.max(0, i - 1)],
            b = L[Math.min(N, i + 1)],
            l = hyp(b[0] - a[0], b[1] - a[1]) || 1,
            w = (mix(a0, a1, i / N) / 2 + p) * s;
          return [v[0] - ((b[1] - a[1]) / l) * w, v[1] + ((b[0] - a[0]) / l) * w];
        });
      for (const [p, c] of [
        [rim, (k) => "rgba(8,10,9," + 0.8 * k + ")"],
        [0, (k) => col + (k ? "ff" : "00")],
      ]) {
        const g = cx.createLinearGradient(...A, ...B);
        g.addColorStop(0, c(0));
        g.addColorStop(Math.min(0.3, (U * 7) / len), c(1));
        g.addColorStop(1, c(1));
        cx.fillStyle = g;
        cx.beginPath();
        for (const v of [...side(p, 1), ...side(p, -1).reverse()]) cx.lineTo(...v);
        cx.fill();
      }
    }
    if (opt.style === "dots") {
      const ink = cx.globalAlpha,
        step = U * 1.95 * wt ** 0.5;
      for (const [p, c] of [
        [rim, dark],
        [0, col],
      ])
        for (let i = N, gone = 0, next = step; i > 0; i--) {
          const [a, b] = [L[i], L[i - 1]],
            l = hyp(b[0] - a[0], b[1] - a[1]) || 1e-6;
          for (; next <= gone + l; next += step) {
            const h = (next - gone) / l,
              w = 1 - (N - i + h) / N;
            cx.globalAlpha = ink * Math.min(1, (w * len) / (U * 7));
            spot(mix(a[0], b[0], h), mix(a[1], b[1], h), mix(a0, a1, w) * 0.86 + p, c);
          }
          gone += l;
        }
      cx.globalAlpha = ink;
    }
    const z = U * 0.82 * wt ** 0.5;
    spot(...B, z + rim, dark);
    spot(...B, z, col);
  }
  /* who looks at whom, a row for each */
  function table(q, C) {
    if (!opt.nums && !opt.eyes) return;
    const k = W > H ? 0.86 : 1,
      z = U * 2.35 * k,
      pad = z * 1.05,
      ln = z * (opt.eyes ? 2.6 : 1.8),
      tw = opt.eyes ? z * 3.87 : z * 0.6,
      th = z * 2.15,
      ar = Words.now === "ar",
      nw = Math.max(...[null, ...people.map((p) => p.n)].map((n) => (font(lab(n), 600, z), cx.measureText(lab(n)).width))),
      c1 = pad + tw + z * 0.6,
      c2 = c1 + nw + z * 0.55,
      c3 = c2 + z * 1.35 + z * 0.55,
      w = opt.nums ? c3 + nw + z * 3 + pad : c1 + nw + pad,
      h = pad * 1.5 + ln * q.all.length,
      x = U * 2.6,
      y0 = H - U * 2.6 - h,
      /* in Arabic the box is read from the right */
      X = (v) => (ar ? x + w - v : x + v),
      [near, end] = ar ? ["right", "left"] : ["left", "right"];
    cx.fillStyle = C[1];
    round(x, y0, w, h, U * 0.9);
    cx.fill();
    q.all.forEach((v, i) => {
      const { f, to } = v,
        on = to && v.ink > 0.4,
        col = hue(f.t.who.n),
        y = y0 + pad * 0.75 + ln * (i + 0.5);
      if (opt.eyes) {
        const l = ar ? X(pad) - tw : X(pad);
        cx.save();
        round(l, y - th / 2, tw, th, z * 0.35);
        cx.clip();
        cx.drawImage(heads, 0, i * 80, 144, 80, l, y - th / 2, tw, th);
        cx.restore();
        cx.strokeStyle = col;
        cx.lineWidth = U * 0.2;
        round(l, y - th / 2, tw, th, z * 0.35);
        cx.stroke();
      } else spot(X(pad + z * 0.3), y, z * 0.3, col);
      const b = y + z * 0.34;
      text(lab(f.t.who.n), X(c1), b, z, C[2], near, 600);
      if (!opt.nums) return;
      cx.globalAlpha = on ? 1 : 0.45;
      cx.strokeStyle = on ? col : C[3];
      cx.lineWidth = U * 0.26;
      cx.beginPath();
      cx.moveTo(X(c2), y);
      cx.lineTo(X(c2 + z * 1.35), y);
      cx.moveTo(X(c2 + z * 0.92), y - z * 0.38);
      cx.lineTo(X(c2 + z * 1.35), y);
      cx.lineTo(X(c2 + z * 0.92), y + z * 0.38);
      cx.stroke();
      cx.globalAlpha = 1;
      const n = on ? v.top : null;
      text(lab(n), X(c3), b, z, on ? C[2] : C[3], near, on ? 600 : 500);
      text(
        Math.round((v.sp.find((o) => o[0] === n)?.[1] || 0) * 100) + "%",
        X(w - pad),
        b,
        z,
        on ? C[2] : C[3],
        end,
        on ? 600 : 500,
      );
    });
  }
  const place = (rows) => {
    const k = W > H ? 0.86 : 1,
      mg = U * 2.6,
      w = U * 42 * k,
      z = U * 2.35 * k,
      ln = z * 1.5,
      pad = z * 1.05,
      eh = w * 0.33,
      nh = opt.nums ? pad * 2 + ln * (4.35 + rows) - z * 0.35 : 0,
      ny = H - mg - nh,
      ey = opt.nums ? ny - U - eh : H - mg - eh;
    return { k, mg, w, z, ln, pad, eh, nh, ny, ey, top: opt.eyes ? ey : ny };
  };
  function boxes(me, q, C, P, L, Rr, at) {
    const { k, mg, w, z, ln, pad, eh, nh, ny, ey } = place(q.sp.length),
      rad = U * 0.9,
      x = mg,
      ink = opt.card === "light" ? C[2] : opt.line;
    if (opt.eyes) {
      const A = P(33),
        B = P(263),
        an = Math.atan2(B[1] - A[1], B[0] - A[0]),
        s = w / (hyp(B[0] - A[0], B[1] - A[1]) * 1.35);
      cx.save();
      round(x, ey, w, eh, rad);
      cx.clip();
      cx.fillStyle = "#0b0d0c";
      cx.fillRect(x, ey, w, eh);
      cx.translate(x + w / 2, ey + eh / 2);
      cx.rotate(-an);
      cx.scale(s, s);
      cx.translate(-(A[0] + B[0]) / 2, -(A[1] + B[1]) / 2);
      cx.imageSmoothingQuality = "high";
      cx.drawImage(pic, 0, 0, W, H);
      if (!me.shut)
        for (const [c, e] of [
          [468, L],
          [473, Rr],
        ]) {
          const a = P(c + 1),
            b = P(c + 3),
            r = hyp(a[0] - b[0], a[1] - b[1]) / 2;
          cx.strokeStyle = opt.line;
          cx.lineWidth = (U * 0.2) / s;
          cx.beginPath();
          cx.arc(...e, r, 0, 7);
          cx.stroke();
          cx.beginPath();
          for (const [i, j] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            cx.moveTo(e[0] + i * r * 1.12, e[1] + j * r * 1.12);
            cx.lineTo(e[0] + i * r * 1.42, e[1] + j * r * 1.42);
          }
          cx.stroke();
          cx.fillStyle = opt.line;
          cx.beginPath();
          cx.arc(...e, (U * 0.28) / s, 0, 7);
          cx.fill();
        }
      cx.restore();
      cx.strokeStyle = "rgba(255,255,255,.3)";
      cx.lineWidth = U * 0.12;
      round(x, ey, w, eh, rad);
      cx.stroke();
      if (me.shut) tag(tr("Blink"), x + U, ey + U, C);
    }
    if (!opt.nums) return;
    cx.fillStyle = C[1];
    round(x, ny, w, nh, rad);
    cx.fill();
    const g = me.g,
      deg = (v) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(0) + "°",
      x2 = x + w - pad,
      /* in Arabic the box is read from the right: every place in it is mirrored, the dial itself is not */
      ar = Words.now === "ar",
      at0 = (v) => (ar ? 2 * x + w - v : v),
      near = ar ? "right" : "left",
      end = ar ? "left" : "right";
    let y = ny + pad + z * 0.78;
    for (const [l, v] of [
      ["Yaw", deg(Math.atan2(g[0], g[2]) * D)],
      ["Pitch", deg(Math.asin(clamp(g[1], -1, 1)) * D)],
      ["Speed", tr("{0}°/s", Math.round(q.speed))],
      ["Held", tr("{0} s", q.hold.toFixed(1))],
    ]) {
      text(tr(l), at0(x + pad), y, z, C[3], near);
      text(v, at0(x + w * 0.52), y, z, C[2], end, 600);
      y += ln;
    }
    /* where the eyes point, on a dial: centre is straight at the camera */
    const r = ln * 1.82,
      ox = at0(x2 - r),
      oy = ny + pad + ln * 1.82,
      pt = (v) => [ox + clamp(v[0] * 1.35, -0.94, 0.94) * r, oy - clamp(v[1] * 1.35, -0.94, 0.94) * r];
    cx.strokeStyle = C[4];
    cx.lineWidth = U * 0.14;
    for (const f of [1, 0.5]) {
      cx.beginPath();
      cx.arc(ox, oy, r * f, 0, 7);
      cx.stroke();
    }
    cx.beginPath();
    cx.moveTo(ox - r, oy);
    cx.lineTo(ox + r, oy);
    cx.moveTo(ox, oy - r);
    cx.lineTo(ox, oy + r);
    cx.stroke();
    cx.strokeStyle = ink;
    cx.lineWidth = U * 0.16;
    for (let j = at; j > 0; j--) {
      const a = plan[j - 1],
        b = plan[j],
        old = (q.time - (a ? a.time : -9)) / 0.9;
      if (!a || !b || a.t !== me.t || old > 1) break;
      cx.globalAlpha = 0.65 * (1 - old);
      cx.beginPath();
      cx.moveTo(...pt(a.f.g));
      cx.lineTo(...pt(b.f.g));
      cx.stroke();
    }
    cx.globalAlpha = 1;
    cx.fillStyle = ink;
    cx.beginPath();
    cx.arc(...pt(g), U * 0.5 * k + 0.5, 0, 7);
    cx.fill();
    y += ln * 0.35;
    cx.strokeStyle = C[4];
    cx.lineWidth = U * 0.12;
    cx.beginPath();
    cx.moveTo(x + pad, y - z * 1.25);
    cx.lineTo(x2, y - z * 1.25);
    cx.stroke();
    for (const [l, v] of q.sp) {
      const on = l === q.top,
        bx = x + w * 0.4,
        bw = x2 - bx - z * 2.9,
        bh = z * 0.24,
        long = Math.max(bh, bw * v),
        b0 = ar ? at0(bx + bw) : bx;
      text(lab(l), at0(x + pad), y, z, on ? C[2] : C[3], near, on ? 600 : 500);
      cx.fillStyle = C[4];
      round(b0, y - z * 0.46, bw, bh, bh / 2);
      cx.fill();
      cx.globalAlpha = on ? 1 : 0.55;
      cx.fillStyle = ink;
      round(ar ? b0 + bw - long : b0, y - z * 0.46, long, bh, bh / 2);
      cx.fill();
      cx.globalAlpha = 1;
      text(Math.round(v * 100) + "%", at0(x2), y, z, on ? C[2] : C[3], end, on ? 600 : 500);
      y += ln;
    }
  }
  /* timeline: coloured while the followed person looks at somebody, dark while two or more are there and nobody is looked at */
  function strip(wipe) {
    const c = $("line").querySelector("canvas"),
      r = c.getBoundingClientRect(),
      x = c.getContext("2d"),
      d = Math.min(2, devicePixelRatio || 1),
      n = plan.length,
      all = endAt - begin || 1;
    c.width = Math.max(1, r.width * d);
    c.height = Math.max(1, r.height * d);
    const X = (t) => clamp((t - begin) / all, 0, 1) * c.width;
    const tone = (q) => (!q ? null : q.to ? EYES[opt.eye][1] : "#4b554f");
    for (let i = 0; i < n;) {
      const k = tone(plan[i]);
      let j = i;
      while (j < n && tone(plan[j]) === k) j++;
      if (k) {
        const a = Math.round(X(PT[i]));
        x.fillStyle = k;
        x.fillRect(a, 0, Math.round(X(j < n ? PT[j] : endAt)) - a, c.height);
      }
      i = j;
    }
    x.fillStyle = "#0b0d0c";
    for (const s of shots.slice(1)) x.fillRect(X(s.t0) - d * 0.75, 0, d * 1.5, c.height);
    if (wipe && !still)
      c.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
        duration: 800,
        easing: "cubic-bezier(.3,.7,.1,1)",
      });
  }
  new ResizeObserver(() => plan.length && strip()).observe($("line"));

  /* ---------- playing ---------- */
  const PLAY = '<svg viewBox="0 0 24 24"><path d="M6 3l15 9-15 9z"/></svg>',
    PAUSE = '<svg viewBox="0 0 24 24"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>';
  const seek = (t) =>
    new Promise((ok, no) => {
      const k = setTimeout(() => no(Error("seek")), 8000);
      video.addEventListener(
        "seeked",
        () => {
          clearTimeout(k);
          ok();
        },
        { once: true },
      );
      video.currentTime = t;
    });
  function show(t) {
    const k = clamp((t - begin) / (endAt - begin || 1), 0, 1);
    $("line").querySelector("i").style.left = k * 100 + "%";
    $("line").setAttribute("aria-valuenow", Math.round(k * 100));
    $("time").textContent = fmt(t - begin) + " / " + fmt(endAt - begin);
    if (phase === "export") {
      tell("export", "Making it {0}%", Math.round(k * 100));
      $("export").style.setProperty("--k", k * 100 + "%");
    }
  }
  function redraw() {
    if (phase !== "ready" || !video.paused || !PT.length) return;
    try {
      draw(cur);
    } catch (e) {
      console.error(e);
    }
  }
  let lastT = 0,
    cbAt = 0,
    cancel = () => {};
  /* frame callbacks stop while the page is covered; the timer takes over then */
  function next(fn) {
    cancel();
    let done = false,
      h = 0,
      k;
    const go = (m) => {
      if (done) return;
      if (!m && !video.ended && !video.paused && video.currentTime - lastT < 0.03) {
        k = setTimeout(go, 12);
        return;
      }
      done = true;
      clearTimeout(k);
      if (h) video.cancelVideoFrameCallback(h);
      lastT = m ? m.mediaTime : video.currentTime;
      fn(lastT);
    };
    k = setTimeout(go, performance.now() - cbAt < 400 ? 200 : 30);
    if (video.requestVideoFrameCallback)
      h = video.requestVideoFrameCallback((_, m) => {
        cbAt = performance.now();
        go(m);
      });
    cancel = () => {
      done = true;
      clearTimeout(k);
      if (h) video.cancelVideoFrameCallback(h);
    };
  }
  function icon() {
    $("play").innerHTML = video.paused ? PLAY : PAUSE;
    $("play").setAttribute("aria-label", tr(video.paused ? "Play" : "Pause"));
  }
  video.onplay = video.onpause = icon;
  let frames = 0;
  function loop(t) {
    if (video.paused && !video.ended) return;
    pic = video;
    cur = t;
    draw(t);
    show(t);
    frames++;
    if (t >= endAt - 0.03 || video.ended) {
      video.pause();
      if (phase === "export") setTimeout(() => rec.state !== "inactive" && rec.stop(), 120);
      return;
    }
    next(loop);
  }
  async function sound() {
    if (!actx) {
      actx = new AudioContext();
      adest = actx.createMediaStreamDestination();
      const s = actx.createMediaElementSource(video);
      s.connect(adest);
      s.connect(actx.destination);
    }
    await actx.resume();
  }
  async function toggle() {
    if (phase !== "ready") return;
    if (!video.paused) {
      video.pause();
      return;
    }
    if (actx) await actx.resume();
    if (video.currentTime >= endAt - 0.05 || video.currentTime < begin) await seek(begin);
    lastT = video.currentTime;
    video.muted = false;
    await video.play();
    next(loop);
  }
  let want = null,
    seeking = false;
  async function go(t) {
    if (phase !== "ready") return;
    want = clamp(t, begin, endAt - 0.04);
    show(want);
    if (seeking) return;
    seeking = true;
    video.pause();
    cancel();
    try {
      while (want !== null) {
        const w = want;
        want = null;
        await seek(w);
        pic = video;
        cur = w;
        draw(w);
      }
    } catch (e) {
      console.error(e);
    }
    seeking = false;
  }

  /* ---------- reading: the frames that are done play in the iris while the next ones are read ---------- */
  let ang = null,
    reel = [],
    pace = 0.03,
    due = 0,
    seen = 0,
    wave = null,
    eta = 0;
  function pose(t, i) {
    const [a, b] = around(t, i),
      x = t.at.get(i);
    if (x) return x;
    const A = t.at.get(a),
      B = t.at.get(b);
    if (!A || !B || b - a > FPS * 0.5) return null;
    const k = (i - a) / (b - a),
      l = (p, q) => Array.from(p, (v, n) => mix(v, q[n], k));
    return { p: l(A.p, B.p), box: l(A.box, B.box), s: mix(A.s, B.s, k), dir: unit(l(A.dir, B.dir)) };
  }
  function probe(x) {
    cx.globalAlpha = 1;
    cx.drawImage(x.f, 0, 0, W, H);
    let me = null,
      n = 0;
    for (const t of x.who) {
      const a = pose(t, x.i);
      if (!a) continue;
      n++;
      const P = (k) => [a.p[2 * AT[k]], a.p[2 * AT[k] + 1]],
        g = a.dir;
      if (!me || a.s > me.s) me = a;
      corners(a.box, "rgba(255,255,255,.8)", 1.3);
      cx.strokeStyle = "#fff";
      cx.lineWidth = U * 0.2;
      for (const [E, c] of [
        [RL, 468],
        [RR, 473],
      ]) {
        cx.beginPath();
        E.forEach((k, i) => (i ? cx.lineTo(...P(k)) : cx.moveTo(...P(k))));
        cx.closePath();
        cx.stroke();
        const e = P(c);
        cx.beginPath();
        cx.moveTo(...e);
        cx.lineTo(e[0] + g[0] * a.s * 0.75, e[1] - g[1] * a.s * 0.75);
        cx.stroke();
        cx.fillStyle = "#fff";
        cx.beginPath();
        cx.arc(...e, U * 0.4, 0, 7);
        cx.fill();
      }
    }
    const k = clamp((x.t - begin) / (endAt - begin), 0, 1);
    let side = "";
    if (me) {
      const g = me.dir,
        m = Math.min(innerHeight, innerWidth) * 0.16;
      lean(g[0] * m, -g[1] * m);
      if (ang) F("log", Math.floor(k * 95), Math.min(1, angle(g, ang) / 14));
      ang = g;
      side =
        Math.abs(g[0]) < 0.2 && Math.abs(g[1]) < 0.22
          ? "ahead"
          : Math.abs(g[0]) > Math.abs(g[1])
            ? g[0] < 0
              ? "left"
              : "right"
            : g[1] < 0
              ? "down"
              : "up";
    }
    if (n > seen) burst(0.7);
    seen = n;
    if (x.cut) burst(0.45);
    trace(k, me && me.dir, x.cut);
    status(
      n ? Words.faces(n, side) : tr("Looking for a face"),
      k * 100,
      eta > 1.5 ? tr("About {0} s left", Math.ceil(eta)) : tr("Almost done"),
    );
  }
  /* the gaze as two fine curves, side to side and up and down, drawn while it is read */
  function trace(k, g, cut) {
    const c = $("trace"),
      x = c.getContext("2d");
    if (!wave) {
      const r = c.getBoundingClientRect(),
        d = Math.min(2, devicePixelRatio || 1);
      c.width = Math.max(1, r.width * d);
      c.height = Math.max(1, r.height * d);
      wave = { k: 0, g: null, d };
    }
    const w = c.width,
      h = c.height,
      X = k * w,
      X0 = wave.k * w;
    if (cut && k > 0.004) {
      x.fillStyle = "rgba(255,255,255,.22)";
      x.fillRect(X, h * 0.12, wave.d, h * 0.76);
    }
    if (g && wave.g && !cut)
      for (const [n, col] of [
        [1, EYES[opt.eye][2]],
        [0, EYES[opt.eye][1]],
      ]) {
        x.strokeStyle = col;
        x.lineWidth = 1.5 * wave.d;
        x.lineCap = "round";
        x.beginPath();
        x.moveTo(X0, h / 2 - wave.g[n] * h * 0.46);
        x.lineTo(X, h / 2 - g[n] * h * 0.46);
        x.stroke();
      }
    wave.k = k;
    wave.g = g;
  }
  function roll(now) {
    if (phase !== "scan") return;
    const dt = Math.min(100, now - due);
    due = now;
    roll.n = (roll.n || 0) + dt * pace * (reel.length > 40 ? 1.6 : 1);
    let x = null;
    while (roll.n >= 1 && reel.length) {
      if (x) {
        x.f.close();
      }
      x = reel.shift();
      roll.n--;
    }
    if (!reel.length) roll.n = Math.min(roll.n, 1);
    if (x) {
      try {
        probe(x);
      } catch (e) {
        console.error(e);
      }
      x.f.close();
    }
    requestAnimationFrame(roll);
  }
  const clear = () => {
    for (const x of reel.splice(0)) x.f.close();
    for (const x of early?.past.splice(0) || []) x.f.close();
    early = null;
    Chip.clear();
  };
  /* the frames, a few ahead of the reading, each with its small picture for spotting cuts */
  async function* ahead(src, n) {
    const q = [];
    let end = false,
      bad = null,
      stop = false,
      wake = () => {},
      room = () => {};
    const feed = (async () => {
      try {
        for await (const [t, f] of src) {
          if (stop) {
            f.close();
            break;
          }
          const d = Chip.on ? Chip.add(f) : null;
          d?.catch(() => {});
          q.push([t, f, d]);
          wake();
          while (q.length >= n && !stop) await new Promise((r) => (room = r));
        }
      } catch (e) {
        bad = e;
      }
      end = true;
      wake();
    })();
    try {
      for (;;) {
        if (q.length) {
          const [t, f, d] = q.shift();
          room();
          let p = null;
          try {
            p = await d;
          } catch (e) {
            f.close();
            throw e;
          }
          yield [t, f, p];
          continue;
        }
        if (bad) throw bad;
        if (end) return;
        await new Promise((r) => {
          wake = r;
          if (q.length || end) r();
        });
      }
    } finally {
      stop = true;
      room();
      await feed;
      for (const [, f] of q) {
        Chip.drop(f);
        f.close();
      }
    }
  }
  /* ---- the reading itself, from J.a to J.z. On the chip it already starts while the length is still being chosen: J.live is false
   then, J.z may still change, and only a few small pictures are kept to show later ---- */
  let early = null;
  const bin = (x) => {
    Chip.drop(x.f);
    x.f.close();
  };
  function reader(id, a, z) {
    clear();
    Readers.drop();
    Judge.drop();
    tracks = [];
    shots = [];
    FT = [];
    DT = [];
    PT = [];
    plan = [];
    people = [];
    turn = 0;
    eta = 0;
    pace = 0.03;
    return { id, a, z, live: false, past: [], nth: 12, took: 0, going: null };
  }
  async function read(J) {
    const { id, a } = J,
      chip = Chip.on,
      px = video.videoWidth * video.videoHeight,
      t0 = performance.now();
    let b = [],
      mark = t0,
      tail = Promise.resolve();
    const open = [];
    /* frames in memory: about half a gigabyte at most. On the chip several groups are under way at once */
    const fit = Math.floor(5e8 / (px * 2.75)),
      size = chip ? Chip.size || clamp(Math.floor(fit / 3.5), 8, 24) : clamp(Math.floor(9e7 / (px * 1.5)), 8, 24),
      most = chip ? clamp(Math.floor(fit / size) - 1, 1, 5) : 1,
      scout = Logic.scout();
    scout.start(FPS, Math.max(6, Math.floor(fit / 3)));
    const shown = async (x) => {
      /* these frames are done */
      const who = tracks.filter((t) => t.shot === x.s && t.sure.length && real(t)),
        end = x.at(-1).t - a + 1 / FPS,
        now = performance.now(),
        keep = [];
      eta = (((now - t0) / 1000) * (J.z - a - end)) / end;
      for (const q of x) {
        q.who = who;
        q.cut = q.i === shots[x.s].i && q.i > 0;
        q.gone = true;
        Chip.drop(q.f);
        const small = !J.live && chip;
        if (small ? q.i % J.nth && !q.cut : chip && q.i % 3 && !q.cut) q.f.close();
        else keep.push(q);
      }
      if (!J.live && chip) {
        const h = Math.min(H, 360);
        await Promise.all(
          keep.map(async (q) => {
            const f = q.f;
            try {
              q.f = await createImageBitmap(f, { resizeHeight: h, resizeWidth: Math.round((h * W) / H) });
            } catch {
              q.f = null;
            }
            f.close();
          }),
        );
      }
      const L = keep.filter((q) => q.f);
      if (id !== job) {
        L.forEach((q) => q.f.close());
        return;
      }
      if (J.live) {
        reel.push(...L);
        while (reel.length > J.past.length + 3 * size) reel.shift().f.close();
        pace += (L.length / Math.max(20, now - mark) - pace) * (pace === 0.03 ? 1 : 0.3);
      } else {
        J.past.push(...L);
        if (J.past.length > 150) {
          J.nth *= 2;
          J.past = J.past.filter((q, i) => i % 2 === 0 || (q.f.close(), false));
        }
      }
      mark = now;
    };
    const done = async () => {
      const x = b,
        S = shots.at(-1);
      x.s = shots.length - 1;
      b = [];
      while (open.length >= most) await open.shift();
      if (id !== job) {
        x.forEach(bin);
        return false;
      }
      /* within a shot one group builds on the one before; different shots are read side by side */
      const go = (S.last || Promise.resolve()).then(() => (id === job ? group(x, x.s) : null)),
        all = go.then((g) => g?.all),
        line = tail;
      S.last = go.then((g) => (chip ? g?.soon : g?.ready));
      S.last.catch(() => {});
      all.catch(() => {});
      tail = (async () => {
        try {
          await line;
          await all;
        } catch (e) {
          x.forEach(bin);
          throw e;
        }
        if (id !== job) {
          x.forEach(bin);
          return;
        }
        await shown(x);
      })();
      tail.catch(() => {});
      open.push(tail);
      if (!chip) await S.last;
      return id === job;
    };
    /* frames that are decided: where a shot begins, and which ones show two shots at once and are left out */
    const take = async (L) => {
      for (let j = 0; j < L.length; j++) {
        const q = L[j];
        if (id !== job || (b.length && (q.cut || b.length >= size) && !(await done()))) {
          L.slice(j).forEach(bin);
          return false;
        }
        q.i = FT.length;
        FT.push(q.t);
        DT.push(q.d);
        if (q.mix) {
          bin(q);
          continue;
        }
        if (q.cut) shots.push({ i: q.i, t0: q.i ? q.at : Math.min(q.t, a), live: [] });
        b.push(q);
      }
      return true;
    };
    try {
      for await (const [t, f, d] of ahead(pictures(a, chip ? video.duration : J.z, true), chip ? Math.min(32, size) : 1)) {
        if (id !== job || t >= J.z - 0.001) {
          Chip.drop(f);
          f.close();
          break;
        }
        const tiny = dots(f, d);
        if (!(await take(scout.next({ t, f, id, d: tiny }, tiny)))) break;
      }
      if (id === job) await take(scout.rest());
      if (id === job && b.length) await done();
      await tail;
      J.took = (performance.now() - t0) / 1000;
    } catch (e) {
      b.forEach(bin);
      throw e;
    } finally {
      scout.drop().forEach(bin);
    }
    b.forEach((q) => {
      if (id !== job) bin(q);
    });
  }
  /* what was read past the end that was chosen goes */
  function shorten(z) {
    const n = FT.findIndex((t) => t >= z - 0.001);
    if (n < 1) return;
    FT.length = DT.length = n;
    shots = shots.filter((s) => s.i < n);
    tracks = tracks.filter((t) => {
      t.keys = t.keys.filter((i) => i < n);
      for (const i of [...t.at.keys()]) if (i >= n) t.at.delete(i);
      return t.shot < shots.length && t.keys.length;
    });
  }
  /* begins as soon as a file is open, before anyone has chosen a length */
  async function headStart() {
    const id = job;
    try {
      await engine;
    } catch {
      return;
    }
    if (id !== job || phase !== "trim" || !Chip.on || !clip || early) return;
    const J = (early = reader(id, 0, video.duration));
    J.going = read(J);
    J.going.catch((e) => {
      J.bad = true;
      if (id === job) console.warn(e);
    });
  }
  async function run() {
    const a = Trim.a,
      z = Math.min(video.duration, Trim.b),
      all = z - a;
    let J = early && early.id === job && !early.bad && early.a === a ? early : null;
    video.pause();
    cancel();
    if (J) early = null;
    else J = reader(++job, a, z);
    const id = J.id;
    J.z = z;
    video.playbackRate = 1;
    video.muted = false;
    phase = "load";
    lock(true);
    blob = null;
    tell("export", "Make the video");
    ang = null;
    wave = null;
    seen = 0;
    say("");
    begin = a;
    endAt = z;
    tell("cuttext", Trim.text);
    F("log", -1);
    try {
      await seek(begin);
      if (id !== job) return;
      cx.drawImage(video, 0, 0, W, H);
      if (body.dataset.view === "trim") {
        await morph("scan");
        if (id !== job) return;
      } else view("scan");
      status(tr(ready ? "Reading the eyes" : "Loading the tracker"), ready ? 0 : pct);
      burst(1.2);
      if (Chip.broke && Chip.broke !== "told") {
        Chip.broke = "told";
        engine = wake();
      }
      await engine;
      if (id !== job) return;
      phase = "scan";
      const t1 = performance.now();
      due = t1;
      roll.n = 0;
      /* what was read before is shown first, quickly */
      J.past = J.past.filter((q) => q.t < z || (q.f.close(), false));
      J.live = true;
      reel.push(...J.past);
      pace = J.past.length ? Math.max(0.04, J.past.length / 1500) : 0.03;
      requestAnimationFrame(roll);
      await (J.going ??= read(J));
      if (id !== job) return;
      shorten(z);
      if (!FT.length) throw Error("no frames");
      pace = Math.max(pace * (J.past.length ? 1 : 2), reel.length / (J.past.length ? 1300 : 350));
      while (reel.length && !document.hidden && id === job) await new Promise((r) => setTimeout(r, 16));
      if (id !== job) return;
      clear();
      phase = "sum";
      status(tr("Drawing the lines"), 100);
      burst(1.6);
      await new Promise((r) => setTimeout(r, still ? 0 : 40));
      PT = clip ? FT : Array.from({ length: Math.max(1, Math.floor(all * 30)) }, (_, i) => begin + i / 30);
      finish();
      makePlan();
      await seek(begin);
      if (id !== job) return;
      pic = video;
      cur = PT[0];
      draw(cur);
      await new Promise((r) => setTimeout(r, still ? 0 : 260));
      if (id !== job) return;
      if (J.took) Trim.learn(J.took / (FT.length / FPS));
      phase = "ready";
      lock(false);
      chips(true);
      await morph("edit");
      lean(0, 0);
      strip(true);
      show(begin);
      body.classList.add("fresh");
      fxGo(true);
      setTimeout(() => body.classList.remove("fresh"), 1600);
      say(
        !faces
          ? "No clear face in this clip. Choose another part or try another video."
          : people.length
            ? "Everyone who looks at another person in the picture gets a line. Click a face to follow only that one."
            : "Nobody shares the picture with someone else here, so there is no line. Choose a part that shows two people together.",
      );
    } catch (e) {
      if (id !== job) return;
      clear();
      /* the chip stopped (a driver restart, the computer woke up): the same again without it */
      if (Chip.broke && Chip.broke !== "told") {
        Chip.broke = "told";
        phase = "load";
        engine = wake();
        return run();
      }
      console.error(e);
      phase = "ready";
      lock(false);
      view("edit");
      say("The analysis failed. Try again.");
    }
  }
  function lock(b) {
    $("export").classList.toggle("busy", phase === "export");
    for (const i of ["play", "replay", "export", "recut", "other", "restart"])
      $(i).disabled = b && i !== "other" && i !== "restart";
  }
  function chips(anew) {
    const list = people.slice(0, 8),
      face = (label, n, pics) => {
        const b = btn(label, n === sel, () => pick(n)),
          c = document.createElement("canvas"),
          x = c.getContext("2d"),
          k = pics.length > 1 ? 2 : 1;
        c.width = c.height = 144;
        pics
          .slice(0, 4)
          .forEach((p, i) => x.drawImage(p, (i % k) * 73, Math.floor(i / k) * 73, k > 1 ? 71 : 144, k > 1 ? 71 : 144));
        if (pics.length) b.prepend(c);
        return b;
      };
    $("whobox").hidden = !people.length;
    fill(
      $("who"),
      [
        ...(people.length ? [face(tr("Everyone"), EVERY, people.map((p) => p.pic).filter(Boolean))] : []),
        ...list.map((p) => face(lab(p.n), p.n, p.pic ? [p.pic] : [])),
      ],
      anew,
    );
  }
  function pick(n) {
    if (phase !== "ready") return;
    sel = n;
    makePlan();
    strip(true);
    chips();
    fxGo(false);
  }
  async function open(file, straight) {
    if (!file || phase === "export") return;
    const id = ++job;
    phase = "load";
    video.pause();
    cancel();
    clear();
    Readers.drop();
    Judge.drop();
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(file);
    video.src = url;
    source = file;
    try {
      await new Promise((ok, no) => {
        video.onloadeddata = ok;
        video.onerror = () => no(Error("codec"));
      });
      if (!video.videoWidth) throw Error("no picture");
    } catch {
      if (id !== job) return;
      phase = "empty";
      oops("This browser can't read that file. Convert it to MP4 (H.264) and try again.");
      return;
    }
    try {
      clip = await Clip.open(file);
    } catch (e) {
      console.warn(e);
      clip = null;
    }
    if (id !== job) return;
    if (clip && Math.abs(clip.shown.at(-1) - video.duration) > 1.5) clip = null;
    FPS = 15;
    if (clip) {
      const near = [24000 / 1001, 24, 25, 30000 / 1001, 30, 48, 50, 60000 / 1001, 60].reduce((a, b) =>
        Math.abs(b - clip.fps) < Math.abs(a - clip.fps) ? b : a,
      );
      FPS = Math.abs(near / clip.fps - 1) < 0.004 ? near : clip.fps;
    }
    $("upmsg").classList.remove("oops");
    const k = Math.min(1, 1920 / Math.max(video.videoWidth, video.videoHeight));
    W = Math.round((video.videoWidth * k) / 2) * 2;
    H = Math.round((video.videoHeight * k) / 2) * 2;
    G = video.videoWidth / W;
    U = Math.min(W, H) / 100;
    cv.width = W;
    cv.height = H;
    body.style.setProperty("--ar", W / H);
    makeTiles();
    await Trim.show();
    if (straight && id === job) $("goread").click();
  }
  function save() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "gaze-tracking." + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
    say("Video saved to your downloads.");
  }
  async function voice() {
    try {
      const a = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await source.arrayBuffer());
      return a.length ? a : null;
    } catch {
      return null;
    }
  }
  /* every frame is drawn and encoded on its own, so the file is smooth even when the computer is not */
  async function render() {
    const f = !clip ? 30 : FPS > 31 ? FPS / 2 : FPS,
      n = Math.max(1, Math.floor((endAt - begin) * f + 0.01)),
      vc = {
        codec: "avc1.640028",
        width: W,
        height: H,
        bitrate: Math.round(clamp(W * H * f * 0.2, 4e6, 16e6)),
        framerate: f,
        avc: { format: "avc" },
        hardwareAcceleration: "prefer-software",
      },
      ac = { codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 };
    /* the software encoder writes the colour range that television expects, and is quicker here than the chip */
    if (!window.VideoEncoder || !window.Mp4Muxer || source.size > 9e8) return false;
    if (!(await VideoEncoder.isConfigSupported(vc)).supported) {
      vc.hardwareAcceleration = "no-preference";
      if (!(await VideoEncoder.isConfigSupported(vc)).supported) return false;
    }
    const id = job;
    phase = "export";
    lock(true);
    frames = 0;
    fx = null;
    tell("export", "Preparing");
    say("Drawing every frame.");
    video.pause();
    cancel();
    const sound = window.AudioEncoder && (await AudioEncoder.isConfigSupported(ac)).supported ? voice() : null,
      hear = !!sound && !!(await Promise.race([sound, new Promise((r) => setTimeout(r, 8000))]));
    const au = hear ? await sound : null,
      target = new Mp4Muxer.ArrayBufferTarget(),
      mux = new Mp4Muxer.Muxer({
        target,
        fastStart: "in-memory",
        video: { codec: "avc", width: W, height: H },
        ...(au ? { audio: { codec: "aac", numberOfChannels: 2, sampleRate: 48000 } } : {}),
      });
    let bad = null,
      now = null,
      nxt = null;
    const ve = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: (e) => (bad = e) });
    ve.configure(vc);
    const it = clip && pictures(begin, endAt, false);
    try {
      if (it) nxt = (await it.next()).value;
      for (let i = 0; i < n; i++) {
        const t = begin + i / f;
        if (it) {
          while (nxt && (!now || nxt[0] <= t + 0.004)) {
            now?.[1].close();
            now = nxt;
            nxt = (await it.next()).value;
          }
          pic = now[1];
          draw(Math.max(now[0], begin));
        } else {
          await seek(Math.min(video.duration - 0.001, t + 0.5 / f));
          pic = video;
          draw(t);
        }
        if (id !== job) {
          ve.close();
          return true;
        }
        if (bad) throw bad;
        show(t);
        const fr = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / f), duration: Math.round(1e6 / f) });
        ve.encode(fr, { keyFrame: i % Math.round(f * 2) === 0 });
        fr.close();
        frames++;
        while (ve.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 2));
        if (i % 6 === 5) await new Promise((r) => setTimeout(r, 0));
      }
      await ve.flush();
      ve.close();
    } finally {
      pic = video;
      now?.[1].close();
      nxt?.[1].close();
      await it?.return?.();
    }
    if (au) {
      const ae = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: (e) => (bad = e) });
      ae.configure(ac);
      const a = Math.round(begin * 48000),
        z = Math.min(au.length, a + Math.round((n / f) * 48000)),
        L = au.getChannelData(0),
        Rr = au.getChannelData(Math.min(1, au.numberOfChannels - 1));
      for (let i = a; i < z; i += 4800) {
        const k = Math.min(4800, z - i),
          d = new Float32Array(k * 2);
        d.set(L.subarray(i, i + k));
        d.set(Rr.subarray(i, i + k), k);
        const x = new AudioData({
          format: "f32-planar",
          sampleRate: 48000,
          numberOfFrames: k,
          numberOfChannels: 2,
          timestamp: Math.round(((i - a) / 48000) * 1e6),
          data: d,
        });
        ae.encode(x);
        x.close();
      }
      await ae.flush();
      ae.close();
    }
    if (id !== job) return true;
    if (bad) throw bad;
    mux.finalize();
    ext = "mp4";
    blob = new Blob([target.buffer], { type: "video/mp4" });
    phase = "ready";
    lock(false);
    tell("export", "Save video");
    say("Your video is ready.");
    await go(begin);
    save();
    return true;
  }
  async function exportIt() {
    if (blob) return save();
    if (phase !== "ready" || !plan.length) return;
    try {
      if (await render()) return;
    } catch (e) {
      console.error(e);
      phase = "ready";
      lock(false);
    }
    try {
      video.pause();
      cancel();
      await sound();
      await seek(begin);
      pic = video;
      fx = null;
      draw(begin);
      const type = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      ext = type.includes("mp4") ? "mp4" : "webm";
      const st = cv.captureStream();
      for (const a of adest.stream.getAudioTracks()) st.addTrack(a);
      rec = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 12e6 });
      const parts = [];
      rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
      rec.onstop = () => {
        blob = new Blob(parts, { type: type.split(";")[0] });
        phase = "ready";
        lock(false);
        tell("export", "Save video");
        say("Your video is ready.");
        save();
      };
      phase = "export";
      lock(true);
      $("other").disabled = $("restart").disabled = true;
      tell("export", "Making it {0}%", 0);
      say("Keep this page in view while it records.");
      frames = 0;
      lastT = begin;
      video.muted = false;
      rec.start(500);
      await video.play();
      next(loop);
    } catch (e) {
      console.error(e);
      phase = "ready";
      lock(false);
      tell("export", "Make the video");
      say("Recording failed. Try again.");
    }
  }
  /* any change to the look makes the recorded file out of date */
  const stale = () => {
    if (blob && phase === "ready") {
      blob = null;
      tell("export", "Make the video");
    }
  };
  $("side").addEventListener("click", (e) => {
    if (e.target.closest("#who,#lines,#styles,#weights,#cards,#shows")) stale();
  });
  document.addEventListener("visibilitychange", () => {
    if (phase !== "export") return;
    if (rec?.state !== "recording" && rec?.state !== "paused") return;
    if (document.hidden) {
      rec.pause();
      video.pause();
    } else {
      rec.resume();
      video.play().then(() => next(loop));
    }
  });
  /* ---------- how much of the video to read: all of it, the first 30 seconds, or a chosen part ---------- */
  const Trim = (() => {
    const T = { a: 0, b: 1, mode: "full", rate: 0 },
      film = $("film"),
      pv = $("pv"),
      px = pv.getContext("2d"),
      all = () => video.duration,
      PLAY = "M3 1.6v12.8L14 8z",
      STOP = "M3 2h3.6v12H3zM9.4 2H13v12H9.4z";
    let hold = null,
      off = 0,
      want = null,
      busy = false,
      turnNo = 0,
      shownUrl = "",
      was = null,
      playing = false,
      head = 0;
    try {
      T.rate = +localStorage.gazeRate || 0;
    } catch {}
    const words = (s) => {
      s = Math.max(1, Math.round(s));
      const m = Math.floor(s / 60),
        r = s % 60;
      return ((m ? tr("{0} min", m) + " " : "") + (r || !m ? tr("{0} s", r) : "")).trim();
    };
    const span = () => tr("{0} to {1}", fmt(T.a), fmt(T.b));
    const mark = (t) => {
        head = t;
        $("head").style.left = clamp(t / all(), 0, 1) * 100 + "%";
      },
      paint = () => px.drawImage(video, 0, 0, pv.width, pv.height);
    /* the newest place asked for wins, so dragging never queues up */
    async function look(t) {
      want = clamp(t, 0, all() - 0.04);
      mark(want);
      if (busy) return;
      busy = true;
      try {
        while (want !== null && phase === "trim") {
          const w = want;
          want = null;
          await seek(w);
          if (phase === "trim") paint();
        }
      } catch (e) {
        console.warn(e);
      }
      busy = false;
    }
    function ui() {
      const d = all(),
        n = T.b - T.a;
      $("trimbox").style.setProperty("--a", (T.a / d) * 100 + "%");
      $("trimbox").style.setProperty("--b", (T.b / d) * 100 + "%");
      for (const b of $("opts").children) {
        const on = b.dataset.m === T.mode;
        b.setAttribute("aria-checked", on);
        b.tabIndex = on ? 0 : -1;
      }
      $("opts").children[2].lastChild.textContent = T.mode === "part" ? span() : tr("Drag the two ends");
      if (document.activeElement !== $("ta")) $("ta").value = fmt(T.a);
      if (document.activeElement !== $("tb")) $("tb").value = fmt(T.b);
      for (const [e, v, lo, hi] of [
        ["ga", T.a, 0, T.b],
        ["gb", T.b, T.a, d],
      ]) {
        $(e).setAttribute("aria-valuemin", Math.floor(lo));
        $(e).setAttribute("aria-valuemax", Math.floor(hi));
        $(e).setAttribute("aria-valuenow", Math.floor(v));
        $(e).setAttribute("aria-valuetext", fmt(v));
      }
      $("howlong").textContent =
        tr("{0} selected", words(n)) +
        (T.rate ? tr(", about {0} to read", words(n * T.rate + 1)) : n > 300 ? tr(". Long parts take a while to read.") : "");
    }
    function put(a, b) {
      const d = all(),
        gap = Math.min(1, d);
      T.a = clamp(a, 0, d - gap);
      T.b = clamp(b, T.a + gap, d);
      if (d - T.b < 0.5) T.b = d;
      T.mode = T.a <= 0 && T.b >= d ? "full" : "part";
      ui();
    }
    function choose(m) {
      halt();
      const d = all();
      if (m === "full") {
        T.a = 0;
        T.b = d;
      } else if (m === "first") {
        T.a = 0;
        T.b = Math.min(30, d);
      } else if (T.mode === "full") {
        T.a = Math.floor(d * 0.2);
        T.b = Math.max(T.a + Math.min(1, d), Math.round(d * 0.6));
      }
      T.mode = m;
      ui();
      look(T.a);
    }
    const at = (e) => {
        const r = film.getBoundingClientRect();
        return ((e.clientX - r.left) / r.width) * all();
      },
      near = () => (30 / film.clientWidth) * all();
    function slide(e) {
      const t = at(e);
      if (hold === "look") return look(clamp(t, 0, all()));
      if (hold === "a") {
        put(Math.min(Math.round(t), T.b - 1), T.b);
        look(T.a);
      } else if (hold === "b") {
        put(T.a, Math.max(T.a + 1, Math.round(t)));
        look(T.b);
      } else {
        const n = T.b - T.a,
          a = clamp(Math.round(t - off), 0, all() - n);
        put(a, a + n);
        look(T.a);
      }
    }
    film.onpointerdown = (e) => {
      if (e.button) return;
      e.preventDefault();
      halt();
      const t = at(e),
        a = Math.abs(t - T.a),
        b = Math.abs(t - T.b);
      hold =
        Math.min(a, b) < near()
          ? t < T.a || (a <= b && t <= T.b)
            ? "a"
            : "b"
          : T.mode === "full"
            ? "look"
            : t > T.a && t < T.b
              ? "all"
              : a < b
                ? "a"
                : "b";
      off = t - T.a;
      if (hold === "a" || hold === "b") $("g" + hold).focus({ preventScroll: true });
      film.setPointerCapture(e.pointerId);
      film.classList.add("drag");
      if (hold !== "all") slide(e);
    };
    film.onpointermove = (e) => {
      if (hold) slide(e);
    };
    film.onpointerup = film.onpointercancel = () => {
      hold = null;
      film.classList.remove("drag");
    };
    for (const k of ["a", "b"])
      $("g" + k).onkeydown = (e) => {
        const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
        if (!d) return;
        e.preventDefault();
        halt();
        k === "a"
          ? put(Math.min(Math.round(T.a) + d, T.b - 1), T.b)
          : put(T.a, Math.max(T.a + 1, (d < 0 ? Math.ceil(T.b) : Math.round(T.b)) + d));
        look(T[k]);
      };
    /* 1:05, 65 or 0:01:05, in western or Arabic digits */
    const parse = (s) => {
      const v = s
        .replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 1632)
        .trim()
        .split(/[:：]/)
        .map(Number);
      return v.length > 3 || v.some((x) => !isFinite(x) || x < 0) || !s.trim() ? NaN : v.reduce((a, b) => a * 60 + b, 0);
    };
    for (const k of ["a", "b"]) {
      const i = $("t" + k);
      i.onfocus = () => i.select();
      i.onchange = () => {
        const v = parse(i.value);
        halt();
        if (isFinite(v)) {
          if (k === "a") {
            const a = Math.min(v, all() - 1);
            put(a, T.b > a + 0.9 ? T.b : all());
          } else {
            const b = v >= Math.floor(all()) ? all() : Math.max(1, v);
            put(T.a < b - 0.9 ? T.a : 0, b);
          }
          look(T[k]);
        }
        $("t" + k).value = fmt(T[k]);
      };
      i.onkeydown = (e) => {
        if (e.key === "Enter") i.blur();
      };
    }
    for (const b of $("opts").children) b.onclick = () => choose(b.dataset.m);
    $("opts").onkeydown = (e) => {
      const side = Words.now === "ar" ? -1 : 1,
        d = { ArrowRight: side, ArrowDown: 1, ArrowLeft: -side, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const L = [...$("opts").children].filter((b) => !b.hidden),
        n = L[(L.findIndex((b) => b.dataset.m === T.mode) + d + L.length) % L.length];
      choose(n.dataset.m);
      n.focus();
    };
    const icon = () => {
      $("pvb")
        .querySelector("path")
        .setAttribute("d", playing ? STOP : PLAY);
      $("pvb").setAttribute("aria-label", tr(playing ? "Pause" : "Play this part"));
    };
    function halt() {
      if (!playing) return;
      playing = false;
      video.pause();
      icon();
    }
    async function toggle() {
      if (playing) return halt();
      if (phase !== "trim") return;
      while (busy) await new Promise((r) => setTimeout(r, 10));
      if (phase !== "trim" || playing) return;
      playing = true;
      icon();
      try {
        if (head < T.a || head > T.b - 0.4) await seek(T.a);
        video.muted = false;
        video.playbackRate = 1;
        await video.play();
      } catch (e) {
        console.warn(e);
        return halt();
      }
      const tick = () => {
        if (!playing) return;
        if (phase !== "trim") return halt();
        paint();
        mark(video.currentTime);
        if (video.ended || video.currentTime >= T.b - 0.03) {
          halt();
          look(T.a);
          return;
        }
        requestAnimationFrame(tick);
      };
      tick();
    }
    T.toggle = toggle;
    $("pvb").onclick = () => toggle();
    /* little pictures along the strip, from a second player so the preview stays free */
    async function strip() {
      if (shownUrl === url) return;
      const id = ++turnNo,
        u = (shownUrl = url),
        box = $("reel"),
        h = box.clientHeight || 56,
        n = clamp(Math.round(box.clientWidth / (h * Math.max(0.7, W / H))), 4, 16),
        d = all(),
        v = document.createElement("video");
      const L = Array.from({ length: n }, () => {
        const c = document.createElement("canvas");
        c.height = 120;
        c.width = Math.max(40, Math.round((120 * box.clientWidth) / n / h));
        return c;
      });
      box.replaceChildren(...L);
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      const once = (name, go) =>
        new Promise((ok, no) => {
          const k = setTimeout(() => no(Error("slow")), 8000);
          v.addEventListener(
            name,
            () => {
              clearTimeout(k);
              ok();
            },
            { once: true },
          );
          go();
        });
      try {
        await once("loadeddata", () => (v.src = u));
        for (let i = 0; i < n && id === turnNo && phase === "trim"; i++) {
          await once("seeked", () => (v.currentTime = ((i + 0.5) / n) * d));
          const c = L[i],
            k = Math.max(c.width / v.videoWidth, c.height / v.videoHeight),
            w = v.videoWidth * k,
            q = v.videoHeight * k;
          c.getContext("2d").drawImage(v, (c.width - w) / 2, (c.height - q) / 2, w, q);
          c.classList.add("on");
        }
        if (id === turnNo && !L.at(-1).classList.contains("on")) shownUrl = "";
      } catch (e) {
        console.warn(e);
        if (id === turnNo) shownUrl = "";
      }
      v.removeAttribute("src");
      v.load();
    }
    T.show = async (back) => {
      halt();
      hold = null;
      want = null;
      was = back ? { a: T.a, b: T.b, mode: T.mode } : null;
      phase = "trim";
      const k = Math.min(1, 960 / Math.max(W, H));
      pv.width = Math.round(W * k);
      pv.height = Math.round(H * k);
      if (!back) {
        T.a = 0;
        T.b = all();
        T.mode = "full";
        T.job = job;
      }
      $("opts").children[0].lastChild.textContent = fmt(all());
      $("opts").children[1].hidden = all() <= 31;
      tell("whole", "Your video is {0} long", fmt(all()));
      tell("again", back ? "Back" : "Another video");
      ui();
      paint();
      mark(T.a);
      await morph("trim");
      lean(0, 0);
      F("set", { g: 0 });
      if (!back) burst(1.2);
      $("goread").focus({ preventScroll: true });
      look(T.a);
      strip();
      if (!back) headStart();
    };
    $("goread").onclick = async () => {
      if (phase !== "trim") return;
      halt();
      phase = "load";
      while (busy) await new Promise((r) => setTimeout(r, 10));
      if (phase === "load") run();
    };
    $("again").onclick = async () => {
      if (phase !== "trim") return;
      halt();
      if (!was) return leave("up");
      Object.assign(T, was);
      phase = "load";
      while (busy) await new Promise((r) => setTimeout(r, 10));
      const id = job;
      await seek(begin).catch(() => {});
      if (id !== job) return;
      pic = video;
      cur = PT[0];
      draw(cur);
      phase = "ready";
      await morph("edit");
      show(begin);
    };
    T.learn = (s) => {
      T.rate = s;
      try {
        localStorage.gazeRate = s.toFixed(3);
      } catch {}
    };
    T.text = () => (T.mode === "full" ? tr("Full video, {0}", fmt(all())) : span());
    T.words = () => {
      $("opts").children[1].lastChild.textContent = tr("{0} to {1}", "0:00", "0:30");
      if (phase === "trim") ui();
      icon();
    };
    addEventListener(
      "scroll",
      () => {
        if (body.dataset.view === "trim") aim();
      },
      { passive: true },
    );
    addEventListener("keydown", (e) => {
      if (phase !== "trim") return;
      if (e.code === "Space" && !/BUTTON|INPUT/.test(e.target.tagName)) {
        e.preventDefault();
        toggle();
      }
      if (e.key === "Escape" && e.target.tagName !== "INPUT") $("again").click();
    });
    return T;
  })();
  $("play").onclick = () => toggle().catch(console.error);
  $("export").onclick = exportIt;
  const UPLOAD = "An interview, or any clip with clear faces. It stays on your device.";
  const leave = (v) => {
    ++job;
    video.pause();
    cancel();
    clear();
    Readers.drop();
    Judge.drop();
    $("file").value = "";
    phase = "empty";
    tell("upmsg", UPLOAD);
    $("upmsg").classList.remove("oops");
    scrollTo(0, 0);
    morph(v);
    burst(1.3);
  };
  $("stop").onclick = $("other").onclick = () => leave("up");
  /* with a result on screen it asks once more, so a slip does not throw it away */
  let sure = 0;
  const calmDown = () => {
    clearTimeout(sure);
    sure = 0;
    $("restart").classList.remove("sure");
    tell("again0", "Start over");
  };
  $("restart").onclick = () => {
    if (body.dataset.view === "edit" && !sure) {
      $("restart").classList.add("sure");
      tell("again0", "Sure?");
      sure = setTimeout(calmDown, 3500);
      return;
    }
    calmDown();
    leave("hero");
  };
  $("replay").onclick = async () => {
    if (phase !== "ready" || seeking) return;
    try {
      video.pause();
      cancel();
      await seek(begin);
      await toggle();
    } catch (e) {
      console.error(e);
    }
  };
  $("file").onchange = (e) => open(e.target.files[0]);
  $("recut").onclick = () => {
    if (phase !== "ready" || seeking) return;
    video.pause();
    cancel();
    scrollTo(0, 0);
    Trim.show(true);
  };
  cv.onclick = (e) => {
    const r = cv.getBoundingClientRect(),
      x = ((e.clientX - r.left) * W) / r.width,
      y = ((e.clientY - r.top) * H) / r.height,
      o =
        phase === "ready" &&
        plan[idx(video.currentTime)]?.sc.find((t) => Math.abs(t.x - x) < t.s * 0.7 && Math.abs(t.y - y) < t.s * 0.8);
    if (o) {
      pick(o.t.who.n);
      stale();
    } else toggle().catch(console.error);
  };
  const ln = $("line"),
    drag = (e) => {
      const r = ln.getBoundingClientRect();
      go(begin + ((e.clientX - r.left) / r.width) * (endAt - begin));
    };
  ln.onpointerdown = (e) => {
    ln.setPointerCapture(e.pointerId);
    drag(e);
  };
  ln.onpointermove = (e) => {
    const r = ln.getBoundingClientRect(),
      k = clamp((e.clientX - r.left) / r.width, 0, 1),
      t = begin + k * (endAt - begin),
      q = plan[idx(t)];
    $("tip").textContent = fmt(t - begin) + (q && !q.all ? "  " + lab(q.top) : "");
    $("tip").style.left = clamp(k * r.width, 46, r.width - 46) + "px";
    if (e.buttons) drag(e);
  };
  ln.onkeydown = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) {
      e.preventDefault();
      go(video.currentTime + d);
    }
  };
  addEventListener("keydown", (e) => {
    if (
      e.code === "Space" &&
      !/BUTTON|SELECT|INPUT/.test(e.target.tagName) &&
      phase === "ready" &&
      body.dataset.view === "edit"
    ) {
      e.preventDefault();
      toggle();
    }
  });
  for (const n of ["dragover", "dragleave", "drop"])
    addEventListener(n, (e) => {
      e.preventDefault();
      if (phase === "export" || phase === "scan") return;
      const o = n === "dragover";
      if (o !== over) {
        over = o;
        body.toggleAttribute("data-over", o);
        if (o && body.dataset.view === "hero") view("up");
        aim();
      }
      if (o) {
        moved = performance.now();
        F("ptr", e.clientX, e.clientY, 1);
      }
      if (n === "drop") {
        F("ripple", e.clientX, e.clientY, 1.6);
        open(e.dataTransfer.files[0]);
      }
    });
  size();
  setTimeout(() => burst(1.1), 500);
  for (const w of [500, 600]) {
    document.fonts.load(w + ' 20px "Instrument Sans"').catch(() => {});
    document.fonts.load(w + ' 20px "IBM Plex Sans Arabic"', "شخص").then(redraw, () => {});
  }
  /* ---- the picture over the whole screen. Where the page may not take the screen it fills its own window instead.
   The controls never lie on the picture (the two boxes sit in its lower corner): it makes room for them, and takes it back when they go ---- */
  const Full = (() => {
    const X = { on: false, tuned: false };
    let timer = 0,
      real = false;
    const phone = () => innerWidth <= 760;
    X.fit = () => {
      if (!X.on) return;
      const w = innerWidth,
        h = innerHeight,
        idle = body.classList.contains("idle"),
        ar = W / H,
        pw = Math.min(w, h * ar),
        ph = pw / ar;
      const bar = idle ? 0 : 72,
        rw = X.tuned && !phone() ? w - 324 : w,
        rh = X.tuned && phone() ? h - 72 - h * 0.46 : h - bar,
        k = Math.min(1, rw / pw, rh / ph);
      /* stays in the middle of the screen while there is room for that */
      const y = Math.min(0, rh - (h + ph * k) / 2),
        x = ((rw - w) / 2) * (Words.now === "ar" ? -1 : 1);
      cv.style.setProperty("--sq", k.toFixed(4));
      cv.style.setProperty("--tx", x.toFixed(1) + "px");
      cv.style.setProperty("--ty", y.toFixed(1) + "px");
    };
    const busy = () =>
      X.tuned ||
      $("player").matches(":hover") ||
      seeking ||
      ($("player").contains(document.activeElement) && document.activeElement.matches(":focus-visible"));
    X.wake = () => {
      if (!X.on) return;
      clearTimeout(timer);
      if (body.classList.contains("idle")) {
        body.classList.remove("idle");
        X.fit();
      }
      timer = setTimeout(rest, 2400);
    };
    function rest() {
      if (!X.on) return;
      if (busy()) {
        timer = setTimeout(rest, 1200);
        return;
      }
      body.classList.add("idle");
      X.fit();
    }
    X.tune = (v) => {
      X.tuned = v;
      body.classList.toggle("tuned", v);
      $("side").inert = X.on && !v;
      $("tune").setAttribute("aria-pressed", v);
      X.fit();
      X.wake();
    };
    X.words = () => {
      const s = tr(X.on ? "Exit full screen" : "Full screen");
      $("full").setAttribute("aria-label", s);
      $("full").title = s + " (F)";
      tell("fullword", X.on ? "Exit" : "Full screen");
    };
    const put = (v) => {
      X.on = v;
      body.classList.toggle("wide", v);
      body.classList.remove("idle");
      clearTimeout(timer);
      X.tune(false);
      X.words();
      if (v) {
        scrollTo(0, 0);
        X.fit();
        X.wake();
      } else for (const k of ["--sq", "--tx", "--ty"]) cv.style.removeProperty(k);
    };
    X.set = async (v) => {
      if (v === X.on || (v && (body.dataset.view !== "edit" || phase === "scan" || phase === "load"))) return;
      if (!v) {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        real = false;
        return put(false);
      }
      put(true);
      if (document.fullscreenEnabled)
        try {
          await document.documentElement.requestFullscreen({ navigationUI: "hide" });
          real = true;
          if (!X.on) document.exitFullscreen().catch(() => {});
          X.fit();
        } catch (e) {
          real = false;
          X.why = String(e);
        }
    };
    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement && real) {
        real = false;
        if (X.on) put(false);
      } else X.fit();
    });
    addEventListener("resize", X.fit);
    for (const e of ["pointermove", "pointerdown", "keydown"]) addEventListener(e, X.wake, { passive: true });
    $("full").onclick = () => X.set(!X.on);
    $("tune").onclick = () => X.tune(!X.tuned);
    cv.ondblclick = () => X.set(!X.on);
    /* after a mouse click the space bar plays, it does not press the same button again */
    $("work").addEventListener("click", (e) => {
      if (e.detail && e.target.closest("button")) document.activeElement?.blur();
    });
    addEventListener("keydown", (e) => {
      if (body.dataset.view !== "edit" || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT/.test(e.target.tagName)) return;
      if (e.code === "KeyF" && !e.repeat) {
        e.preventDefault();
        X.set(!X.on);
      } else if (e.key === "Escape" && X.on) {
        if (X.tuned) X.tune(false);
        else X.set(false);
      }
    });
    return X;
  })();
  /* ---------- the language of the page and of the video ---------- */
  const fixed = [];
  for (const e of document.querySelectorAll("[data-t]")) {
    const s = e.textContent.trim().replace(/\s+/g, " ");
    fixed.push(() => (e.textContent = tr(s)));
  }
  for (const n of ["aria-label", "title"])
    for (const e of document.querySelectorAll("body [" + n + "]")) {
      const s = e.getAttribute(n);
      fixed.push(() => e.setAttribute(n, tr(s)));
    }
  function speak(k) {
    if (phase === "export") return;
    const turned = Words.now !== k;
    Words.now = k;
    if (turned) set("lang", k);
    const root = document.documentElement;
    root.lang = k;
    root.dir = k === "ar" ? "rtl" : "ltr";
    document.title = tr("Gaze tracker");
    for (const f of fixed) f();
    for (const [id, words] of told) $(id).textContent = words();
    paint(true);
    icon();
    Trim.words();
    Full.words();
    if (people.length) chips(true);
    if (!turned) return;
    stale();
    if (plan.length) levels();
    redraw();
    aim();
    if (plan.length) strip();
    if (body.dataset.view !== "hero") return;
    burst(1);
    if (!still)
      document.querySelectorAll("#hero > :not(.lang)").forEach((e, i) =>
        e.animate(
          [
            { opacity: 0, filter: "blur(9px)", translate: "0 " + R * 0.05 + "px" },
            { opacity: 1, filter: "blur(0)", translate: "0 0" },
          ],
          { duration: 620, delay: i * 70, easing: "cubic-bezier(.2,.75,.2,1)", fill: "backwards" },
        ),
      );
  }
  tell("upmsg", UPLOAD);
  tell("again0", "Start over");
  tell("export", "Make the video");
  speak(opt.lang);
  document.documentElement.dataset.ready = "";
  /* for tools/check.mjs and for the browser console */
  window.__gaze = {
    open: (f) => open(f, true),
    pick: (f) => open(f),
    part: (a, b) => {
      Trim.a = Math.max(0, a);
      Trim.b = Math.min(video.duration, b);
      Trim.mode = "part";
    },
    lang: speak,
    go,
    state: () => ({
      lang: Words.now,
      view: body.dataset.view,
      phase,
      sel,
      frames,
      people: people.map((p) => ({
        n: p.n,
        talk: +(p.talk || 0).toFixed(2),
        time: +(p.time || 0).toFixed(1),
        looks: +(p.busy / (FPS || 1)).toFixed(1),
        shots: p.tr.length,
      })),
      samples: tracks.map((t) => t.keys.length),
      shots: shots.length,
      plan: plan.filter((_, i) => i % 30 === 0).map((q) => q && [q.t.who.n, q.top, ...q.f.g.map((v) => +v.toFixed(2))].join(" ")),
      blob: blob && blob.size,
    }),
  };
}
