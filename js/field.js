/* The iris: thousands of fine fibres around an opening, drawn on the GPU.
   The opening is a superellipse, so it goes from a round pupil to a video frame without a cut.
   Runs in a worker when it can, so it stays smooth while the page is busy reading faces. */
function Field(cv) {
  const gl = cv.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const SEG = 76,
    MAX = 3400;
  const VS = `#version 300 es
precision highp float;
uniform vec2 uV,uC,uH,uL; uniform float uP,uT,uE,uK,uG,uA,uN,uD; uniform vec3 uM,uI,uO; uniform vec4 uR[8]; uniform float uQ[96];
out vec3 c;
float h(float n){return fract(sin(n*91.3458+.7)*47453.5453);}
void main(){
  float i=float(gl_InstanceID),s=float(gl_VertexID)/${SEG}.,a=h(i),b=h(i+.31),d=h(i+.77),t0=6.2831853*(i+a)/uN,th=t0;
  float m=min(uH.x,uH.y),far=length(uV)*.62;
  vec2 u=abs(vec2(cos(th),sin(th)))*m/uH;
  float e=m*pow(pow(u.x,uP)+pow(u.y,uP),-1./uP);
  float turn=fract((t0+1.5707963)/6.2831853),lit=smoothstep(turn-.006,turn+.006,uG),box=clamp((uP-2.)/6.,0.,1.);
  float qi=turn*96.,qf=floor(qi),rd=mix(uQ[int(qf)%96],uQ[int(qf+1.)%96],smoothstep(0.,1.,qi-qf))*uK;
  bool lng=b>.56;
  float r0=e+3.+a*a*a*m*.3+rd*46.,r1=lng?max(far,e+m*.6):e+m*mix(.45,1.35,d),r=mix(r0,r1,lng?s*(.45+.55*s):s),k=(r-e)/m;
  /* travelling waves shared by neighbours, so the fibres comb together */
  float f1=3.*t0+r*.0078-uT*.42,f2=5.*t0-r*.0125+uT*.55+2.,f3=13.*t0+r*.024-uT*.8+4.;
  th+=(sin(f1)*.1+sin(f2)*.055+sin(f3)*.014)*smoothstep(0.,1.2,k)*(.6+uE)+(d-.5)*.05*k;
  float sm=smoothstep(0.,1.7,k);
  vec2 p=uC+uL*mix(1.-.75*sm,1.5*sm,box)+vec2(cos(th),sin(th))*r;
  float glow=0.;
  for(int j=0;j<8;j++){vec4 q=uR[j];if(q.w<=0.)continue;vec2 v=p-q.xy;float l=length(v)+.001,x=(l-q.z*430.)/62.,w=exp(-x*x)*exp(-q.z*1.25)*q.w;p+=v/l*w*30.;glow+=w*.95;}
  vec2 v=uM.xy-p;float near=exp(-dot(v,v)/26000.)*uM.z;p+=v*near*.34;glow+=near*.8;
  float sheen=.5+.5*sin(f1+1.1),fine=.5+.5*sin(f2*1.7+.4);
  float br=(lng?.2:.33)*(.25+1.1*h(i+.13))*(.3+.75*sheen+.3*fine);
  br*=smoothstep(0.,.03,s)*(lng?1.-.72*smoothstep(1.,3.4,k):1.-smoothstep(.55,1.,s));
  float ring=(k-.34-.045*sin(9.*t0+uT*.2)-.03*sin(23.*t0))/.075; br*=1.+.9*exp(-ring*ring);
  br*=mix(1.,.5,smoothstep(1.05,1.4,k));
  br*=mix(1.,mix(.3,1.55,lit),uK);
  float head=(turn-uG)/.012; br*=1.+uK*1.6*exp(-head*head);
  vec3 col=mix(uI,uO,smoothstep(.12,.8,k+(a-.5)*.3)); col=mix(col,vec3(1.),clamp(glow*.35,0.,.6));
  c=col*br*(1.+glow*1.7)*uA*uD;
  gl_Position=vec4(p.x/uV.x*2.-1.,1.-p.y/uV.y*2.,0.,1.);
}`,
    FS = `#version 300 es
precision mediump float; in vec3 c; out vec4 o; void main(){o=vec4(c,1.);}`;
  const sh = (t, s) => {
    const x = gl.createShader(t);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x));
    return x;
  };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  const U = {};
  for (const n of "V C H L P T E K G A N D M I O R Q".split(" ")) U[n] = gl.getUniformLocation(pr, "u" + n);
  const now = { c: [0, 0], h: [1, 1], p: [2], e: [0], k: [0], g: [0], a: [0], l: [0, 0], i: [1, 1, 1], o: [1, 1, 1], m: [0] },
    to = JSON.parse(JSON.stringify(now)),
    RATE = { c: 5, h: 4.2, p: 4, e: 2.5, k: 4, g: 7, a: 3, l: 4.5, i: 4, o: 4, m: 3 };
  const rip = Array.from({ length: 8 }, () => [0, 0, 0, 0]),
    Q = new Float32Array(96),
    Qt = new Float32Array(96),
    ptr = [-999, -999, -999, -999];
  let w = 1,
    h = 1,
    dpr = 1,
    n = MAX,
    t = 20,
    last = 0,
    on = false,
    still = false,
    slow = 0,
    ri = 0,
    bg = [0.043, 0.051, 0.048],
    fresh = true;
  function frame(ts) {
    on = false;
    const dt = Math.min(0.05, (ts - last) / 1000 || 0.016),
      raw = ts - last;
    last = ts;
    if (!still) t += dt;
    for (const key in now)
      for (let j = 0; j < now[key].length; j++)
        now[key][j] += (to[key][j] - now[key][j]) * (still || (fresh && key !== "a") ? 1 : 1 - Math.exp(-dt * RATE[key]));
    fresh = false;
    for (let j = 0; j < 96; j++) Q[j] += (Qt[j] - Q[j]) * (1 - Math.exp(-dt * 6));
    ptr[0] += (ptr[2] - ptr[0]) * (1 - Math.exp(-dt * 11));
    ptr[1] += (ptr[3] - ptr[1]) * (1 - Math.exp(-dt * 11));
    for (const r of rip)
      if (r[3] > 0) {
        r[2] += dt;
        if (r[2] > 3.6) r[3] = 0;
      }
    /* fewer fibres on a slow graphics chip */
    if (raw > 30 && raw < 200) slow++;
    else slow = Math.max(0, slow - 0.5);
    if (slow > 40 && n > 1100) {
      n = Math.round(n * 0.72);
      slow = 0;
    }
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(...bg, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (now.a[0] > 0.004 || to.a[0] > 0) {
      gl.uniform2f(U.V, w, h);
      gl.uniform2f(U.C, ...now.c);
      gl.uniform2f(U.H, ...now.h);
      gl.uniform2f(U.L, ...now.l);
      gl.uniform1f(U.P, now.p[0]);
      gl.uniform1f(U.T, t);
      gl.uniform1f(U.E, now.e[0]);
      gl.uniform1f(U.K, now.k[0]);
      gl.uniform1f(U.G, now.g[0]);
      gl.uniform1f(U.A, now.a[0]);
      gl.uniform1f(U.N, n);
      gl.uniform1f(U.D, Math.min(2.1, (Math.sqrt(dpr) * MAX) / n) * Math.min(1.25, Math.max(0.62, Math.min(...now.h) / 300)));
      gl.uniform3f(U.M, ptr[0], ptr[1], still ? 0 : now.m[0]);
      gl.uniform3f(U.I, ...now.i);
      gl.uniform3f(U.O, ...now.o);
      gl.uniform4fv(U.R, rip.flat());
      gl.uniform1fv(U.Q, Q);
      gl.drawArraysInstanced(gl.LINE_STRIP, 0, SEG + 1, n);
      if (!still) kick();
    }
  }
  const kick = () => {
    if (!on) {
      on = true;
      if (performance.now() - last > 300) last = performance.now();
      requestAnimationFrame(frame);
    }
  };
  return {
    size(a, b, r) {
      w = a;
      h = b;
      dpr = r;
      cv.width = Math.round(a * r);
      cv.height = Math.round(b * r);
      kick();
    },
    set(o) {
      for (const k in o) if (to[k]) to[k] = [].concat(o[k]);
      kick();
    },
    log(i, v) {
      if (i < 0) Qt.fill(0);
      else Qt[i] = Math.max(Qt[i], v);
    },
    ptr(x, y, s) {
      if (ptr[0] < -900) {
        ptr[0] = x;
        ptr[1] = y;
      }
      ptr[2] = x;
      ptr[3] = y;
      to.m[0] = s;
      kick();
    },
    ripple(x, y, s) {
      if (still) return;
      rip[(ri = (ri + 1) % 8)] = [x, y, 0, s];
      kick();
    },
    calm(v) {
      still = v;
      kick();
    },
  };
}
/* the same code as a worker, built in the page so no second file has to be loaded */
Field.worker = () =>
  new Worker(
    URL.createObjectURL(
      new Blob(
        [
          "const Field=" +
            Field +
            ";(" +
            (() => {
              let f = null;
              onmessage = (e) => {
                const [m, ...a] = e.data;
                if (m === "ping") {
                  let ok = false;
                  try {
                    ok = !!new OffscreenCanvas(1, 1).getContext("webgl2");
                  } catch {}
                  postMessage(ok);
                } else if (m === "init") f = Field(a[0]);
                else if (f) f[m](...a);
              };
            }) +
            ")()",
        ],
        { type: "text/javascript" },
      ),
    ),
  );
