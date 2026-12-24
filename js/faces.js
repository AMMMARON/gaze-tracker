/* The library sends every picture to the graphics chip and straight back, unchanged. With several readers they all queue for
   that one chip, so the pixels are handed over directly instead: pixels() gives them, or null. Any call that is not exactly that
   round trip goes through as usual */
function straight(from, size, pixels) {
  const glass = self.OffscreenCanvas
      ? new OffscreenCanvas(1, 1)
      : Object.assign(document.createElement("canvas"), { width: 1, height: 1 }),
    real = glass.getContext.bind(glass);
  let shared = null;
  glass.getContext = (t, o) => {
    const g = real(t, o);
    if (!g || g === shared || !/webgl/.test(t)) return g;
    shared = g;
    const up = g.texImage2D.bind(g),
      down = g.readPixels.bind(g);
    g.texImage2D = (...a) => {
      if (a.length === 6 && a[5] === from && pixels()) return;
      up(...a);
    };
    g.readPixels = (x, y, w, h, f, t, to, at) => {
      const px = pixels();
      if (px && !x && !y && w === size && h === size && f === g.RGBA && t === g.UNSIGNED_BYTE && to instanceof Uint8Array)
        to.set(px, at || 0);
      else down(x, y, w, h, f, t, to, at);
    };
    return g;
  };
  return glass;
}
/* Reads faces in parts of a frame. Several copies run side by side in workers, so the page stays smooth;
   if workers are not allowed, one copy runs in the page itself. */
function FaceReader(KEEP) {
  const CS = 448,
    LOOK = [
      "eyeBlinkLeft",
      "eyeBlinkRight",
      "eyeLookOutLeft",
      "eyeLookInLeft",
      "eyeLookInRight",
      "eyeLookOutRight",
      "eyeLookUpLeft",
      "eyeLookUpRight",
      "eyeLookDownLeft",
      "eyeLookDownRight",
      "jawOpen",
      "mouthFunnel",
      "mouthLowerDownLeft",
    ];
  const canvas = (w, h) =>
    self.OffscreenCanvas ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
  const crop = canvas(CS, CS),
    k = crop.getContext("2d", { willReadFrequently: true });
  let mk = null,
    px = null;
  const glass = straight(crop, CS, () => px);
  /* distances on the face in 3D: they stay the same when the head turns, and differ between people */
  const PAIRS = [
    [33, 263],
    [133, 362],
    [168, 1],
    [1, 152],
    [10, 168],
    [234, 454],
    [172, 397],
    [129, 358],
    [70, 300],
    [105, 159],
    [33, 133],
  ];
  return {
    async start(paths, model) {
      const V = self.Vision;
      let last;
      for (const delegate of ["CPU", "GPU"])
        try {
          const m = await V.FaceLandmarker.createFromOptions(paths, {
            canvas: glass,
            baseOptions: { modelAssetBuffer: model.slice(), delegate },
            runningMode: "IMAGE",
            numFaces: 3,
            minFaceDetectionConfidence: 0.45,
            minFacePresenceConfidence: 0.45,
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true,
          });
          px = delegate === "CPU" ? k.getImageData(0, 0, CS, CS).data : null;
          m.detect(crop);
          mk = m;
          this.direct = delegate === "CPU";
          return;
        } catch (e) {
          last = e;
        }
      throw last;
    },
    /* one square of the frame; g is how many frame pixels make one working pixel */
    read(f, [x, y, s], g) {
      k.fillStyle = "#000";
      k.fillRect(0, 0, CS, CS);
      k.drawImage(f, x * g, y * g, s * g, s * g, 0, 0, CS, CS);
      const shown = k.getImageData(0, 0, CS, CS).data;
      px = this.direct ? shown : null;
      const r = mk.detect(crop);
      if (!r.faceLandmarks.length) return [];
      return r.faceLandmarks
        .map((l, i) => {
          let a = 1e9,
            b = 1e9,
            c = -1e9,
            d = -1e9;
          for (const q of l) {
            a = Math.min(a, q.x);
            b = Math.min(b, q.y);
            c = Math.max(c, q.x);
            d = Math.max(d, q.y);
          }
          const p = new Float32Array(KEEP.length * 2);
          KEEP.forEach((n, j) => {
            p[2 * j] = x + l[n].x * s;
            p[2 * j + 1] = y + l[n].y * s;
          });
          const bs = {};
          for (const q of r.faceBlendshapes[i].categories) if (LOOK.includes(q.categoryName)) bs[q.categoryName] = q.score;
          const w = Math.max(c - a, d - b),
            up = [l[10].x - l[152].x, l[10].y - l[152].y],
            un = Math.hypot(...up) || 1;
          up[0] /= un;
          up[1] /= un;
          const dot = (u, v) => {
            const R = Math.max(2, w * CS * 0.035),
              x0 = u * CS,
              y0 = v * CS,
              o = [0, 0, 0];
            let n = 0;
            for (let j = -2; j <= 2; j++)
              for (let i = -2; i <= 2; i++) {
                const X = Math.round(x0 + (i * R) / 2),
                  Y = Math.round(y0 + (j * R) / 2);
                if (X < 0 || Y < 0 || X >= CS || Y >= CS) continue;
                const t = 4 * (Y * CS + X);
                o[0] += shown[t];
                o[1] += shown[t + 1];
                o[2] += shown[t + 2];
                n++;
              }
            return n ? o.map((v) => v / n) : null;
          };
          const at = (n, e = 0) => dot(l[n].x + up[0] * e * un, l[n].y + up[1] * e * un);
          const skin = [at(151), at(50), at(280), at(199)],
            hair = [at(10, 0.13), at(10, 0.2)],
            cloth = [at(152, -0.45), at(152, -0.6)];
          const D = ([u, v]) => Math.hypot(l[u].x - l[v].x, l[u].y - l[v].y, l[u].z - l[v].z),
            geo = PAIRS.map(D),
            gs = geo.reduce((a, b) => a + b, 0);
          return {
            p,
            bs,
            m: Array.from(r.facialTransformationMatrixes[i].data),
            x: x + ((a + c) / 2) * s,
            y: y + ((b + d) / 2) * s,
            s: w * s,
            box: [x + a * s, y + b * s, x + c * s, y + d * s],
            skin,
            hair,
            cloth,
            geo: geo.map((v) => v / gs),
          };
        })
        .filter((f) => f.s * g > 26);
    },
    /* a small portrait */
    face(f, [x, y, s], g) {
      const c = canvas(144, 144),
        q = c.getContext("2d", { willReadFrequently: true });
      q.imageSmoothingQuality = "high";
      q.drawImage(f, (x - s * 0.78) * g, (y - s * 0.82) * g, s * 1.56 * g, s * 1.56 * g, 0, 0, 144, 144);
      return c.transferToImageBitmap ? c.transferToImageBitmap() : c;
    },
  };
}
/* Is it really a face? The reader puts a face on a hand now and then. So the same place is read again three ways: as it is, mirrored
   and turned. On a face the eyes come back to the same spot every time; on a hand they jump about or vanish. The face detector's own
   score and the dark of the eyes against the skin count too */
function FaceJudge(KEEP) {
  const N = 320,
    c = self.OffscreenCanvas
      ? new OffscreenCanvas(N, N)
      : Object.assign(document.createElement("canvas"), { width: N, height: N }),
    k = c.getContext("2d", { willReadFrequently: true }),
    PT = [33, 133, 362, 263, 468, 473],
    MI = [263, 362, 133, 33, 473, 468],
    C = (v) => Math.min(1, Math.max(0, v));
  let det = null,
    lm = null,
    px = null;
  const glass = [straight(c, N, () => px), straight(c, N, () => px)];
  /* the detector lies inside the model file, which is a plain archive */
  const part = (m, name) => {
    const D = new DataView(m.buffer, m.byteOffset, m.length);
    let e = m.length - 22;
    while (D.getUint32(e, true) !== 0x06054b50) e--;
    for (let i = 0, o = D.getUint32(e + 16, true), n = D.getUint16(e + 10, true); i < n; i++) {
      const l = D.getUint16(o + 28, true),
        h = D.getUint32(o + 42, true),
        z = D.getUint32(o + 24, true),
        a = h + 30 + D.getUint16(h + 26, true) + D.getUint16(h + 28, true);
      if (new TextDecoder().decode(m.subarray(o + 46, o + 46 + l)).includes(name)) return m.slice(a, a + z);
      o += 46 + l + D.getUint16(o + 30, true) + D.getUint16(o + 32, true);
    }
  };
  /* the face fills 1/z of the picture */
  const show = (f, x, y, s, g, z, turn, flip) => {
    const q = N / (s * g * z);
    k.setTransform(1, 0, 0, 1, 0, 0);
    k.fillStyle = "#000";
    k.fillRect(0, 0, N, N);
    k.translate(N / 2, N / 2);
    k.rotate(turn);
    k.scale(flip ? -q : q, q);
    k.translate(-x * g, -y * g);
    k.drawImage(f, 0, 0);
    k.setTransform(1, 0, 0, 1, 0, 0);
    px = k.getImageData(0, 0, N, N).data;
  };
  const score = (z, p = 0, q = 0) => {
    let v = 0;
    const u = N / z;
    for (const d of det.detect(c).detections) {
      const b = d.boundingBox;
      if (
        Math.hypot(b.originX + b.width / 2 - N / 2 - p, b.originY + b.height / 2 - N / 2 - q) < u * 0.5 &&
        b.width > u * 0.35 &&
        b.width < u * 1.7
      )
        v = Math.max(v, d.categories[0].score);
    }
    return v;
  };
  /* 1 when the eyes are found where they were (within 4% of the face), 0 from 8% on */
  const agree = (P, turn, flip) => {
    const l = lm.detect(c).faceLandmarks[0];
    if (!l) return 0;
    const a = Math.cos(turn),
      b = Math.sin(turn);
    let e = 0;
    (flip ? MI : PT).forEach((n, j) => {
      const X = l[n].x * 2 - 1,
        Y = l[n].y * 2 - 1,
        u = a * X + b * Y;
      e += ((flip ? -u : u) - P[2 * j]) ** 2 + (a * Y - b * X - P[2 * j + 1]) ** 2;
    });
    return C(2 - Math.sqrt(e / PT.length) / 0.04);
  };
  /* how much darker the clearer eye is than the skin below it */
  const dark = (P) => {
    const D = px,
      at = (v) => ((v + 1) * N) / 2,
      L = [8, 10].map((j) => [at(P[j]), at(P[j + 1])]),
      dx = L[1][0] - L[0][0],
      dy = L[1][1] - L[0][1],
      n = Math.hypot(dx, dy) || 1,
      spot = (X, Y, r) => {
        let q = 0,
          m = 0;
        for (let v = -r; v <= r; v++)
          for (let u = -r; u <= r; u++) {
            const x = Math.round(X + u),
              y = Math.round(Y + v);
            if (x < 0 || y < 0 || x >= N || y >= N) continue;
            const o = 4 * (y * N + x);
            q += 0.3 * D[o] + 0.6 * D[o + 1] + 0.1 * D[o + 2];
            m++;
          }
        return q / (m || 1) + 3;
      };
    return Math.max(...L.map(([X, Y]) => Math.log(spot(X - (dy / n) * 28, Y + (dx / n) * 28, 5) / spot(X, Y, 3))));
  };
  return {
    async start(paths, model) {
      const V = self.Vision,
        make = self.ModuleFactory,
        o = (b, q, n) => ({
          canvas: glass[n],
          baseOptions: { modelAssetBuffer: b, delegate: "CPU" },
          runningMode: "IMAGE",
          ...q,
        });
      px = k.getImageData(0, 0, N, N).data;
      det = await V.FaceDetector.createFromOptions(paths, o(part(model, "face_detector"), { minDetectionConfidence: 0.1 }, 0));
      if (!self.ModuleFactory) self.ModuleFactory = make; /* the library uses it up each time */
      lm = await V.FaceLandmarker.createFromOptions(
        paths,
        o(model.slice(), { numFaces: 1, minFaceDetectionConfidence: 0.2, minFacePresenceConfidence: 0.3 }, 1),
      );
      det.detect(c);
      lm.detect(c);
    },
    /* from 0 (nothing says face) to 1.8 (everything does). e: the six eye points */
    check(f, [x, y, s, ...e], g) {
      /* far away the eyes are only a few dots, so there the head itself decides: the detector has to know it from most distances and places */
      const known = () => {
        const L = [];
        let warm = 1;
        for (const [z, u, h] of [
          [2, 0, 0],
          [3, 0, 0],
          [4.2, 0, 0],
          [6, 0, 0],
          [4.2, 0.6, 0.4],
          [5, -0.6, -0.5],
          [3.4, -0.3, 0.3],
        ]) {
          show(f, x + u * s, y + h * s, s, g, z, 0, 0);
          if (z === 3) {
            let r = 4,
              b = 4;
            const q = Math.round((N / z) * 0.2);
            for (let Y = N / 2 - q; Y <= N / 2 + q; Y++)
              for (let X = N / 2 - q; X <= N / 2 + q; X++) {
                const o = 4 * (Math.round(Y) * N + Math.round(X));
                r += px[o];
                b += px[o + 2];
              }
            warm = r / b;
          }
          L.push(score(z, (-u * N) / z, (-h * N) / z));
        }
        L.sort((a, b) => b - a);
        /* skin is warm under any studio light; a black shape or a screen is not, and has to look far more like a face */
        return 1.2 * C(warm > 1.06 ? (L[2] - 0.56) / 0.1 : (L[2] - 0.8) / 0.08);
      };
      if (s * g < 48) return known();
      const P = e.map((v, i) => (v - (i % 2 ? y : x)) / s);
      show(f, x, y, s, g, 2, 0, 0);
      let d = score(2);
      const w = dark(P);
      let v = agree(P, 0, 0);
      show(f, x, y, s, g, 2, 0, 1);
      v += agree(P, 0, 1);
      /* clear already: the rest would not change it */
      if (v > 1.9 && d > 0.75 && w > 0.8) v = 3;
      else {
        show(f, x, y, s, g, 2, 0.35, 0);
        v += agree(P, 0.35, 0);
        show(f, x, y, s, g, 3, 0, 0);
        d = Math.min(d, score(3));
      }
      const all = v / 3 + 0.4 * C((w - 0.6) / 0.6) + 0.4 * C((d - 0.6) / 0.25);
      return s * g > 70 || all > 1 ? all : Math.max(all, known());
    },
    /* a face too small for the reader: the turn of the head from the detector's six points (eyes, nose, mouth, ears). Measured on
       faces 22 pixels wide it is about 3 degrees off, and never confuses left with right */
    far(f, [x, y, s], g) {
      const K = Array(12).fill(0),
        B = [0, 0, 0];
      let w = 0,
        top = 0,
        colour = null;
      for (const z of [2.4, 3.2]) {
        show(f, x, y, s, g, z, 0, 0);
        const F = N / z;
        let m = null;
        for (const d of det.detect(c).detections) {
          const b = d.boundingBox,
            v = d.categories[0].score;
          if (
            v > 0.4 &&
            Math.hypot(b.originX + b.width / 2 - N / 2, b.originY + b.height / 2 - N / 2) < F * 0.6 &&
            b.width > F * 0.5 &&
            b.width < F * 1.7 &&
            (!m || v > m.categories[0].score)
          )
            m = d;
        }
        if (!m) continue;
        const v = m.categories[0].score,
          b = m.boundingBox;
        w += v;
        top = Math.max(top, v);
        m.keypoints.forEach((p, i) => {
          K[2 * i] += ((v * (p.x * N - N / 2)) / F) * s;
          K[2 * i + 1] += ((v * (p.y * N - N / 2)) / F) * s;
        });
        [b.originX + b.width / 2 - N / 2, b.originY + b.height / 2 - N / 2, b.width].forEach(
          (q, i) => (B[i] += ((v * q) / F) * s),
        );
        if (!colour) {
          const at = (u, h, r) => {
              const X = N / 2 + (u / s) * F,
                Y = N / 2 + (h / s) * F,
                o = [0, 0, 0];
              let n = 0;
              for (let j = -2; j <= 2; j++)
                for (let i = -2; i <= 2; i++) {
                  const q = Math.round(X + i * r),
                    t = Math.round(Y + j * r);
                  if (q < 0 || t < 0 || q >= N || t >= N) continue;
                  const e = 4 * (t * N + q);
                  o[0] += px[e];
                  o[1] += px[e + 1];
                  o[2] += px[e + 2];
                  n++;
                }
              return n ? o.map((q) => q / n) : null;
            },
            k = m.keypoints.map((p) => [((p.x * N - N / 2) / F) * s, ((p.y * N - N / 2) / F) * s]),
            r = F * 0.03,
            S = (b.width / F) * s,
            ex = (k[0][0] + k[1][0]) / 2,
            ey = (k[0][1] + k[1][1]) / 2;
          colour = {
            skin: [at(ex, ey - 0.18 * S, r), at(k[0][0], k[2][1], r), at(k[1][0], k[2][1], r), at(k[3][0], k[3][1] + 0.2 * S, r)],
            hair: [at(ex, ey - 0.62 * S, r), at(ex, ey - 0.7 * S, r)],
            cloth: [at(k[3][0], k[3][1] + 0.75 * S, r), at(k[3][0], k[3][1] + 0.95 * S, r)],
          };
        }
      }
      if (!w) return null;
      for (let i = 0; i < 12; i++) K[i] /= w;
      for (let i = 0; i < 3; i++) B[i] /= w;
      const S = B[2] / 0.975,
        dl = K[4] - K[8],
        dr = K[10] - K[4],
        a = (dl - dr) / (Math.abs(dl) + Math.abs(dr) + 1e-6),
        e = (K[0] - K[8] - (K[10] - K[2])) / (Math.abs(K[10] - K[8]) + 1e-6),
        ey = (K[1] + K[3]) / 2,
        ear = (K[9] + K[11]) / 2,
        lim = (v, q) => Math.max(-q, Math.min(q, v));
      /* far to the side the six points hardly move any more, and the eyes are turned further than the head: compared with close views */
      const turn = lim(15 * a + 21.3 * e + 0.28 * a ** 3 - 1.12 * e ** 3, 75),
        yaw = lim(turn + Math.sign(turn) * 1.2 * Math.max(0, Math.abs(turn) - 25), 86) / 57.3,
        pit = lim((-74.8 * (K[5] - ey)) / B[2] - (55 * (ey - ear)) / B[2] + 9.2, 40) / 57.3,
        Z = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)],
        X = [Math.cos(yaw), 0, -Math.sin(yaw)],
        Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
      const p = new Float32Array(KEEP.length * 2),
        half = (KEEP.length - 10) >> 1,
        cx = x + B[0],
        cy = y + B[1];
      KEEP.forEach((n, i) => {
        const iris = i >= 2 * half,
          R = iris ? i - 2 * half >= 5 : i >= half,
          q = R ? 2 : 0,
          t = iris ? 0 : ((i % half) / half) * 2 * Math.PI,
          dir = R ? -1 : 1;
        p[2 * i] = x + K[q] - (iris ? 0 : dir * Math.cos(t) * 0.1 * S);
        p[2 * i + 1] = y + K[q + 1] + (iris ? 0 : Math.sin(t) * 0.04 * S);
      });
      return {
        p,
        bs: {
          eyeBlinkLeft: 0,
          eyeBlinkRight: 0,
          eyeLookOutLeft: 0,
          eyeLookInLeft: 0,
          eyeLookInRight: 0,
          eyeLookOutRight: 0,
          eyeLookUpLeft: 0,
          eyeLookUpRight: 0,
          eyeLookDownLeft: 0,
          eyeLookDownRight: 0,
          jawOpen: 0,
          mouthFunnel: 0,
          mouthLowerDownLeft: 0,
        },
        m: [...X, 0, ...Y, 0, ...Z, 0, 0, 0, -50, 1],
        x: cx,
        y: cy,
        s: S,
        box: [cx - S * 0.48, cy - S * 0.55, cx + S * 0.48, cy + S * 0.5],
        ...colour,
        geo: null,
        far: true,
        v: top,
      };
    },
    /* faces too far away to be seen in the large parts of the picture: [x,y,size,score,times seen] */
    find(f, [W, H, s, y0 = 0, y1 = H], g) {
      const top = Math.max(0, Math.min(H - s, y0)),
        low = Math.max(top, Math.min(H, y1) - s),
        nx = Math.max(1, Math.ceil((W - s) / (s * 0.5)) + 1),
        ny = Math.max(1, Math.ceil((low - top) / (s * 0.5)) + 1),
        all = [],
        out = [];
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const x = nx > 1 ? ((W - s) * i) / (nx - 1) : (W - s) / 2,
            y = ny > 1 ? top + ((low - top) * j) / (ny - 1) : (top + low) / 2;
          show(f, x + s / 2, y + s / 2, s, g, 1, 0, 0);
          for (const d of det.detect(c).detections) {
            const b = d.boundingBox,
              k = s / N,
              v = d.categories[0].score;
            if (v > 0.45 && b.width * k * g > 11)
              all.push([x + (b.originX + b.width / 2) * k, y + (b.originY + b.height / 2) * k, b.width * k, v, 1]);
          }
        }
      for (const a of all.sort((a, b) => b[3] - a[3])) {
        const o = out.find((o) => Math.hypot(o[0] - a[0], o[1] - a[1]) < 0.6 * Math.max(o[2], a[2]));
        if (o) o[4]++;
        else out.push(a);
      }
      return out.filter((a) => a[3] > 0.52 && a[4] > 1).slice(0, 8);
    },
  };
}
/* The graphics chip, where there is one: chip.js in a worker of its own. Every frame is handed over once, then only the questions go across */
const Chip = {
  on: false,
  w: null,
  n: 0,
  ids: new WeakMap(),
  wait: new Map(),
  out: [],
  broke: null,
  async start(KEEP, get) {
    if (!navigator.gpu || !self.VideoDecoder) throw Error("no graphics chip for this");
    const a = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!a || a.isFallbackAdapter || a.info?.isFallbackAdapter) throw Error("no graphics chip");
    const [lib, glue, chip, wasm, models] = await Promise.all(
      ["vendor/litert.js", "vendor/litert_wasm.js", "js/chip.js", "vendor/litert_wasm.wasm", "models/chip_models.bin"].map(get),
    );
    const main = () => {
      let R;
      self.importScripts = () => {};
      self.lost = (e) => postMessage([{ lost: String(e?.message || "the chip stopped") }]);
      const one = async (d) => {
        try {
          if (d.add) {
            R.add(d.add, d.f);
            postMessage([{ n: d.n, out: await R.small(d.add) }]);
          } else if (d.drop) R.drop(d.drop);
          else if (d.clear) R.clear();
          else {
            const out = await R.ask(d);
            postMessage([{ n: d.n, out }], d.pic && out ? [out] : d.crop ? (out ? out.map((f) => f.p.buffer) : []) : []);
          }
        } catch (x) {
          self.lost(x);
        }
      };
      onmessage = async (e) => {
        const d = e.data;
        if (Array.isArray(d)) {
          d.forEach(one);
          return;
        }
        try {
          const D = new DataView(d.models),
            models = {};
          let o = 16;
          ["det", "lm", "bs"].forEach((k, i) => {
            const n = D.getUint32(4 * i, true);
            models[k] = new Uint8Array(d.models, o, n);
            o += n;
          });
          R = FaceChip(d.KEEP);
          postMessage([{ ready: await R.start({ wasm: d.wasm, models }) }]);
        } catch (x) {
          self.lost(x);
        }
      };
    };
    const D = new TextDecoder(),
      w = new Worker(
        URL.createObjectURL(
          new Blob([D.decode(lib), "\n;self.LiteRT=LiteRT;", D.decode(glue), "\n;", D.decode(chip), "\n;(" + main + ")()"], {
            type: "text/javascript",
          }),
        ),
      );
    const took = await new Promise((ok, no) => {
      const t = setTimeout(() => no(Error("slow chip")), 45000);
      w.onerror = (e) => no(Error(e.message || "worker"));
      w.onmessage = (e) => {
        clearTimeout(t);
        const d = e.data[0];
        d.ready !== undefined ? ok(d.ready) : no(Error(d.lost));
      };
      w.postMessage({ wasm, models, KEEP }, [wasm, models]);
    }).catch((e) => {
      w.terminate();
      throw e;
    });
    if (took > 400) {
      w.terminate();
      throw Error("the chip is too slow here");
    }
    w.onerror = (e) => this.fail(e.message);
    w.onmessage = (e) => {
      for (const d of e.data) {
        if (d.lost) {
          this.fail(d.lost);
          return;
        }
        const q = this.wait.get(d.n);
        this.wait.delete(d.n);
        q?.[0](d.out);
      }
    };
    this.w = w;
    this.on = true;
  },
  fail(e) {
    if (!this.on) return;
    console.warn("Without the graphics chip:", e);
    this.on = false;
    this.broke = e || "stopped";
    this.w.terminate();
    this.w = null;
    this.out = [];
    for (const [, no] of this.wait.values()) no(Error("chip"));
    this.wait.clear();
  },
  post(d, f) {
    if (!this.on) return;
    if (!this.out.length)
      queueMicrotask(() => {
        const L = this.out;
        this.out = [];
        if (!this.on || !L.length) return;
        this.w.postMessage(
          L.map((q) => q[0]),
          L.flatMap((q) => q[1] || []),
        );
      });
    this.out.push([d, f && [f]]);
  },
  talk(d, f) {
    return new Promise((ok, no) => {
      if (!this.on) return no(Error("chip"));
      d.n = ++this.n;
      this.wait.set(d.n, [ok, no]);
      this.post(d, f);
    });
  },
  /* gives the frame as 32 by 18 dots, to see cuts */
  add(f) {
    const add = ++this.n,
      c = f.clone ? f.clone() : null;
    this.ids.set(f, add);
    return this.talk({ add, f: c || f }, c);
  },
  drop(f) {
    const drop = this.ids.get(f);
    if (drop) {
      this.ids.delete(f);
      this.post({ drop });
    }
  },
  clear() {
    this.post({ clear: 1 });
  },
  ask({ f, ...d }) {
    const id = this.ids.get(f);
    return id ? this.talk({ ...d, id }) : Promise.resolve(null);
  },
};
/* one judge beside the readers. Without it everything passes, as if it did not exist */
const Judge = {
  w: null,
  own: null,
  off: false,
  busy: false,
  line: [],
  /* first: a search, which the reading waits for */
  ask(make, first) {
    if (Chip.on) {
      const d = make();
      return d ? Chip.ask(d) : Promise.resolve(null);
    }
    return new Promise((ok) => {
      first ? this.line.unshift([make, ok, 1]) : this.line.push([make, ok]);
      this.go();
    });
  },
  quit(e) {
    console.warn("No face check:", e);
    this.off = true;
    this.w?.terminate();
    this.w = null;
    this.go();
  },
  go() {
    if (this.off) {
      for (const [, ok, first] of this.line.splice(0)) ok(first ? null : 1);
      return;
    }
    while ((this.w || this.own) && !this.busy && this.line.length) {
      const [make, ok] = this.line.shift();
      let d = null;
      try {
        d = make();
      } catch {}
      if (!d) {
        ok(null);
        continue;
      }
      this.busy = true;
      const end = (v) => {
        this.busy = false;
        ok(v ?? null);
        this.go();
      };
      if (this.own)
        setTimeout(() => {
          let v = null;
          try {
            v = d.find
              ? this.own.find(d.f, d.find, d.g)
              : d.far
                ? this.own.far(d.f, d.far, d.g)
                : this.own.check(d.f, d.sure, d.g);
          } catch (e) {
            console.warn(e);
          }
          end(v);
        }, 0);
      else {
        this.w.onmessage = (e) => end(e.data.out);
        const f = d.f.clone ? d.f.clone() : d.f;
        this.w.postMessage({ ...d, f }, d.f.clone ? [f] : []);
      }
    }
  },
  drop() {
    for (const [, ok] of this.line.splice(0)) ok(null);
  },
};
/* the pool: get(p) loads one of the page's own files with progress */
const Readers = {
  n: 0,
  free: [],
  line: [],
  own: null,
  total: 15224000,
  /* the chip first; the readers below when it cannot be used */
  async start(KEEP, get, want) {
    if (!Chip.broke && want !== 0)
      try {
        await Chip.start(KEEP, get);
        this.n = 1;
        return;
      } catch (e) {
        console.warn("Without the graphics chip:", e.message);
        this.total = 18066014;
        get.again();
      }
    this.n = 0;

    const base = new URL(".", document.baseURI).href,
      P = { js: base + "vendor/vision_wasm_internal.js", wasm: base + "vendor/vision_wasm_internal.wasm" },
      paths = { wasmLoaderPath: P.js, wasmBinaryPath: P.wasm };
    const [lib, glue, wasm, model] = await Promise.all(
      [
        "vendor/vision_bundle.js",
        "vendor/vision_wasm_internal.js",
        "vendor/vision_wasm_internal.wasm",
        "models/face_landmarker.task",
      ].map(get),
    );
    const main = () => {
      let R;
      onmessage = async (e) => {
        const d = e.data;
        try {
          if (d.wasm) {
            /* everything is already here, so nothing is loaded again */
            self.importScripts = () => {};
            const net = self.fetch;
            self.fetch = (u, o) =>
              String(u.url || u).endsWith(".wasm")
                ? Promise.resolve(new Response(d.wasm, { headers: { "Content-Type": "application/wasm" } }))
                : net(u, o);
            R = d.judge ? FaceJudge(d.KEEP) : FaceReader(d.KEEP);
            await R.start(d.paths, new Uint8Array(d.model));
            d.wasm = d.model = null;
            postMessage({ ok: 1 });
            return;
          }
          const out = d.crop
            ? R.read(d.f, d.crop, d.g)
            : d.find
              ? R.find(d.f, d.find, d.g)
              : d.far
                ? R.far(d.f, d.far, d.g)
                : d.sure
                  ? R.check(d.f, d.sure, d.g)
                  : R.face(d.f, d.pic, d.g);
          d.f.close();
          postMessage({ out }, d.crop ? out.map((f) => f.p.buffer) : d.sure || d.find || d.far ? [] : [out]);
        } catch (x) {
          d.f?.close?.();
          postMessage({ err: String(x?.stack || x) });
        }
      };
    };
    let url = null;
    const one = (judge) =>
      new Promise((ok, no) => {
        const w = new Worker(url),
          t = setTimeout(() => {
            w.terminate();
            no(Error("slow worker"));
          }, 25000);
        w.onerror = (e) => {
          clearTimeout(t);
          w.terminate();
          no(Error(e.message || "worker"));
        };
        w.onmessage = (e) => {
          clearTimeout(t);
          if (e.data.err) {
            w.terminate();
            return no(Error(e.data.err));
          }
          w.onerror = null;
          if (judge) {
            Judge.w = w;
            Judge.go();
            return ok();
          }
          this.n++;
          this.free.push(w);
          this.go();
          ok();
        };
        w.postMessage({ wasm, model, KEEP, paths, judge });
      });
    try {
      const D = new TextDecoder();
      url = URL.createObjectURL(
        new Blob(
          [
            D.decode(lib),
            "\n;",
            D.decode(glue),
            "\n;",
            straight.toString(),
            "\n;",
            FaceReader.toString(),
            "\n;",
            FaceJudge.toString(),
            "\n;(" + main + ")()",
          ],
          { type: "text/javascript" },
        ),
      );
      const k = Math.max(1, want || Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2)));
      await one();
      one(true).catch((e) => Judge.quit(e));
      for (let i = 1; i < k; i++) one().catch((e) => console.warn(e));
    } catch (e) {
      console.warn("Reading in the page itself:", e);
      const add = (t) => {
        const s = document.createElement("script");
        s.textContent = new TextDecoder().decode(t);
        document.head.append(s);
      };
      add(lib);
      add(glue);
      const again = self.ModuleFactory;
      this.own = FaceReader(KEEP);
      await this.own.start(paths, new Uint8Array(model));
      this.n = 1;
      try {
        self.ModuleFactory ??= again;
        const j = FaceJudge(KEEP);
        await j.start(paths, new Uint8Array(model));
        Judge.own = j;
      } catch (e) {
        Judge.quit(e);
      }
    }
  },
  /* make() is called when a reader is free, so it can use the newest positions; it gives {f,crop|pic,g} or null */
  ask(make) {
    if (Chip.on) {
      const d = make();
      return d ? Chip.ask(d) : Promise.resolve(null);
    }
    return new Promise((ok, no) => {
      this.line.push([make, ok, no]);
      this.go();
    });
  },
  go() {
    if (this.own) {
      if (this.busy || !this.line.length) return;
      this.busy = true;
      setTimeout(() => {
        const [make, ok, no] = this.line.shift();
        try {
          const d = make();
          ok(d ? (d.crop ? this.own.read(d.f, d.crop, d.g) : this.own.face(d.f, d.pic, d.g)) : null);
        } catch (e) {
          no(e);
        }
        this.busy = false;
        this.go();
      }, 0);
      return;
    }
    while (this.free.length && this.line.length) {
      const [make, ok, no] = this.line.shift();
      let d;
      try {
        d = make();
      } catch (e) {
        no(e);
        continue;
      }
      if (!d) {
        ok(null);
        continue;
      }
      const w = this.free.pop();
      w.onmessage = (e) => {
        this.free.push(w);
        e.data.err ? no(Error(e.data.err)) : ok(e.data.out);
        this.go();
      };
      const f = d.f.clone ? d.f.clone() : d.f;
      w.postMessage({ ...d, f }, d.f.clone ? [f] : []);
    }
  },
  drop() {
    for (const [, ok] of this.line.splice(0)) ok(null);
  },
};
