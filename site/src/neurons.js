// Growing neuron forest on a 2D canvas. `grow` (0..1) comes from scroll; signals
// travel root→leaf continuously once a branch exists. Segments are batched by colour
// into a single path each, so thousands of branches stay at 60fps.
const COLORS = ['#3B82F6', '#22D3A6', '#F472B6', '#EF4444', '#FACC15', '#A78BFA'];

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let r = Math.imul(seed ^ (seed >>> 15), 1 | seed); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}

export function createNeurons(canvas, { onNode } = {}) {
  const ctx = canvas.getContext('2d');
  const R = rng(11);
  let W = 0, H = 0, dpr = 1;
  let segs = [], leaves = [], memNodes = [];

  function build() {
    segs = []; leaves = []; memNodes = [];
    // roots: two big somas + one smaller, like the reference composition
    const roots = [
      { x: 0.33, y: 0.46, n: 30, len: 0.12, spread: Math.PI * 2 },
      { x: 0.62, y: 0.38, n: 26, len: 0.11, spread: Math.PI * 2 },
      { x: 0.72, y: 0.8, n: 14, len: 0.07, spread: Math.PI * 2 },
    ];
    roots.forEach((root, ri) => {
      for (let b = 0; b < root.n; b++) {
        const a = (b / root.n) * root.spread + R() * 0.3;
        const color = COLORS[(b + ri * 2) % COLORS.length];
        branch(root.x, root.y, a, root.len * (0.7 + R() * 0.6), 0, 0, color, ri);
      }
    });
    // memory nodes = a handful of far leaves
    const far = leaves.filter((l) => l.depth >= 5).sort((a, b) => a.birth - b.birth);
    for (let i = 0; i < 6; i++) memNodes.push(far[Math.floor((i + 0.5) * far.length / 6)]);
  }
  function branch(x, y, ang, len, depth, birth, color, root) {
    const curl = (R() - 0.5) * 0.9;
    const steps = 5;
    let px = x, py = y, a = ang;
    for (let s = 0; s < steps; s++) {
      a += curl / steps;
      const nx = px + Math.cos(a) * (len / steps), ny = py + Math.sin(a) * (len / steps) * 0.9;
      const b = birth + (s / steps) * 0.12;
      segs.push({ x0: px, y0: py, x1: nx, y1: ny, birth: b, color, depth, w: Math.max(0.6, 2.4 - depth * 0.38) });
      px = nx; py = ny;
    }
    const end = birth + 0.12;
    if (depth < 6 && R() > depth * 0.06) {
      const kids = depth < 2 ? 2 : 1 + Math.floor(R() * 2.2);
      for (let k = 0; k < kids; k++) branch(px, py, a + (R() - 0.5) * 1.3, len * (0.62 + R() * 0.25), depth + 1, end, R() < 0.25 ? COLORS[Math.floor(R() * COLORS.length)] : color, root);
    } else {
      leaves.push({ x: px, y: py, birth: end, color, depth, root });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
  }
  window.addEventListener('resize', resize);
  resize(); build();

  let grow = 0, shown = new Set();
  // composition sits in the right ~two thirds, leaving the copy column clear
  const S = () => (W < 900 ? W * 1.1 : Math.min(W * 0.66, H * 1.3));
  const X = (u) => (W < 900 ? W / 2 : W * 0.63) - S() / 2 + u * S();
  const Y = (v) => (H - S() * 0.62) / 2 + v * S() * 0.62;

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const g = grow * 1.05;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const color of COLORS) {
      for (const width of [0.6, 1.2, 2]) {
        ctx.beginPath();
        let any = false;
        for (const s of segs) {
          if (s.color !== color || s.birth > g) continue;
          if ((width === 0.6 && s.w > 0.9) || (width === 1.2 && (s.w <= 0.9 || s.w > 1.6)) || (width === 2 && s.w <= 1.6)) continue;
          const k = Math.min(1, (g - s.birth) / 0.024);
          ctx.moveTo(X(s.x0), Y(s.y0));
          ctx.lineTo(X(s.x0 + (s.x1 - s.x0) * k), Y(s.y0 + (s.y1 - s.y0) * k));
          any = true;
        }
        if (any) { ctx.strokeStyle = color; ctx.globalAlpha = 0.55; ctx.lineWidth = width; ctx.stroke(); }
      }
    }
    // synaptic boutons on leaves
    for (const l of leaves) {
      if (l.birth > g) continue;
      const pulse = 0.6 + 0.4 * Math.sin(t * 3 + l.x * 40);
      ctx.globalAlpha = 0.9 * pulse;
      ctx.fillStyle = l.color;
      ctx.beginPath(); ctx.arc(X(l.x), Y(l.y), 1.6 + l.depth * 0.25, 0, Math.PI * 2); ctx.fill();
    }
    // travelling signals
    ctx.globalAlpha = 1;
    for (let i = 0; i < 70; i++) {
      const s = segs[(i * 977 + Math.floor(t * 9) * 13) % segs.length];
      if (!s || s.birth > g) continue;
      const k = (t * 2.2 + i * 0.37) % 1;
      const x = X(s.x0 + (s.x1 - s.x0) * k), y = Y(s.y0 + (s.y1 - s.y0) * k);
      const gr = ctx.createRadialGradient(x, y, 0, x, y, 9);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    }
    // soma glow
    ctx.globalCompositeOperation = 'source-over';
    memNodes.forEach((n, i) => {
      if (!n) return;
      const on = n.birth <= g;
      if (on && !shown.has(i)) { shown.add(i); onNode?.(i, X(n.x), Y(n.y)); }
      if (!on && shown.has(i)) { shown.delete(i); onNode?.(i, X(n.x), Y(n.y), false); }
      if (on) {
        ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(X(n.x), Y(n.y), 8 + 2 * Math.sin(t * 4 + i), 0, Math.PI * 2); ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;
  }

  function nodePos(i) { const n = memNodes[i]; return n ? [X(n.x), Y(n.y)] : [0, 0]; }

  return {
    set grow(v) { grow = v; },
    get grow() { return grow; },
    draw, nodePos,
  };
}
