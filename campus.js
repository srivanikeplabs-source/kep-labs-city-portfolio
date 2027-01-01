/* The evening campus: master plan, glass buildings, lake, trees, roads and the city beyond. city.js drives it. */
window.Campus = (gl, scene, low) => {
  const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), U = { time: { value: 0 } };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const col = h => new THREE.Color(h), FOG = "#2a4870";
  scene.fog = new THREE.FogExp2(FOG, .0023);

  /* ---------- sky, used for the background and for reflections in the glass ---------- */
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 p;void main(){vec3 d=normalize(p);float h=d.y;vec3 k=mix(vec3(.040,.085,.175),vec3(.016,.040,.095),smoothstep(0.,.25,h));k=mix(k,vec3(.006,.014,.038),smoothstep(.2,.8,h));
      k+=vec3(.30,.16,.07)*exp(-abs(h)*16.)*(.3+.5*pow(max(0.,dot(normalize(d.xz+1e-4),vec2(-.7,-.7))),3.));gl_FragColor=vec4(k,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), skyMat); scene.add(sky);
  { const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), skyMat)); const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(es, .02).texture; }
  scene.add(new THREE.HemisphereLight("#8fa9d8", "#5a4636", .8)); const dusk = new THREE.DirectionalLight("#b9cdf2", .75); dusk.position.set(-90, 90, 60); scene.add(dusk);

  /* ---------- plan shapes: lists of [x, z] ---------- */
  const spin = (pts, a, cx = 0, cz = 0) => pts.map(([x, z]) => [cx + x * Math.cos(a) - z * Math.sin(a), cz + x * Math.sin(a) + z * Math.cos(a)]);
  const rect = (cx, cz, w, d, a = 0) => spin([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], a, cx, cz);
  const ring = (cx, cz, n, f) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, r = f(a); return [cx + Math.cos(a) * r[0], cz + Math.sin(a) * r[1]]; });
  const area = p => p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0) / 2, ccw = p => area(p) < 0 ? [...p].reverse() : p;
  const offset = (p, d) => p.map((q, i) => { const n = p.length, a = p[(i + n - 1) % n], b = p[(i + 1) % n], e = (s, t) => { const x = t[0] - s[0], z = t[1] - s[1], l = Math.hypot(x, z) || 1; return [z / l, -x / l]; }, [x1, z1] = e(a, q), [x2, z2] = e(q, b), k = d / Math.max(.35, 1 + x1 * x2 + z1 * z2); return [q[0] + (x1 + x2) * k, q[1] + (z1 + z2) * k]; });
  const strip = (pts, w) => { const s = d => pts.map((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], e = (s, t) => { const x = t[0] - s[0], z = t[1] - s[1], l = Math.hypot(x, z); return l ? [z / l, -x / l] : null; }, m = e(a, q) || e(q, b), n = e(q, b) || m, k = d / (1 + m[0] * n[0] + m[1] * n[1]); return [q[0] + (m[0] + n[0]) * k, q[1] + (m[1] + n[1]) * k]; }); return ccw([...s(w / 2), ...s(-w / 2).reverse()]); };

  /* ---------- two merged meshes: glass walls with rooms behind them, and everything solid ---------- */
  const W = { p: [], n: [], t: [], w: [], s: [], c: [] }, P = { p: [], n: [], c: [], e: [] };
  const quad = (a, b, y0, y1, f) => { for (const [q, y] of [[a, y0], [a, y1], [b, y1], [a, y0], [b, y1], [b, y0]]) f(q, y); };
  function tri(a, b, c, k, e = 0) { const n = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(V(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize(); for (const v of [a, b, c]) { P.p.push(...v); P.n.push(n.x, n.y, n.z); P.c.push(k.r, k.g, k.b); P.e.push(e); } }
  const cap = (poly, y, k, e, up = true) => THREE.ShapeUtils.triangulateShape(poly.map(q => new THREE.Vector2(...q)), []).forEach(t => { let [a, b, c] = t.map(i => poly[i]); const s = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (s > 0 === up) [b, c] = [c, b]; tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], k, e); });
  function prism(poly, y0, y1, c, e = 0, o = {}) { poly = ccw(poly); const k = col(c); poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; tri([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], k, e); tri([a[0], y0, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], k, e); }); if (!o.open) cap(poly, y1, col(o.top || c), o.topE ?? e); if (o.under) cap(poly, y0, col("#ffdca8"), o.under, false); }
  function facade(poly, y0, floors, fh, o = {}) {
    poly = ccw(poly); let u = 0; const k = col(o.tint || "#14283c"), sd = rnd() * 90, bay = o.bay || 1.5;
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z), n = Math.max(1, Math.round(l / bay)), bw = l / n;
      quad(a, b, y0, y0 + floors * fh, (q, y) => { W.p.push(q[0], y, q[1]); W.n.push(z / l, 0, -x / l); W.t.push(x / l, 0, z / l); W.w.push(q === a ? 0 : l, y - y0, fh, o.lit ?? .8); W.s.push(sd + i * 3.7, bw, o.warm ?? .6, o.fins || 0); W.c.push(k.r, k.g, k.b); }); u += l; });
  }
  const WHITE = "#cfd8e4", plan = [], greens = [];
  /* a glass block with white floor edges, a raised rim and a planted roof */
  function block(poly, floors, o = {}) {
    poly = ccw(poly); const fh = o.fh || 2, y0 = o.y || .5, top = y0 + floors * fh, out = o.edge ?? .34, trim = o.trim || WHITE;
    if (!o.y) { plan.push(poly); prism(offset(poly, 1.6), 0, .5, "#b9b3a8", .05); }
    facade(poly, y0, floors, fh, o);
    for (let i = 1; i < floors; i++) prism(offset(poly, out), y0 + i * fh - .1, y0 + i * fh + .07, trim, .03, { under: o.dark ? 0 : .3 });
    const big = offset(poly, out + .5); prism(big, top - .1, top + .34, trim, o.dark ? 0 : .07, { under: o.dark ? 0 : .6 });
    if (o.roof !== false) { const inn = offset(poly, -(o.rim || .95)); prism(inn, top + .34, top + .5, o.roof || "#5d7a38", o.roof ? .02 : .09); if (!o.roof) greens.push([inn, top + .5]); }
    return top + .6;
  }
  const boxAt = (x, z, w, d, y0, y1, c, e, a = 0, o) => prism(rect(x, z, w, d, a), y0, y1, c, e, o);
  function solid(geo, c, e, x, y, z, ry = 0) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.rotateY(ry); g.translate(x, y, z); const k = col(c), p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i++) { P.p.push(p[i]); P.n.push(n[i]); } for (let i = 0; i < p.length / 3; i++) { P.c.push(k.r, k.g, k.b); P.e.push(e); } }

  const SPOT = {}; /* id: position, sign and height of each stop */
  const H = (x, z) => [x, z];

  /* KEP HQ: the white tower at the centre */
  { const f = s => ring(0, -12, 28, a => { const c = Math.cos(a), q = Math.sin(a), r = 11.5 * s / (c ** 4 + q ** 4) ** .25; return [r, r]; });
    block(f(1.45), 2, { fh: 2.4, lit: 1, warm: .85 }); block(f(.98), 9, { y: 5.9, fh: 2.2, lit: .94, warm: .55, fins: 1, edge: .22 }); facade(f(.62), 26.2, 1, 2.4, { lit: 1, warm: .8 }); prism(f(.68), 28.6, 29, WHITE, .1, { under: .6 }); SPOT.hq = { x: 0, z: -12, top: 33, sign: [0, 28.6, -3.4, 12, 4.6], perch: 30 }; }
  /* KLS Engineering Park: long paired laboratories, eight floors */
  { const a = -.36, at = (cx, cz, l, g, n, m, o) => { const u = Math.cos(a), w = Math.sin(a); block(spin([[-l / 2, -g - 9], [l / 2, -g - 5.5], [l / 2, -g + 3.5], [-l / 2, -g]], a, cx, cz), m, { lit: .78, warm: .35, ...o }); const t = block(spin([[-l / 2, g], [l / 2, g - 3.5], [l / 2, g + 5.5], [-l / 2, g + 9]], a, cx, cz), n, { lit: .85, warm: .35, ...o }); facade(spin([[-l * .1, -g + 1], [l * .2, -g + 2], [l * .2, g - 1.5], [-l * .1, g - 1]], a, cx, cz), .5, Math.min(n, m) - 2, 2, { lit: 1, warm: .8 }); prism(spin([[-l * .1, -g + 1], [l * .2, -g + 2], [l * .2, g - 1.5], [-l * .1, g - 1]], a, cx, cz), .5 + 2 * (Math.min(n, m) - 2), .8 + 2 * (Math.min(n, m) - 2), "#9fc4e8", .25); return t; };
    at(-62, -72, 46, 5, 8, 7); at(-100, -40, 34, 4, 5, 4); SPOT.kls = { x: -60, z: -64, top: 19, sign: [-60, 17.8, -52.5, 17, 3.7, .36], perch: 18 }; }
  /* Quantum Technology: four buildings */
  { const q = (s, n = 8) => ring(47, -76, n, () => [13.5 * s, 13.5 * s]).map(([x, z]) => spin([[x - 47, z + 76]], Math.PI / 8, 47, -76)[0]); block(q(1), 7, { lit: .9, warm: .45 }); facade(q(.55), 15.2, 1, 2.6, { lit: 1, warm: .2 }); SPOT.qbitro = { x: 47, z: -76, top: 23, sign: [47, 17.6, -62.8, 15, 3.3], perch: 24 };
    block(strip([[72, -92], [90, -92], [98, -80], [88, -69]], 9), 5, { lit: .85, warm: .6 }); SPOT.quanta = { x: 84, z: -80, top: 15, sign: [88, 13.2, -63.9, 15, 3, -.2], perch: 14 };
    block(ring(50, -46, 6, () => [8.6, 8.6]), 5, { lit: .5, warm: .15, fins: 1, tint: "#0d1b33" }); SPOT.security = { x: 50, z: -46, top: 15, sign: [50, 12.6, -37.6, 13, 2.5], perch: 14 };
    block(strip([[74, -50], [96, -46], [99, -54]], 9), 4, { lit: .8, warm: .3 }); SPOT.hardware = { x: 84, z: -48, top: 17, sign: [82, 10.4, -42.6, 14, 2.5, -.18], perch: 17.5 }; }
  /* Quantum Robotics: folded wings around a test court */
  { block(strip([[44, 7], [50, -13], [66, -17], [78, -6], [77, 8]], 9), 5, { lit: .88, warm: .55 }); SPOT.robotics = { x: 62, z: -3, top: 15, sign: [60, 12.8, -10, 16, 3.2], perch: 13 }; }
  /* Spandrya: a round-cornered science museum under a lens roof */
  { const f = s => ring(-62, -6, 40, a => { const r = s * (16 + 2.4 * Math.cos(3 * a + .9)); return [r, r]; }); plan.push(f(1)); prism(f(1.16), 0, .5, "#b9b3a8", .05); facade(f(1), .5, 3, 2.3, { lit: 1, warm: .7, bay: 1.9 }); for (const y of [2.7, 5]) prism(f(1.05), y, y + .28, WHITE, .1, { under: .4 }); prism(f(1.1), 7.3, 8, WHITE, .28, { under: .8 }); SPOT.spandrya = { x: -62, z: -6, top: 17, sign: [-62, 9.2, 14.6, 13, 3], perch: 16, lens: f }; }
  /* KEP TechBench: long-span test halls with a folded roof */
  { const x0 = -74, n = 6; for (let i = 0; i < n; i++) { const a = x0 + i * 6.6, b = a + 6.6, zs = [29, 47], k = col("#c9d3df"), e = .1; facade([[a, zs[0]], [b, zs[0]], [b, zs[1]], [a, zs[1]]].map(q => q), .5, 2, 3.1, { lit: .95, warm: .75, bay: 2.2 }); const y = 6.7, h = 3.4, P0 = [a - .1, y, zs[0] - 1.2], P1 = [b, y, zs[0] - 1.2], R0 = [a + 1.2, y + h, zs[0] - 1.2], Q0 = [a - .1, y, zs[1] + 1.4], Q1 = [b, y, zs[1] + 1.4], S0 = [a + 1.2, y + h, zs[1] + 1.4]; tri(R0, S0, Q1, k, e); tri(R0, Q1, P1, k, e); tri(P0, Q0, S0, col("#ffe0ac"), .9); tri(P0, S0, R0, col("#ffe0ac"), .9); tri(Q0, Q1, S0, k, .16); tri(P1, P0, R0, k, .1); }
    const pl = rect(x0 + 19.8, 38, 39.6, 18); plan.push(pl); prism(offset(pl, 1.6), 0, .5, "#b9b3a8", .05); block(rect(-26.6, 38, 9, 16), 4, { lit: .85, warm: .5 }); SPOT.techbench = { x: -54, z: 38, top: 13, sign: [-54, 6.6, 48.8, 17, 2.9], perch: 11 }; }
  /* lakeside row with curved timber roofs; two of them are the Digital Automation towers */
  [[-7, 40, .10], [16, 38, .05, "qringet"], [38, 37.4, 0], [60, 38, -.05, "getfilepilot"], [82, 40, -.12]].forEach(([x, z, a, id]) => {
    const n = id ? 6 : 5, w = 12.5, d = 13, top = block(rect(x, z, w, d, a), n, { lit: .8, warm: .7, roof: false, edge: .7 }) - .1, O = "#e08a35";
    for (let i = 0; i < 15; i++) { const q = i => { const u = i / 15; return [(u - .5) * (w + 2.4), top - .55 + 3.1 * Math.sin(Math.PI * (.12 + u * .62))]; }, [x1, y1] = q(i), [x2, y2] = q(i + .74), c = spin([[x1, -d / 2 - 1.4], [x2, -d / 2 - 1.4], [x2, d / 2 + 1.6], [x1, d / 2 + 1.6]], a, x, z), v = c.map(([p, r], j) => [p, j === 1 || j === 2 ? y2 : y1, r]), k = col(O), dn = v.map(([p, y, r]) => [p, y - .35, r]); tri(v[0], v[2], v[1], k, .34); tri(v[0], v[3], v[2], k, .34); tri(v[3], dn[3], dn[2], k, .5); tri(v[3], dn[2], v[2], k, .5); tri(dn[0], dn[1], dn[2], k, .5); tri(dn[0], dn[2], dn[3], k, .5); tri(v[1], v[2], dn[2], k, .2); tri(v[1], dn[2], dn[1], k, .2); }
    if (id) SPOT[id] = { x, z, top: 19, sign: [x - Math.sin(a) * 7.5, 12.6, z + 7.9, 12.4, 2.6, -a], perch: 17 };
  });
  /* KEP Campus: a teaching court across the water */
  { block(strip([[-70, 108], [-72, 86], [-38, 80], [-30, 96]], 10), 4, { lit: .85, warm: .75 }); block(ring(-51, 99, 24, () => [6, 6]), 2, { lit: 1, warm: .9, fh: 2.2 }); SPOT.campus = { x: -52, z: 92, top: 13, sign: [-54, 10.4, 89.6, 15, 2.8, .16], perch: 11 }; }
  /* Vision 2030: the oval pavilion at the end of the bridge */
  { const e = s => ring(40, 108, 44, a => [13.5 * s, 20 * s]); plan.push(e(1)); prism(e(1.18), 0, .5, "#c9c2b4", .07); facade(e(.96), .5, 2, 1.8, { lit: 1, warm: .4, bay: 1.8 }); prism(e(1.03), 3.9, 4.4, WHITE, .35, { under: .9 }); SPOT.vision = { x: 40, z: 108, top: 15, sign: [40, 5.2, 129, 13, 2.8], perch: 13, e }; }
  /* quiet neighbours, mostly dark, as in the evening view */
  for (const [x, z, w, d, n, a, l] of [[8, 126, 36, 14, 4, .06, .16], [88, 118, 17, 34, 6, -.34, .1], [112, 84, 16, 26, 7, -.3, .14], [113, -12, 18, 26, 6, .1, .22], [112, 30, 20, 12, 5, .1, .2], [-106, 104, 26, 22, 5, .4, .12], [-106, 64, 18, 22, 5, .3, .2], [-20, 112, 14, 12, 4, .1, .2], [-112, 2, 14, 24, 4, 0, .3], [0, -100, 30, 11, 4, 0, .4], [-28, -104, 15, 11, 5, .2, .3], [-112, -86, 16, 20, 5, .1, .25]]) block(rect(x, z, w, d, a), n, { lit: l, warm: .5, dark: 1, trim: "#2b3342", roof: "#20283a", tint: "#0a111c" });
  /* the glass egg in the northern garden */
  const EGG = [0, -66]; plan.push(ring(...EGG, 30, () => [12, 8.5]));
  /* wind-break screens and roof plant */
  for (const [x, z, y] of [[-60, -80, 15.2], [-74, -75, 15.2], [66, -15, 11.2], [84, -92, 11.2]]) boxAt(x, z, 4, 3, y, y + 1.4, "#aebacb", .05, .3);

  /* ---------- streets, lake and paths ---------- */
  const line = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), closed, "catmullrom", .35);
  const ROADS = [[line([[-124, -96], [-118, -112], [-100, -118], [0, -120], [100, -118], [118, -112], [126, -96], [128, 10], [126, 122], [116, 142], [90, 148], [0, 150], [-90, 147], [-118, 140], [-127, 118], [-128, 10]], true), 7.5], [line([[-127, -33], [-60, -32], [0, -33], [60, -32], [127, -33]]), 6.5], [line([[-127, 21], [-60, 20], [0, 20], [60, 20], [127, 21]]), 6.5], [line([[-28, -119], [-28, -60], [-28, 0], [-28, 21]]), 5.6], [line([[28, -119], [28, -60], [28, 0], [28, 21]]), 5.6]];
  const WALKS = [[line([[-82, 53], [-50, 53], [-15, 51.5], [16, 51], [55, 50.5], [100, 53]]), 5], [line([[-92, 72], [-70, 72], [-40, 69], [-18, 76], [-8, 96], [12, 110], [24, 112]]), 3.4], [line([[0, -33], [0, -54]]), 5], [line([[40, 96], [40, 138]]), 6], [line([[62, 104], [78, 96], [100, 96], [108, 60]]), 3], [line([[-10, 21], [-10, 51]]), 3], [line([[-62, 12], [-62, 20]]), 5], [line([[62, 2], [62, 20]]), 6], [line([[47, -62], [50, -56]]), 4], [line([[84, -43], [84, -33]]), 4], [line([[-60, -50], [-54, -33]]), 4]];
  const LAKE = [[-36, 62], [-22, 57], [0, 56], [22, 55.5], [44, 55], [70, 56], [92, 58], [104, 66], [98, 78], [80, 84], [64, 88], [54, 87], [44, 84], [34, 85], [22, 92], [8, 92], [0, 82], [-10, 74], [-26, 72], [-40, 69]], lakeP = line(LAKE, true).getPoints(160).slice(0, -1).map(p => [p.x, p.z]);
  const ISLE = ring(14, 73, 20, a => [6 + Math.cos(2 * a) * 1.2, 3.2]);

  const SIZE = 300, OX = 0, OZ = 18, N = low ? 2048 : 4096, K = N / SIZE, cx = x => (x - OX + SIZE / 2) * K, cz = z => (z - OZ + SIZE / 2) * K;
  const canvas = () => { const c = document.createElement("canvas"); c.width = c.height = N; return [c, c.getContext("2d")]; }, [mapC, g] = canvas(), [litC, e] = canvas();
  const trace = (c, pts, close = true) => { c.beginPath(); pts.forEach(([x, z], i) => c[i ? "lineTo" : "moveTo"](cx(x), cz(z))); close && c.closePath(); }, curve = (c, q, n = 200) => trace(c, q.getPoints(n).map(p => [p.x, p.z]), q.closed);
  g.fillStyle = "#1d3a20"; g.fillRect(0, 0, N, N); for (let i = 0; i < 2600; i++) { g.globalAlpha = .1 + rnd() * .14; g.fillStyle = pick(["#14301b", "#2c5229", "#234522", "#35602e"]); g.beginPath(); g.ellipse(rnd() * N, rnd() * N, (2 + rnd() * 9) * K, (1 + rnd() * 5) * K, rnd() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
  const grid = document.createElement("canvas"); grid.width = grid.height = Math.round(K * 2); { const q = grid.getContext("2d"), s = grid.width; q.fillStyle = "#8d8577"; q.fillRect(0, 0, s, s); q.fillStyle = "#978f80"; q.fillRect(0, 0, s / 2, s / 2); q.fillRect(s / 2, s / 2, s / 2, s / 2); q.strokeStyle = "#6e675b"; q.lineWidth = 1; q.strokeRect(0, 0, s, s); } const pave = g.createPattern(grid, "repeat");
  plan.forEach(p => { trace(g, offset(ccw(p), 5.5)); g.fillStyle = pave; g.fill(); }); { trace(g, rect(0, 4, 40, 26)); g.fill(); trace(g, rect(62, 2, 24, 22)); g.fill(); trace(g, offset(ccw(lakeP), 2.6)); g.fill(); g.strokeStyle = "#a2998a"; g.lineWidth = 1.2 * K; for (const r of [6, 10]) { g.beginPath(); g.arc(cx(0), cz(8), r * K, 0, 7); g.stroke(); } }
  g.lineCap = g.lineJoin = "round"; for (const [q, w] of WALKS) { curve(g, q); g.strokeStyle = pave; g.lineWidth = w * K; g.stroke(); }
  for (const [q, w] of ROADS) { curve(g, q); g.strokeStyle = "#8b8c8e"; g.lineWidth = (w + 2.6) * K; g.stroke(); } for (const [q, w] of ROADS) { curve(g, q); g.strokeStyle = "#24272e"; g.lineWidth = w * K; g.stroke(); } for (const [q] of ROADS) { curve(g, q); g.strokeStyle = "#c8ccd2"; g.lineWidth = .16 * K; g.setLineDash([1.6 * K, 2 * K]); g.stroke(); g.setLineDash([]); }
  /* soft contact shade under the buildings */
  plan.forEach(p => { for (let i = 5; i > 0; i--) { trace(g, offset(ccw(p), i * .7)); g.fillStyle = "rgba(8,12,22,.10)"; g.fill(); } });
  /* light falling on the ground */
  e.fillStyle = "#000"; e.fillRect(0, 0, N, N); e.globalCompositeOperation = "lighter"; const glow = (x, z, r, c, a) => { const q = e.createRadialGradient(cx(x), cz(z), 0, cx(x), cz(z), r * K); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(.45, `rgba(${c},${a * .36})`); q.addColorStop(1, `rgba(${c},0)`); e.fillStyle = q; e.fillRect(cx(x) - r * K, cz(z) - r * K, 2 * r * K, 2 * r * K); };
  const walk = (pts, step, f) => pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step)); for (let k = 0; k < n; k++) f(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); });
  plan.forEach((p, i) => { const dim = p.length === 4 && i >= plan.length - 13; walk(offset(ccw(p), 1.5), 2.4, (x, z) => glow(x, z, 6.5, "255,190,120", dim ? .035 : .13)); });
  const lamps = []; const lampRow = (q, off, step) => { const L = q.getLength(), n = Math.floor(L / step); for (let i = 0; i < n; i++) { const u = (i + .5) / n, p = q.getPointAt(u), t = q.getTangentAt(u), s = i % 2 ? 1 : -1; lamps.push([p.x - t.z * off * s, p.z + t.x * off * s, off > 4 ? 1 : .6]); } };
  ROADS.forEach(([q, w]) => lampRow(q, w / 2 + 1.1, 9)); WALKS.forEach(([q, w]) => lampRow(q, w / 2 + .4, 7)); walk(offset(ccw(lakeP), 1.6), 11, (x, z) => lamps.push([x, z, .5]));
  lamps.forEach(([x, z, s]) => glow(x, z, 5 + 5 * s, "255,158,70", .34)); glow(40, 108, 40, "190,225,255", .22); glow(0, 8, 24, "255,214,160", .2); glow(62, 2, 18, "220,200,255", .2);

  const T = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshStandardMaterial({ map: T(mapC), emissiveMap: T(litC), emissive: "#ffffff", emissiveIntensity: .85, roughness: .9, envMapIntensity: .5 })); ground.rotation.x = -Math.PI / 2; ground.position.set(OX, 0, OZ); scene.add(ground);
  const land = new THREE.Mesh(new THREE.CircleGeometry(900, 48), new THREE.MeshStandardMaterial({ color: "#0d1b26", roughness: 1 })); land.rotation.x = -Math.PI / 2; land.position.y = -.15; scene.add(land);

  /* occupancy, so that trees and people stand in sensible places */
  const MN = 600, mk = document.createElement("canvas"); mk.width = mk.height = MN; const m = mk.getContext("2d", { willReadFrequently: true }), mx = x => (x - OX + SIZE / 2) * MN / SIZE, mz = z => (z - OZ + SIZE / 2) * MN / SIZE, mt = pts => { m.beginPath(); pts.forEach(([x, z], i) => m[i ? "lineTo" : "moveTo"](mx(x), mz(z))); m.closePath(); };
  m.fillStyle = "#00f"; plan.forEach(p => { mt(offset(ccw(p), 5)); m.fill(); }); mt(rect(0, 4, 40, 26)); m.fill(); mt(rect(62, 2, 24, 22)); m.fill(); m.fillStyle = "#f00"; plan.forEach(p => { mt(offset(ccw(p), 2.4)); m.fill(); }); mt(offset(ccw(lakeP), 1.2)); m.fill(); m.strokeStyle = "#f00"; for (const [q, w] of [...ROADS, ...WALKS]) { m.lineWidth = (w + 2) * MN / SIZE; m.beginPath(); q.getPoints(160).forEach((p, i) => m[i ? "lineTo" : "moveTo"](mx(p.x), mz(p.z))); m.stroke(); }
  const px = m.getImageData(0, 0, MN, MN).data, land2 = (x, z) => { const i = (Math.round(mz(z)) * MN + Math.round(mx(x))) * 4; return i < 0 || i >= px.length || px[i] ? 2 : px[i + 2] ? 1 : 0; };

  /* ---------- materials ---------- */
  const glassWall = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: .1, envMapIntensity: 1.5 });
  glassWall.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aT;attribute vec4 aW;attribute vec4 aS;flat varying vec4 vS;varying vec3 vT,vP,vNn;varying vec4 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvT=aT;vW=aW;vS=aS;vP=position;vNn=normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      flat varying vec4 vS;varying vec3 vT,vP,vNn;varying vec4 vW;float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
      float bar(float x,float w){float f=max(fwidth(x),1e-4);return clamp((w-abs(x))/f+.5,0.,1.)*min(1.,2.*w/f);}
      vec3 inside;float solidP;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      { float bw=vS.y,fh=vW.z,rw=bw*3.;vec2 cell=floor(vec2(vW.x/rw,vW.y/fh)),f=fract(vec2(vW.x/rw,vW.y/fh));float s0=vS.x;
        vec3 rd=normalize(vP-cameraPosition),d=vec3(dot(rd,vT)/rw,rd.y/fh,max(1e-3,-dot(rd,vNn))/(fh*2.6));
        float tx=d.x>0.?(1.-f.x)/d.x:-f.x/min(d.x,-1e-4),ty=d.y>0.?(1.-f.y)/d.y:-f.y/min(d.y,-1e-4),tz=1./d.z,t=min(tx,min(ty,tz));vec3 h=vec3(f,0.)+d*t;
        float r1=hh(cell+s0),r2=hh(cell*1.7+s0+5.),r3=hh(cell.yy*3.1+s0);float on=step(r1,vW.w*(.86+.25*r3));
        vec3 lamp=mix(vec3(.72,.86,1.),vec3(1.,.71,.40),smoothstep(vS.z+.25,vS.z-.25,r2));
        float k;if(t==ty)k=d.y>0.?.75+1.5*smoothstep(.34,.5,abs(fract(h.x*3.)-.5))*step(.15,h.z):.30;else if(t==tz){float q=fract(h.x*4.+r2);k=.62*(.55+.45*h.y)*(h.y<.38?mix(.35,.8,step(.5,hh(vec2(floor(h.x*5.),floor(r1*40.))))):1.)*(q<.06?.5:1.);}else k=.5+.15*h.y;
        k*=1.15-.45*h.z;inside=lamp*k*on*(.8+.6*r2)+vec3(.012,.018,.030)*(1.-on);
        float mull=bar(abs(fract(vW.x/bw+.5)-.5),.035),sl=clamp(1.-smoothstep(.10,.13,f.y)+smoothstep(.93,.96,f.y),0.,1.),fin=vS.w*bar(abs(fract(vW.x/bw+.5)-.5),.10);
        solidP=clamp(max(max(mull*.85,sl),fin)*.9,0.,1.);diffuseColor.rgb=mix(vColor.rgb*.45,mix(vec3(.10,.13,.18),vec3(.42,.46,.52),max(sl,fin)),solidP); }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(.08,.6,solidP);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=inside*(1.-solidP)*1.05+inside*solidP*.10;");
  };
  const solidM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, envMapIntensity: .9, side: THREE.DoubleSide });
  solidM.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aE;varying float vE;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvE=aE;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vE;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*vE;"); };
  const at = (geo, n, a, k) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k));

  /* lamp posts */
  lamps.forEach(([x, z, s]) => { const h = 2 + 2.2 * s; solid(new THREE.CylinderGeometry(.06, .09, h, 5, 1, true), "#3a4252", 0, x, h / 2, z); solid(new THREE.BoxGeometry(.5, .12, .5), "#ffcf90", 2.2, x, h, z); });
  /* the bridge to Vision 2030, two boardwalks and the island jetty */
  { const A = [38.5, 50], Bq = [40, 92], n = 22; for (let i = 0; i < n; i++) { const u = i / n, u2 = (i + 1) / n, y = t => .55 + 1.5 * Math.sin(Math.PI * t), p = t => [A[0] + (Bq[0] - A[0]) * t, A[1] + (Bq[1] - A[1]) * t], [x1, z1] = p(u), [x2, z2] = p(u2), y1 = y(u), y2 = y(u2), k = col("#b8d4f2"); for (const [w, e0, c] of [[2, .62, k]]) { tri([x1 - w, y1, z1], [x2 + w, y2, z2], [x1 + w, y1, z1], c, e0); tri([x1 - w, y1, z1], [x2 - w, y2, z2], [x2 + w, y2, z2], c, e0); for (const s of [-1, 1]) { const q = [x1 + s * w, x2 + s * w]; tri([q[0], y1 - .3, z1], [q[0], y1 + .55, z1], [q[1], y2 + .55, z2], k, .5); tri([q[0], y1 - .3, z1], [q[1], y2 + .55, z2], [q[1], y2 - .3, z2], k, .5); } } }
    for (const [a, b, w] of [[[14, 76], [30, 88], 1.6], [[14, 70], [10, 55], 1.4], [[86, 84], [78, 68], 1.5], [[-24, 72], [-16, 62], 1.5]]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); boxAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l, w, .1, .42, "#b08a5e", .22, Math.atan2(b[1] - a[1], b[0] - a[0])); } prism(ISLE, .05, .5, "#c5a77c", .2, { top: "#2f5a2c", topE: .1 }); }
  /* roof lenses: Spandrya, its skylights, and the plaza ring at HQ */
  const clear = (c, o, em) => new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: o, roughness: .06, metalness: .2, envMapIntensity: 2.4, emissive: em || "#000", side: THREE.DoubleSide, depthWrite: false });
  { const f = SPOT.spandrya.lens, rings = 9, lens = []; for (let i = 0; i < rings; i++) { const s = t => 1.1 * Math.cos(t / rings * Math.PI / 2 * .999), y = t => 8 + 5.4 * Math.sin(t / rings * Math.PI / 2), a = f(s(i)), b = f(s(i + 1)); a.forEach((p, j) => { const q = a[(j + 1) % a.length], r = b[j], t = b[(j + 1) % b.length]; lens.push(p[0], y(i), p[1], r[0], y(i + 1), r[1], t[0], y(i + 1), t[1], p[0], y(i), p[1], t[0], y(i + 1), t[1], q[0], y(i), q[1]); }); }
    const q = new THREE.BufferGeometry(); at(q, "position", lens, 3); q.computeVertexNormals(); const lm = new THREE.MeshStandardMaterial({ color: "#9db9d8", roughness: .2, metalness: .5, envMapIntensity: 2.2, emissive: "#2c5a92", emissiveIntensity: .45, side: THREE.DoubleSide, flatShading: true }); scene.add(new THREE.Mesh(q, lm));
    for (const [x, z, r] of [[-67, -9, 1.5], [-61, -12, 1.5], [-56, -7, 1.5], [-62, -3, 1.9], [-68, -2, 1.3], [-57, 0, 1.3]]) { const d = Math.hypot(x + 62, z + 6) / 17, y = 8 + 5.4 * Math.sqrt(Math.max(0, 1 - d * d)) - .7; solid(new THREE.CylinderGeometry(r, r, 1.6, 18), "#dfe9f6", .35, x, y + .8, z); solid(new THREE.CylinderGeometry(r * .8, r * .8, .1, 18), "#fff2d0", 1.8, x, y + 1.65, z); } }
  /* Vision 2030 shell: a glowing ellipsoid with light bands */
  { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 20, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#8fb6da", roughness: .1, metalness: .55, envMapIntensity: 2.6, emissive: "#3f7fc0", emissiveIntensity: .42 })); s.scale.set(13.8, 7.6, 20.4); s.position.set(40, 4.3, 108); scene.add(s); for (const z of [-8, -1, 6, 13]) { const r = Math.sqrt(1 - (z / 20.4) ** 2), q = new THREE.TorusGeometry(1, .035, 6, 40, Math.PI * .56); q.rotateZ(Math.PI * .22); q.scale(13.9 * r, 7.75 * r, 9); solid(q, "#eaf5ff", 1.15, 40, 4.3, 108 + z); } }
  /* glass egg */
  { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 16), clear("#ffdcae", .34, "#7a4a1c")); s.scale.set(11.5, 7, 8); s.position.set(EGG[0], 4.6, EGG[1]); s.renderOrder = 2; scene.add(s); for (let i = 0; i < 9; i++) { const q = new THREE.TorusGeometry(1, .012, 4, 40); q.rotateY(i / 9 * Math.PI); q.scale(11.6, 7.05, 8.05); solid(q, "#ffe2b4", .7, EGG[0], 4.6, EGG[1]); } for (const y of [-.5, 0, .5]) { const r = Math.sqrt(1 - y * y), q = new THREE.TorusGeometry(r, .012, 4, 44); q.rotateX(Math.PI / 2); q.scale(11.6, 1, 8.05); solid(q, "#ffe2b4", .7, EGG[0], 4.6 + y * 7, EGG[1]); } solid(new THREE.SphereGeometry(2, 12, 10), "#ffb765", 1.1, EGG[0], 3, EGG[1]); }

  function merge(a, mat, names) { const q = new THREE.BufferGeometry(); for (const [k, n, s] of names) at(q, n, a[k], s); const o = new THREE.Mesh(q, mat); scene.add(o); return o; }
  merge(W, glassWall, [["p", "position", 3], ["n", "normal", 3], ["t", "aT", 3], ["w", "aW", 4], ["s", "aS", 4], ["c", "color", 3]]); merge(P, solidM, [["p", "position", 3], ["n", "normal", 3], ["c", "color", 3], ["e", "aE", 1]]);

  /* ---------- trees ---------- */
  { const one = []; for (const [x, y, z, r] of [[0, 2.5, 0, 1.5], [.9, 2.1, .4, 1.05], [-.8, 2.2, -.5, 1.1], [.1, 2, -.95, .95], [-.3, 1.95, .95, .95], [.2, 3.3, .1, 1]]) { const q = new THREE.IcosahedronGeometry(r, low ? 1 : 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), n = 1 + .17 * Math.sin(v.x * 7.3 + x * 9) * Math.sin(v.y * 8.1 + 2) * Math.sin(v.z * 7.7 + z * 5) + .07 * Math.sin(v.x * 19) * Math.sin(v.z * 17 + v.y * 13); p.setXYZ(i, v.x * n + x, v.y * n * .92 + y, v.z * n + z); } { const nn = q.attributes.normal, c0 = V(x * .5, 1.9, z * .5); for (let i = 0; i < p.count; i++) { const v = V(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z).normalize().multiplyScalar(.75), w = V(p.getX(i), p.getY(i), p.getZ(i)).sub(c0).normalize(); v.add(w.multiplyScalar(.5)).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } } one.push(q); }
    const pos = [], nor = [], c = []; one.forEach(q => { const p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); const s = .30 + .70 * Math.min(1, Math.max(0, (p.getY(i) - 1) / 3.2)) + (Math.sin(p.getX(i) * 23 + p.getY(i) * 31 + p.getZ(i) * 27) * .13); c.push(s, s, s); } }); const tk = new THREE.CylinderGeometry(.13, .2, 1.6, 5).toNonIndexed(), p = tk.attributes.position, n = tk.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i) + .8, p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); c.push(.5, .25, .18); }
    const q = new THREE.BufferGeometry(); at(q, "position", pos, 3); at(q, "normal", nor, 3); at(q, "color", c, 3);
    const spots = []; let tries = 0; const lim = low ? 520 : 1250; const add = (x, z, s) => Math.hypot(x - 46, z - 133) > 9 && spots.push([x, z, s]);
    for (const [r, w] of ROADS) { const L = r.getLength(), k = Math.floor(L / 6.2); for (let i = 0; i < k; i++) for (const s of [-1, 1]) { const u = (i + rnd() * .4) / k, a = r.getPointAt(u), t = r.getTangentAt(u), o = w / 2 + 3.6; const x = a.x - t.z * o * s, z = a.z + t.x * o * s; if (!land2(x, z)) add(x, z, .85 + rnd() * .4); } }
    while (spots.length < lim && tries++ < 30000) { const x = (rnd() - .5) * 292, z = OZ + (rnd() - .5) * 292, h = land2(x, z); if (h === 2 || h === 1 && rnd() > .05) continue; if (Math.hypot(x, z - 15) < 90 && rnd() > .6) continue; if (spots.some(t => Math.hypot(t[0] - x, t[1] - z) < 2.5)) continue; add(x, z, .65 + rnd() * .75); }
    for (const [x, z] of [[13, 72.5], [16, 74], [-51, 84], [-46, 86], [56, 2], [68, 1], [66, 6], [-6, 12], [6, 12], [-12, 6], [12, 6], [-14, 12], [14, 12]]) add(x, z, .7);
    const im = new THREE.InstancedMesh(q, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .5, emissive: "#16240c", emissiveIntensity: .55 }), spots.length), o = new THREE.Object3D(), k = new THREE.Color(), near = (x, z) => { let d = 99; for (const l of lamps) { const a = Math.abs(l[0] - x) + Math.abs(l[1] - z); if (a < d) d = a; } return d; };
    spots.forEach(([x, z, s], i) => { o.position.set(x, 0, z); o.rotation.y = rnd() * TAU; o.scale.set(s, s * (.9 + rnd() * .35), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); const w = Math.max(0, 1 - near(x, z) / 8); k.set(pick(["#3c6a35", "#2f5c31", "#4a7838", "#2c5636"])).lerp(new THREE.Color("#c9a54a"), w * .5).multiplyScalar(1 + w * .9); im.setColorAt(i, k); }); im.frustumCulled = false; scene.add(im); }
  /* planting on the green roofs */
  { const s = []; greens.forEach(([p, y]) => { const xs = p.map(q => q[0]), zs = p.map(q => q[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), n = Math.min(26, Math.round(area(ccw(p)) / 9)); for (let i = 0; i < n * 3 && s.length < 600; i++) { const x = a + rnd() * (b - a), z = c + rnd() * (d - c); let inn = false; p.forEach(([x1, z1], j) => { const [x2, z2] = p[(j + 1) % p.length]; if (z1 > z !== z2 > z && x < (x2 - x1) * (z - z1) / (z2 - z1) + x1) inn = !inn; }); if (inn && rnd() > .6) s.push([x, y, z]); } });
    const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.55, 1), new THREE.MeshStandardMaterial({ roughness: 1, color: "#4d7a3a", emissive: "#1a2c10", emissiveIntensity: .6 }), s.length), o = new THREE.Object3D(); s.forEach(([x, y, z], i) => { const k = .6 + rnd() * .9; o.position.set(x, y + .1, z); o.scale.set(k, k * .7, k); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); scene.add(im); }
  /* people */
  { const s = []; let t = 0; while (s.length < (low ? 220 : 520) && t++ < 20000) { const x = -90 + rnd() * 200, z = -60 + rnd() * 190; const i = (Math.round(mz(z)) * MN + Math.round(mx(x))) * 4; if (px[i + 2] && !px[i]) s.push([x, z]); } for (let i = 0; i < 70; i++) { const q = WALKS[i % 5][0], p = q.getPointAt(rnd()); s.push([p.x + rnd() * 2 - 1, p.z + rnd() * 2 - 1]); }
    const body = new THREE.CapsuleGeometry(.17, .55, 2, 6), im = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ roughness: .9, emissive: "#2a1c10", emissiveIntensity: .5 }), s.length), o = new THREE.Object3D(); s.forEach(([x, z], i) => { o.position.set(x, .55, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, col(pick(["#c9d2e0", "#33456a", "#8a3b2e", "#e6e0d2", "#1d2636", "#b87a3a"]))); }); scene.add(im); }

  /* ---------- lights as soft points ---------- */
  const dotTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const q = c.getContext("2d"), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.18, "rgba(255,255,255,.55)"); r.addColorStop(.5, "rgba(255,255,255,.12)"); r.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = r; q.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function points(list, size, op) { const p = [], c = []; list.forEach(([x, y, z, k, b = 1]) => { const q = col(k); p.push(x, y, z); c.push(q.r * b, q.g * b, q.b * b); }); const q = new THREE.BufferGeometry(); at(q, "position", p, 3); at(q, "color", c, 3); const o = new THREE.Points(q, new THREE.PointsMaterial({ size, map: dotTex, vertexColors: true, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); o.frustumCulled = false; scene.add(o); return o; }
  const halos = points(lamps.map(([x, z, s]) => [x, 2.1 + 2.2 * s, z, "#ff9d45", .5 + s * .5]), 4.2, .8);

  /* ---------- the city beyond ---------- */
  { const s = [], far = []; for (let i = 0; i < (low ? 900 : 2600); i++) { const a = rnd() * TAU, r = 176 + rnd() ** 1.25 * 600, x = Math.cos(a) * r, z = Math.sin(a) * r + 10; s.push([x, z, 5 + rnd() * 13, 2.5 + rnd() ** 4 * 17, 5 + rnd() * 12]); }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: "#1a2636", roughness: .95 }), s.length), o = new THREE.Object3D(); s.forEach(([x, z, w, h, d], i) => { o.position.set(x, h / 2, z); o.rotation.y = (i % 7) * .1; o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); const n = 7 + Math.floor(rnd() * 6); for (let k = 0; k < n; k++) { const a = Math.atan2(-z + 60, -x) + (rnd() - .5) * 1.2, q = Math.hypot(w, d) / 2 + .5; far.push([x + Math.cos(a) * q, .6 + rnd() * h, z + Math.sin(a) * q, pick(["#ffd9a0", "#ffb866", "#ffc98a", "#eaf1ff", "#fff3d8"]), (.45 + rnd() ** 3 * 2.2) * Math.exp(-Math.hypot(x, z) / 900)]); } }); scene.add(im);
    for (const [ang, n] of [[-1.35, 120], [-1.9, 100], [-.7, 90], [-2.5, 90]]) for (let i = 0; i < n; i++) { const r = 160 + i * 5; for (const k of [-3, 3]) far.push([Math.cos(ang) * r - Math.sin(ang) * k, 3, Math.sin(ang) * r + Math.cos(ang) * k, "#ff8d3a", .8 * Math.exp(-r / 420)]); }
    points(far, 3, 1); }

  /* ---------- traffic ---------- */
  const cars = []; for (let i = 0; i < (low ? 36 : 80); i++) { const k = i % 5 < 3 ? 0 : 1 + i % 4; cars.push({ q: ROADS[k][0], L: ROADS[k][0].getLength(), u: rnd(), v: 6 + rnd() * 5, s: rnd() > .5 ? 1 : -1 }); }
  const carM = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, .75, 2.4), new THREE.MeshStandardMaterial({ roughness: .3, metalness: .4 }), cars.length); cars.forEach((c, i) => carM.setColorAt(i, col(pick(["#dfe5ee", "#22304a", "#8b1f1c", "#9aa4b4", "#101827"])))); carM.frustumCulled = false; scene.add(carM);
  const beams = points(cars.flatMap(() => [[0, 0, 0, "#fff1cf", 1.2], [0, 0, 0, "#ff3a22", 1]]), 2.6, 1), cp = V(0, 0, 0), ct = V(0, 0, 0), co = new THREE.Object3D();
  function traffic(dt) { const p = beams.geometry.attributes.position; cars.forEach((c, i) => { c.u = (c.u + c.s * c.v * dt / c.L + 1) % 1; c.q.getPointAt(c.u, cp); c.q.getTangentAt(c.u, ct); const o = 1.6 * c.s, x = cp.x - ct.z * o, z = cp.z + ct.x * o, dx = ct.x * c.s, dz = ct.z * c.s; co.position.set(x, .5, z); co.rotation.y = Math.atan2(dx, dz); co.updateMatrix(); carM.setMatrixAt(i, co.matrix); p.setXYZ(i * 2, x + dx * 1.5, .7, z + dz * 1.5); p.setXYZ(i * 2 + 1, x - dx * 1.4, .7, z - dz * 1.4); }); carM.instanceMatrix.needsUpdate = p.needsUpdate = true; }

  /* ---------- water with a true mirror image ---------- */
  const mirrorRT = low ? null : new THREE.WebGLRenderTarget(1024, 576, { type: THREE.HalfFloatType }), mcam = new THREE.PerspectiveCamera(), TM = new THREE.Matrix4();
  const shp = new THREE.Shape(ccw(lakeP).map(([x, z]) => new THREE.Vector2(x, -z)));
  const water = new THREE.Mesh(new THREE.ShapeGeometry(shp), new THREE.ShaderMaterial({ uniforms: { time: U.time, tM: { value: mirrorRT?.texture || null }, TM: { value: TM }, fogC: { value: col(FOG) } }, defines: low ? {} : { MIRROR: 1 },
    vertexShader: "uniform mat4 TM;varying vec4 vM;varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vM=TM*p;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader: `uniform float time;uniform sampler2D tM;uniform vec3 fogC;varying vec4 vM;varying vec3 w;
      float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y)*2.-1.;}float n(vec2 p){return vn(p*vec2(.9,1.9)+time*.35)+.6*vn(p*vec2(2.1,4.1)-time*vec2(.5,.3))+.35*vn(p*vec2(4.7,8.3)+time*.7);}
      void main(){vec2 q=w.xz;float a=n(q),b=n(q.yx*1.07+4.);vec3 N=normalize(vec3(a*.035,1.,b*.05));vec3 v=normalize(cameraPosition-w);float f=.12+.88*pow(1.-max(0.,dot(v,N)),3.);
      vec3 deep=vec3(.010,.032,.062)+vec3(.0,.006,.012)*a;vec3 r=vec3(.03,.08,.19);
      #ifdef MIRROR
      vec2 uv=vM.xy/vM.w+vec2(a*.0022,b*.007);r=vec3(0.);for(int i=0;i<7;i++){float k=float(i)-3.;r+=texture2D(tM,uv+vec2(a*.0006*k,k*.0055*(1.+.6*b))).rgb*(1.-abs(k)*.2);}r/=4.6;
      #else
      r+=vec3(.5,.28,.12)*pow(max(0.,sin(q.x*.55+a*.5))*max(0.,.5+.5*b),4.)*.8;
      #endif
      vec3 c=deep+r*clamp(f*1.5,.35,1.);float d=length(cameraPosition-w);c=mix(c,fogC,1.-exp(-d*d*.0023*.0023));gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); water.rotation.x = -Math.PI / 2; water.position.y = .06; scene.add(water);
  const boats = [[2, 66, 1], [60, 72, -1], [80, 66, 1]].map(([x, z, s]) => { const b = new THREE.Group(); const h = new THREE.Mesh(new THREE.BoxGeometry(3, .5, 1.1), new THREE.MeshStandardMaterial({ color: "#e9eef5", emissive: "#3a3020" })); h.position.y = .3; const c = new THREE.Mesh(new THREE.BoxGeometry(1.3, .6, .8), new THREE.MeshStandardMaterial({ color: "#ffd9a0", emissive: "#ffb765", emissiveIntensity: .9 })); c.position.y = .8; b.add(h, c); scene.add(b); return [b, x, z, s]; });
  const noMirror = [ground, water, land, halos];
  function mirror(cam) {
    mcam.copy(cam, false); mcam.matrixAutoUpdate = true; cam.updateMatrixWorld(); const e0 = cam.matrixWorld.elements, p = V(e0[12], -e0[13], e0[14]), f = V(-e0[8], e0[9], -e0[10]).add(p), up = V(e0[4], -e0[5], e0[6]); mcam.up.copy(up); mcam.position.copy(p); mcam.lookAt(f); mcam.projectionMatrix.copy(cam.projectionMatrix); mcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mcam.updateMatrixWorld(); mcam.matrixWorldInverse.copy(mcam.matrixWorld).invert();
    TM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
    noMirror.forEach(o => o.visible = false); gl.setRenderTarget(mirrorRT); gl.render(scene, mcam); gl.setRenderTarget(null); noMirror.forEach(o => o.visible = true);
  }

  /* ---------- a soft glow around bright light ---------- */
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), fs = new THREE.Scene(), fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); fsq.frustumCulled = false; fs.add(fsq);
  const pass = (frag, extra = {}, tm = false) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: tm, uniforms: { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, ...extra }, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 u;uniform sampler2D t,b;uniform vec2 px;" + frag });
  const tap = "vec3 s(vec2 o){return min(texture2D(t,u+o*px).rgb,vec3(6.));}", down1 = pass(tap + "void main(){vec3 c=s(vec2(0.))*.4+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.15;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.55,1.5,l),1.);}"), down = pass(tap + "void main(){gl_FragColor=vec4(s(vec2(0.))*.4+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.15,1.);}"),
    upP = pass(tap + "void main(){vec3 c=(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.17+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.08;gl_FragColor=vec4(c*.8+texture2D(b,u).rgb,1.);}"), out = pass("uniform float k;void main(){vec3 c=texture2D(t,u).rgb+texture2D(b,u).rgb*k;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}", { k: { value: .34 } }, true);
  let main = null, chain = [], ups = [];
  function size(w, h) { if (low) return; main?.dispose(); [...chain, ...ups].forEach(x => x.dispose()); const o = { type: THREE.HalfFloatType, depthBuffer: false }; main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); chain = []; ups = []; for (let i = 1; i < 6; i++) { chain.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), o)); ups.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), o)); } const k = Math.min(1, 1100 / Math.max(w, h)); mirrorRT.setSize(Math.round(w * k), Math.round(h * k)); }
  const blit = (mat, src, dst, b) => { fsq.material = mat; mat.uniforms.t.value = src.texture; if (b) mat.uniforms.b.value = b.texture; mat.uniforms.px.value.set(1 / src.width, 1 / src.height); gl.setRenderTarget(dst); gl.render(fs, fc); };
  /* draws a scene with the glow. Phones draw directly */
  function draw(sc, cam, isCity) {
    if (low) { gl.render(sc, cam); return; } if (isCity) { mirror(cam); }
    gl.setRenderTarget(main); gl.render(sc, cam); blit(down1, main, chain[0]); for (let i = 1; i < chain.length; i++) blit(down, chain[i - 1], chain[i]); let last = chain[chain.length - 1]; for (let i = chain.length - 2; i >= 0; i--) { blit(upP, last, ups[i], chain[i]); last = ups[i]; } out.uniforms.k.value = isCity ? .34 : .1; blit(out, main, null, last); gl.setRenderTarget(null);
  }
  return { SPOT, ROADS, LAKE: lakeP, plan, size, draw, step(dt, t) { U.time.value = t; traffic(dt); boats.forEach(([b, x, z, s]) => { b.position.set(x + Math.sin(t * .07 + z) * 7 * s, .05, z + Math.sin(t * .05 + x) * 1.2); b.rotation.y = Math.cos(t * .07 + z) * s > 0 ? 0 : Math.PI; }); } };
};
