// ─────────────────────────────────────────────────────────────────────────────
// The Limbic Brain — a procedural particle brain rendered with three.js.
//   • Cortex: two folded hemispheres (ridged-noise gyri & sulci), sampled as
//     ~38k glyph particles (triangles + dots, like an instrument read-out).
//   • Cerebellum with folia stripes, and a brainstem.
//   • Four deep limbic structures as internal point clusters that ignite on cue:
//       0 Amygdala · 1 Hippocampus · 2 Nucleus Accumbens · 3 Prefrontal Cortex
//   • Synapse network with travelling impulses.
// Everything is driven by a `state` object the scroll story writes into.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const REGIONS = [
  { key: 'amygdala', color: '#FF3D2E', center: [0.36, -0.3, 0.27] },
  { key: 'hippocampus', color: '#FFB800', center: [0.02, -0.16, 0.3] },
  { key: 'accumbens', color: '#00E676', center: [0.55, -0.06, 0.12] },
  { key: 'prefrontal', color: '#7B5CFF', center: [0.98, 0.22, 0.28] },
];

/* ── deterministic noise ─────────────────────────────────────────────────── */
function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const R = mulberry(2026);
const hash = (x, y, z) => {
  let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
    l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}
const fbm = (x, y, z) => vnoise(x, y, z) * 0.55 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.15;
// ridged noise → sharp creases that read as sulci between rounded gyri
const ridged = (x, y, z) => { const n = fbm(x, y, z) * 2 - 1; return 1 - Math.abs(n); };

const PALETTE = ['#FFB800', '#FF3D2E', '#B14CFF', '#00B3FF', '#FFFFFF', '#FF6A00', '#7B5CFF'].map((c) => new THREE.Color(c));

function randDir() {
  const u = R() * 2 - 1, th = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
  return [s * Math.cos(th), u, s * Math.sin(th)];
}

// Phones get ~half the particles so the 3D stays smooth
const Q = typeof window !== 'undefined' && window.innerWidth < 760 ? 0.5 : 1;
const CORTEX = Math.round(38000 * Q);

/* ── geometry ────────────────────────────────────────────────────────────── */
function buildBrain() {
  const pos = [], nor = [], col = [], rnd = [], kind = [], reg = [];
  const push = (p, n, c, k, r) => { pos.push(...p); nor.push(...n); col.push(c.r, c.g, c.b); rnd.push(R()); kind.push(k); reg.push(r); };
  const tmp = new THREE.Color();

  // Cortex — two hemispheres
  for (let i = 0; i < CORTEX; i++) {
    const h = i % 2 ? 1 : -1;
    let [dx, dy, dz] = randDir();
    let rx = 1.18, ry = 0.84, rz = 0.56;
    if (dz * h < 0) rz *= 0.28;                 // flat medial wall
    if (dy < -0.25) ry *= 0.82;                 // flatter base
    if (dx < -0.2) ry *= 1 - (-dx - 0.2) * 0.25; // occipital taper
    if (dx > 0.25 && dy < -0.1) ry *= 1.08;     // temporal pole bulge
    let x = dx * rx, y = dy * ry + 0.06, z = dz * rz + h * 0.4;
    const fold = ridged(x * 3.1 + 7, y * 3.1, z * 3.1 + h * 3);
    const inset = 0.11 * Math.pow(1 - fold, 2.2) + (R() < 0.12 ? R() * 0.22 : 0); // some interior volume
    const len = Math.hypot(dx / rx, dy / ry, dz / rz) || 1;
    const nx = dx / rx / len, ny = dy / ry / len, nz = dz / rz / len;
    x -= nx * inset; y -= ny * inset; z -= nz * inset;
    const f = fbm(x * 1.6 + 3, y * 1.6, z * 1.6);
    const a = PALETTE[Math.floor(f * PALETTE.length * 1.3) % PALETTE.length];
    const b = PALETTE[(Math.floor(f * 9) + 2) % PALETTE.length];
    tmp.copy(a).lerp(b, fbm(x * 3, y * 3, z * 3));
    if (fold > 0.86) tmp.lerp(new THREE.Color('#ffffff'), 0.55);   // bright gyral crowns
    push([x, y, z], [nx, ny, nz], tmp, R() < 0.55 ? 1 : 0, -1);
  }
  // Cerebellum with folia stripes
  for (let i = 0; i < Math.round(6000 * Q); i++) {
    const [dx, dy, dz] = randDir();
    const c = [-0.82, -0.6, 0], r = [0.44, 0.27, 0.62];
    let x = c[0] + dx * r[0], y = c[1] + dy * r[1], z = c[2] + dz * r[2];
    const stripe = 0.5 + 0.5 * Math.sin((dy * 0.9 + dx * 0.3) * 38);
    x -= dx * 0.04 * stripe; y -= dy * 0.04 * stripe;
    tmp.set(stripe > 0.6 ? '#B794F6' : '#6EA8FF').lerp(new THREE.Color('#ffffff'), stripe * 0.25);
    push([x, y, z], [dx, dy, dz], tmp, 0, -1);
  }
  // Brainstem
  for (let i = 0; i < 1400; i++) {
    const a = R() * Math.PI * 2, t = R();
    const x = -0.34 - t * 0.1, y = -0.55 - t * 0.55, z = 0;
    const rr = 0.13 - t * 0.03;
    push([x + Math.cos(a) * rr * 0.8, y, z + Math.sin(a) * rr], [Math.cos(a), 0, Math.sin(a)], tmp.set('#8B5CF6'), 0, -1);
  }
  // Deep limbic structures (mirrored left/right), dim until activated
  const cluster = (idx, n, fn) => {
    const c = new THREE.Color(REGIONS[idx].color);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const [x, y, z, nx, ny, nz] = fn(side);
      push([x, y, z], [nx, ny, nz], c, R() < 0.4 ? 1 : 0, idx);
    }
  };
  // amygdala — almond
  cluster(0, Math.round(1800 * Q), (s) => { const [dx, dy, dz] = randDir(); const k = Math.cbrt(R()); return [0.36 + dx * 0.14 * k, -0.3 + dy * 0.1 * k, s * 0.27 + dz * 0.09 * k, dx, dy, dz]; });
  // hippocampus — curved seahorse tube
  cluster(1, Math.round(2600 * Q), (s) => {
    const t = R(), ang = Math.PI * (0.15 + t * 0.85);
    const cx = 0.42 * Math.cos(ang) - 0.02, cy = -0.28 + 0.3 * Math.sin(ang) * 0.6;
    const [dx, dy, dz] = randDir(); const rr = 0.07 * (1.2 - t * 0.5) * Math.cbrt(R());
    return [cx + dx * rr, cy + dy * rr, s * (0.3 - t * 0.08) + dz * rr, dx, dy, dz];
  });
  // nucleus accumbens — small round
  cluster(2, Math.round(1200 * Q), (s) => { const [dx, dy, dz] = randDir(); const k = Math.cbrt(R()) * 0.09; return [0.55 + dx * k, -0.06 + dy * k, s * 0.12 + dz * k, dx, dy, dz]; });
  // prefrontal cortex — cap of the frontal lobe
  cluster(3, Math.round(3200 * Q), (s) => {
    const [dx, dy, dz] = randDir();
    const x = 0.98 + Math.abs(dx) * 0.18, y = 0.2 + dy * 0.42, z = s * (0.28 + Math.abs(dz) * 0.18);
    return [x - 0.12 * Math.pow(Math.abs(dy), 2), y, z, 1, dy, s];
  });

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aNormal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aRand', new THREE.Float32BufferAttribute(rnd, 1));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  g.setAttribute('aRegion', new THREE.Float32BufferAttribute(reg, 1));
  return g;
}

function buildSynapses(src) {
  const P = src.attributes.position.array, N = P.length / 3;
  const pick = [];
  for (let i = 0; i < 1100; i++) pick.push(Math.floor(R() * CORTEX) * 3);
  const pos = [], tt = [], off = [];
  for (let i = 0; i < pick.length; i++) {
    const a = pick[i];
    const near = [];
    for (let j = 0; j < pick.length; j++) {
      if (i === j) continue;
      const b = pick[j];
      const d = Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]);
      if (d < 0.3) near.push([d, b]);
    }
    near.sort((x, y) => x[0] - y[0]);
    near.slice(0, 2).forEach(([, b]) => {
      const o = R();
      pos.push(P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2]);
      tt.push(0, 1); off.push(o, o);
    });
  }
  void N;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(tt, 1));
  g.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 1));
  return g;
}

/* ── shaders ─────────────────────────────────────────────────────────────── */
const vert = /* glsl */ `
  uniform float uTime, uPixel, uSize, uExplode, uOpacity, uFocus, uPointer;
  uniform vec2 uMouse; uniform float uAspect, uMouseOn, uBeat;
  uniform vec3 uRegC[4]; uniform vec3 uRegCol[4]; uniform float uRegOn[4];
  attribute vec3 aNormal; attribute vec3 aColor; attribute float aRand; attribute float aKind; attribute float aRegion;
  varying vec3 vColor; varying float vAlpha; varying float vKind; varying float vRot;
  void main(){
    vec3 p = position;
    float breathe = sin(uTime*0.9 + aRand*6.2831)*0.006;
    vec3 dir = normalize(aNormal + vec3(aRand-0.5, fract(aRand*7.3)-0.5, fract(aRand*13.1)-0.5)*0.6);
    p += aNormal*breathe;
    // dissolve / explode outward with a swirl
    float ex = uExplode*(0.8 + aRand*3.2);
    float sw = uExplode*2.2*(aRand-0.5);
    p += dir*ex;
    p.xz = mat2(cos(sw), -sin(sw), sin(sw), cos(sw))*p.xz;

    vec3 col = aColor*1.15; float boost = 0.0; float alpha = 0.9;
    bool deep = aRegion > -0.5;
    if (deep) { alpha = 0.06; }
    for (int i = 0; i < 4; i++) {
      float on = uRegOn[i];
      float d = distance(position, uRegC[i]);
      float pulse = 0.5 + 0.5*sin(uTime*5.0 - d*22.0);
      if (deep && abs(aRegion - float(i)) < 0.5) {
        alpha = mix(0.06, 1.0, on);
        col = uRegCol[i]*(1.0 + 0.7*pulse*on);
        boost += on*(0.9 + pulse*0.8);
      } else if (!deep) {
        float w = smoothstep(0.55, 0.0, d)*on;
        col = mix(col, uRegCol[i], w*0.85);
        boost += w*(0.5 + pulse*0.6);
        p += aNormal*w*0.035*pulse;
      }
    }
    // when a region is in focus, quiet the rest of the cortex
    if (!deep) alpha *= mix(1.0, 0.28 + boost*0.9, uFocus);
    vec4 mv = modelViewMatrix*vec4(p, 1.0);
    gl_Position = projectionMatrix*mv;
    // cursor force field: particles near the pointer are shoved away on screen and flare up
    vec2 ndc = gl_Position.xy/gl_Position.w;
    vec2 dv = (ndc - uMouse)*vec2(uAspect, 1.0);
    float dist = length(dv);
    float near = smoothstep(0.42, 0.0, dist)*uMouseOn;
    gl_Position.xy += normalize(dv + 1e-5)/vec2(uAspect, 1.0)*near*0.16*gl_Position.w;
    float size = uSize*(0.55 + aRand*0.9)*(1.0 + boost*1.1)*(deep ? 1.3 : 1.0);
    gl_PointSize = size*uPixel/(-mv.z)*(1.0 + near*1.4 + uBeat*0.25);
    vColor = col;
    vKind = aKind;
    vRot = aRand*6.2831 + uTime*(aRand-0.5);
    float twinkle = 0.7 + 0.3*sin(uTime*1.7 + aRand*40.0);
    vAlpha = alpha*twinkle*uOpacity*(1.0 - uExplode*0.35)*(1.0 + near*1.2 + uBeat*0.45);
    vColor = mix(vColor, vec3(1.0, 0.55, 0.35), near*0.55);
  }
`;
const frag = /* glsl */ `
  varying vec3 vColor; varying float vAlpha; varying float vKind; varying float vRot;
  float sdTri(vec2 p){
    const float k = 1.7320508;
    p.x = abs(p.x) - 1.0; p.y = p.y + 1.0/k;
    if (p.x + k*p.y > 0.0) p = vec2(p.x - k*p.y, -k*p.x - p.y)/2.0;
    p.x -= clamp(p.x, -2.0, 0.0);
    return -length(p)*sign(p.y);
  }
  void main(){
    vec2 uv = (gl_PointCoord - 0.5)*2.0;
    float a;
    if (vKind > 0.5) {
      // outlined triangle glyph
      float c = cos(vRot), s = sin(vRot);
      vec2 q = mat2(c, -s, s, c)*uv*1.35;
      float d = sdTri(q);
      a = smoothstep(0.22, 0.02, abs(d)) * step(length(uv), 1.0);
    } else {
      float r = length(uv);
      a = smoothstep(1.0, 0.15, r);
    }
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor, a*vAlpha);
  }
`;
const lineVert = /* glsl */ `
  uniform float uTime, uExplode;
  attribute float aT; attribute float aOff;
  varying float vT; varying float vOff;
  void main(){ vT = aT; vOff = aOff; gl_Position = projectionMatrix*modelViewMatrix*vec4(position*(1.0+uExplode*1.5), 1.0); }
`;
const lineFrag = /* glsl */ `
  uniform float uTime, uOpacity, uExplode;
  varying float vT; varying float vOff;
  void main(){
    float head = fract(uTime*0.45 + vOff*3.0);
    float pulse = smoothstep(0.14, 0.0, abs(vT - head));
    float a = (0.05 + pulse*0.9)*uOpacity*(1.0 - uExplode);
    gl_FragColor = vec4(mix(vec3(0.55,0.6,1.0), vec3(1.0,0.85,0.6), pulse), a);
  }
`;

/* ── scene ───────────────────────────────────────────────────────────────── */
export function createBrain(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.1, 5.6);

  const geo = buildBrain();
  const uniforms = {
    uTime: { value: 0 }, uPixel: { value: dpr * 60 }, uSize: { value: 0.11 },
    uExplode: { value: 0 }, uOpacity: { value: 1 }, uFocus: { value: 0 }, uPointer: { value: 0 },
    uMouse: { value: new THREE.Vector2(9, 9) }, uAspect: { value: 1 }, uMouseOn: { value: 0 }, uBeat: { value: 0 },
    uRegC: { value: REGIONS.map((r) => new THREE.Vector3(...r.center)) },
    uRegCol: { value: REGIONS.map((r) => new THREE.Color(r.color)) },
    uRegOn: { value: [0, 0, 0, 0] },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geo, mat);
  const lineUniforms = { uTime: uniforms.uTime, uOpacity: { value: 1 }, uExplode: uniforms.uExplode };
  const lines = new THREE.LineSegments(buildSynapses(geo), new THREE.ShaderMaterial({ uniforms: lineUniforms, vertexShader: lineVert, fragmentShader: lineFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));

  const brain = new THREE.Group();
  brain.add(points, lines);
  const rig = new THREE.Group();   // scroll-driven position / scale
  rig.add(brain);
  scene.add(rig);

  // heartbeat shockwaves: thin rings that expand outward in 3D on every "lub"
  const waves = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.012, 160), new THREE.MeshBasicMaterial({ color: 0xff3d2e, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    rig.add(m);
    return m;
  });
  // orbit streams: three tilted rings of glowing particles circling the brain
  const orbits = [[1.75, 0.35, 0.2, 0x00e5ff], [2.05, -0.55, 0.9, 0xff2bd6], [2.4, 0.15, -0.6, 0xffb800]].map(([r, tx, tz, col], k) => {
    const g = new THREE.BufferGeometry(), pts = [];
    const n = Math.round(1400 * Q);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, jitter = (R() - 0.5) * 0.06;
      const dense = 0.5 + 0.5 * Math.sin(a * (3 + k));     // clumped "data packets"
      if (R() > 0.35 + dense * 0.65) continue;
      pts.push(Math.cos(a) * (r + jitter), (R() - 0.5) * 0.03, Math.sin(a) * (r + jitter));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const o = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.016, color: col, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    o.rotation.set(tx, 0, tz);
    rig.add(o);
    return o;
  });

  // orbiting dust
  const dustG = new THREE.BufferGeometry();
  const dp = [];
  for (let i = 0; i < 1800; i++) { const [x, y, z] = randDir(); const r = 2.2 + R() * 3.5; dp.push(x * r, y * r * 0.6, z * r); }
  dustG.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustG, new THREE.PointsMaterial({ size: 0.012, color: 0x9aa3ff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 1.0, 0.5, 0.1);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // public state, written by the scroll story; current values ease toward it
  const state = { opacity: 1, x: 0.85, y: 0, scale: 1, explode: 0, focus: 0, regions: [0, 0, 0, 0], orbit: 0, tilt: 0 };
  const cur = { ...state, regions: [0, 0, 0, 0] };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, on: 0, last: -1e9 };
  window.addEventListener('pointermove', (e) => { pointer.tx = e.clientX / window.innerWidth - 0.5; pointer.ty = e.clientY / window.innerHeight - 0.5; pointer.last = performance.now(); });

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); composer.setSize(w, h);
    camera.aspect = w / h;
    camera.position.z = w / h < 1 ? 7.6 : 5.6; // phones: pull back
    camera.updateProjectionMatrix();
    uniforms.uPixel.value = dpr * h * 0.065;
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  let last = 0;
  function frame() {
    const t = clock.getElapsedTime();
    const dt = Math.min(0.05, t - last); last = t;
    const k = 1 - Math.exp(-dt * 4.5);
    for (const key of ['opacity', 'x', 'y', 'scale', 'explode', 'focus', 'orbit', 'tilt']) cur[key] += (state[key] - cur[key]) * k;
    for (let i = 0; i < 4; i++) { cur.regions[i] += (state.regions[i] - cur.regions[i]) * (1 - Math.exp(-dt * 6)); uniforms.uRegOn.value[i] = cur.regions[i]; }
    pointer.x += (pointer.tx - pointer.x) * k; pointer.y += (pointer.ty - pointer.y) * k;
    uniforms.uMouse.value.set(pointer.tx * 2, -pointer.ty * 2);
    uniforms.uAspect.value = camera.aspect;
    pointer.on += ((performance.now() - pointer.last < 2500 ? 1 : 0) - pointer.on) * k;
    uniforms.uMouseOn.value = pointer.on;

    uniforms.uTime.value = t;
    uniforms.uOpacity.value = cur.opacity;
    lineUniforms.uOpacity.value = cur.opacity;
    uniforms.uExplode.value = cur.explode;
    uniforms.uFocus.value = cur.focus;

    const aspect = camera.aspect;
    rig.position.set(cur.x * Math.min(1.6, aspect), cur.y, 0);
    // heartbeat: lub-dub every ~1.05s
    const ph = t % 1.05;
    const beat = Math.exp(-ph * 16) + 0.6 * Math.exp(-Math.max(0, ph - 0.24) * 18) * (ph > 0.24 ? 1 : 0);
    uniforms.uBeat.value = beat * cur.opacity;
    rig.scale.setScalar(cur.scale * (1 + 0.022 * beat));
    waves.forEach((w, i) => {
      const age = ((t - i * 0.35) % 1.05) / 1.05;              // staggered rings
      w.scale.setScalar(1.2 + age * 1.8);
      w.material.opacity = Math.pow(1 - age, 2) * 0.32 * cur.opacity * (1 - cur.explode * 0.8);
      w.lookAt(camera.position);
    });
    orbits.forEach((o, i) => {
      o.rotation.y = t * (0.12 + i * 0.05) * (i % 2 ? -1 : 1);
      o.material.opacity = 0.8 * cur.opacity * (1 - Math.min(1, cur.focus));
    });
    brain.rotation.y = t * 0.12 + cur.orbit + pointer.x * 0.5;
    brain.rotation.x = cur.tilt + pointer.y * 0.25;
    brain.rotation.z = Math.sin(t * 0.3) * 0.03;
    dust.rotation.y = t * 0.02; dust.material.opacity = 0.45 * cur.opacity;
    bloom.strength = 0.85 + cur.focus * 0.55;

    canvas.style.opacity = cur.opacity < 0.01 ? '0' : '1';
    if (cur.opacity > 0.01) composer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return { state, renderer };
}
