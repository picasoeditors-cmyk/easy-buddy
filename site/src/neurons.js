// Growing neuron forest on a 2D canvas — crisp, high-contrast, never distorted.
//  • The tree is generated once in unit space, then fitted into a target rectangle
//    with a single uniform scale (no stretching), re-fitted whenever the canvas resizes.
//  • The canvas backing store is re-synced to its CSS size every frame, so a layout
//    change (pinning, scrollbar, window resize) can never smear it.
//  • `grow` (0..1) comes from scroll; signals race root→leaf with short trails.
const COLORS = ['#141418', '#FF5A1F', '#2B4BFF', '#3A3A40', '#141418', '#8A8A92'];

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let r = Math.imul(seed ^ (seed >>> 15), 1 | seed); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}

export function createNeurons(canvas, { onNode } = {}) {
  const ctx = canvas.getContext('2d');
  const R = rng(11);
  let segs = [], leaves = [], somas = [], memNodes = [], paths = [];
  let bounds = { x0: 0, y0: 0, x1: 1, y1: 1 };

  /* ── generate (unit space) ── */
  function branch(x, y, ang, len, depth, birth, color, trail) {
    const curl = (R() - 0.5) * 1.1, steps = 6;
    let px = x, py = y, a = ang;
    const here = [];
    for (let s = 0; s < steps; s++) {
      a += curl / steps;
      const nx = px + Math.cos(a) * (len / steps), ny = py + Math.sin(a) * (len / steps);
      const seg = { x0: px, y0: py, x1: nx, y1: ny, birth: birth + (s / steps) * 0.1, color, depth, w: Math.max(0.5, 2.6 - depth * 0.42) };
      segs.push(seg); here.push(seg);
      px = nx; py = ny;
    }
    const path = trail.concat(here);
    const end = birth + 0.1;
    if (depth < 6 && R() > depth * 0.07) {
      const kids = depth < 2 ? 2 : 1 + Math.floor(R() * 2.2);
      for (let k = 0; k < kids; k++) branch(px, py, a + (R() - 0.5) * 1.25, len * (0.64 + R() * 0.22), depth + 1, end, R() < 0.22 ? COLORS[Math.floor(R() * COLORS.length)] : color, path);
    } else {
      leaves.push({ x: px, y: py, birth: end, color, depth });
      paths.push(path);
    }
  }
  const roots = [
    { x: 0.3, y: 0.45, n: 28, len: 0.13 },
    { x: 0.66, y: 0.4, n: 24, len: 0.12 },
    { x: 0.55, y: 0.82, n: 12, len: 0.08 },
  ];
  roots.forEach((root, ri) => {
    somas.push({ x: root.x, y: root.y, color: COLORS[ri * 2] });
    for (let b = 0; b < root.n; b++) branch(root.x, root.y, (b / root.n) * Math.PI * 2 + R() * 0.3, root.len * (0.7 + R() * 0.6), 0, 0, COLORS[(b + ri * 2) % COLORS.length], []);
  });
  bounds = segs.reduce((b, s) => ({ x0: Math.min(b.x0, s.x0, s.x1), y0: Math.min(b.y0, s.y0, s.y1), x1: Math.max(b.x1, s.x0, s.x1), y1: Math.max(b.y1, s.y0, s.y1) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
  // memory nodes: deep leaves spread around the composition (one per angular sector)
  {
    const cx = (bounds.x0 + bounds.x1) / 2, cy = (bounds.y0 + bounds.y1) / 2;
    const deep = leaves.filter((l) => l.depth >= 4);
    for (let i = 0; i < 6; i++) {
      const a0 = -Math.PI + (i / 6) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / 6;
      const inSector = deep.filter((l) => { const a = Math.atan2(l.y - cy, l.x - cx); return a >= a0 && a < a1; });
      const pickFrom = inSector.length ? inSector : deep;
      // prefer leaves at mid distance so tags stay inside the frame
      pickFrom.sort((p, q) => Math.abs(Math.hypot(p.x - cx, p.y - cy) - 0.34) - Math.abs(Math.hypot(q.x - cx, q.y - cy) - 0.34));
      memNodes.push(pickFrom[0]);
    }
    memNodes.sort((a, b) => a.birth - b.birth);
  }

  /* ── fit into the target rect with a uniform scale ── */
  let W = 0, H = 0, dpr = 1, sc = 1, ox = 0, oy = 0;
  function fit() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const mobile = W < 900;
    const rect = mobile ? { x: W * 0.12, y: H * 0.47, w: W * 0.76, h: H * 0.42 } : { x: W * 0.42, y: H * 0.12, w: W * 0.54, h: H * 0.76 };
    const bw = bounds.x1 - bounds.x0, bh = bounds.y1 - bounds.y0;
    sc = Math.min(rect.w / bw, rect.h / bh);
    ox = rect.x + (rect.w - bw * sc) / 2 - bounds.x0 * sc;
    oy = rect.y + (rect.h - bh * sc) / 2 - bounds.y0 * sc;
  }
  const X = (u) => ox + u * sc, Y = (v) => oy + v * sc;
  const center = () => [X((bounds.x0 + bounds.x1) / 2), Y((bounds.y0 + bounds.y1) / 2)];
  function tagPos(i) {
    const n = memNodes[i];
    if (!n) return [0, 0, 1];
    const [cx, cy] = center(), x = X(n.x), y = Y(n.y);
    const a = Math.atan2(y - cy, x - cx);
    const d = Math.min(W, H) * 0.1;
    return [x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d, Math.cos(a) >= 0 ? 1 : -1];
  }

  let grow = 0;
  const shown = new Set();

  function draw(t) {
    if (canvas.clientWidth !== W || canvas.clientHeight !== H || !W) fit();
    if (!W || !H) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const g = grow * 1.08;
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'source-over';
    // dendrites, batched by colour × width band
    const bands = [[0, 0.9, 0.7], [0.9, 1.6, 1.15], [1.6, 9, 1.9]];
    for (const color of COLORS) {
      for (const [lo, hi, width] of bands) {
        ctx.beginPath();
        let any = false;
        for (const s of segs) {
          if (s.color !== color || s.birth > g || s.w <= lo || s.w > hi) continue;
          const k = Math.min(1, (g - s.birth) / 0.02);
          ctx.moveTo(X(s.x0), Y(s.y0));
          ctx.lineTo(X(s.x0 + (s.x1 - s.x0) * k), Y(s.y0 + (s.y1 - s.y0) * k));
          any = true;
        }
        if (any) { ctx.strokeStyle = color; ctx.globalAlpha = 0.82; ctx.lineWidth = width; ctx.stroke(); }
      }
    }
    // synaptic boutons
    for (const l of leaves) {
      if (l.birth > g) continue;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = l.color;
      ctx.beginPath(); ctx.arc(X(l.x), Y(l.y), 1.4 + l.depth * 0.22, 0, Math.PI * 2); ctx.fill();
    }
    // impulses with short trails along full root→leaf paths
    ctx.globalAlpha = 1;
    for (let i = 0; i < 46; i++) {
      const path = paths[(i * 131) % paths.length];
      if (!path || path[path.length - 1].birth > g) continue;
      const u = ((t * 0.35 + i * 0.173) % 1) * path.length;
      const idx = Math.floor(u), f = u - idx, s = path[Math.min(idx, path.length - 1)];
      const hx = X(s.x0 + (s.x1 - s.x0) * f), hy = Y(s.y0 + (s.y1 - s.y0) * f);
      const back = path[Math.max(0, idx - 3)];
      const grd = ctx.createLinearGradient(X(back.x0), Y(back.y0), hx, hy);
      grd.addColorStop(0, 'rgba(255,90,31,0)'); grd.addColorStop(1, 'rgba(255,90,31,1)');
      ctx.strokeStyle = grd; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(X(back.x0), Y(back.y0));
      for (let j = Math.max(0, idx - 3); j < idx; j++) ctx.lineTo(X(path[j].x1), Y(path[j].y1));
      ctx.lineTo(hx, hy); ctx.stroke();
      ctx.fillStyle = '#FF5A1F'; ctx.beginPath(); ctx.arc(hx, hy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // somas
    ctx.globalCompositeOperation = 'source-over';
    somas.forEach((s, i) => {
      if (g <= 0.01) return;
      const x = X(s.x), y = Y(s.y), r = 6 + 1.5 * Math.sin(t * 3 + i);
      ctx.globalAlpha = 1; ctx.fillStyle = '#141418'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2); ctx.stroke();
    });
    // memory nodes: HUD crosshair markers
    memNodes.forEach((n, i) => {
      if (!n) return;
      const on = n.birth <= g;
      if (on !== shown.has(i)) { on ? shown.add(i) : shown.delete(i); onNode?.(i, on); }
      if (!on) return;
      const x = X(n.x), y = Y(n.y), r = 11 + 2 * Math.sin(t * 4 + i);
      const [tx, ty] = tagPos(i);
      ctx.globalAlpha = 0.7; ctx.strokeStyle = '#141418'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1; ctx.strokeStyle = '#141418'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - r - 6, y); ctx.lineTo(x - r + 3, y); ctx.moveTo(x + r - 3, y); ctx.lineTo(x + r + 6, y);
      ctx.moveTo(x, y - r - 6); ctx.lineTo(x, y - r + 3); ctx.moveTo(x, y + r - 3); ctx.lineTo(x, y + r + 6); ctx.stroke();
      ctx.fillStyle = '#FF5A1F'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  return {
    set grow(v) { grow = v; },
    get grow() { return grow; },
    draw,
    nodePos: (i) => (memNodes[i] ? [X(memNodes[i].x), Y(memNodes[i].y)] : [0, 0]),
    tagPos,
    get size() { return [W, H]; },
  };
}
