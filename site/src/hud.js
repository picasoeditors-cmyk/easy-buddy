// Procedural sci-fi HUD instruments (SVG). Each ring is its own <g> so CSS can
// spin rings independently: .spin-1 … .spin-6 (alternating directions/speeds).

const polar = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)];
};
const arcPath = (r, a0, a1) => {
  const [x0, y0] = polar(r, a0), [x1, y1] = polar(r, a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};
const seg = (r0, r1, a0, a1) => {
  const [a, b] = polar(r1, a0), [c, d] = polar(r1, a1), [e, f] = polar(r0, a1), [g, h] = polar(r0, a0);
  const L = a1 - a0 > 180 ? 1 : 0;
  return `M${a} ${b} A${r1} ${r1} 0 ${L} 1 ${c} ${d} L${e} ${f} A${r0} ${r0} 0 ${L} 0 ${g} ${h}Z`;
};

function rng(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

export function ticks(r, n, len, { w = 1.2, every = 0, longLen = 0, from = 0, to = 360, cls = '' } = {}) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / n;
    const L = every && i % every === 0 ? longLen || len * 2 : len;
    const [x0, y0] = polar(r, a), [x1, y1] = polar(r - L, a);
    s += `<line x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}" stroke-width="${w}"/>`;
  }
  return `<g class="tk ${cls}">${s}</g>`;
}

export function arcs(r, pieces, { w = 2, cls = '' } = {}) {
  return `<g class="arc ${cls}">${pieces.map(([a0, a1]) => `<path d="${arcPath(r, a0, a1)}" stroke-width="${w}" fill="none"/>`).join('')}</g>`;
}

export function segments(r0, r1, n, gap, { cls = '', filled = [] } = {}) {
  const step = 360 / n;
  let s = '';
  for (let i = 0; i < n; i++) s += `<path class="${filled.includes(i) ? 'on' : ''}" d="${seg(r0, r1, i * step + gap / 2, (i + 1) * step - gap / 2)}"/>`;
  return `<g class="sg ${cls}">${s}</g>`;
}

export function label(r, deg, text, cls = '') {
  const [x, y] = polar(r, deg);
  return `<text class="lb ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${deg} ${x.toFixed(1)} ${y.toFixed(1)})">${text}</text>`;
}

export function barcode(x, y, h, n, seed = 3) {
  const r = rng(seed);
  let s = '', cx = x;
  for (let i = 0; i < n; i++) { const w = 1 + Math.floor(r() * 4); s += `<rect x="${cx}" y="${y}" width="${w}" height="${h}"/>`; cx += w + 1 + Math.floor(r() * 3); }
  return `<g class="bc">${s}</g>`;
}

// A big layered instrument. theme: 'dark' (white strokes on black) or 'light' (black on white)
export function instrument({ size = 1000, accent = '#FF6B4A', seed = 7, labels = [], theme = 'dark', core = '' } = {}) {
  const r = rng(seed);
  const rand = (a, b) => a + (b - a) * r();
  const ringBits = [];
  // 1 — outer broken frame with chunky accent blocks
  ringBits.push(`<g class="ring spin-1">${arcs(470, [[8, 80], [96, 150], [170, 245], [262, 335]], { w: 3 })}${segments(452, 470, 72, 2.2, { cls: 'acc-seg', filled: [3, 4, 5, 22, 23, 40, 41, 42, 60] })}</g>`);
  // 2 — fine tick ring with long ticks every 10
  ringBits.push(`<g class="ring spin-2">${ticks(430, 180, 8, { w: 1, every: 10, longLen: 22 })}${label(398, 12, 'LIMBIC · 01')}${label(398, 132, 'VALENCE')}${label(398, 252, 'MEMORY')}</g>`);
  // 3 — dashed orbit + accent arc
  ringBits.push(`<g class="ring spin-3"><circle r="380" class="dash" fill="none"/>${arcs(362, [[rand(0, 40), rand(90, 140)]], { w: 10, cls: 'accent' })}${arcs(362, [[200, 228], [236, 250]], { w: 10 })}</g>`);
  // 4 — segmented data ring
  ringBits.push(`<g class="ring spin-4">${segments(300, 330, 48, 1.6, { filled: Array.from({ length: 12 }, () => Math.floor(r() * 48)) })}</g>`);
  // 5 — inner crosshair & ticks
  ringBits.push(`<g class="ring spin-5">${ticks(260, 120, 6, { w: 0.8, every: 30, longLen: 30 })}<line x1="-280" y1="0" x2="-200" y2="0"/><line x1="200" y1="0" x2="280" y2="0"/><line x1="0" y1="-280" x2="0" y2="-200"/><line x1="0" y1="200" x2="0" y2="280"/></g>`);
  // 6 — tiny satellites
  let sats = '';
  for (let i = 0; i < 9; i++) { const [x, y] = polar(500, rand(0, 360)); sats += `<circle cx="${x}" cy="${y}" r="${rand(2, 5)}"/>`; }
  ringBits.push(`<g class="ring spin-6 sats">${sats}</g>`);
  const lbl = labels.map(([deg, t]) => label(486, deg, t, 'outer')).join('');
  return `<svg class="instrument ${theme}" viewBox="-${size / 2} -${size / 2} ${size} ${size}" style="--acc:${accent}" aria-hidden="true">
    ${ringBits.join('')}
    <g class="ring spin-2">${lbl}</g>
    ${core}
  </svg>`;
}

// Gauge used for trust etc. Returns svg; animate via --p (0..1) on the progress arc's dash
export function gauge({ r = 200, accent = '#30D158', theme = 'light' } = {}) {
  const c = 2 * Math.PI * r;
  return `<svg class="gauge ${theme}" viewBox="-260 -260 520 520" style="--acc:${accent};--c:${c}" aria-hidden="true">
    <g class="ring spin-3">${ticks(250, 90, 7, { w: 1, every: 15, longLen: 16 })}</g>
    <circle r="${r}" class="track" fill="none"/>
    <circle r="${r}" class="prog" fill="none" stroke-dasharray="${c}" stroke-dashoffset="${c}" transform="rotate(-90)"/>
    <g class="ring spin-5">${arcs(r - 34, [[0, 50], [70, 95], [180, 260]], { w: 3 })}</g>
  </svg>`;
}

// Minimal instrument: hairlines, sparse ticks, one accent arc, a slow scanner.
// Restraint over density — every element earns its place.
export function minimalDial({ size = 1000, accent = '#FF3D2E', theme = 'dark', labels = [], arc = [300, 350] } = {}) {
  const notch = [0, 90, 180, 270].map((a) => { const [x0, y0] = polar(486, a), [x1, y1] = polar(470, a); return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke-width="2"/>`; }).join('');
  const caps = arc.map((a) => { const [x, y] = polar(420, a); return `<circle cx="${x}" cy="${y}" r="5" class="cap"/>`; }).join('');
  const lbl = labels.map(([deg, t]) => label(445, deg, t, 'outer')).join('');
  return `<svg class="instrument minimal ${theme}" viewBox="-${size / 2} -${size / 2} ${size} ${size}" style="--acc:${accent}" aria-hidden="true">
    <g class="ring spin-6"><circle r="480" class="hair" fill="none"/>${notch}</g>
    <g class="ring spin-2">${ticks(456, 120, 7, { w: 1, from: 20, to: 140, every: 10, longLen: 14 })}${ticks(456, 90, 7, { w: 1, from: 200, to: 290, every: 10, longLen: 14 })}${lbl}</g>
    <g class="ring spin-3"><path d="${arcPath(420, arc[0], arc[1])}" class="acc-arc" fill="none"/>${caps}</g>
    <g class="ring spin-5"><path d="${arcPath(390, 0, 26)}" class="scan" fill="none"/><circle r="390" class="hair faint" fill="none"/></g>
  </svg>`;
}
