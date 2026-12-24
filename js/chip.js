/* Reads faces on the graphics chip. The same three models as in faces.js (find a face, 478 points on it, the look of the eyes), run by
   Google's LiteRT eight pictures at a time, so one face takes about a thousandth of a second. Everything happens in one worker;
   where the chip cannot be used, faces.js does the work */
function FaceChip(KEEP) {
  const B = 8,
    GEO = {
      ids: [
        4, 6, 10, 33, 54, 67, 117, 119, 121, 127, 129, 132, 133, 136, 143, 147, 198, 205, 263, 284, 297, 346, 348, 350, 356, 358,
        361, 362, 365, 372, 376, 420, 425,
      ],
      w: [
        0.0709099, 0.0321001, 0.0084466, 0.0587242, 0.0076671, 0.0090781, 0.0097919, 0.0145654, 0.0185914, 0.005198, 0.1206252,
        0.00556, 0.0532862, 0.0668905, 0.0148165, 0.0142628, 0.0254622, 0.0472523, 0.0587242, 0.0076671, 0.0090781, 0.0097919,
        0.0145654, 0.0185914, 0.005198, 0.1206252, 0.00556, 0.0532862, 0.0668905, 0.0148165, 0.0142628, 0.0254622, 0.0472523,
      ],
      p: [
        [0.0, -0.46317, 7.58658],
        [0.0, 2.47325, 5.78863],
        [0.0, 8.26178, 4.48154],
        [-4.44586, 2.66399, 3.17342],
        [-6.27933, 6.61543, 1.42585],
        [-3.52396, 8.00598, 3.72916],
        [-5.25866, 0.94581, 2.97431],
        [-3.30068, 0.86164, 3.87278],
        [-1.82073, 1.46795, 4.22412],
        [-7.7431, 2.365, -2.00517],
        [-1.78579, -0.97828, 4.85047],
        [-7.2709, -2.89092, -2.25245],
        [-1.85643, 2.58525, 3.7579],
        [-5.08528, -7.17859, 0.71471],
        [-6.40757, 2.23602, 1.56084],
        [-6.23488, -1.94443, 1.66354],
        [-1.24682, 0.2303, 5.68104],
        [-3.83293, -1.53733, 4.13773],
        [4.44586, 2.66399, 3.17342],
        [6.27933, 6.61543, 1.42585],
        [3.52396, 8.00598, 3.72916],
        [5.25866, 0.94581, 2.97431],
        [3.30068, 0.86164, 3.87278],
        [1.82073, 1.46795, 4.22412],
        [7.7431, 2.365, -2.00517],
        [1.78579, -0.97828, 4.85047],
        [7.2709, -2.89092, -2.25245],
        [1.85643, 2.58525, 3.7579],
        [5.08528, -7.17859, 0.71471],
        [6.40757, 2.23602, 1.56084],
        [6.23488, -1.94443, 1.66354],
        [1.24682, 0.2303, 5.68104],
        [3.83293, -1.53733, 4.13773],
      ],
    },
    BLEND = [
      0, 1, 4, 5, 6, 7, 8, 10, 13, 14, 17, 21, 33, 37, 39, 40, 46, 52, 53, 54, 55, 58, 61, 63, 65, 66, 67, 70, 78, 80, 81, 82, 84,
      87, 88, 91, 93, 95, 103, 105, 107, 109, 127, 132, 133, 136, 144, 145, 146, 148, 149, 150, 152, 153, 154, 155, 157, 158, 159,
      160, 161, 162, 163, 168, 172, 173, 176, 178, 181, 185, 191, 195, 197, 234, 246, 249, 251, 263, 267, 269, 270, 276, 282, 283,
      284, 285, 288, 291, 293, 295, 296, 297, 300, 308, 310, 311, 312, 314, 317, 318, 321, 323, 324, 332, 334, 336, 338, 356, 361,
      362, 365, 373, 374, 375, 377, 378, 379, 380, 381, 382, 384, 385, 386, 387, 388, 389, 390, 397, 398, 400, 402, 405, 409, 415,
      454, 466, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477,
    ],
    LOOK = {
      eyeBlinkLeft: 9,
      eyeBlinkRight: 10,
      eyeLookDownLeft: 11,
      eyeLookDownRight: 12,
      eyeLookInLeft: 13,
      eyeLookInRight: 14,
      eyeLookOutLeft: 15,
      eyeLookOutRight: 16,
      eyeLookUpLeft: 17,
      eyeLookUpRight: 18,
      jawOpen: 25,
      mouthFunnel: 32,
      mouthLowerDownLeft: 34,
    };
  const C = (v) => Math.min(1, Math.max(0, v)),
    store = new Map(),
    spare = [],
    old = [],
    pool = {};
  let L,
    dev,
    smooth,
    uni,
    ulay,
    det,
    mesh,
    lock = Promise.resolve();
  const M = {};
  const alone = (fn) => {
    const r = lock.then(fn);
    lock = r.catch(() => {});
    return r;
  };
  /* ---- the frames: kept as they come out of the decoder, for the chip and for reading single colours ---- */
  function add(id, f) {
    store.set(
      id,
      (async () => {
        const q = f.visibleRect,
          w = q ? q.width : f.width,
          h = q ? q.height : f.height,
          F = { w, h, kind: ["I420", "NV12"].indexOf(f.format) };
        if (F.kind < 0) {
          const c = new OffscreenCanvas(w, h),
            k = c.getContext("2d", { willReadFrequently: true });
          k.drawImage(f, 0, 0, w, h);
          f.close();
          F.kind = 2;
          F.raw = k.getImageData(0, 0, w, h).data;
          F.lay = [{ offset: 0, stride: 4 * w }];
          return F;
        }
        const n = f.allocationSize(),
          i = old.findIndex((b) => b.length === n);
        F.raw = i < 0 ? new Uint8Array(n) : old.splice(i, 1)[0];
        F.lay = await f.copyTo(F.raw);
        const s = f.colorSpace || {},
          sd = /170m|470bg/.test(s.matrix || "") || (!s.matrix && h <= 576 && w <= 720);
        f.close();
        F.c = sd
          ? [1.402, 0.344136, 0.714136, 1.772]
          : s.matrix === "bt2020-ncl"
            ? [1.4746, 0.16455, 0.57135, 1.8814]
            : [1.5748, 0.187324, 0.468124, 1.8556];
        F.d = s.fullRange ? [0, 1, 1] : [16 / 255, 255 / 219, 255 / 224];
        return F;
      })().catch((e) => {
        console.warn(e);
        return null;
      }),
    );
    return store.get(id);
  }
  function drop(id) {
    const F = store.get(id);
    store.delete(id);
    F?.then((F) => {
      if (!F) return;
      if (F.tex) spare.push(F.tex);
      if (F.kind < 2 && old.length < 48) old.push(F.raw);
      F.raw = F.tex = null;
      F.gone = true;
    });
  }
  /* one colour, 0 to 255, left in r1, g1, b1; black outside the picture. Called very often, so nothing is made here */
  let r1 = 0,
    g1 = 0,
    b1 = 0;
  function dab(F, x, y) {
    if (!F.raw || x < 0 || y < 0 || x >= F.w || y >= F.h) {
      r1 = g1 = b1 = 0;
      return;
    }
    const R = F.raw,
      L = F.lay,
      i = x | 0,
      j = y | 0;
    if (F.kind === 2) {
      const p = j * L[0].stride + 4 * i;
      r1 = R[p];
      g1 = R[p + 1];
      b1 = R[p + 2];
      return;
    }
    const a = x - 0.5 < 0 ? 0 : x - 0.5,
      b = y - 0.5 < 0 ? 0 : y - 0.5,
      m = a | 0,
      n = b | 0,
      u = a - m,
      v = b - n,
      st = L[0].stride,
      p = L[0].offset + n * st + m,
      q = m + 1 < F.w ? 1 : 0,
      t = n + 1 < F.h ? st : 0,
      c = (j >> 1) * L[1].stride,
      k = i >> 1,
      Y = (((R[p] * (1 - u) + R[p + q] * u) * (1 - v) + (R[p + t] * (1 - u) + R[p + t + q] * u) * v) / 255 - F.d[0]) * F.d[1],
      U = ((R[F.kind ? L[1].offset + c + 2 * k : L[1].offset + c + k] - 128) / 255) * F.d[2],
      V = ((R[F.kind ? L[1].offset + c + 2 * k + 1 : L[2].offset + (j >> 1) * L[2].stride + k] - 128) / 255) * F.d[2],
      C = F.c;
    r1 = 255 * (Y + C[0] * V);
    g1 = 255 * (Y - C[1] * U - C[2] * V);
    b1 = 255 * (Y + C[3] * U);
    r1 = r1 < 0 ? 0 : r1 > 255 ? 255 : r1;
    g1 = g1 < 0 ? 0 : g1 > 255 ? 255 : g1;
    b1 = b1 < 0 ? 0 : b1 > 255 ? 255 : b1;
  }
  /* the mean colour of 5 by 5 dots, a step apart */
  function spot(F, x, y, step) {
    let r = 0,
      g = 0,
      b = 0;
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        dab(F, x + i * step, y + j * step);
        r += r1;
        g += g1;
        b += b1;
      }
    return [r / 25, g / 25, b / 25];
  }
  /* a small copy of one part */
  function patch(F, x, y, w, h, nx, ny, taps, out, only) {
    const o = new Uint8ClampedArray(4 * nx * ny),
      n = taps * taps;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        if (only && !only[j * nx + i]) continue;
        let r = 0,
          g = 0,
          b = 0;
        for (let v = 0; v < taps; v++)
          for (let u = 0; u < taps; u++) {
            const X = x + ((i + (u + 0.5) / taps) / nx) * w,
              Y = y + ((j + (v + 0.5) / taps) / ny) * h;
            if (out && (X < 0 || Y < 0 || X >= F.w || Y >= F.h)) {
              r += out;
              g += out;
              b += out;
            } else {
              dab(F, X, Y);
              r += r1;
              g += g1;
              b += b1;
            }
          }
        const p = 4 * (j * nx + i);
        o[p] = r / n;
        o[p + 1] = g / n;
        o[p + 2] = b / n;
        o[p + 3] = 255;
      }
    return o;
  }
  function tex(F) {
    if (F.tex) return F.tex;
    const key = F.w + " " + F.h + " " + F.kind,
      i = spare.findIndex((t) => t.key === key),
      w = (F.w + 1) >> 1,
      h = (F.h + 1) >> 1,
      sizes =
        F.kind === 2
          ? [[F.w, F.h, "rgba8unorm"]]
          : F.kind
            ? [
                [F.w, F.h, "r8unorm"],
                [w, h, "rg8unorm"],
              ]
            : [
                [F.w, F.h, "r8unorm"],
                [w, h, "r8unorm"],
                [w, h, "r8unorm"],
              ];
    let t = i < 0 ? null : spare.splice(i, 1)[0];
    if (!t) {
      while (spare.length > 4) spare.shift().p.forEach((p) => p.destroy());
      const p = sizes.map(([w, h, format]) => dev.createTexture({ size: [w, h], format, usage: 6 })),
        v = p.map((q) => q.createView());
      t = {
        key,
        p,
        bind: dev.createBindGroup({
          layout: ulay,
          entries: [
            { binding: 0, resource: { buffer: uni, size: 96 } },
            { binding: 1, resource: v[0] },
            { binding: 2, resource: v[1] || v[0] },
            { binding: 3, resource: v[2] || v[1] || v[0] },
            { binding: 4, resource: smooth },
          ],
        }),
      };
    }
    sizes.forEach(([w, h], i) =>
      dev.queue.writeTexture({ texture: t.p[i] }, F.raw, { offset: F.lay[i].offset, bytesPerRow: F.lay[i].stride }, [w, h]),
    );
    return (F.tex = t);
  }
  /* a square of the frame, turned and mirrored if asked: where its middle is, and one step across and down */
  const view = (x, y, size, turn = 0, flip = false) => {
    const a = size * Math.cos(turn),
      b = size * Math.sin(turn),
      m = flip ? -1 : 1;
    return [x, y, m * a, m * b, -b, a];
  };
  /* ---- the chip ---- */
  const TAKE = `struct S{o:vec4f,m:vec4f,s:vec4f,k:vec4f,c:vec4f,d:vec4f}
@group(0)@binding(0) var<uniform> q:S;@group(0)@binding(1) var a:texture_2d<f32>;@group(0)@binding(2) var b:texture_2d<f32>;@group(0)@binding(3) var e:texture_2d<f32>;@group(0)@binding(4) var z:sampler;
@group(1)@binding(0) var<storage,read_write> out:array<f32>;override N:u32;
fn px(p:vec2f)->vec3f{if(any(p<vec2f(0.))||any(p>=q.s.xy)){return vec3f(0.);}let t=p/q.s.xy;let A=textureSampleLevel(a,z,t,0.);if(q.o.z==2.){return A.rgb;}
 var c=textureSampleLevel(b,z,t,0.).rg;if(q.o.z==0.){c.y=textureSampleLevel(e,z,t,0.).r;}let Y=(A.r-q.d.x)*q.d.y;c=(c-128./255.)*q.d.z;return clamp(vec3f(Y+q.c.x*c.y,Y-q.c.y*c.x-q.c.z*c.y,Y+q.c.w*c.x),vec3f(0.),vec3f(1.));}
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) i:vec3u){let T=i32(q.o.w);var r=vec3f(0.);
 for(var v=0;v<T;v++){for(var u=0;u<T;u++){let w=(vec2f(i.xy)+(vec2f(f32(u),f32(v))+.5)/f32(T))/f32(N)-.5;r+=px(q.o.xy+vec2f(q.m.x*w.x+q.m.y*w.y,q.m.z*w.x+q.m.w*w.y));}}
 r=r/f32(T*T)*q.k.y+q.k.x;let j=(u32(q.s.z)*N*N+i.y*N+i.x)*3u;out[j]=r.x;out[j+1u]=r.y;out[j+2u]=r.z;}`,
    PICK = `@group(0)@binding(0) var<storage,read> l:array<f32>;@group(0)@binding(1) var<storage,read> n:array<u32>;@group(0)@binding(2) var<storage,read_write> o:array<f32>;@group(0)@binding(3) var<storage,read> t:array<vec2f>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) i:vec3u){let k=i.x;if(k>=1168u){return;}let s=k/146u;let j=s*1434u+3u*n[k%146u];let p=vec2f(l[j]-128.,l[j+1u]-128.)/64.;let c=t[s];o[2u*k]=c.x*p.x-c.y*p.y;o[2u*k+1u]=c.y*p.x+c.x*p.y;}`;
  const hold = (n) => pool[n]?.pop() || dev.createBuffer({ size: n, usage: 9 });
  async function back(b, n, use) {
    await b.mapAsync(1);
    const r = use(new Float32Array(b.getMappedRange()));
    b.unmap();
    (pool[n] ??= []).push(b);
    return r;
  }
  /* a line of pictures for one model: eight go together; a smaller group only when nothing else is under way */
  function stage(N, lo, span, work) {
    const pipe = dev.createComputePipeline({
      layout: dev.createPipelineLayout({
        bindGroupLayouts: [
          ulay,
          dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: 4, buffer: { type: "storage" } }] }),
        ],
      }),
      compute: { module: dev.createShaderModule({ code: TAKE }), constants: { N } },
    });
    const room = dev.createBuffer({ size: B * N * N * 12, usage: 140 }),
      put = dev.createBindGroup({ layout: pipe.getBindGroupLayout(1), entries: [{ binding: 0, resource: { buffer: room } }] }),
      input = new L.Tensor(room, [B, N, N, 3], "float32"),
      line = [],
      U = new Float32Array(B * 64);
    let busy = 0,
      soon = false;
    const tick = new MessageChannel();
    tick.port1.onmessage = () => {
      soon = false;
      flush();
    };
    const send = (job) => {
      const e = dev.createCommandEncoder(),
        p = e.beginComputePass();
      p.setPipeline(pipe);
      p.setBindGroup(1, put);
      job.forEach(({ F, v }, i) => {
        const T = Math.min(4, Math.max(1, Math.round(Math.hypot(v[2], v[4]) / N)));
        U.set(
          [
            v[0],
            v[1],
            F.kind,
            T,
            v[2],
            v[3],
            v[4],
            v[5],
            F.w,
            F.h,
            i,
            0,
            lo,
            span,
            0,
            0,
            ...(F.c || [0, 0, 0, 0]),
            ...(F.d || [0, 0, 0]),
            0,
          ],
          i * 64,
        );
        p.setBindGroup(0, tex(F).bind, [i * 256]);
        p.dispatchWorkgroups(N / 8, N / 8);
      });
      p.end();
      dev.queue.writeBuffer(uni, 0, U);
      dev.queue.submit([e.finish()]);
    };
    async function go(all) {
      busy++;
      const job = all.filter((j) => !j.F.gone && j.F.raw);
      for (const j of all) if (!job.includes(j)) j.ok(null);
      try {
        if (job.length) {
          const [b, n, cut] = await alone(async () => {
              send(job);
              return work(input, job);
            }),
            L = await back(b, n, (a) => job.map((j, i) => cut(a, i)));
          job.forEach((j, i) => j.ok(L[i]));
        }
      } catch (e) {
        for (const j of job) j.no(e);
      }
      busy--;
      if (line.length) flush();
    }
    function flush() {
      while ((line.length >= B && busy < 3) || (line.length && !busy)) go(line.splice(0, B));
    }
    return (F, v, x) =>
      new Promise((ok, no) => {
        line.push({ F, v, x, ok, no });
        if (!soon) {
          soon = true;
          tick.port2.postMessage(0);
        }
      });
  }
  const ANCHOR = [];
  for (const [n, k] of [
    [16, 2],
    [8, 6],
  ])
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) for (let i = 0; i < k; i++) ANCHOR.push([(x + 0.5) / n, (y + 0.5) / n]);
  /* every place where the detector sees something at all. It gives the 512 small places of all eight pictures first, then the 384 large ones */
  const seen = (a, s) => {
    const L = [];
    for (let i = 0; i < 896; i++) {
      const q = i < 512 ? s * 512 + i : B * 512 + s * 384 + i - 512,
        v = a[B * 14336 + q];
      if (v > -2.198) {
        const o = 16 * q,
          [x, y] = ANCHOR[i],
          X = a[o] / 128 + x,
          Y = a[o + 1] / 128 + y,
          w = a[o + 2] / 256,
          h = a[o + 3] / 256,
          k = [];
        for (let j = 0; j < 6; j++) k.push(a[o + 4 + 2 * j] / 128 + x, a[o + 5 + 2 * j] / 128 + y);
        L.push({ v: 1 / (1 + Math.exp(-v)), a: [X - w, Y - h, X + w, Y + h, ...k] });
      }
    }
    return L;
  };
  async function start({ wasm, models }) {
    L = self.LiteRT;
    self.Module = { locateFile: (f) => f };
    self.fetch = () =>
      Promise.resolve(new Response(wasm, { headers: { "Content-Type": "application/wasm" } })); /* everything is already here */
    await L.loadLiteRt("vendor/litert_wasm.js");
    dev = L.getGlobalLiteRt().getDefaultEnvironment().webGpuDevice;
    if (!dev) throw Error("no chip");
    dev.lost.then((e) => {
      if (self.lost) self.lost(e);
    });
    const opt = { accelerator: "webgpu", gpuOptions: { precision: "fp16" } };
    /* the driver has to translate some eighty small programs the first time. Asked for one after another they stop the whole page for
       seconds; so LiteRT gets a stand-in for each, they are translated on the side, and the real ones are put in when they are used */
    const P = GPUDevice.prototype,
      E = GPUComputePassEncoder.prototype,
      make = P.createComputePipeline,
      put = E.setPipeline,
      list = [];
    E.setPipeline = function (p) {
      return put.call(this, p.real || p);
    };
    P.createComputePipeline = function (d) {
      const h = {
        label: d.label || "",
        real: null,
        getBindGroupLayout: (i) => (h.real ??= make.call(this, d)).getBindGroupLayout(i),
      };
      list.push(
        this.createComputePipelineAsync(d).then((p) => {
          h.real ??= p;
        }),
      );
      return h;
    };
    try {
      for (const k in models) {
        M[k] = await L.loadAndCompile(models[k], opt);
        if (!M[k].isFullyAccelerated) throw Error(k + " does not fit the chip");
      }
    } finally {
      P.createComputePipeline = make;
    }
    await Promise.all(list);
    smooth = dev.createSampler({ magFilter: "linear", minFilter: "linear" });
    uni = dev.createBuffer({ size: B * 256, usage: 72 });
    const t = { sampleType: "float" };
    ulay = dev.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: 4, buffer: { type: "uniform", hasDynamicOffset: true, minBindingSize: 96 } },
        ...[1, 2, 3].map((binding) => ({ binding, visibility: 4, texture: t })),
        { binding: 4, visibility: 4, sampler: {} },
      ],
    });
    const copy = (o, sizes) => {
      const n = 4 * sizes.reduce((a, b) => a + b),
        b = hold(n),
        e = dev.createCommandEncoder();
      let at = 0;
      o.forEach((t, i) => {
        if (sizes[i]) e.copyBufferToBuffer(t.toGpuBuffer(), 0, b, at, 4 * sizes[i]);
        at += 4 * sizes[i];
      });
      dev.queue.submit([e.finish()]);
      o.forEach((t) => t.delete());
      return [b, n];
    };
    det = stage(128, -1, 2, async (inp) => {
      const o = await M.det.run([inp]),
        swap = o[0].type.layout.dimensions[2] === 1;
      if (swap) o.reverse();
      return [...copy(o, [B * 14336, B * 896]), seen];
    });
    const few = dev.createBuffer({ size: B * 146 * 8, usage: 140 }),
      fin = new L.Tensor(few, [B, 146, 2], "float32"),
      idx = dev.createBuffer({ size: 584, usage: 136 }),
      rot = dev.createBuffer({ size: B * 8, usage: 136 }),
      R = new Float32Array(B * 2);
    dev.queue.writeBuffer(idx, 0, new Uint32Array(BLEND));
    const pick = dev.createComputePipeline({ layout: "auto", compute: { module: dev.createShaderModule({ code: PICK }) } });
    mesh = stage(256, 0, 1, async (inp, job) => {
      const o = await M.lm.run([inp]);
      job.forEach((j, i) => R.set(j.x, 2 * i));
      dev.queue.writeBuffer(rot, 0, R);
      const e = dev.createCommandEncoder(),
        p = e.beginComputePass();
      p.setPipeline(pick);
      p.setBindGroup(
        0,
        dev.createBindGroup({
          layout: pick.getBindGroupLayout(0),
          entries: [o[0].toGpuBuffer(), idx, few, rot].map((buffer, binding) => ({ binding, resource: { buffer } })),
        }),
      );
      p.dispatchWorkgroups(19);
      p.end();
      dev.queue.submit([e.finish()]);
      const s = await M.bs.run([fin]);
      return [
        ...copy([o[0], o[1], o[2], s[0]], [B * 1434, B, B, B * 52]),
        (a, i) => [a.slice(i * 1434, (i + 1) * 1434), a[B * 1434 + i], 0, a.slice(B * 1436 + i * 52, B * 1436 + (i + 1) * 52)],
      ];
    });
    /* the first run prepares the chip; the second shows how quick it is */
    const F = { w: 64, h: 64, kind: 2, raw: new Uint8Array(16384).fill(120), lay: [{ offset: 0, stride: 256 }] },
      v = view(32, 32, 64);
    await Promise.all([det(F, v), mesh(F, v, [1, 0])]);
    const t0 = performance.now();
    await Promise.all([det(F, v), mesh(F, v, [1, 0])]);
    return performance.now() - t0;
  }
  /* ---- what the models say, in the same form as the full library gives it ---- */
  async function detect(F, v, min) {
    const all = ((await det(F, v)) || []).filter((d) => d.v >= min);
    all.sort((a, b) => b.v - a.v);
    const out = [],
      over = (a, b) => {
        const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]),
          h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
        if (w <= 0 || h <= 0) return 0;
        return (w * h) / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - w * h);
      };
    let rest = all;
    while (rest.length) {
      const f = rest[0],
        near = [],
        far = [];
      for (const d of rest) (over(d.a, f.a) > 0.3 ? near : far).push(d);
      if (!near.length) break;
      const a = new Array(16).fill(0);
      let s = 0;
      for (const d of near) {
        s += d.v;
        for (let j = 0; j < 16; j++) a[j] += d.v * d.a[j];
      }
      out.push({
        v: f.v,
        b: a.slice(0, 4).map((q) => q / s),
        k: [0, 1, 2, 3, 4, 5].map((j) => ({ x: a[4 + 2 * j] / s, y: a[5 + 2 * j] / s })),
      });
      rest = far;
    }
    return out;
  }
  async function points(F, v, d, min) {
    const [x0, y0, x1, y1] = d.b,
      cx = (x0 + x1) / 2 - 0.5,
      cy = (y0 + y1) / 2 - 0.5,
      z = 1.5 * Math.max(x1 - x0, y1 - y0),
      r = Math.atan2(d.k[1].y - d.k[0].y, d.k[1].x - d.k[0].x),
      a = Math.cos(r),
      b = Math.sin(r),
      [ox, oy, m, n, p, q] = v;
    const o = await mesh(
      F,
      [
        ox + m * cx + n * cy,
        oy + p * cx + q * cy,
        z * (m * a + n * b),
        z * (n * a - m * b),
        z * (p * a + q * b),
        z * (q * a - p * b),
      ],
      [a, b],
    );
    if (!o) return null;
    const sure = 1 / (1 + Math.exp(-o[1]));
    if (sure < min) return null;
    const l = o[0];
    for (let i = 0; i < 1434; i += 3) {
      const X = l[i] / 256 - 0.5,
        Y = l[i + 1] / 256 - 0.5;
      l[i] = 0.5 + cx + z * (a * X - b * Y);
      l[i + 1] = 0.5 + cy + z * (b * X + a * Y);
      l[i + 2] *= z / 256;
    }
    return { l, bs: o[3], v: sure };
  }
  const faces = async (F, v, min, pres, n) =>
    (await Promise.all((await detect(F, v, min)).slice(0, n).map((d) => points(F, v, d, pres)))).filter(Boolean);
  /* the pose: the turn, size and place that lay the neutral face best over the points (Procrustes, 33 points) */
  function fit(T) {
    const P = GEO.p,
      W = GEO.w,
      s = [0, 0, 0],
      t = [0, 0, 0];
    let w = 0,
      i,
      j,
      k;
    for (i = 0; i < 33; i++) {
      w += W[i];
      for (k = 0; k < 3; k++) {
        s[k] += W[i] * P[i][k];
        t[k] += W[i] * T[i][k];
      }
    }
    for (k = 0; k < 3; k++) {
      s[k] /= w;
      t[k] /= w;
    }
    const H = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    let v = 0;
    for (i = 0; i < 33; i++)
      for (j = 0; j < 3; j++) {
        const a = P[i][j] - s[j];
        v += W[i] * a * a;
        for (k = 0; k < 3; k++) H[j][k] += W[i] * a * (T[i][k] - t[k]);
      }
    /* Horn: the best turn is the strongest direction of this matrix */
    const [[a, b, c], [d, e, f], [g, h, l]] = H,
      N = [
        [a + e + l, f - h, g - c, b - d],
        [f - h, a - e - l, b + d, g + c],
        [g - c, b + d, e - a - l, f + h],
        [b - d, g + c, f + h, l - a - e],
      ],
      V = [
        [1, 0, 0, 0],
        [0, 1, 0, 0],
        [0, 0, 1, 0],
        [0, 0, 0, 1],
      ];
    for (let r = 0; r < 12; r++) {
      let off = 0;
      for (i = 0; i < 3; i++)
        for (j = i + 1; j < 4; j++) {
          const x = N[i][j];
          off += x * x;
          if (Math.abs(x) < 1e-14) continue;
          const q = (N[j][j] - N[i][i]) / (2 * x),
            u = Math.sign(q || 1) / (Math.abs(q) + Math.sqrt(q * q + 1)),
            co = 1 / Math.sqrt(u * u + 1),
            si = u * co;
          for (k = 0; k < 4; k++) {
            const y = N[k][i],
              z = N[k][j];
            N[k][i] = co * y - si * z;
            N[k][j] = si * y + co * z;
          }
          for (k = 0; k < 4; k++) {
            const y = N[i][k],
              z = N[j][k];
            N[i][k] = co * y - si * z;
            N[j][k] = si * y + co * z;
            const m = V[k][i],
              n = V[k][j];
            V[k][i] = co * m - si * n;
            V[k][j] = si * m + co * n;
          }
        }
      if (off < 1e-20) break;
    }
    let n = 0;
    for (i = 1; i < 4; i++) if (N[i][i] > N[n][n]) n = i;
    const [q, x, y, z] = [0, 1, 2, 3].map((i) => V[i][n]),
      R = [
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * q), 2 * (x * z + y * q)],
        [2 * (x * y + z * q), 1 - 2 * (x * x + z * z), 2 * (y * z - x * q)],
        [2 * (x * z - y * q), 2 * (y * z + x * q), 1 - 2 * (x * x + y * y)],
      ];
    let u = 0;
    for (j = 0; j < 3; j++) for (k = 0; k < 3; k++) u += R[k][j] * H[j][k];
    return { R, z: u / v, t: [0, 1, 2].map((k) => t[k] - (u / v) * (R[k][0] * s[0] + R[k][1] * s[1] + R[k][2] * s[2])) };
  }
  function matrix(l) {
    const e = Math.tan((63 * Math.PI) / 360),
      I = GEO.ids,
      S = I.map((i) => [(l[3 * i] * 2 - 1) * e, (1 - 2 * l[3 * i + 1]) * e, l[3 * i + 2] * 2 * e]);
    let deep = 0;
    for (let i = 0; i < 468; i++) deep += l[3 * i + 2];
    deep *= (2 * e) / 468;
    const lay = (z) =>
        S.map(([x, y, d]) => {
          const q = (d - deep + 1) / z;
          return [x * q, y * q, -q];
        }),
      a = fit(S.map(([x, y, d]) => [x, y, -d])).z,
      b = fit(lay(a)).z,
      { R, z, t } = fit(lay(a * b));
    return [
      R[0][0] * z,
      R[1][0] * z,
      R[2][0] * z,
      0,
      R[0][1] * z,
      R[1][1] * z,
      R[2][1] * z,
      0,
      R[0][2] * z,
      R[1][2] * z,
      R[2][2] * z,
      0,
      ...t,
      1,
    ];
  }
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
  /* as FaceReader.read */
  async function read(F, [x, y, s], g) {
    const CS = 448;
    return (await faces(F, view((x + s / 2) * g, (y + s / 2) * g, s * g), 0.45, 0.45, 3))
      .map(({ l, bs: e }) => {
        let a = 1e9,
          b = 1e9,
          c = -1e9,
          d = -1e9;
        for (let i = 0; i < 1434; i += 3) {
          const X = l[i],
            Y = l[i + 1];
          if (X < a) a = X;
          if (X > c) c = X;
          if (Y < b) b = Y;
          if (Y > d) d = Y;
        }
        const p = new Float32Array(KEEP.length * 2);
        KEEP.forEach((n, j) => {
          p[2 * j] = x + l[3 * n] * s;
          p[2 * j + 1] = y + l[3 * n + 1] * s;
        });
        const bs = {};
        for (const k in LOOK) bs[k] = e[LOOK[k]];
        const w = Math.max(c - a, d - b),
          up = [l[30] - l[456], l[31] - l[457]],
          un = Math.hypot(...up) || 1;
        up[0] /= un;
        up[1] /= un;
        const dot = (u, v) => {
            const R = Math.max(2, w * CS * 0.035) / CS;
            return u < 0 || v < 0 || u >= 1 || v >= 1 ? null : spot(F, (x + u * s) * g, (y + v * s) * g, (R / 2) * s * g);
          },
          at = (n, e = 0) => dot(l[3 * n] + up[0] * e * un, l[3 * n + 1] + up[1] * e * un);
        const D = ([u, v]) => Math.hypot(l[3 * u] - l[3 * v], l[3 * u + 1] - l[3 * v + 1], l[3 * u + 2] - l[3 * v + 2]),
          geo = PAIRS.map(D),
          gs = geo.reduce((a, b) => a + b, 0);
        return {
          p,
          bs,
          m: matrix(l),
          x: x + ((a + c) / 2) * s,
          y: y + ((b + d) / 2) * s,
          s: w * s,
          box: [x + a * s, y + b * s, x + c * s, y + d * s],
          skin: [at(151), at(50), at(280), at(199)],
          hair: [at(10, 0.13), at(10, 0.2)],
          cloth: [at(152, -0.45), at(152, -0.6)],
          geo: geo.map((v) => v / gs),
        };
      })
      .filter((f) => f.s * g > 26);
  }
  /* as FaceJudge: the face fills 1/z of the picture */
  const show = (x, y, s, g, z, turn = 0, flip = 0) => view(x * g, y * g, s * g * z, turn, flip),
    PT = [33, 133, 362, 263, 468, 473],
    MI = [263, 362, 133, 33, 473, 468];
  const score = async (F, x, y, s, g, z, p = 0, q = 0) => {
    let v = 0;
    const u = 1 / z;
    for (const d of await detect(F, show(x + p * s, y + q * s, s, g, z), 0.1)) {
      const [a, b, c, e] = d.b,
        w = c - a;
      if (Math.hypot((a + c) / 2 - 0.5 + p * u, (b + e) / 2 - 0.5 + q * u) < u * 0.5 && w > u * 0.35 && w < u * 1.7)
        v = Math.max(v, d.v);
    }
    return v;
  };
  const agree = async (F, x, y, s, g, P, turn, flip) => {
    const f = (await faces(F, show(x, y, s, g, 2, turn, flip), 0.2, 0.3, 1))[0];
    if (!f) return 0;
    const l = f.l,
      a = Math.cos(turn),
      b = Math.sin(turn);
    let e = 0;
    (flip ? MI : PT).forEach((n, j) => {
      const X = l[3 * n] * 2 - 1,
        Y = l[3 * n + 1] * 2 - 1,
        u = a * X + b * Y;
      e += ((flip ? -u : u) - P[2 * j]) ** 2 + (a * Y - b * X - P[2 * j + 1]) ** 2;
    });
    return C(2 - Math.sqrt(e / PT.length) / 0.04);
  };
  async function check(F, [x, y, s, ...e], g) {
    const known = async () => {
      let r = 4,
        b = 4;
      for (let j = -6; j <= 6; j++)
        for (let i = -6; i <= 6; i++) {
          dab(F, (x + (i / 30) * s) * g, (y + (j / 30) * s) * g);
          r += r1;
          b += b1;
        }
      const warm = r / b,
        S = (
          await Promise.all(
            [
              [2, 0, 0],
              [3, 0, 0],
              [4.2, 0, 0],
              [6, 0, 0],
              [4.2, 0.6, 0.4],
              [5, -0.6, -0.5],
              [3.4, -0.3, 0.3],
            ].map(([z, u, h]) => score(F, x, y, s, g, z, u, h)),
          )
        ).sort((a, b) => b - a);
      return 1.2 * C(warm > 1.06 ? (S[2] - 0.56) / 0.1 : (S[2] - 0.8) / 0.08);
    };
    if (s * g < 48) return known();
    const P = e.map((v, i) => (v - (i % 2 ? y : x)) / s),
      N = 320,
      lit = (X, Y, r) => {
        let q = 0,
          m = 0;
        for (let v = -r; v <= r; v++)
          for (let u = -r; u <= r; u++) {
            dab(F, (x + ((X + u) / N - 0.5) * 2 * s) * g, (y + ((Y + v) / N - 0.5) * 2 * s) * g);
            q += 0.3 * r1 + 0.6 * g1 + 0.1 * b1;
            m++;
          }
        return q / m + 3;
      },
      E = [8, 10].map((j) => [((P[j] + 1) * N) / 2, ((P[j + 1] + 1) * N) / 2]),
      dx = E[1][0] - E[0][0],
      dy = E[1][1] - E[0][1],
      n = Math.hypot(dx, dy) || 1,
      w = Math.max(...E.map(([X, Y]) => Math.log(lit(X - (dy / n) * 28, Y + (dx / n) * 28, 5) / lit(X, Y, 3))));
    let [d, v, b] = await Promise.all([score(F, x, y, s, g, 2), agree(F, x, y, s, g, P, 0, 0), agree(F, x, y, s, g, P, 0, 1)]);
    v += b;
    if (v > 1.9 && d > 0.75 && w > 0.8) v = 3;
    else {
      const [t, h] = await Promise.all([agree(F, x, y, s, g, P, 0.35, 0), score(F, x, y, s, g, 3)]);
      v += t;
      d = Math.min(d, h);
    }
    const all = v / 3 + 0.4 * C((w - 0.6) / 0.6) + 0.4 * C((d - 0.6) / 0.25);
    return s * g > 70 || all > 1 ? all : Math.max(all, await known());
  }
  async function far(F, [x, y, s], g) {
    const K = Array(12).fill(0),
      W = [0, 0, 0];
    let w = 0,
      top = 0,
      colour = null;
    const Z = [2.4, 3.2],
      seen = await Promise.all(Z.map((z) => detect(F, show(x, y, s, g, z), 0.1)));
    Z.forEach((z, n) => {
      const u = 1 / z;
      let m = null;
      for (const d of seen[n]) {
        const [a, b, c, e] = d.b,
          q = c - a;
        if (
          d.v > 0.4 &&
          Math.hypot((a + c) / 2 - 0.5, (b + e) / 2 - 0.5) < u * 0.6 &&
          q > u * 0.5 &&
          q < u * 1.7 &&
          (!m || d.v > m.v)
        )
          m = d;
      }
      if (!m) return;
      const v = m.v,
        [a, b, c, e] = m.b,
        k = m.k.map((p) => [((p.x - 0.5) / u) * s, ((p.y - 0.5) / u) * s]);
      w += v;
      top = Math.max(top, v);
      k.forEach((p, i) => {
        K[2 * i] += v * p[0];
        K[2 * i + 1] += v * p[1];
      });
      [(a + c) / 2 - 0.5, (b + e) / 2 - 0.5, c - a].forEach((q, i) => (W[i] += ((v * q) / u) * s));
      if (!colour) {
        const S = ((c - a) / u) * s,
          r = 0.03 * s,
          at = (p, h) => spot(F, (x + p) * g, (y + h) * g, r * g),
          ex = (k[0][0] + k[1][0]) / 2,
          ey = (k[0][1] + k[1][1]) / 2;
        colour = {
          skin: [at(ex, ey - 0.18 * S), at(k[0][0], k[2][1]), at(k[1][0], k[2][1]), at(k[3][0], k[3][1] + 0.2 * S)],
          hair: [at(ex, ey - 0.62 * S), at(ex, ey - 0.7 * S)],
          cloth: [at(k[3][0], k[3][1] + 0.75 * S), at(k[3][0], k[3][1] + 0.95 * S)],
        };
      }
    });
    if (!w) return null;
    for (let i = 0; i < 12; i++) K[i] /= w;
    for (let i = 0; i < 3; i++) W[i] /= w;
    const S = W[2] / 0.975,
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
      pit = lim((-74.8 * (K[5] - ey)) / W[2] - (55 * (ey - ear)) / W[2] + 9.2, 40) / 57.3,
      Zz = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)],
      X = [Math.cos(yaw), 0, -Math.sin(yaw)],
      Y = [Zz[1] * X[2] - Zz[2] * X[1], Zz[2] * X[0] - Zz[0] * X[2], Zz[0] * X[1] - Zz[1] * X[0]];
    const p = new Float32Array(KEEP.length * 2),
      half = (KEEP.length - 10) >> 1,
      cx = x + W[0],
      cy = y + W[1];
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
      m: [...X, 0, ...Y, 0, ...Zz, 0, 0, 0, -50, 1],
      x: cx,
      y: cy,
      s: S,
      box: [cx - S * 0.48, cy - S * 0.55, cx + S * 0.48, cy + S * 0.5],
      ...colour,
      geo: null,
      far: true,
      v: top,
    };
  }
  /* y0, y1: only this band of the picture */
  async function find(F, [W, H, s, y0 = 0, y1 = H], g) {
    const top = Math.max(0, Math.min(H - s, y0)),
      low = Math.max(top, Math.min(H, y1) - s),
      nx = Math.max(1, Math.ceil((W - s) / (s * 0.5)) + 1),
      ny = Math.max(1, Math.ceil((low - top) / (s * 0.5)) + 1),
      jobs = [],
      all = [],
      out = [];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = nx > 1 ? ((W - s) * i) / (nx - 1) : (W - s) / 2,
          y = ny > 1 ? top + ((low - top) * j) / (ny - 1) : (top + low) / 2;
        jobs.push(
          detect(F, view((x + s / 2) * g, (y + s / 2) * g, s * g), 0.1).then((L) => {
            for (const d of L) {
              const [a, b, c, e] = d.b;
              if (d.v > 0.45 && (c - a) * s * g > 11)
                all.push([x + ((a + c) / 2) * s, y + ((b + e) / 2) * s, (c - a) * s, d.v, 1]);
            }
          }),
        );
      }
    await Promise.all(jobs);
    for (const a of all.sort((a, b) => b[3] - a[3])) {
      const o = out.find((o) => Math.hypot(o[0] - a[0], o[1] - a[1]) < 0.6 * Math.max(o[2], a[2]));
      if (o) o[4]++;
      else out.push(a);
    }
    return out.filter((a) => a[3] > 0.52 && a[4] > 1).slice(0, 8);
  }
  /* a small portrait, and the colours round a person: only the dots that outfit() in the page looks at */
  const WORN = new Uint8Array(4096);
  for (const [u, v, r] of [
    [-0.2, 0.1, 2],
    [0.2, 0.1, 2],
    [0, -0.25, 2],
    [0, -0.62, 2],
    [-0.62, 0.55, 2],
    [0.62, 0.55, 2],
    [0, 1.15, 3],
    [-0.75, 1.35, 3],
    [0.75, 1.35, 3],
  ]) {
    const x = Math.round(32 + u * 20),
      y = Math.round(21 + v * 20);
    for (let j = Math.max(0, y - r); j <= Math.min(63, y + r); j++)
      for (let i = Math.max(0, x - r); i <= Math.min(63, x + r); i++) WORN[64 * j + i] = 1;
  }
  for (let j = 15; j < 20; j++) for (let i = 24; i < 41; i++) WORN[64 * j + i] = 1;
  const face = (F, [x, y, s], g) =>
    createImageBitmap(
      new ImageData(
        patch(
          F,
          (x - s * 0.78) * g,
          (y - s * 0.82) * g,
          s * 1.56 * g,
          s * 1.56 * g,
          144,
          144,
          Math.min(2, Math.max(1, Math.round((s * 1.56 * g) / 144))),
        ),
        144,
        144,
      ),
    );
  /* the whole frame in grey, small: the mean of the dots that fall on each other */
  function grey(F, [w, h]) {
    const o = new Uint8Array(w * h),
      R = F.raw,
      yuv = F.kind < 2,
      { offset, stride } = F.lay[0],
      one = yuv ? 1 : 4,
      lift = yuv && F.d[0] ? 255 / 219 : 1,
      base = yuv && F.d[0] ? 16 : 0,
      hop = Math.max(1, Math.floor(F.w / w / 4));
    for (let j = 0; j < h; j++) {
      const y0 = Math.floor((j * F.h) / h),
        y1 = Math.max(y0 + 1, Math.floor(((j + 1) * F.h) / h));
      for (let i = 0; i < w; i++) {
        const x0 = Math.floor((i * F.w) / w),
          x1 = Math.max(x0 + 1, Math.floor(((i + 1) * F.w) / w));
        let sum = 0,
          n = 0;
        for (let y = y0; y < y1; y += hop)
          for (let x = x0; x < x1; x += hop) {
            const p = offset + y * stride + one * x;
            sum += yuv ? R[p] : 0.3 * R[p] + 0.59 * R[p + 1] + 0.11 * R[p + 2];
            n++;
          }
        o[j * w + i] = Math.max(0, Math.min(255, (sum / n - base) * lift));
      }
    }
    return o;
  }
  const bust = (F, [x, y, z], g) =>
    patch(F, x * g, y * g, z * g, z * g, 64, 64, Math.min(3, Math.max(1, Math.round((z * g) / 64))), 128, WORN);
  return {
    start,
    add,
    drop,
    clear() {
      for (const id of [...store.keys()]) drop(id);
    },
    small: async (id) => {
      const F = await store.get(id);
      return F ? patch(F, 0, 0, F.w, F.h, 32, 18, 1) : null;
    },
    async ask(d) {
      const F = await store.get(d.id);
      if (!F || F.gone) return null;
      return d.crop
        ? read(F, d.crop, d.g)
        : d.find
          ? find(F, d.find, d.g)
          : d.far
            ? far(F, d.far, d.g)
            : d.grey
              ? grey(F, d.grey)
              : d.sure
                ? check(F, d.sure, d.g)
                : d.pic
                  ? face(F, d.pic, d.g)
                  : bust(F, d.bust, d.g);
    },
  };
}
