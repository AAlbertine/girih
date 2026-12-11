// Geometry and drawing for the rosette lessons.
// A rosette has n rays. Ray k points along angle t_k = start + 2πk/n.
// Each ray has two sides (s = +1 to its anticlockwise side, s = -1 to its clockwise side),
// each passing through the point at radius R and distance w from the ray's axis, tilted by phi
// (phi > 0: sides close in toward the centre). Caps leave the outer point a_k at half-angle capHalf
// from the inward radius (capHalf = π/2 - π/n makes the caps collinear, lying on the sides of the n-gon).
(function (global) {
  const TAU = Math.PI * 2;
  const rot = (p, t) => [p[0] * Math.cos(t) - p[1] * Math.sin(t), p[0] * Math.sin(t) + p[1] * Math.cos(t)];
  function inter(p, u, q, v) {
    const den = u[0] * v[1] - u[1] * v[0];
    if (Math.abs(den) < 1e-12) return null;
    const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / den;
    return [p[0] + t * u[0], p[1] + t * u[1]];
  }
  const dist = (p) => Math.hypot(p[0], p[1]);

  function build(o) {
    const n = o.n, R = o.R ?? 1, w = o.w, phi = o.phi ?? 0, start = o.start ?? Math.PI / 2;
    const capHalf = o.capHalf ?? (Math.PI / 2 - Math.PI / n);
    const ang = (k) => start + (TAU * k) / n;
    const md = (k) => ((k % n) + n) % n;
    const side = (k, s) => {
      const t = ang(k);
      return { p: rot([R, s * w], t), u: rot([-Math.cos(phi), -s * Math.sin(phi)], t) };
    };
    const cap = (k, s) => {
      const t = ang(k), dir = Math.PI - s * capHalf;
      return { p: rot([R, 0], t), u: rot([Math.cos(dir), Math.sin(dir)], t) };
    };
    const X = (A, B) => inter(A.p, A.u, B.p, B.u);
    const a = [], b = { 1: [], '-1': [] }, c = [], d = [], dent = [];
    for (let k = 0; k < n; k++) {
      a[k] = rot([R, 0], ang(k));
      b[1][k] = X(cap(k, 1), side(k, 1));
      b[-1][k] = X(cap(k, -1), side(k, -1));
      c[k] = X(side(k, 1), side(md(k + 1), -1));            // between rays k and k+1
      d[k] = X(side(md(k - 1), 1), side(md(k + 1), -1));    // on ray k
      dent[k] = X(side(md(k - 1), 1), side(md(k + 2), -1)); // between rays k and k+1, nearer the centre
    }
    // check that the points come in the right order along each side: b, c, d, dent going inward
    let ok = [a, c, d, dent].every((L) => L.every(Boolean)) && b[1].every(Boolean);
    if (ok) {
      const S = side(0, 1), along = (P) => (P[0] - S.p[0]) * S.u[0] + (P[1] - S.p[1]) * S.u[1];
      const seq = [b[1][0], c[0], d[1], dent[1]].map(along);
      ok = seq[0] < seq[1] - 1e-9 && seq[1] < seq[2] - 1e-9 && seq[2] < seq[3] - 1e-9 && dist(dent[0]) > 1e-6
        && dist(b[1][0]) > dist(c[0]);
    }
    const lines = [];
    if (ok) for (let k = 0; k < n; k++) {
      lines.push([a[k], b[1][k], c[k], d[md(k + 1)], dent[md(k + 1)]]);
      lines.push([a[k], b[-1][k], c[md(k - 1)], d[md(k - 1)], dent[md(k - 2)]]);
    }
    const petals = [], kites = [], star = [];
    if (ok) for (let k = 0; k < n; k++) {
      petals.push([a[k], b[1][k], c[k], d[k], c[md(k - 1)], b[-1][k]]);
      kites.push([c[k], d[md(k + 1)], dent[k], d[k]]);
      star.push(d[k], dent[k]);
    }
    return { n, R, w, phi, capHalf, ang, a, b, c, d, dent, ok, lines, petals, kites, star, side, cap };
  }

  // interior angle (degrees) at each vertex of a polygon
  function angles(poly) {
    let area = 0;
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const sgn = Math.sign(area) || 1;
    return poly.map((p, i) => {
      const A = poly[(i - 1 + poly.length) % poly.length], B = poly[(i + 1) % poly.length];
      const u = [A[0] - p[0], A[1] - p[1]], v = [B[0] - p[0], B[1] - p[1]];
      let t = Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]);
      let deg = (t * 180) / Math.PI;
      deg = sgn > 0 ? -deg : deg; if (deg < 0) deg += 360;
      return deg;
    });
  }

  // ---------- SVG drawing ----------
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const P = (p) => `${p[0].toFixed(4)},${(-p[1]).toFixed(4)}`;
  const poly = (pts) => pts.map(P).join(' ');

  // opts: show {cells, radii, circles, labels, frame, rays:[k...]} plus label set for one ray
  function draw(svg, r, opt = {}) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const pad = opt.pad ?? 0.18, R = r.R;
    svg.setAttribute('viewBox', opt.viewBox || `${-R - pad} ${-R - pad} ${2 * (R + pad)} ${2 * (R + pad)}`);
    const g = el('g', { class: 'ros' }, svg);
    if (!r.ok) {
      el('circle', { cx: 0, cy: 0, r: R, class: 'circ' }, g);
      const t = el('text', { x: 0, y: 0, class: 'warn', 'text-anchor': 'middle' }, g); t.textContent = 'These settings don’t make a proper rosette';
      return;
    }
    if (opt.cells !== false) {
      r.petals.forEach((p) => el('polygon', { points: poly(p), class: 'petal' }, g));
      r.kites.forEach((p) => el('polygon', { points: poly(p), class: 'kite' }, g));
      el('polygon', { points: poly(r.star), class: 'star' }, g);
    }
    if (opt.radii) for (let k = 0; k < 2 * r.n; k++) {
      const t = r.ang(0) + (Math.PI * k) / r.n, e = rot([R + 0.08, 0], t);
      el('line', { x1: 0, y1: 0, x2: e[0], y2: -e[1], class: k % 2 ? 'rad2' : 'rad1' }, g);
    }
    if (opt.circles) {
      const rs = [dist(r.a[0]), dist(r.b[1][0]), dist(r.c[0]), dist(r.d[0]), dist(r.dent[0])];
      rs.forEach((x) => el('circle', { cx: 0, cy: 0, r: x, class: 'circ' }, g));
    }
    if (opt.polygon) el('polygon', { points: poly(r.a), class: 'ngon' }, g);
    r.lines.forEach((L) => el('polyline', { points: poly(L), class: 'pl' }, g));
    if (opt.labels) {
      const k = opt.labelRay ?? 0, n = r.n, md = (x) => ((x % n) + n) % n;
      const pts = [
        ['a', r.a[k], 1], ['b', r.b[1][k], 1], ['b', r.b[-1][k], 1], ['c', r.c[k], 1], ['c', r.c[md(k - 1)], 1],
        ['d', r.d[k], 1], ['d', r.d[md(k + 1)], 1], ['d', r.d[md(k - 1)], 1], ['e', [0, 0], 0],
      ];
      if (opt.labelDents) pts.push(['·', r.dent[k], 1]);
      const fs = opt.fs ?? 0.085;
      for (const [name, p, out] of pts) {
        el('circle', { cx: p[0], cy: -p[1], r: fs * 0.28, class: 'dot' }, g);
        const L = dist(p) || 1, off = out ? fs * 0.95 : 0;
        let q = out ? [p[0] + (p[0] / L) * off, p[1] + (p[1] / L) * off] : [p[0] + fs * 0.6, p[1] - fs * 0.9];
        if (name === 'b' || name === 'c') { // push sideways, away from the ray
          const t = r.ang(k), side = (p[0] * Math.cos(t + Math.PI / 2) + p[1] * Math.sin(t + Math.PI / 2)) > 0 ? 1 : -1;
          const nx = Math.cos(t + Math.PI / 2) * side, ny = Math.sin(t + Math.PI / 2) * side;
          q = [p[0] + nx * fs * 0.85, p[1] + ny * fs * 0.85];
        }
        const t = el('text', { x: q[0], y: -q[1] + fs * 0.35, class: 'lab', 'font-size': fs, 'text-anchor': 'middle' }, g);
        t.textContent = name;
      }
    }
  }

  global.Rosette = { build, angles, draw, el, rot, inter, dist };
})(window);
