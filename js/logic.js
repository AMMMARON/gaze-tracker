/* What is concluded from the readings, apart from the page: where one shot ends and the next begins, which people are only in a
   picture inside the picture, and who looks at whom. Nothing here touches the page */
const Logic = (() => {
  const D = 180 / Math.PI,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, k) => a + (b - a) * k;

  /* ---------- cuts. Every frame comes with a picture of 32 by 18 dots ---------- */
  const CELLS = 32 * 18;
  function change(a, b) {
    let sum = 0,
      big = 0;
    for (let i = 0; i < 4 * CELLS; i += 4) {
      const z = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      sum += z;
      if (z > 90) big++;
    }
    return { df: sum / (3 * CELLS), big };
  }
  /* how far a picture has gone from one to the other (0 to 1), and how much of it is explained by neither */
  function between(a, b, m) {
    let ab = 0,
      am = 0,
      rest = 0;
    for (let i = 0; i < 4 * CELLS; i++) {
      if (i % 4 === 3) continue;
      const v = b[i] - a[i];
      ab += v * v;
      am += v * (m[i] - a[i]);
    }
    const k = ab ? am / ab : 1;
    for (let i = 0; i < 4 * CELLS; i++) if (i % 4 !== 3) rest += Math.abs(m[i] - a[i] - k * (b[i] - a[i]));
    return { k, rest: rest / (3 * CELLS) };
  }
  /* A cut changes the picture at once; a dissolve within a quarter to half a second, and its frames show two shots at the same
     time. While the picture is changing the frames are held back, and once it is calm again it is clear what it was.
     next() hands back the frames that are decided, in order: cut = the first clean frame of a new shot (its time is q.at, the
     middle of the change), mix = a frame between two shots, not to be read */
  function scout() {
    let prev, base, calm, held, still, since, limit;
    const hard = (s) => (s.big > 50 && s.df > 9 && s.df > 3.5 * calm) || (s.big > 200 && s.df > 2.5 * calm);
    const go = () => {
      const L = held,
        out = L.map((h) => h.q),
        end = L.at(-1).d;
      held = [];
      still = 0;
      const all = change(base, end),
        step = L.findIndex((h) => hard(h.s)),
        at = L.map((h) => between(base, end, h.d)),
        /* in a dissolve every picture lies between the two; a moving camera is no such mixture */
        blend =
          all.df > 9 &&
          all.df > 3 * calm &&
          all.big > 60 &&
          at.every((v, j) => v.rest < 0.3 * all.df + 1 && (!j || v.k > at[j - 1].k - 0.12));
      if ((step < 0 && !blend) || since < 4) {
        for (const h of L) calm = calm * 0.9 + Math.max(0.5, h.s.df) * 0.1;
        since += L.length;
        base = end;
        return out;
      }
      let k = L.length - 1;
      if (all.df > 5) while (k && at[k - 1].k > 0.88 && at[k - 1].rest < 0.3 * all.df + 1) k--;
      else k = step;
      let a = k;
      while (a && at[a - 1].k > 0.12) a--;
      const mid = L.slice(a, k + 1).find((h, j) => at[a + j].k >= 0.5) || L[k];
      for (let j = a; j < k; j++) out[j].mix = true;
      out[k].cut = true;
      out[k].at = mid.q.t;
      since = L.length - k;
      base = end;
      return out;
    };
    return {
      start(fps, most) {
        prev = base = null;
        calm = 2;
        held = [];
        still = 0;
        since = 9;
        limit = Math.max(3, Math.min(most, Math.round(fps * 0.52)));
      },
      /* the frames still held back, when nobody waits for them any more */
      drop: () => (held || []).splice(0).map((h) => h.q),
      next(q, d) {
        if (!prev) {
          prev = base = d;
          q.cut = true;
          q.at = q.t;
          return [q];
        }
        const s = change(prev, d),
          lively = s.df > Math.max(4, 2.2 * calm);
        prev = d;
        if (!held.length && !lively) {
          calm = calm * 0.9 + Math.max(0.5, s.df) * 0.1;
          since++;
          base = d;
          return [q];
        }
        held.push({ q, d, s });
        still = lively ? 0 : still + 1;
        return still > 1 || held.length >= limit ? go() : [];
      },
      rest: () => (held?.length ? go() : []),
    };
  }

  /* how much of a line from a to b is a step of brightness up (s = 0) or down (s = 1): in column x, and in row y */
  function steps(Y, w, h) {
    const STEP = 5,
      W1 = w + 1,
      /* running counts of steps up and down: along the columns (sides) and along the rows (top and bottom) */
      V = [new Uint16Array(w * (h + 1)), new Uint16Array(w * (h + 1))],
      R = [new Uint16Array(W1 * h), new Uint16Array(W1 * h)];
    for (let y = 0; y < h; y++)
      for (let x = 1; x < w; x++) {
        const i = y * w + x,
          a = Y[i] - Y[i - 1],
          b = x > 1 ? Y[i - 1] - Y[i - 2] : 0;
        V[0][i + w] = V[0][i] + (a > STEP || b > STEP ? 1 : 0);
        V[1][i + w] = V[1][i] + (a < -STEP || b < -STEP ? 1 : 0);
        const c = y ? Y[i] - Y[i - w] : 0,
          d = y > 1 ? Y[i - w] - Y[i - 2 * w] : 0,
          j = y * W1 + x;
        R[0][j + 1] = R[0][j] + (c > STEP || d > STEP ? 1 : 0);
        R[1][j + 1] = R[1][j] + (c < -STEP || d < -STEP ? 1 : 0);
      }
    return {
      side: (s, x, a, b) => (b > a ? (V[s][b * w + x] - V[s][a * w + x]) / (b - a) : 0),
      flat: (s, y, a, b) => (b > a ? (R[s][y * W1 + b] - R[s][y * W1 + a]) / (b - a) : 0),
    };
  }
  /* ---------- a picture inside the picture ----------
     The straight frame round a face, if there is one, in a grey picture w by h: four sides, each a step of brightness in one direction
     from end to end, that stop at the corners. A panel on the studio wall is not taken for one: the person in front of it covers its
     lower side, and its lines run on */
  function inset(Y, w, h, [fx0, fy0, fx1, fy1]) {
    const { side, flat } = steps(Y, w, h);
    const x0 = clamp(Math.round(fx0), 3, w - 4),
      x1 = clamp(Math.round(fx1), 3, w - 4),
      y0 = clamp(Math.round(fy0), 3, h - 4),
      y1 = clamp(Math.round(fy1), 3, h - 4),
      list = (from, to, f, a, b) => {
        const L = [];
        for (let v = from; v < to; v++) for (const s of [0, 1]) if (f(s, v, a, b) >= 0.85) L.push([s, v, f(s, v, a, b)]);
        return L.sort((p, q) => q[2] - p[2]).slice(0, 40);
      },
      lefts = list(2, x0, side, y0, y1),
      rights = list(x1, w - 1, side, y0, y1),
      tops = list(2, y0, flat, x0, x1),
      lows = list(y1, h - 1, flat, x0, x1),
      fw = x1 - x0,
      fh = y1 - y0;
    let best = null,
      top = 0;
    for (const [sa, a] of lefts)
      for (const [sb, b] of rights) {
        if (b - a < 1.7 * fw) continue;
        const T = tops.filter(([s, y]) => flat(s, y, a, b) > 0.78),
          B = T.length ? lows.filter(([s, y]) => flat(s, y, a, b) > 0.78) : [];
        for (const [st, t] of T)
          for (const [su, u] of B) {
            if (u - t < 1.5 * fh || (b - a) * (u - t) < 0.06 * w * h) continue;
            const l = side(sa, a, t, u),
              r = side(sb, b, t, u);
            if (l < 0.78 || r < 0.78 || flat(su, u, Math.max(a, x0 - fw), Math.min(b, x1 + fw)) < 0.86) continue;
            /* do its lines run on past the corners? */
            const e = Math.max(4, Math.round(0.1 * (u - t))),
              g = Math.max(4, Math.round(0.1 * (b - a)));
            let on = 0;
            for (const [s, x] of [
              [sa, a],
              [sb, b],
            ])
              on +=
                side(s, x, Math.max(0, t - 2 - e), Math.max(0, t - 2)) + side(s, x, Math.min(h, u + 2), Math.min(h, u + 2 + e));
            for (const [s, y] of [
              [st, t],
              [su, u],
            ])
              on +=
                flat(s, y, Math.max(0, a - 2 - g), Math.max(0, a - 2)) + flat(s, y, Math.min(w, b + 2), Math.min(w, b + 2 + g));
            const v = (l + r + flat(st, t, a, b) + flat(su, u, a, b)) / 4 - 0.05 * on;
            if (on < 3.2 && v > top && v > 0.84) {
              top = v;
              best = [a, t, b, u];
            }
          }
      }
    return best && [...best, top];
  }

  /* is this window there in the picture? */
  function framed(Y, w, h, r) {
    const { side, flat } = steps(Y, w, h),
      best = (f, v, a, b) => {
        let m = 0;
        for (const s of [0, 1]) for (let d = -2; d < 3; d++) m = Math.max(m, f(s, clamp(v + d, 1, 9999), a, b));
        return m;
      };
    const all = [
      best(side, r[0], r[1] + 2, r[3] - 2),
      best(side, r[2], r[1] + 2, r[3] - 2),
      best(flat, r[1], r[0] + 2, r[2] - 2),
      best(flat, r[3], r[0] + 2, r[2] - 2),
    ];
    return Math.min(...all) > 0.6 && all.reduce((a, b) => a + b) > 3.1;
  }

  /* People who talk move: hands, shoulders, head. How much everyone does, from the small pictures (32 by 18 dots of 4 bytes) of all
     frames. at(t, time) gives { x, y, s } of a track. Each track gets t.stir = { T, v }: the mean of about a second, per frame */
  function stir({ tracks, times, dots, at, W, w = 32, h = 18 }) {
    const n = times.length,
      k = w / W;
    for (const t of tracks) {
      const sum = new Float64Array(n + 1),
        num = new Uint32Array(n + 1);
      for (let i = 0; i < n; i++) {
        let v = 0,
          c = 0;
        const o = i && times[i - 1] >= t.lo - 0.002 && dots[i] && dots[i - 1] ? at(t, times[i]) : null;
        if (o) {
          /* from the chin to the hands, each dot by the part of it that is inside */
          const x0 = Math.max(0, (o.x - 1.7 * o.s) * k),
            x1 = Math.min(w, (o.x + 1.7 * o.s) * k),
            y0 = Math.max(0, (o.y + 0.4 * o.s) * k),
            y1 = Math.min(h, (o.y + 3.2 * o.s) * k),
            a = dots[i],
            b = dots[i - 1];
          for (let y = Math.floor(y0); y < y1; y++)
            for (let x = Math.floor(x0); x < x1; x++) {
              const g = (Math.min(x + 1, x1) - Math.max(x, x0)) * (Math.min(y + 1, y1) - Math.max(y, y0)),
                j = 4 * (y * w + x);
              v += (g * (Math.abs(a[j] - b[j]) + Math.abs(a[j + 1] - b[j + 1]) + Math.abs(a[j + 2] - b[j + 2]))) / 3;
              c += g;
            }
        }
        sum[i + 1] = sum[i] + (c ? v / c : 0);
        num[i + 1] = num[i] + (c ? 1 : 0);
      }
      t.stir = { T: times, v: new Float32Array(n) };
      for (let i = 0, a = 0, b = 0; i < n; i++) {
        while (times[a] < times[i] - 0.6) a++;
        while (b < n && times[b] <= times[i] + 0.6) b++;
        t.stir.v[i] = num[b] - num[a] > 2 ? (sum[b] - sum[a]) / (num[b] - num[a]) : 0;
      }
    }
  }

  /* ---------- who looks at whom ----------
     For every moment and everyone in the picture: which of the others the eyes are on, or nobody. The camera, the floor and someone
     outside the picture are all nobody.
     L: the tracks, each with who.n (the person), shot, room (the inserted picture they are in, or 0 for the picture itself), lo, hi.
     at(t, time) gives { x, y, s, g } of a track, g being the direction of the look seen from the camera. times: the frames.
     lone: [from, to, person] for every stretch in which someone is alone in the picture.
     Each track gets t.eyes = { from, to: [the track that is looked at, or null], p: [Map of track, or null for nobody, to likelihood] },
     one entry per frame, from being the first one */
  function looks({ tracks, times, W, at, lone }) {
    const F = 1.1 * W,
      CM = 18.75 /* a face is 15 cm wide, and 0.8 of the size that is measured */,
      N = (v, m, s) => Math.exp(-((v - m) ** 2) / (2 * s * s)) / (s * 2.5066),
      n = times.length,
      by = new Map();
    const first = (t, L = times) => {
      let a = 0,
        b = L.length;
      while (a < b) {
        const m = (a + b) >> 1;
        L[m] < t - 1e-4 ? (a = m + 1) : (b = m);
      }
      return a;
    };
    for (const t of tracks) {
      const k = t.shot + "/" + (t.room || 0);
      by.has(k) ? by.get(k).push(t) : by.set(k, [t]);
      t.eyes = null;
    }
    const rooms = [...by.values()].filter((g) => new Set(g.map((t) => t.who)).size > 1);
    /* the evidence of each moment, before anything is known about habits */
    for (const g of rooms) {
      const from = first(Math.min(...g.map((t) => t.lo)) - 0.002),
        to = first(Math.max(...g.map((t) => t.hi)) - 0.002);
      g.from = from;
      g.rows = [];
      const size = new Map();
      for (let i = from; i < to; i++) {
        const row = [];
        for (const t of g) {
          const o = at(t, times[i]);
          if (!o) continue;
          /* sizes breathe a little with every reading, and distances are taken from them */
          const s = size.has(t) ? mix(size.get(t), o.s, 0.06) : o.s;
          size.set(t, s);
          row.push({ t, o, s });
        }
        for (const a of row) {
          const { o } = a,
            ray = Math.atan((o.x - W / 2) / F) * D,
            seen = Math.atan2(o.g[0], o.g[2]) * D,
            yaw = seen - ray,
            pitch = Math.asin(clamp(o.g[1], -1, 1)) * D,
            far = o.far;
          a.is = new Map();
          for (const b of row) {
            if (b === a || b.t.who === a.t.who) continue;
            /* where the other one sits, seen from this one: sideways from the picture, in depth from the size of the two faces */
            const za = (F * CM) / a.s,
              zb = (F * CM) / b.s,
              noise = 0.15 * hyp(za, zb),
              keep = 6400 / (6400 + noise * noise),
              loose = Math.sqrt(1 / (1 / 6400 + 1 / (noise * noise))),
              dx = ((b.o.x - W / 2) * CM) / b.s - ((o.x - W / 2) * CM) / a.s,
              dz = (za - zb) * keep,
              flat = hyp(dx, dz) || 1,
              way = Math.atan2(dx, dz) * D,
              rise = Math.atan((-(b.o.y - o.y) * CM) / a.s / flat) * D,
              /* people turn the head only part of the way; the eyes do the rest, and far away they cannot be seen */
              part = far ? 0.65 : 0.92,
              wide = hyp(
                (far ? 11 : 12) + (far ? 0.13 : 0.05) * Math.abs(way),
                part * Math.min(far ? 38 : 24, Math.atan((loose * Math.abs(dx)) / (flat * flat)) * D),
              );
            a.is.set(b.t, N(yaw, part * way, wide) * N(pitch, part * rise, 16));
          }
          a.yaw = yaw;
          a.pitch = pitch;
          /* at the camera, or at whoever sits next to it; or anywhere */
          a.none = 0.65 * N(seen, 0, far ? 9.5 : 11) * N(pitch, 0, 18) + (0.35 / 180) * N(pitch, -12, 28);
          a.off = N(yaw, 55, 26) * N(pitch, 0, 18);
          a.offL = N(yaw, -55, 26) * N(pitch, 0, 18);
        }
        g.rows.push(row);
      }
      /* evidence is steadier than single readings */
      for (const t of g) {
        const L = [];
        g.rows.forEach((row, j) => {
          const a = row.find((q) => q.t === t);
          if (a) L.push([times[from + j], a]);
        });
        const wide = t.a.filter((a) => a.far).length > t.a.length / 2 ? 0.12 : 0.045;
        const out = L.map(([T, a], j) => {
          const sum = new Map(),
            z = { none: 0, off: 0, offL: 0, w: 0 };
          for (const d of [-1, 1])
            for (let k = d < 0 ? j : j + 1; k >= 0 && k < L.length; k += d) {
              const dt = L[k][0] - T;
              if (Math.abs(dt) > 2.5 * wide) break;
              const w = Math.exp((-dt * dt) / (2 * wide * wide)),
                b = L[k][1];
              z.w += w;
              for (const q of ["none", "off", "offL"]) z[q] += w * Math.log(b[q] + 1e-9);
              for (const [o, v] of b.is) {
                const e = sum.get(o) || [0, 0];
                e[0] += w * Math.log(v + 1e-9);
                e[1] += w;
                sum.set(o, e);
              }
            }
          return {
            is: new Map([...a.is.keys()].map((o) => [o, Math.exp(sum.get(o)[0] / sum.get(o)[1])])),
            none: Math.exp(z.none / z.w),
            off: Math.exp(z.off / z.w),
            offL: Math.exp(z.offL / z.w),
          };
        });
        L.forEach(([, a], j) => (a.ev = out[j]));
      }
    }
    /* who sits left and right of whom, where they are seen together */
    const seat = new Map(),
      key = (a, b) => a.n + ">" + b.n;
    for (const g of rooms)
      for (const row of g.rows)
        for (const a of row)
          for (const b of row)
            if (a.t.who !== b.t.who) {
              const k = key(a.t.who, b.t.who);
              seat.set(k, (seat.get(k) || 0) + Math.sign(b.o.x - a.o.x));
            }
    const people = [...new Set(rooms.flatMap((g) => g.map((t) => t.who)))],
      step = n > 1 ? (times[n - 1] - times[0]) / (n - 1) : 1;
    /* The direction alone often fits two people who sit behind each other. A conversation decides then: one has the word, the others
       look at that one, and whoever has the word looks at someone who looks back, most of all at the one the talk goes back and forth
       with. This only shares out the chance among the people; it never makes "nobody" less likely */
    const K = people.length,
      fps = 1 / Math.max(1e-3, step),
      side = (a, o) => seat.get(key(a.t.who, o)) || 0,
      /* how well the look fits this person; someone who is not in the picture now, but sits on that side, counts too */
      like = (a, o, row) => {
        const b = row.find((q) => q.t.who === o);
        if (b) return a.ev.is.get(b.t);
        const z = side(a, o);
        return z ? (z > 0 ? a.ev.off : a.ev.offL) : undefined;
      },
      say = Array.from({ length: n }, () => null),
      /* how fast the evidence for who has the word adds up, and how often the word changes hands, both per second */
      RATE = 2,
      MOVE = 0.12,
      /* what the movement of the body says next to the looks */
      STIR = 0.6,
      /* whether someone looks back is taken over so many seconds to both sides */
      BACK = 2,
      /* how often those who listen look at the one who will answer instead of the one who talks */
      PART = 0.3;
    for (const g of rooms)
      g.rows.forEach((row, j) => {
        for (const a of row) {
          a.can = new Map();
          for (const o of people) {
            const v = o === a.t.who ? undefined : like(a, o, row);
            if (v !== undefined) a.can.set(o, v);
          }
          let sum = 0;
          for (const v of a.can.values()) sum += v;
          a.mean = a.can.size ? sum / a.can.size : 0;
        }
        /* who has the word: the last one stands for nobody of them */
        const stirs = row.map((a) =>
            a.t.stir ? a.t.stir.v[Math.min(a.t.stir.v.length - 1, first(times[g.from + j], a.t.stir.T))] : 0,
          ),
          most = stirs.reduce((x, y) => x + y, 0) / row.length;
        const e = [...people, null].map((p) => {
          let v = p ? 0 : -0.7;
          for (const a of row) {
            const m = 0.6 * a.mean + 0.4 * a.ev.none;
            if (a.t.who === p) {
              v += Math.log((0.8 * a.mean + 0.12 * a.ev.none + 1e-9) / (m + 1e-9));
              if (!a.o.far) v += a.o.on ? 0.9 : -0.5;
              const moved = stirs[row.indexOf(a)];
              if (moved && most) v += STIR * clamp(Math.log(moved / most), -1.2, 0.8);
            } else if (p && a.can.has(p))
              v += Math.log((0.6 * (0.75 * a.can.get(p) + 0.25 * a.mean) + 0.4 * a.ev.none + 1e-9) / (m + 1e-9));
          }
          return v;
        });
        say[g.from + j] = say[g.from + j] ? say[g.from + j].map((v, i) => v + e[i]) : e;
      });
    /* whoever is shown alone has the word, as a rule */
    for (const [from, to, p] of lone || []) {
      const k = people.indexOf(p);
      for (let i = first(from); i < n && times[i] < to; i++) say[i] ??= people.map((_, j) => (j === k ? 1.2 : 0)).concat(0);
    }
    /* the word stays with someone for a while */
    const pass = (order) => {
        const out = [];
        let f = Array(K + 1).fill(1 / (K + 1));
        for (const i of order) {
          const move = Math.min(0.5, MOVE / fps);
          f = f.map((v) => v * (1 - move) + move / (K + 1));
          out[i] = f;
          if (say[i]) f = f.map((v, j) => v * Math.exp((RATE / fps) * say[i][j]));
          const t = f.reduce((a, b) => a + b, 0);
          f = f.map((v) => v / t);
        }
        return out;
      },
      ids = times.map((_, i) => i),
      fw = pass(ids),
      bw = pass(ids.slice().reverse()),
      word = ids.map((i) => {
        const v = fw[i].map((a, j) => a * bw[i][j] * (say[i] ? Math.exp((RATE / fps) * say[i][j]) : 1)),
          t = v.reduce((a, b) => a + b, 0) || 1;
        return v.map((x) => x / t);
      }),
      total = people.map((_, j) => word.reduce((v, w) => v + w[j], 0) / n),
      much = Math.max(1e-6, ...total);
    /* someone who sits apart from the rest is mostly the one they talk to */
    const gaps = new Map();
    for (const g of rooms)
      for (let j = 0; j < g.rows.length; j += 10) {
        const L = g.rows[j].slice().sort((a, b) => a.o.x - b.o.x);
        if (L.length < 3) continue;
        const gap = L.map((a, i) =>
            Math.min(
              i ? (a.o.x - L[i - 1].o.x) / (a.s + L[i - 1].s) : 1e9,
              L[i + 1] ? (L[i + 1].o.x - a.o.x) / (a.s + L[i + 1].s) : 1e9,
            ),
          ),
          half = gap.slice().sort((a, b) => a - b)[(L.length - 1) >> 1];
        L.forEach((a, i) => (gaps.get(a.t.who) || gaps.set(a.t.who, []).get(a.t.who)).push(gap[i] / half));
      }
    const apart = (p) => {
      const L = gaps.get(p);
      return L ? clamp(L.reduce((a, b) => a + b, 0) / L.length, 1, 2.5) : 1;
    };
    for (let turn = 0; turn < 4; turn++) {
      for (const g of rooms) {
        const back = new Map(),
          far = Math.round(BACK * fps);
        if (turn)
          for (const b of g)
            for (const a of g) {
              if (a.who === b.who) continue;
              const sum = new Float64Array(g.rows.length + 1),
                num = new Float64Array(g.rows.length + 1);
              g.rows.forEach((row, j) => {
                const q = row.find((q) => q.t === b);
                sum[j + 1] = sum[j] + (q ? q.p.get(a) || 0 : 0);
                num[j + 1] = num[j] + (q ? 1 : 0);
              });
              back.set(
                b,
                (back.get(b) || new Map()).set(a, (j) => {
                  const x = Math.max(0, j - far),
                    y = Math.min(g.rows.length, j + far + 1);
                  return (sum[y] - sum[x]) / Math.max(1, num[y] - num[x]);
                }),
              );
            }
        g.rows.forEach((row, j) => {
          const w = word[g.from + j];
          for (const a of row) {
            const O = [...a.can.keys()],
              me = people.indexOf(a.t.who),
              /* with the word: at whom? */
              to = O.map((o) => {
                const b = row.find((q) => q.t.who === o);
                return (
                  (0.25 + total[people.indexOf(o)] / much) *
                  (b ? 0.15 + (turn ? back.get(b.t)?.get(a.t)?.(j) || 0 : 0.35) : 0.4) *
                  apart(o)
                );
              }),
              sum = to.reduce((x, y) => x + y, 0) || 1,
              part = O.reduce((v, o) => v + total[people.indexOf(o)], 0) || 1;
            const p = new Map([[null, 0.4 * a.ev.none]]);
            O.forEach((o, i) => {
              const k = people.indexOf(o),
                /* with the word they look at the one they talk to; without it at whoever has it, or at the one who will answer */
                share =
                  w[me] * (to[i] / sum) +
                  (1 - w[me]) * (PART * (total[k] / part) + (0.4 - PART) / O.length) +
                  0.6 * (w[k] + w[K] / O.length),
                b = row.find((q) => q.t.who === o);
              p.set(b ? b.t : null, (p.get(b ? b.t : null) || 0) + 0.6 * a.can.get(o) * share);
            });
            let all = 0;
            for (const v of p.values()) all += v;
            for (const [o, v] of p) p.set(o, v / all);
            a.q = p;
          }
        });
      }
      for (const g of rooms) for (const row of g.rows) for (const a of row) a.p = a.q;
    }
    /* one answer per frame, solved over the whole stretch, so that it does not flicker; a look shorter than a quarter of a second is none */
    for (const g of rooms)
      for (const t of g) {
        const L = [];
        g.rows.forEach((row, j) => {
          const a = row.find((q) => q.t === t);
          if (a) L.push([g.from + j, a]);
        });
        t.eyes = { from: g.from, to: Array(g.rows.length).fill(null), p: Array(g.rows.length).fill(null) };
        if (!L.length) continue;
        const S = [null, ...new Set(L.flatMap(([, a]) => [...a.p.keys()].filter(Boolean)))],
          fps = Math.min(120, (n - 1) / Math.max(0.01, times[n - 1] - times[0])),
          back = [];
        let c = S.map(() => 0);
        for (const [, a] of L) {
          /* a near face is read exactly, so a change of the look counts at once; far away it has to last a little */
          const cost = a.o.far ? 2.4 : 1.8,
            best = c.indexOf(Math.min(...c)),
            from = [];
          c = S.map((o, j) => {
            const jump = c[best] + cost,
              stay = c[j];
            from[j] = stay <= jump ? j : best;
            return Math.min(stay, jump) - (Math.log((a.p.get(o) || 0) + 0.02) * 22) / fps;
          });
          back.push(from);
        }
        let j = c.indexOf(Math.min(...c));
        const to = [];
        for (let i = L.length - 1; i >= 0; i--) {
          to[i] = S[j];
          j = back[i][j];
        }
        for (let i = 0; i < to.length;) {
          let k = i;
          while (k < to.length && to[k] === to[i]) k++;
          const long = (times[L[k - 1][0]] - times[L[i][0]] || 0) + 1 / fps;
          if (to[i] && long < 0.25 && i && k < to.length) to.fill(to[i - 1] === to[k] ? to[k] : null, i, k);
          else if (!to[i] && long < 0.2 && i && k < to.length && to[i - 1] === to[k]) to.fill(to[k], i, k);
          i = k;
        }
        /* a look begins and ends where it is likelier than nobody */
        const sure = (i) => L[i][1].p.get(to[i]) >= L[i][1].p.get(null);
        for (let i = 0; i < to.length;) {
          let k = i;
          while (k < to.length && to[k] === to[i]) k++;
          if (to[i]) {
            let a = i,
              z = k - 1;
            while (a <= z && !sure(a)) to[a++] = null;
            while (z > a && !sure(z)) to[z--] = null;
          }
          i = k;
        }
        /* the numbers are those of the look as a whole: the mean of about half a second of it */
        const mean = (j) => {
          const p = new Map();
          let all = 0;
          for (const d of [-1, 1])
            for (let k = d < 0 ? j : j + 1; k >= 0 && k < to.length && to[k] === to[j]; k += d) {
              const dt = times[L[k][0]] - times[L[j][0]];
              if (Math.abs(dt) > 0.4) break;
              const w = Math.exp((-dt * dt) / 0.08);
              all += w;
              for (const [o, v] of L[k][1].p) p.set(o, (p.get(o) || 0) + w * v);
            }
          for (const [o, v] of p) p.set(o, v / all);
          return p;
        };
        L.forEach(([i], j) => {
          t.eyes.to[i - g.from] = to[j];
          t.eyes.p[i - g.from] = mean(j);
        });
        /* right after a cut small faces are still blurred by the compression: a look that shows within half a second was there already */
        const a0 = to.findIndex(Boolean);
        if (a0 > 0 && L[0][1].o.far && times[L[a0][0]] - times[L[0][0]] < 0.5)
          for (let j = 0; j < a0; j++) {
            t.eyes.to[L[j][0] - g.from] = to[a0];
            t.eyes.p[L[j][0] - g.from] = t.eyes.p[L[a0][0] - g.from];
          }
      }
    return { rooms, word, people };
  }
  const hyp = Math.hypot;

  return { scout, change, inset, framed, stir, looks };
})();
