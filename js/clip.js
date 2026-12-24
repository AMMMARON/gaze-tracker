/* Reads the video track of an MP4 or MOV file and hands out its frames one by one, with their exact times.
   Clip.open(file) gives null for anything it does not know; the page then plays the clip instead. */
const Clip = {
  async open(file) {
    if (!self.VideoDecoder) return null;
    const bytes = async (a, n) => new DataView(await file.slice(a, a + n).arrayBuffer());
    let moov = null,
      moof = false;
    for (let p = 0; p + 8 <= file.size;) {
      const h = await bytes(p, 16);
      if (h.byteLength < 8) break;
      let n = h.getUint32(0),
        k = 8;
      const t = Clip.name(h, 4);
      if (n === 1) {
        n = Number(h.getBigUint64(8));
        k = 16;
      } else if (!n) n = file.size - p;
      if (n < 8) return null;
      if (t === "moov") moov = await bytes(p + k, n - k);
      if (t === "moof") {
        moof = true;
        break;
      }
      p += n;
    }
    if (!moov || moof) return null;
    const root = Clip.boxes(moov, 0, moov.byteLength),
      mv = root.find((b) => b.t === "mvhd"),
      movieScale = moov.getUint32(mv.a + (moov.getUint8(mv.a) ? 20 : 12));
    for (const trak of root.filter((b) => b.t === "trak")) {
      const d = moov,
        find = (box, ...path) => path.reduce((b, t) => b && Clip.boxes(d, b.a, b.z).find((x) => x.t === t), box),
        mdia = find(trak, "mdia"),
        hd = find(mdia, "hdlr");
      if (!hd || Clip.name(d, hd.a + 8) !== "vide") continue;
      const mh = find(mdia, "mdhd"),
        scale = d.getUint32(mh.a + (d.getUint8(mh.a) ? 20 : 12)),
        stbl = find(mdia, "minf", "stbl"),
        q = (t) => find(stbl, t),
        stsd = q("stsd");
      const entry = Clip.boxes(d, stsd.a + 8, stsd.z)[0],
        conf = Clip.boxes(d, entry.a + 78, entry.z).find((b) => /^(avcC|hvcC|av1C|vpcC)$/.test(b.t));
      if (!conf) return null;
      const raw = new Uint8Array(d.buffer, d.byteOffset + conf.a, conf.z - conf.a),
        config = {
          codec: Clip.codec(entry.t, conf.t, raw),
          codedWidth: d.getUint16(entry.a + 24),
          codedHeight: d.getUint16(entry.a + 26),
        };
      if (conf.t !== "vpcC" && conf.t !== "av1C") config.description = raw.slice();
      /* a turned phone video is left to the player, which turns it upright */
      const tk = find(trak, "tkhd"),
        mx = tk.a + (d.getUint8(tk.a) ? 52 : 40);
      if (d.getInt32(mx) !== 65536 || d.getInt32(mx + 4) || d.getInt32(mx + 16) !== 65536) return null;
      /* sample tables */
      const u = (b, i) => d.getUint32(b.a + i),
        sz = q("stsz"),
        one = u(sz, 4),
        n = u(sz, 8),
        co = q("stco") || q("co64"),
        big = co.t === "co64",
        sc = q("stsc"),
        tt = q("stts"),
        ct = q("ctts"),
        ss = q("stss");
      if (!n) return null;
      const size = (i) => one || u(sz, 12 + 4 * i),
        S = new Array(n);
      let i = 0;
      for (let c = 0, r = 0, rn = u(sc, 4), cn = u(co, 4); c < cn && i < n; c++) {
        while (r + 1 < rn && u(sc, 8 + 12 * (r + 1)) <= c + 1) r++;
        let o = big ? Number(d.getBigUint64(co.a + 8 + 8 * c)) : u(co, 8 + 4 * c);
        for (let k = u(sc, 12 + 12 * r); k-- && i < n; i++) {
          S[i] = { o, n: size(i), key: !ss };
          o += S[i].n;
        }
      }
      if (i < n) return null;
      i = 0;
      let t = 0;
      for (let r = 0, rn = u(tt, 4); r < rn; r++)
        for (let k = u(tt, 8 + 8 * r), dt = u(tt, 12 + 8 * r); k-- && i < n; i++) {
          S[i].d = S[i].p = t;
          t += dt;
        }
      if (ct) {
        i = 0;
        for (let r = 0, rn = u(ct, 4); r < rn; r++)
          for (let k = u(ct, 8 + 8 * r), o = d.getInt32(ct.a + 12 + 8 * r); k-- && i < n; i++) S[i].p += o;
      }
      if (ss) for (let r = 0, rn = u(ss, 4); r < rn; r++) S[u(ss, 8 + 4 * r) - 1].key = true;
      /* the edit list says where zero is */
      let lead = 0,
        skip = 0;
      const el = find(trak, "edts", "elst");
      if (el) {
        const v = d.getUint8(el.a),
          m = u(el, 4);
        let real = 0;
        for (let r = 0; r < m; r++) {
          const at = el.a + 8 + r * (v ? 20 : 12),
            len = v ? Number(d.getBigUint64(at)) : d.getUint32(at),
            from = v ? Number(d.getBigInt64(at + 8)) : d.getInt32(at + 4);
          if (from < 0) lead += len / movieScale;
          else if (!real++) skip = from;
        }
        if (real > 1) return null;
      }
      for (const s of S) {
        s.t = (s.p - skip) / scale + lead;
        s.q = (s.d - skip) / scale + lead;
      }
      let ok = false;
      try {
        ok = (await VideoDecoder.isConfigSupported(config)).supported;
      } catch {}
      if (!ok) return null;
      const shown = S.map((s) => s.t)
        .filter((t) => t > -1e-6)
        .sort((a, b) => a - b);
      return { file, config, S, shown, fps: (shown.length - 1) / (shown.at(-1) - shown[0] || 1) };
    }
    return null;
  },
  name: (d, p) => String.fromCharCode(d.getUint8(p), d.getUint8(p + 1), d.getUint8(p + 2), d.getUint8(p + 3)),
  boxes(d, a, z) {
    const r = [];
    while (a + 8 <= z) {
      let n = d.getUint32(a),
        k = 8;
      if (n === 1) {
        n = Number(d.getBigUint64(a + 8));
        k = 16;
      }
      if (n < k || a + n > z) break;
      r.push({ t: Clip.name(d, a + 4), a: a + k, z: a + n });
      a += n;
    }
    return r;
  },
  codec(e, c, b) {
    const h = (v, n = 2) => v.toString(16).padStart(n, "0");
    if (c === "avcC") return "avc1." + h(b[1]) + h(b[2]) + h(b[3]);
    if (c === "hvcC") {
      let f = ((b[2] << 24) | (b[3] << 16) | (b[4] << 8) | b[5]) >>> 0,
        r = 0;
      for (let i = 0; i < 32; i++) {
        r = ((r << 1) | (f & 1)) >>> 0;
        f >>>= 1;
      }
      let k = [...b.slice(6, 12)];
      while (k.length && !k.at(-1)) k.pop();
      return (
        e +
        "." +
        ["", "A", "B", "C"][b[1] >> 6] +
        (b[1] & 31) +
        "." +
        r.toString(16) +
        "." +
        (b[1] & 32 ? "H" : "L") +
        b[12] +
        k.map((x) => "." + x.toString(16)).join("")
      );
    }
    if (c === "av1C")
      return (
        "av01." +
        (b[1] >> 5) +
        "." +
        String(b[1] & 31).padStart(2, "0") +
        (b[2] & 128 ? "H" : "M") +
        "." +
        (b[2] & 64 ? (b[2] & 32 ? "12" : "10") : "08")
      );
    return e + "." + [b[4], b[5], b[6] >> 4].map((x) => String(x).padStart(2, "0")).join(".");
  },
  /* frames from one time to another, in order; the caller closes each one. soft keeps the pixels in memory, where the face readers want them */
  async *frames(c, from, to, soft) {
    let i = 0;
    const S = c.S,
      E = 1e-4;
    for (let k = 0; k < S.length; k++) if (S[k].key && S[k].t <= from + E) i = k;
    const out = [];
    let wake = () => {},
      bad = null,
      done = false,
      win = null,
      wa = 0;
    const dec = new VideoDecoder({
      output: (f) => {
        const t = f.timestamp / 1e6;
        if (t < from - E || t > to + E) f.close();
        else out.push(f);
        wake();
      },
      error: (e) => {
        bad = e;
        wake();
      },
    });
    dec.configure({ ...c.config, hardwareAcceleration: soft ? "prefer-software" : "no-preference", optimizeForLatency: false });
    const data = async (s) => {
      if (!win || s.o < wa || s.o + s.n > wa + win.byteLength) {
        wa = s.o;
        win = await c.file.slice(wa, wa + Math.max(s.n, 6e6)).arrayBuffer();
      }
      return new Uint8Array(win, s.o - wa, s.n);
    };
    let stop = false;
    const feed = (async () => {
      try {
        for (; i < S.length && !stop && !bad; i++) {
          const s = S[i];
          if (s.q > to + E) break;
          while (!stop && !bad && (dec.decodeQueueSize > 6 || out.length > (soft ? 16 : 5)))
            await new Promise((r) => setTimeout(r, 2));
          if (stop || bad) break;
          dec.decode(
            new EncodedVideoChunk({ type: s.key ? "key" : "delta", timestamp: Math.round(s.t * 1e6), data: await data(s) }),
          );
        }
        if (!stop && !bad) await dec.flush();
      } catch (e) {
        bad = bad || e;
      }
      done = true;
      wake();
    })();
    try {
      for (;;) {
        if (out.length) {
          yield out.shift();
          continue;
        }
        if (bad) throw bad;
        if (done) break;
        await new Promise((r) => {
          wake = r;
          if (out.length || done || bad) r();
        });
      }
    } finally {
      stop = true;
      for (const f of out) f.close();
      out.length = 0;
      if (dec.state !== "closed") dec.close();
      await feed;
    }
  },
};
