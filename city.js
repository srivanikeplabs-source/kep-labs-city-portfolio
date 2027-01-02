/* City, room and camera engine. Content comes from config.js; the page around it is app.js (window.UI). */
(() => {
  const canvas = $("#stage");
  let gl;
  try {
    if (!window.THREE) throw 0;
    gl = new THREE.WebGLRenderer({ canvas, antialias: !(innerWidth >= 760 && !matchMedia("(pointer:coarse)").matches), powerPreference: "high-performance" });
  } catch { window.UI.no3d(); return; }
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.25;
  const low = innerWidth < 760 || matchMedia("(pointer:coarse)").matches || (navigator.deviceMemory || 8) < 4;
  const TAU = Math.PI * 2;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const UI = window.UI;
  const pick = a => a[Math.floor(rnd() * a.length)];

  /* ---------- small modelling kit: y is the bottom of boxes and cylinders, the centre of balls and rings ---------- */
  const mats = {}, lights = {};
  const M = c => mats[c] ||= new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const L = c => lights[c] ||= new THREE.MeshBasicMaterial({ color: c });
  const glass = (c, o = .3) => new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const mat = c => c.isMaterial ? c : M(c);
  function put(p, geo, c, x, y, z) {
    const m = new THREE.Mesh(geo, mat(c));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = !(m.material.isMeshBasicMaterial || m.material.transparent);
    p.add(m); return m;
  }
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const B = (p, w, h, d, c, x = 0, y = 0, z = 0) => { const m = put(p, unit, c, x, y + h / 2, z); m.scale.set(w, h, d); return m; };
  const C = (p, rt, rb, h, c, x = 0, y = 0, z = 0, s = 18) => put(p, new THREE.CylinderGeometry(rt, rb, h, s), c, x, y + h / 2, z);
  const S = (p, r, c, x = 0, y = 0, z = 0, d = 2) => put(p, new THREE.IcosahedronGeometry(r, d), c, x, y, z);
  const T = (p, r, t, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, arc = TAU) => { const m = put(p, new THREE.TorusGeometry(r, t, 8, 36, arc), c, x, y, z); m.rotation.set(rx, ry, 0); return m; };
  const G = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; };

  function tex(w, h, draw) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const go = () => { draw(c.getContext("2d"), w, h); t.needsUpdate = true; };
    go(); document.fonts?.load("700 40px Outfit").then(go, () => {});
    return t;
  }
  const panel = (p, w, h, map, x, y, z) => put(p, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true }), x, y, z);
  function sign(p, text, w, h, bg, fg, x, y, z) {
    return panel(p, w, h, tex(512, Math.round(512 * h / w), (g, W, H) => {
      g.clearRect(0, 0, W, H); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
      let f = H * .74; g.font = `700 ${f}px Outfit,sans-serif`;
      f = Math.min(f, f * W * .88 / g.measureText(text).width);
      g.font = `700 ${f}px Outfit,sans-serif`; g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, W / 2, H * .54);
    }), x, y, z);
  }
  const imgs = {};
  function loadImg(src) { if (!imgs[src]) { imgs[src] = new THREE.TextureLoader().load(src); imgs[src].colorSpace = THREE.SRGBColorSpace; imgs[src].anisotropy = 8; } return imgs[src]; }
  const qrTex = tex(330, 330, (g, W) => {
    const n = QR.length, u = Math.floor(W / (n + 4)), o = (W - u * n) / 2;
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, W); g.fillStyle = "#0e1a2e";
    QR.forEach((r, y) => [...r].forEach((c, x) => c === "1" && g.fillRect(o + x * u, o + y * u, u, u)));
  });
  /* lit windows on one face of a building */
  function windows(p, cols, rows, w, h, gx, gy, x, y, z, ry = 0, chance = .62, on = "#ffc766") {
    const g = G(p, x, y, z); g.rotation.y = ry;
    const lit = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial(), cols * rows), o = new THREE.Object3D();
    let n = 0; 
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      o.position.set((c - (cols - 1) / 2) * gx, r * gy, .03); o.updateMatrix();
      const shade = rnd() < chance ? on : "#1c2a45"; lit.setMatrixAt(n, o.matrix); lit.setColorAt(n++, new THREE.Color(shade));
    }
    g.add(lit); return g;
  }

  /* ---------- the campus ---------- */
  const city = new THREE.Scene(), campus = window.Campus(gl, city, low), SPOT = campus.SPOT;
  const spin = [];   /* city animations: f(time) */
  const paper = shape([[0, 1.6], [1.15, -1], [0, -.45], [-1.15, -1]]);
  function plane(p, s = 1) {
    const g = G(p), geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 2, 1.5, .35, -1.4, .22, 0, -1.2, 0, 0, 2, -.22, 0, -1.2, -1.5, .35, -1.4, 0, 0, 2, .22, 0, -1.2, 0, -.75, -1.2, 0, 0, 2, 0, -.75, -1.2, -.22, 0, -1.2], 3));
    geo.computeVertexNormals();
    const m = put(g, geo, new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide, emissive: "#8a90a8", emissiveIntensity: .5 }), 0, 0, 0); m.scale.setScalar(s); return g;
  }
  function arm(p, c, s = 1) {
    const g = G(p); g.scale.setScalar(s);
    C(g, 1, 1.25, .6, "#2b3450"); const yaw = G(g, 0, .6, 0); C(yaw, .75, .75, .5, c);
    const a = G(yaw, 0, .8, 0); B(a, .5, 2.6, .5, c); T(a, .3, .16, "#2b3450", 0, 0, .1);
    const b = G(a, 0, 2.6, 0); B(b, .42, 2.1, .42, "#f2f2f2"); T(b, .28, .14, "#2b3450", 0, 0, .1);
    const h = G(b, 0, 2.1, 0); B(h, .7, .25, .4, "#2b3450"); B(h, .14, .6, .3, "#2b3450", -.27, .2); B(h, .14, .6, .3, "#2b3450", .27, .2);
    return t => { yaw.rotation.y = Math.sin(t * .6) * .9; a.rotation.z = .35 + Math.sin(t * .9) * .25; b.rotation.z = 1.2 + Math.sin(t * .9 + 1) * .35; h.rotation.z = .6; };
  }
  /* rocket about 3.6 units tall, standing on its fins */
  function rocket(p) { const g = G(p), w = "#f6f7fa", o = "#f58e37", k = "#0e1a2e"; C(g, .52, .58, 2, w, 0, .6, 0, 18); C(g, .02, .52, 1.1, o, 0, 2.6, 0, 18); C(g, .54, .54, .18, k, 0, 2.3, 0, 18); C(g, .3, .46, .35, k, 0, .25, 0, 14); S(g, .2, L("#8cd3ff"), 0, 1.95, .46, 1); for (let i = 0; i < 4; i++) { const h = G(g, 0, 0, 0); h.rotation.y = i * Math.PI / 2; const f = B(h, .1, .95, .6, o, 0, .15, .72); f.rotation.x = -.25; } return g; }
  /* a packaged chip lying flat */
  function chip(p) { const g = G(p); B(g, 3, .4, 3, "#1a2233", 0, .15); B(g, 1.7, .08, 1.7, "#c9d2e0", 0, .55); S(g, .12, L("#ff9d42"), -1.15, .58, 1.15, 1); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { B(g, .2, .14, .5, "#d8b45c", -1.15 + i * .46, .15, s * 1.68); B(g, .5, .14, .2, "#d8b45c", s * 1.68, .15, -1.15 + i * .46); } return g; }
  /* the Qbitro mark: a dashed ring, an inner ring and a pointer */
  function dial(g, r) {
    const o = G(g), n = G(g), cy = L("#19c3d6"); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, b = B(o, r * .27, r * .13, r * .16, cy); b.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); b.rotation.z = a + Math.PI / 2; }
    T(g, r * .52, r * .1, "#6d42f0"); const p = B(n, r * .12, r * .82, r * .14, "#ffffff", 0, 0, r * .06); S(n, r * .17, cy, 0, r * .92, r * .06); return t => { o.rotation.z = t * .25; n.rotation.z = -.75 + Math.sin(t * .8) * .5; };
  }
  /* a white Ongole bull: tall hump, short horns, bell */
  function bull(p) {
    const g = G(p), w = "#fbf8f1", gr = "#c9c3b8", k = "#2b2a2e"; const el = (r, x, y, z, sx, sy, sz, c = w) => { const m = S(g, r, c, x, y, z, 2); m.scale.set(sx, sy, sz); return m; };
    el(.75, 0, 1.55, 0, 1.55, .85, .8); el(.6, .75, 1.6, 0, 1, 1.05, .9); el(.42, .62, 2.3, 0, 1, 1.05, .7, gr); el(.55, -.85, 1.6, 0, .9, .95, .85);
    for (const [x, z] of [[.8, .3], [.8, -.3], [-.85, .3], [-.85, -.3]]) { C(g, .15, .12, 1.3, w, x, .1, z, 8); C(g, .14, .16, .16, k, x, 0, z, 8); }
    const h = G(g, 1.3, 2.05, 0), n = C(h, .24, .36, .8, w, -.18, -.35, 0, 8); n.rotation.z = -.8; const f = S(h, .34, w, .25, .12, 0, 2); f.scale.set(1.25, .85, .8); S(h, .17, gr, .62, .02, 0, 1);
    for (const s of [-1, 1]) { const o = C(h, .015, .08, .5, k, .1, .3, s * .22, 7); o.rotation.x = s * .35; S(h, .05, k, .42, .2, s * .24, 1); const e = B(h, .1, .16, .34, w, 0, .12, s * .36); e.rotation.x = s * .3; }
    T(g, .34, .05, "#f58e37", 1.08, 1.8, 0, 0, Math.PI / 2); S(g, .11, "#e9b44c", 1.25, 1.42, 0, 1); C(g, .035, .05, 1, w, -1.42, .75, 0, 6); S(g, .1, k, -1.42, .7, 0, 1); g.userData.head = h; return g;
  }
  const GATE = {
    ongole(g) { /* the first office behind a village gateway, with an Ongole bull above the arch */
      const cr = "#f1dfc0", rd = "#b4532a"; B(g, 15.5, .8, 14, "#8a90a8");
      B(g, 11, 7, 6, "#e9c9a0", 0, .8, -3.4); B(g, 11.8, .5, 6.8, rd, 0, 7.8, -3.4); B(g, 4.6, 2.2, 4, "#e9c9a0", 0, 8.3, -4); B(g, 5.2, .4, 4.6, rd, 0, 10.5, -4); windows(g, 4, 2, 1.4, 1.5, 2.6, 2.9, 0, 2.8, -.35, 0, .8); B(g, 2, 3.2, .2, "#4b3a3a", 0, .8, -.32);
      for (const s of [-1, 1]) { B(g, 2.5, 1, 2.5, rd, s * 5.8, .8, 4.6); B(g, 1.9, 8.2, 1.9, cr, s * 5.8, 1.8, 4.6); for (const y of [4.2, 7]) B(g, 2.15, .35, 2.15, rd, s * 5.8, y, 4.6); B(g, 2.7, .6, 2.7, rd, s * 5.8, 10, 4.6); B(g, 1.8, .7, 1.8, cr, s * 5.8, 10.6, 4.6); C(g, .02, 1, 1.3, rd, s * 5.8, 11.3, 4.6, 4).rotation.y = Math.PI / 4; S(g, .28, L("#ff9d42"), s * 5.8, 12.8, 4.6, 1); }
      const a = new THREE.Shape(); a.moveTo(-5, 0); a.lineTo(-5, 3.7); a.lineTo(5, 3.7); a.lineTo(5, 0); a.quadraticCurveTo(4.2, 1.35, 0, 1.45); a.quadraticCurveTo(-4.2, 1.35, -5, 0); put(g, new THREE.ExtrudeGeometry(a, { depth: 1.3, bevelEnabled: false }), cr, 0, 6.9, 3.95); B(g, 13, .5, 2.3, rd, 0, 10.6, 4.6); B(g, 4.6, .5, 1.9, cr, 0, 11.1, 4.6);
      bull(G(g, 0, 11.6, 4.6)).scale.setScalar(1.25); return 17;
    },
    contact(g) { /* a four-minaret gate, after Hyderabad's Charminar */
      const st = "#e5bf8a", dk = "#c89860"; B(g, 16, .8, 16, "#8a90a8");
      const arch = new THREE.Shape(); arch.moveTo(-4.6, 0); arch.lineTo(-4.6, 9); arch.lineTo(4.6, 9); arch.lineTo(4.6, 0); arch.lineTo(2.7, 0); arch.lineTo(2.7, 4); arch.quadraticCurveTo(2.6, 6.4, 0, 7.6); arch.quadraticCurveTo(-2.6, 6.4, -2.7, 4); arch.lineTo(-2.7, 0);
      const ag = new THREE.ExtrudeGeometry(arch, { depth: 1, bevelEnabled: false });
      for (let i = 0; i < 4; i++) { const h = G(g, 0, .8, 0); h.rotation.y = i * Math.PI / 2; put(h, ag, st, 0, 0, 4); B(h, 9.6, .5, 1.6, dk, 0, 9, 4.7); for (let k = 0; k < 5; k++) { B(h, 1, 1.7, .2, L("#ffc766"), -3.2 + k * 1.6, 10.9, 4.42); } }
      B(g, 8.8, 3.4, 8.8, st, 0, 10.3); B(g, 9.8, .5, 9.8, dk, 0, 13.6); B(g, 1.2, 1, 1.2, L("#ffd58a"), 0, 1, 0); T(g, 1.5, .25, "#4fa7c4", 0, 1.1, 0, Math.PI / 2);
      for (const x of [-5, 5]) for (const z of [-5, 5]) { C(g, 1, 1.15, 17.5, st, x, .8, z, 12); for (const y of [6, 10, 13.6, 16.6]) C(g, 1.5, 1.2, .5, dk, x, y, z, 12); S(g, 1.15, st, x, 19, z); C(g, .02, .25, 1.6, L("#ff9d42"), x, 19.9, z, 8); }
      return 23;
    }
  };
  /* No official logo was available for these two: replace by adding logo-<id>.png and listing it in LOGOS */
  const LOGOS = { qbitro: "logo-qbitro.png", kls: "logo-kls.png", quanta: "logo-quanta.png", qringet: "logo-qringet.png" };
  const ICONS = {
    spandrya(g, S) { g.fillStyle = "#23a39c"; g.fillRect(0, 0, S, S); g.strokeStyle = "#fff"; g.fillStyle = "#fff"; g.lineWidth = S * .05; g.lineCap = "round"; g.beginPath(); g.moveTo(S * .2, S * .2); g.lineTo(S * .8, S * .2); g.moveTo(S * .5, S * .2); g.lineTo(S * .7, S * .66); g.stroke(); g.beginPath(); g.arc(S * .71, S * .7, S * .12, 0, 7); g.fill(); g.globalAlpha = .45; g.beginPath(); g.arc(S * .29, S * .7, S * .1, 0, 7); g.fill(); g.beginPath(); g.arc(S * .5, S * .77, S * .1, 0, 7); g.fill(); g.globalAlpha = 1; },
    getfilepilot(g, S) { g.fillStyle = "#e8503a"; g.fillRect(0, 0, S, S); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(S * .14, S * .5); g.lineTo(S * .86, S * .18); g.lineTo(S * .64, S * .82); g.lineTo(S * .46, S * .6); g.fill(); g.fillStyle = "#ffc9bf"; g.beginPath(); g.moveTo(S * .46, S * .6); g.lineTo(S * .86, S * .18); g.lineTo(S * .4, S * .8); g.fill(); }
  };

  /* lit name signs on the buildings. Products carry their logo; KEP HQ carries the company logo */
  function board(g, p, q) {
    const [x, y, z, w, h, ry = 0] = q.sign, c = G(g, x - q.x, y, z - q.z); c.rotation.y = ry;
    const src = p.id === "hq" ? "logo.png" : LOGOS[p.id], img = src && new Image(), ac = DISTRICTS[p.district].c;
    const draw = (c, W, H) => {
      c.clearRect(0, 0, W, H); c.fillStyle = "#0a1322"; c.fillRect(0, 0, W, H); c.fillStyle = p.id === "hq" ? "#f58e37" : ac; c.fillRect(0, H - H * .07, W, H * .07);
      if (p.id === "hq") { if (img.complete && img.naturalWidth) { const k = Math.min(W * .9 / img.naturalWidth, H * .84 / img.naturalHeight), a = img.naturalWidth * k, b = img.naturalHeight * k; c.drawImage(img, (W - a) / 2, (H * .94 - b) / 2, a, b); } return; }
      let S = 0; const m = H * .13; if (img || ICONS[p.id]) { S = H * .7; c.save(); c.beginPath(); c.roundRect ? c.roundRect(m, m, S, S, S * .16) : c.rect(m, m, S, S); c.clip(); c.translate(m, m); if (img) { if (img.complete && img.naturalWidth) c.drawImage(img, 0, 0, S, S); } else ICONS[p.id](c, S); c.restore(); S += m; }
      let f = H * .5; const room = W - S - m * 2; c.font = `700 ${f}px Outfit,sans-serif`; f = Math.min(f, f * room / c.measureText(p.name).width); c.font = `700 ${f}px Outfit,sans-serif`; c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(p.name, S + m + room / 2, H * .5);
    };
    const t = tex(1024, Math.round(1024 * h / w), draw); if (img) { img.onload = () => { draw(t.image.getContext("2d"), t.image.width, t.image.height); t.needsUpdate = true; }; img.src = src; }
    B(c, w + .3, h + .3, .3, "#0a1322", 0, -h / 2 - .15, -.18); panel(c, w, h, t, 0, 0, 0).material.transparent = false;
  }
  const hits = [], marks = [], BOX = { hq: [26, 30, 26], kls: [48, 17, 28, .36], qbitro: [28, 19, 28], quanta: [32, 12, 30], security: [18, 12, 18], hardware: [30, 12, 15, .18], robotics: [42, 12, 30], spandrya: [36, 14, 36], techbench: [52, 11, 20], qringet: [14, 15, 15], getfilepilot: [14, 15, 15], campus: [50, 10, 32], vision: [28, 13, 42] };
  TOWERS.forEach((p, i) => {
    const q = SPOT[p.id], g = G(city, q.x, 0, q.z), [w, h, d, a = 0] = BOX[p.id]; board(g, p, q);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(0, h / 2, 0); hit.rotation.y = a; hit.userData.i = i; g.add(hit); hits.push(hit); marks.push({ g, top: q.top, p });
  });
  /* live pieces on the roofs, so that each centre can be told apart from the air */
  { const roofG = (id, dx, y, dz) => G(city, SPOT[id].x + dx, y, SPOT[id].z + dz);
    spin.push(arm(roofG("kls", 2, 17.2, -2), "#f58e37", 1.5)); spin.push(dial(roofG("qbitro", 0, 21.6, 0), 2.6));
    { const o = roofG("quanta", -3, 15.2, -10); S(o, 1.1, L("#b9a5ff")); const R = [0, 1, 2].map(i => { const h = G(o); h.rotation.set(.5, 0, i * TAU / 6); const r = G(h); T(r, 2.4, .07, "#cfc6ff", 0, 0, 0, Math.PI / 2); S(r, .26, L("#ffb35c"), 2.4, 0, 0, 1); return r; }); spin.push(t => R.forEach((r, i) => r.rotation.y = t * (.8 + i * .25))); }
    { const o = roofG("security", 0, 12.4, 0); B(o, 2.6, 2, 1, L("#e0a53a"), 0, 0); T(o, .85, .2, "#dfe5ee", 0, 2, 0, 0, 0, Math.PI); S(o, .28, "#1a2233", 0, 1.1, .5, 1); spin.push(t => o.rotation.y = Math.sin(t * .6) * .7); }
    { /* a lit glass drum with a model of a cryostat: long-term research, not a working machine */ const o = roofG("hardware", 1, 8.9, 0); C(o, 2.7, 2.7, 5.4, glass("#a9cdf0", .22), 0, 0, 0, 28); C(o, 2.9, 2.9, .3, "#cfd8e4", 0, 5.4, 0, 28); [[1.7, 4.4], [1.4, 3.3], [1.1, 2.3], [.8, 1.4]].forEach(([r, y]) => C(o, r, r, .16, L("#e0a53a"), 0, y, 0, 22)); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; C(o, .05, .05, 3.2, L("#c98d2c"), Math.cos(a) * .7, 1.4, Math.sin(a) * .7, 6); } C(o, .4, .5, .7, L("#ffe0a0"), 0, .6, 0, 14); }
    spin.push(arm(roofG("robotics", 1, .2, 5), "#f58e37", 1.25)); spin.push(arm(roofG("robotics", -6, .2, 8), "#a78bff", .95));
    { const k = chip(roofG("techbench", 27.4, 11.4, 0)); k.scale.setScalar(1.5); k.rotation.x = .5; spin.push(t => k.rotation.y = t * .4); }
    { const k = roofG("qringet", 0, 0, 8.6); panel(k, 3.4, 3.4, qrTex, -3.4, 2.9, 0).material.transparent = false; B(k, 3.8, 3.8, .2, "#0a1322", -3.4, 1, -.15); }
    for (const [x, z] of [[-9, 8], [9, 8]]) { C(city, .08, .1, 8, "#cfd8e4", x, .1, z, 8); const f = B(city, 2.4, 1.4, .06, L("#e07a22"), x + 1.25, 6.6, z); spin.push(t => f.rotation.y = Math.sin(t * 2 + x) * .25); } }
  /* the two office gateways stand at the east and west entrances */
  for (const [id, x, z, k, a, name] of [["ongole", -104, 33, .62, .5, "Ongole, our first office"], ["contact", 106, 6, .58, -.5, "Hyderabad office"]]) { const g = G(city, x, 0, z); g.rotation.y = a; const q = G(g); q.scale.setScalar(k); GATE[id](q); sign(g, name, 9, 1.3, "#0a1322", "#ffffff", 0, 1.1, 6.4); const hit = new THREE.Mesh(new THREE.BoxGeometry(10, 13, 10), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 6; hit.userData.i = id === "ongole" ? 100 : 101; g.add(hit); hits.push(hit); }

  /* ---------- what travels between the stops ---------- */
  let came = 0, tick = 0, ready = -1; /* the leg last travelled, a clock that runs only while travelling, and the stop whose building was opened */
  const LAND = { vision: [-20, 2], hq: [0, 0], kls: [-10, 3], quanta: [-12, 0], security: [0, 5.5], hardware: [-9, 2], spandrya: [0, 0], techbench: [12, 9, 1], getfilepilot: [-9, 9, -5], qringet: [0, 6, 1], robotics: [-2, -11], campus: [2, -7] };
  const roof = (i, leaving) => { const p = TOWERS[i], q = SPOT[p.id], [dx, dz, dy = 0] = LAND[p.id] || [0, 0]; return p.id === "vision" ? V(q.x + dx, -1.55, q.z + dz) : V(q.x + dx, q.perch - .6 + dy, q.z + dz); }; /* the rocket lands beside the pavilion */
  const text = (s, bg, fg) => (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = fg; c.font = `700 ${H * .7}px Outfit,sans-serif`; c.fillText(s, W / 2, H * .54, W - 16); };
  const plate = (p, w, h, draw, x, y, z, ry = 0) => { const m = panel(p, w, h, tex(Math.round(w * 150), Math.round(h * 150), draw), x, y, z); m.rotation.y = ry; m.material.transparent = false; return m; };
  const shadow = (p, r) => { const m = put(p, new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: "#0e1a2e", transparent: true, opacity: .28, depthWrite: false }), 0, .1, 0); m.rotation.x = -Math.PI / 2; return m; };

  /* the real streets each ground traveller uses, by leg */
  const STREETS = { 0: [[2, 12], [-4, 20], [-22, 20], [-28, 13], [-28, -25], [-34, -32], [-52, -33]], 5: [[84, -36], [78, -33], [36, -33], [28, -26], [28, 12], [35, 20], [56, 20], [62, 12]], 6: [[62, 12], [54, 20], [20, 20], [-20, 20], [-58, 20]], 8: [[-52, 53], [-24, 52], [0, 51], [16, 50.5]] };
  function onRoad(i, make, size) { /* rides or walks on the street */
    size *= .82; const path = new THREE.CatmullRomCurve3(STREETS[i].map(([x, z]) => V(x, 0, z)), false, "catmullrom", .3), g = G(city), at = V(0, 0, 0), len = path.getLength(), act = make(g); shadow(g, 1.3);
    return { g, at, w: 0, go(f, time, dir, w) { const u = Math.max(.0001, Math.min(.9999, f)), p = path.getPointAt(u), d = path.getTangentAt(u); g.position.set(p.x - d.z * 1.3, .12, p.z + d.x * 1.3); g.rotation.y = Math.atan2(d.x, d.z) + (dir < 0 ? Math.PI : 0); g.scale.setScalar(size * w); at.set(p.x, i === 8 ? 5 : 3, p.z); act(f * len / size, time, f); } };
  }
  function flight(i, lift, size, make, front = 0) { /* flies from roof to roof */
    const g = G(city), at = V(0, 0, 0), a = roof(i, true), b = roof(i + 1), act = make(g), pos = (f, o) => { const h = Math.sin(Math.PI * f); return o.set(a.x + (b.x - a.x) * f, a.y + 2 + (b.y - a.y) * f + h * lift, a.z + (b.z - a.z) * f + h * front); }, q = V(0, 0, 0); pos(0, at);
    return { g, at, w: 0, pos, go(f, time, dir, w) { pos(f, at); g.position.copy(at); pos(Math.min(1, f + .01), q); if (f > .98) { pos(.98, q); q.sub(at).negate().add(at); } g.scale.setScalar(size * w); act(f, time, q, dir); } };
  }
  /* humanoid robot, about 3.4 units tall. parts can be scattered and flown together */
  function humanoid(g, c, front) {
    const w = "#f4f6f9", k = "#1a2540", parts = [], part = (x, y, z) => { const p = G(g, x, y, z); parts.push(p); return p; };
    const torso = part(0, 1.55, 0); B(torso, 1, .95, .6, w, 0, 0); B(torso, .7, .28, .5, k, 0, -.22); plate(torso, .8, .5, front, 0, .56, .31); plate(torso, .8, .5, front, 0, .56, -.31, Math.PI);
    const pack = part(0, 1.75, -.42); B(pack, .6, .6, .22, c); for (const x of [-.17, .17]) C(pack, .09, .12, .2, k, x, -.18, 0, 8);
    const head = part(0, 2.62, 0); C(head, .14, .14, .16, k, 0, -.14, 0, 8); B(head, .74, .6, .64, w); B(head, .6, .3, .06, k, 0, .17, .32); for (const x of [-.15, .15]) S(head, .07, L("#5fe3ff"), x, .32, .36, 1); C(head, .03, .03, .25, k, 0, .6, 0, 6); S(head, .08, L("#ff9d42"), 0, .9, 0, 1); for (const x of [-.4, .4]) B(head, .08, .24, .24, c, x, .16);
    const limb = (x, y, len, arm) => { const p = part(x, y, 0); S(p, .2, c, 0, 0, 0, 1); B(p, .24, len * .5, .26, w, 0, -len * .5); const j = G(p, 0, -len * .52, 0); S(j, .16, k, 0, 0, 0, 1); B(j, .22, len * .45, .24, w, 0, -len * .47); arm ? B(j, .26, .2, .28, k, 0, -len * .62) : B(j, .32, .2, .58, c, 0, -len * .6, .1); p.knee = j; return p; };
    const aL = limb(-.68, 2.35, 1.05, 1), aR = limb(.68, 2.35, 1.05, 1), lL = limb(-.27, 1.36, 1.2), lR = limb(.27, 1.36, 1.2);
    parts.forEach((p, i) => { const a = i / parts.length * TAU + .4; p.home = p.position.clone(); p.lie = V(Math.cos(a) * 2.5, .35, Math.sin(a) * 1.9); p.turn = [1.4 - (i % 3), a, (i % 2 ? 1 : -1) * 1.3]; });
    return (dist, time, moving, k2 = 1, hold = false) => {
      const s = moving ? Math.sin(dist * 2.1) : 0, b = moving ? Math.abs(Math.cos(dist * 2.1)) * .08 : Math.sin(time * 2) * .02;
      const rot = [[0, 0, 0], [0, 0, 0], [0, moving ? 0 : Math.sin(time) * .35, 0], [hold ? -2.75 : -s * .7, 0, hold ? .12 : 0], [hold ? -2.75 : s * .7, 0, hold ? -.12 : 0], [s * .62, 0, 0], [-s * .62, 0, 0]];
      lL.knee.rotation.x = Math.max(0, -s) * .9; lR.knee.rotation.x = Math.max(0, s) * .9; aL.knee.rotation.x = aR.knee.rotation.x = hold ? 0 : -.35;
      parts.forEach((p, i) => { let a = Math.max(0, Math.min(1, k2 * 2 - i / parts.length)); a = a * a * (3 - 2 * a); p.position.lerpVectors(p.lie, p.home, a); p.position.y += Math.sin(Math.PI * a) * 3.4 + a * b; const o = 1 - a; p.rotation.set(rot[i][0] * a + p.turn[0] * o + o * a * 9, p.turn[1] * o, rot[i][2] * a + p.turn[2] * o); });
    };
  }
  const wheel4 = (g, r, xs, zs, w = .34) => { const a = []; for (const x of xs) for (const z of zs) { const h = G(g, x, r, z), c = C(h, r, r, w, "#1a2233", 0, 0, 0, 18); c.rotation.z = Math.PI / 2; c.position.y = 0; const e = C(h, r * .5, r * .5, w + .06, "#f1eee8", 0, 0, 0, 12); e.rotation.z = Math.PI / 2; e.position.y = 0; for (let i = 0; i < 2; i++) { const b = B(h, w + .1, r * 1.5, .1, "#8a93a6"); b.position.y = 0; b.rotation.x = i * Math.PI / 2; } a.push(h); } return d => a.forEach(h => h.rotation.x = d / r); };
  /* a wave of beads with encrypted bits and a padlock at its head */
  function wave(i, c1, c2, lift) {
    const g = G(city), at = V(0, 0, 0), a = roof(i), b = roof(i + 1), n = 96, o = new THREE.Object3D(), mk = c => { const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.42, 1), new THREE.MeshBasicMaterial({ color: c }), n); m.frustumCulled = false; g.add(m); return m; }, beads = [mk(c1), mk(c2)], side = V(b.z - a.z, 0, a.x - b.x).normalize();
    const pos = (f, v) => v.set(a.x + (b.x - a.x) * f, a.y + 1 + (b.y - a.y) * f + Math.sin(Math.PI * f) * lift, a.z + (b.z - a.z) * f), q = V(0, 0, 0); pos(0, at);
    const bits = [...Array(7)].map((_, k) => { const m = plate(g, 1.5, 1.5, text("01"[k % 2], k % 2 ? c1 : c2, "#ffffff"), 0, 0, 0); m.material.side = THREE.DoubleSide; return m; });
    const lock = G(g); B(lock, 1.9, 1.5, .8, "#f5b83d", 0, -.75); T(lock, .6, .16, "#dfe5ee", 0, .8, 0, 0, 0, Math.PI); for (const x of [-.6, .6]) C(lock, .16, .16, .3, "#dfe5ee", x, .6); S(lock, .22, "#1a2233", 0, .1, .4, 1); B(lock, .16, .5, .1, "#1a2233", 0, -.45, .4);
    const rings = [0, 1, 2].map(() => { const m = T(g, 1, .05, new THREE.MeshBasicMaterial({ color: c1, transparent: true, opacity: .6 }), 0, 0, 0, Math.PI / 2); return m; });
    return { g, at, w: 0, pos, go(f, time, dir, w) {
      pos(f, at); for (let k = 0; k < n; k++) { const s = k / (n - 1), d = (f - s) * dir, near = d < -.01 ? 0 : Math.exp(-d * d * 14), sw = Math.sin(s * 62 - time * 6); pos(s, q); beads.forEach((m, j) => { const h = j ? -sw : sw; o.position.set(q.x + side.x * h * .8, q.y + h * 1.9, q.z + side.z * h * .8); o.scale.setScalar(Math.max(.001, near * w * (j ? .8 : 1))); o.updateMatrix(); m.setMatrixAt(k, o.matrix); }); } beads.forEach(m => m.instanceMatrix.needsUpdate = true);
      lock.position.copy(at); lock.scale.setScalar(w * 1.35); lock.rotation.y = Math.sin(time * 1.5) * .5; lock.position.y += 1 + Math.sin(time * 2) * .2;
      bits.forEach((m, k) => { const s = f - dir * (k + 1) * .055; m.visible = s > 0 && s < 1; pos(Math.max(0, Math.min(1, s)), m.position); m.position.y += 3 + Math.sin(time * 3 + k) * .5; m.scale.setScalar(w); m.rotation.y = Math.sin(time * 2 + k) * .4; });
      rings.forEach((m, k) => { const e = (time * .5 + k / 3) % 1; pos(f > .9 ? 1 : 0, m.position); m.scale.setScalar(1.5 + e * 6); m.material.opacity = (1 - e) * .7 * w * (f < .12 || f > .9 ? 1 : 0); });
    } };
  }

  const trips = [
    onRoad(0, g => { /* mobile robot with an arm on top */
      B(g, 1.7, .95, 2.7, "#f58e37", 0, .5); B(g, 1.74, .14, 2.74, "#0e1a2e", 0, .5); B(g, 1.5, .16, 2.4, "#25304f", 0, 1.45); for (const s of [-1, 1]) plate(g, 2.3, .46, text("KEP Labs", "#0e1a2e", "#ffffff"), s * .88, 1.2, 0, s * Math.PI / 2); B(g, 1, .22, .08, "#0e1a2e", 0, .72, 1.36); for (const x of [-.3, .3]) S(g, .09, L("#5fe3ff"), x, .83, 1.4, 1);
      const roll = wheel4(g, .46, [-.95, .95], [-.85, .85]), a = G(g, 0, 1.61, -.35), move = arm(a, "#ffb35c", .48), mast = C(g, .04, .04, .8, "#8a93a6", .55, 1.61, .85, 6); C(g, .2, .2, .16, "#1a2540", .55, 2.4, .85, 12);
      return (d, time) => { roll(d); move(time * 1.5); };
    }, 1.95),
    wave(1, "#19b8d6", "#7a5cff", 9),
    flight(2, 7, 2.2, g => { /* atom */
      const n = G(g); [["#ff7d5c", 0, .2, .1], ["#5f9bff", .24, -.06, .1], ["#ff7d5c", -.2, -.12, .14], ["#5f9bff", 0, .02, -.24], ["#ff7d5c", .12, .12, -.1], ["#5f9bff", -.16, .14, -.1]].forEach(([c, x, y, z]) => S(n, .26, c, x, y, z, 1));
      const r = [0, 1, 2].map(i => { const h = G(g); h.rotation.set(0, 0, i * Math.PI / 3); const o = G(h); o.scale.set(1, .42, 1); T(o, 1.7, .045, "#7a5cff"); return [o, S(g, .17, L("#ffb35c"), 0, 0, 0, 1), i]; });
      return (f, time) => { n.rotation.set(time, time * 1.3, 0); g.rotation.y = Math.sin(time * .7) * .5; r.forEach(([o, e, i]) => { const a = time * 3.4 + i * 2, x = Math.cos(a) * 1.7, y = Math.sin(a) * 1.7 * .42, b = i * Math.PI / 3; e.position.set(x * Math.cos(b) - y * Math.sin(b), x * Math.sin(b) + y * Math.cos(b), 0); }); };
    }, 11),
    wave(3, "#7a5cff", "#ff7ab8", 7),
    flight(4, 7, 2.1, g => { /* research satellite with a scanning beam */
      B(g, .9, 1, .9, "#e9b44c", 0, -.5); B(g, .94, .2, .94, "#0e1a2e", 0, -.1); for (const x of [-1, 1]) { B(g, .4, .08, .08, "#8a93a6", x * .62, 0); B(g, 1.7, .9, .06, "#2f5fbf", x * 1.65, -.45); for (let i = 0; i < 3; i++) B(g, .04, .9, .08, "#bcd0f5", x * (1.1 + i * .55), -.45); }
      const d = put(g, new THREE.SphereGeometry(.55, 18, 6, 0, TAU, 0, 1.1), new THREE.MeshLambertMaterial({ color: "#f4f6f9", side: THREE.DoubleSide }), 0, 1.05, 0); d.rotation.x = Math.PI; C(g, .03, .03, .5, "#8a93a6", 0, .5, 0, 6); plate(g, .8, .42, text("KEP", "#0e1a2e", "#ffc06f"), 0, .22, .46);
      const beam = put(g, new THREE.ConeGeometry(1.7, 5, 24, 1, true), new THREE.MeshBasicMaterial({ color: "#5fe3ff", transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide }), 0, -3, 0);
      return (f, time) => { g.rotation.set(0, Math.sin(time * .6) * .5, Math.sin(time) * .08); beam.scale.set(1 + Math.sin(time * 3) * .15, 1, 1 + Math.sin(time * 3) * .15); };
    }, 11),
    onRoad(5, g => { /* three robots keep their distance and plan together */
      const bots = [["#8a3fd1", 0, 1.5], ["#f58e37", -1.15, -1], ["#1f8fd0", 1.15, -1]].map(([c, x, z], i) => { const b = G(g, x, 0, z); C(b, .72, .8, .55, c, 0, .28, 0, 18); C(b, .74, .74, .1, "#0e1a2e", 0, .83, 0, 18); C(b, .3, .34, .3, "#f4f6f9", 0, .93, 0, 14); const l = B(b, .5, .16, .12, L("#5fe3ff"), 0, 1.25, 0); plate(b, .9, .34, text("R" + (i + 1), "#0e1a2e", "#ffffff"), .83, .55, 0, Math.PI / 2); plate(b, .9, .34, text("R" + (i + 1), "#0e1a2e", "#ffffff"), -.83, .55, 0, -Math.PI / 2); const roll = wheel4(b, .26, [-.6, .6], [0], .2); return [b, l, roll, z, x]; });
      const links = [[0, 1], [0, 2], [1, 2]].map(([a, b]) => { const m = B(g, .07, .07, 1, L("#b79bff")); m.userData.k = [a, b]; return m; }), u = V(0, 0, 0);
      return (d, time) => { bots.forEach(([b, l, roll, z, x], i) => { b.position.z = z + Math.sin(d * .35 + i * 2) * .3; b.position.x = x + Math.sin(d * .25 + i) * .12; l.rotation.y = time * 5; roll(d); }); links.forEach(m => { const a = bots[m.userData.k[0]][0].position, b = bots[m.userData.k[1]][0].position; m.position.set((a.x + b.x) / 2, 1.42, (a.z + b.z) / 2); u.copy(b).sub(a); m.scale.z = u.length(); m.rotation.y = Math.atan2(u.x, u.z); }); };
    }, 1.9),
    onRoad(6, g => { /* thrown balls push the cart forward; a flywheel shows moment of inertia */
      B(g, 1.6, .85, 3, "#1f6f78", 0, .45); for (const s of [-1, 1]) plate(g, 2.7, .42, text("Action = Reaction", "#0e3a40", "#ffffff"), s * .83, 1.05, 0, s * Math.PI / 2);
      const roll = wheel4(g, .42, [-.9, .9], [-1, 1]), fw = G(g, 0, 2.85, .45), rim = T(fw, 1.2, .2, "#f58e37", 0, 0, 0, 0, Math.PI / 2); S(fw, .28, "#0e3a40"); for (let i = 0; i < 3; i++) { const b = B(fw, .14, 2.3, .14, "#e8edf2"); b.position.y = 0; b.rotation.x = i * Math.PI / 3; } for (const x of [-.32, .32]) { const p = B(g, .1, 1.7, .22, "#0e3a40", x, 1.25, .45); }
      const gun = C(g, .3, .36, 1.3, "#25304f", 0, 0, 0, 14); gun.rotation.x = Math.PI / 2; gun.position.set(0, 1.62, -1.4); const balls = [0, 1, 2].map(i => S(g, .27, L(["#ff7d5c", "#ffb35c", "#6fd3ff"][i]), 0, 1.3, -2, 1));
      return (d, time, f) => { roll(d); const on = f > .005 && f < .995; fw.rotation.x = on ? d * .9 : time * .8; balls.forEach((b, i) => { const k = (time * .9 + i / 3) % 1; b.visible = on; b.position.set(0, 1.62 - k * k * 1.36, -2.1 - k * 4.6); }); };
    }, 1.85),
    flight(7, 8, 2.1, g => { /* research drone with a sample flask */
      const k = "#1a2540", rot = []; B(g, 1.3, .36, .9, "#f4f6f9", 0, 0); B(g, 1.32, .12, .92, "#f58e37", 0, .1); for (const x of [-1, 1]) for (const z of [-1, 1]) { const r = B(g, 1.25, .09, .12, k, x * .72, .2, z * .5); r.rotation.y = -x * z * .6; const h = G(g, x * 1.25, .36, z * .88); C(h, .08, .08, .2, k, 0, -.12, 0, 8); B(h, 1.15, .03, .14, "#5d6b86", 0, .08); rot.push(h); }
      for (const x of [-.2, .2]) C(g, .02, .02, .7, k, x, -.7, 0, 5); C(g, .5, .55, .1, "#ffffff", 0, -1.75, 0, 16).material = glass("#dff4ff", .5); const f1 = C(g, .16, .56, .85, "#fff", 0, -1.62, 0, 16); f1.material = glass("#dff4ff", .5); C(g, .38, .53, .36, L("#28d17c"), 0, -1.6, 0, 16); C(g, .18, .18, .1, k, 0, -.78, 0, 10);
      return (f, time, q, dir) => { g.rotation.set(.12, Math.atan2(q.x - g.position.x, q.z - g.position.z), Math.sin(time * 2) * .06); rot.forEach((h, i) => h.rotation.y = time * 26 * (i % 2 ? 1 : -1)); };
    }, 11),
    onRoad(8, g => { /* humanoid holding the shop's QR code up */
      const run = humanoid(g, "#0f9d70", text("QR", "#0f9d70", "#ffffff")), s = G(g, 0, 3.15, 0); B(s, .16, 2.3, 2.3, "#ffffff", 0, .15); B(s, .2, .34, 2.3, "#0f9d70", 0, 2.45); for (const x of [-1, 1]) { const m = panel(s, 2.1, 2.1, qrTex, x * .09, 1.3, 0); m.rotation.y = x * Math.PI / 2; }
      return (d, time, f) => { s.rotation.y = Math.atan2(camP.x - g.position.x, camP.z - g.position.z) - g.rotation.y - Math.PI / 2; run(d, time, f > .005 && f < .995, 1, true); };
    }, 1.75),
    (() => { /* the paper rocket */
      const dots = [...Array(12)].map((_, k) => { const m = S(city, .2, new THREE.MeshBasicMaterial({ color: "#ffffff" }), 0, 0, 0, 1); m.visible = false; return m; });
      const me = flight(9, 7, 2.5, g => { const b = G(g), m = plane(b, 1); const fold = B(b, .08, .06, 2.6, "#f58e37", 0, .06, .1); for (const s of [-1, 1]) { const p = plate(b, .95, .42, text("KEP", "#ffffff", "#c45f10"), s * .72, .22, -.75); p.rotation.set(-Math.PI / 2, s * .22, -Math.PI / 2); } return (f, time, q, dir) => { g.lookAt(q); if (dir < 0) g.rotateY(Math.PI); b.rotation.z = dir * (.55 + Math.sin(f * Math.PI * 4) * .35); b.position.y = Math.sin(time * 3) * .06; }; }, 7), go = me.go;
      me.go = (f, time, dir, w) => { go(f, time, dir, w); dots.forEach((m, k) => { const s = f - dir * (.04 + k * .022); m.visible = w > .3 && f > .01 && f < .99 && s > 0 && s < 1; if (m.visible) { me.pos(s, m.position); m.scale.setScalar(1 - k / 14); } }); }; me.off = () => dots.forEach(m => m.visible = false); return me;
    })(),
    flight(10, 16, 2.3, g => { /* an open book of ideas, flapping its pages */
      const c = G(g); B(c, .16, .14, 1.9, "#0e1a2e", 0, -.05); const wings = [-1, 1].map(s => { const h = G(c); B(h, 1.35, .09, 1.95, "#f58e37", s * .7, -.04); for (let i = 0; i < 3; i++) B(h, 1.25, .05, 1.8, ["#ffffff", "#eef1f6", "#ffffff"][i], s * .66, .05 + i * .06); for (let i = 0; i < 4; i++) B(h, .85, .02, .07, "#8a93a6", s * .66, .23, -.55 + i * .36); return [h, s]; });
      const b = G(g, 0, 1.55, 0); S(b, .42, L("#ffd25e"), 0, .2, 0, 2); C(b, .2, .24, .35, "#8a93a6", 0, -.45, 0, 10); const rays = G(b, 0, .2, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, m = B(rays, .07, .26, .07, L("#ffd25e")); m.position.set(Math.cos(a) * .72, Math.sin(a) * .72, 0); m.rotation.z = a - Math.PI / 2; }
      return (f, time, q, dir) => { g.rotation.set(.35, Math.sin(time * .5) * .25, 0); wings.forEach(([h, s]) => h.rotation.z = s * (.28 + Math.sin(time * 4) * .22)); rays.rotation.z = time * .5; };
    }, 11),
    flight(11, 26, 2.2, g => { /* rocket to Vision 2030: climbs, tips over and lands upright */
      const k = rocket(g), fl = put(g, new THREE.ConeGeometry(.36, 1.7, 12), new THREE.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: .9 }), 0, -.7, 0), fi = put(g, new THREE.ConeGeometry(.18, 1, 10), new THREE.MeshBasicMaterial({ color: "#fff3c4" }), 0, -.35, 0); fl.rotation.x = fi.rotation.x = Math.PI; for (const s of [0, Math.PI]) { const h = G(k); h.rotation.y = s; plate(h, .62, .3, text("KEP", "#f6f7fa", "#0e1a2e"), 0, 1.35, .585); }
      return (f, time, q, dir) => { const on = f > .004 && f < .996, lean = Math.sin(Math.PI * f); g.rotation.set(0, 0, .55 * lean * dir); fl.visible = fi.visible = on; const p = 1 + Math.sin(time * 40) * .18; fl.scale.set(1, p, 1); fl.position.y = -.05 - .85 * p; fi.position.y = -.5; };
    }, 9)
  ];
  /* the KEP robot greets visitors on the plaza in front of KEP HQ */
  const greeter = G(city, -7, .5, 7.5); { const run = humanoid(greeter, "#f58e37", text("KEP", "#0e1a2e", "#ffc06f")); greeter.scale.setScalar(1.35); greeter.rotation.y = .3; shadow(greeter, 1.1); spin.push(t => run(0, t, false, 1)); }
  /* evening light: travellers and models glow a little so that they stay readable */
  { const made = new Map(), lift = o => { if (!o.isMesh || !o.material.isMeshLambertMaterial || o.material.transparent) return; if (!made.has(o.material)) { const q = o.material, dull = q.emissive.getHex() === 0, m = new THREE.MeshStandardMaterial({ color: q.color, map: q.map, side: q.side, roughness: .38, metalness: .22, envMapIntensity: 1.1, emissive: dull ? q.color : q.emissive, emissiveIntensity: dull ? .24 : q.emissiveIntensity }); if (dull && q.map) m.emissiveMap = q.map; made.set(q, m); } o.material = made.get(o.material); }; city.traverse(lift); }
  trips.forEach(q => q.g.traverse(o => o.castShadow = false));
  /* ---------- the drone: one continuous flight over the lake, between the buildings and round KEP HQ ---------- */
  const PATH = [[88, 4.2, 73], [68, 3.4, 72], [44, 5.4, 72], [14, 7.5, 66], [-10, 6, 60], [-17, 9, 46], [-21, 10, 27], [-45, 9.5, 20], [-78, 12, 19], [-90, 17, 0], [-88, 20, -20], [-68, 15, -32], [-44, 11, -33], [-18, 11, -38], [4, 14, -48], [27, 14, -60], [28, 20, -88], [44, 32, -101], [72, 33, -102], [104, 27, -82], [108, 18, -52], [92, 13, -32], [60, 12, -31.5], [33, 12, -29], [28, 13, -12], [26, 15, 8], [10, 19, 20], [-12, 23, 14], [-25, 28, -8], [-14, 33, -34], [12, 36, -38], [27, 35, -14], [24, 31, 14], [2, 26, 27], [-34, 21, 25], [-80, 20, 52], [-90, 20, 82], [-62, 17, 122], [-22, 15, 104], [6, 13, 110], [22, 14, 134], [46, 13, 143], [62, 14, 127], [66, 12.5, 106], [75, 8.5, 91]];
  const fly = new THREE.CatmullRomCurve3(PATH.map(p => V(...p)), true, "centripetal"); fly.arcLengthDivisions = 1400; const flyL = fly.getLength();
  const drone = G(city), rotors = []; { const d = "#dfe4ea", k = "#1a2230"; drone.scale.setScalar(.62); const b = G(drone); B(b, 1, .34, 1.7, d, 0, -.1); B(b, .7, .16, 1.1, k, 0, .24, -.05); S(b, .2, k, 0, -.14, .86, 2); S(b, .09, L("#8fd0ff"), 0, -.14, 1.02, 1); B(b, 1.02, .07, .5, "#f58e37", 0, .06, -.4);
    for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const a = B(b, 1.5, .12, .16, d, x * .85, .06, z * .78); a.rotation.y = -x * z * .6; C(b, .13, .13, .34, k, x * 1.45, .02, z * 1.18, 10); const r = G(b, x * 1.45, .4, z * 1.18); B(r, 1.9, .02, .1, k); const q = C(r, .96, .96, .01, glass("#c9d6e6", .13), 0, 0, 0, 24); q.castShadow = false; rotors.push(r); S(b, .09, L(z > 0 ? "#ff3b2a" : "#3dff8a"), x * 1.45, -.1, z * 1.18, 1); B(b, .07, .4, .07, k, x * .9, -.42, z * .7); }
    drone.body = b; drone.traverse(o => o.castShadow = false); }
  let du = 0, dv = 0, droneShower = false, rainOn = false, hudAt = 0; const dA = V(0, 0, 0), dB = V(0, 0, 0), dC = V(0, 0, 0);
  function pilot(dt, time) { /* slows in turns, speeds up on the straights */
    fly.getPointAt(du, dA); fly.getTangentAt(du, dB); fly.getTangentAt((du + 9 / flyL) % 1, dC); const bend = dB.angleTo(dC), want = 21 - Math.min(10, bend * 17); dv += (want - dv) * Math.min(1, dt * 1.2); du = (du + dv * dt / flyL) % 1;
    const turn = Math.atan2(dB.x * dC.z - dB.z * dC.x, dB.x * dC.x + dB.z * dC.z); drone.position.copy(dA); drone.position.y += Math.sin(time * 2.1) * .06; drone.rotation.y = Math.atan2(dB.x, dB.z); drone.body.rotation.z += (turn * .9 - drone.body.rotation.z) * Math.min(1, dt * 3); drone.body.rotation.x = .06 + dv * .007; rotors.forEach((r, i) => r.rotation.y = time * (i % 2 ? 41 : -41));
    droneShower = du > .40 && du < .72; } trips[0].go(0, 0, 1, 1);
  /* camera at each stop: where it stands and what it looks at, from the air and from the street */
  const VIEW = { hq: [[17, 47, 68], [0, 12, -8]], kls: [[-27, 33, 8], [-58, 7, -60]], qbitro: [[26, 34, -20], [45, 9, -74]], quanta: [[62, 36, -28], [85, 5, -79]], security: [[36, 25, -2], [49, 7, -46]], hardware: [[70, 29, 6], [83, 6, -48]], robotics: [[74, 41, 50], [60, 4, -1]], spandrya: [[-44, 31, 52], [-61, 6, -2]], techbench: [[-40, 23, 97], [-50, 6, 40]], qringet: [[24, 18, 84], [16, 8.5, 40]], getfilepilot: [[52, 18, 85], [60, 8.5, 40]], campus: [[-38, 32, 149], [-52, 4, 93]], vision: [[66, 27, 164], [36, 5, 108]] };
  const STREET = { hq: [5, 38, 0, -12, 13], kls: [-38, -35, -62, -66, 9], qbitro: [33, -50, 47, -76, 8], quanta: [70, -61, 88, -76, 5], security: [44, -30, 50, -46, 6], hardware: [76, -30, 84, -48, 6], robotics: [64, 20, 60, -8, 5], spandrya: [-52, 21, -62, -6, 6], techbench: [-38, 70, -54, 40, 5], qringet: [23, 70, 15, 38, 7], getfilepilot: [53, 70, 60, 38, 7], campus: [-50, 128, -52, 92, 4], vision: [50, 147, 40, 118, 5] };

  /* ---------- rooms ---------- */
  const things = { /* each builds one exhibit about 2 units tall and may return an animation */
    globe(g) { C(g, .5, .7, .2, "#25304f"); C(g, .08, .08, .5, "#25304f", 0, .2); const s = G(g, 0, 1.45, 0); S(s, .8, "#3f8fd0", 0, 0, 0, 2); for (const [a, b, r] of [[.3, .4, .42], [2.1, -.1, .5], [3.6, .5, .4], [5, -.4, .36]]) S(s, r, "#6fbf73", Math.cos(a) * .52, b * .8, Math.sin(a) * .52, 1); T(g, 1, .05, "#f58e37", 0, 1.45, 0, 0, .4); return t => s.rotation.y = t * .5; },
    beacon(g) { C(g, .35, .7, 1.7, "#f4f0ea", 0, 0, 0, 12); T(g, .56, .1, "#e8503a", 0, .5, 0, Math.PI / 2); T(g, .46, .1, "#e8503a", 0, 1.1, 0, Math.PI / 2); C(g, .55, .4, .12, "#25304f", 0, 1.7); S(g, .3, L("#ffe08a"), 0, 2.05); C(g, .05, .5, .4, "#e8503a", 0, 2.3); const b = G(g, 0, 2.05, 0); for (const s of [1, -1]) { const c = put(b, new THREE.ConeGeometry(.5, 2.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }), s * 1.2, 0, 0); c.rotation.z = s * Math.PI / 2; } return t => b.rotation.y = t * .9; },
    gears(g) { const mk = (r, n, c, x, y) => { const h = G(g, x, y, 0); const d = C(h, r, r, .35, c, 0, 0, 0, 24); d.rotation.x = Math.PI / 2; d.position.y = 0; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = B(h, .26, .3, .35, c); q.position.set(Math.cos(a) * (r + .1), Math.sin(a) * (r + .1), 0); q.rotation.z = a; } const e = C(h, r * .4, r * .4, .4, "#25304f", 0, 0, 0, 16); e.rotation.x = Math.PI / 2; e.position.y = 0; return h; }; const a = mk(.72, 10, "#f58e37", -.35, .95), b = mk(.46, 7, "#5f7fbf", .82, 1.75); return t => { a.rotation.z = t * .7; b.rotation.z = -t * 1; }; },
    laptop(g, p) { B(g, 2, .12, 1.3, "#aab2c4", 0, 0, .3); B(g, 1.7, .02, .7, "#3a4463", 0, .12, .2); const s = G(g, 0, .1, -.35); s.rotation.x = -.2; B(s, 2, 1.35, .08, "#2b3450"); const m = panel(s, 1.85, 1.18, loadImg(p.img), 0, .68, .06); m.material.transparent = false; },
    college(g) { B(g, 2.2, .15, 1.5, "#8a90a8"); B(g, 1.9, .9, 1, "#d3a06a", 0, .15); for (let i = 0; i < 4; i++) C(g, .08, .08, .8, "#f3e6d2", -.45 + i * .3, .15, .65, 8); const r = put(g, new THREE.ExtrudeGeometry(shape([[-.7, 0], [.7, 0], [0, .45]]), { depth: .5, bevelEnabled: false }), "#f3e6d2", 0, .95, .28); B(g, .5, .9, .5, "#dcab6c", 0, 1.05); const c = C(g, .02, .45, .5, "#b4532a", 0, 1.95, 0, 4); c.rotation.y = Math.PI / 4; windows(g, 2, 1, .2, .3, 1.5, 1, 0, .6, .5, 0, 1); },
    arm(g) { return arm(g, "#f58e37", .44); },
    bloch(g) { C(g, .4, .55, .2, "#2d2850"); C(g, .06, .06, .3, "#2d2850", 0, .2); const o = G(g, 0, 1.4, 0); put(o, new THREE.SphereGeometry(.95, 24, 16), glass("#b9a5ff", .28), 0, 0, 0); T(o, .95, .025, "#7a5cff", 0, 0, 0, Math.PI / 2); T(o, .95, .025, "#7a5cff"); C(o, .02, .02, 2.1, "#2d2850", 0, -1.05); const v = G(o); C(v, .05, .05, .8, L("#ff9d42")); const tip = C(v, 0, .15, .25, L("#ff9d42"), 0, .75); return t => { v.rotation.z = .9 + Math.sin(t * .5) * .5; o.rotation.y = t * .8; }; },
    chandelier(g) { for (const x of [-.95, .95]) C(g, .05, .05, 2.5, "#25304f", x); B(g, 2.1, .12, .5, "#25304f", 0, 2.5); const o = G(g, 0, 0, 0), gold = "#e9b44c"; [[.75, 2.25], [.62, 1.75], [.5, 1.25], [.36, .8]].forEach(([r, y]) => C(o, r, r, .1, gold, 0, y, 0, 20)); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; C(o, .025, .025, 1.5, "#f6d58e", Math.cos(a) * .34, .8, Math.sin(a) * .34, 6); } C(o, .22, .26, .4, L("#b9a5ff"), 0, .35, 0, 12); return t => o.rotation.y = t * .4; },
    books(g) { [["#7a5cff", 1.7, .1], ["#f58e37", 1.5, -.12], ["#2f7bff", 1.6, .2]].forEach(([c, w, r], i) => { const b = G(g, 0, i * .32, 0); b.rotation.y = r; B(b, w, .3, 1.15, c); B(b, w - .1, .2, 1.12, "#fdf6e6", .08, .05, .04); }); const a = G(g, 0, 1.65, 0); S(a, .17, L("#ffb35c")); const r = [0, 1, 2].map(i => { const h = G(a); h.rotation.set(Math.PI / 2 - .3, 0, i * TAU / 6); T(h, .6, .025, "#7a5cff"); const e = S(h, .08, L("#b9a5ff"), 0, 0, 0, 1); return e; }); return t => r.forEach((e, i) => e.position.set(Math.cos(t * 2 + i) * .6, Math.sin(t * 2 + i) * .6, 0)); },
    cradle(g) { B(g, 2.3, .15, 1.1, "#25304f"); for (const x of [-1, 1]) for (const z of [-.4, .4]) C(g, .04, .04, 1.9, "#c6d4d6", x, .15, z, 6); for (const z of [-.4, .4]) B(g, 2.08, .07, .07, "#c6d4d6", 0, 2, z); const b = [...Array(5)].map((_, i) => { const h = G(g, (i - 2) * .36, 2, 0); C(h, .012, .012, 1.3, "#c6d4d6", 0, -1.3, 0, 4); S(h, .18, i ? "#e6eeee" : "#f58e37", 0, -1.4); return h; }); return t => { const s = Math.sin(t * 3.4); b[0].rotation.z = Math.min(0, -s) * .7; b[4].rotation.z = Math.max(0, -s) * .7; }; },
    orrery(g) { C(g, .4, .6, .2, "#1f3a4f"); C(g, .06, .06, 1.1, "#e9b44c", 0, .2); S(g, .36, L("#ffb35c"), 0, 1.45); const a = [[.7, .13, "#6fd3ff", 1.6], [1.02, .18, "#ff7d5c", 1], [1.36, .15, "#8ed08a", .65]].map(([d, r, c, v]) => { const h = G(g, 0, 1.45, 0); B(h, d, .03, .03, "#e9b44c", d / 2, -.02); S(h, r, c, d, 0, 0, 1); return [h, v]; }); return t => a.forEach(([h, v]) => h.rotation.y = t * v); },
    board(g) { for (const x of [-.9, .9]) B(g, .1, 2.1, .1, "#a0703f", x); B(g, 2.1, 1.4, .1, "#a0703f", 0, .75); panel(g, 1.95, 1.25, tex(390, 250, (c, W, H) => { c.fillStyle = "#1f4a45"; c.fillRect(0, 0, W, H); c.strokeStyle = "#e8f4ee"; c.lineWidth = 5; c.beginPath(); for (let x = 20; x < 370; x += 3) c.lineTo(x, 155 - Math.sin(x / 26) * 48); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(20, 40); c.lineTo(20, 220); c.moveTo(20, 155); c.lineTo(374, 155); c.stroke(); c.fillStyle = "#ffd58a"; c.font = "600 34px Outfit,sans-serif"; c.fillText("F = ma", 230, 62); }), 0, 1.45, .07); },
    qrstand(g) { B(g, 1.3, .14, .9, "#0f9d70"); const s = G(g, 0, .14, -.1); s.rotation.x = -.14; B(s, 1.9, 2.2, .1, "#ffffff"); B(s, 1.9, .4, .12, "#0f9d70", 0, 1.8); panel(s, 1.55, 1.55, qrTex, 0, .92, .07); },
    pay(g) { const ph = G(g, -.45, 0, 0); ph.rotation.set(-.15, .2, 0); B(ph, 1, 2, .14, "#1a2233"); panel(ph, .88, 1.8, tex(176, 360, (c, W, H) => { c.fillStyle = "#f2fbf7"; c.fillRect(0, 0, W, H); c.fillStyle = "#0f9d70"; c.beginPath(); c.arc(88, 125, 46, 0, 7); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 11; c.beginPath(); c.moveTo(66, 127); c.lineTo(83, 144); c.lineTo(112, 108); c.stroke(); c.fillStyle = "#0e1a2e"; c.textAlign = "center"; c.font = "700 34px Outfit,sans-serif"; c.fillText("Paid", 88, 215); c.fillStyle = "#cfe9de"; c.fillRect(24, 250, 128, 16); c.fillStyle = "#0f9d70"; c.fillRect(24, 250, 86, 16); }), 0, 1, .08); const c = B(g, 1.1, .7, .05, "#f58e37", .75, .5, .35); c.rotation.set(-.3, -.4, .2); return t => c.position.y = .85 + Math.sin(t * 1.6) * .1; },
    printer(g) { B(g, 2, .95, 1.4, "#eef1ee", 0, .1); B(g, 2.06, .25, 1.46, "#0f9d70", 0, 1); B(g, 1.5, .1, .3, "#26364a", 0, .62, .6); const b = B(g, 1.3, 1, .06, "#fff", 0, 1.2, -.4); b.rotation.x = -.25; B(g, .12, .12, .05, L("#7dffbf"), .8, .85, .7); const s = B(g, 1.2, .03, 1.1, "#ffffff", 0, .5, .8); return t => { const k = (t * .4) % 1; s.position.z = .3 + Math.min(1, k * 1.4) * .85; s.visible = k < .92; }; },
    pages(g) { const mk = (l, c, x, z, r) => { const h = G(g, x, 0, z); h.rotation.y = r; B(h, 1.05, 1.45, .06, "#fff"); panel(h, 1.05, 1.45, tex(210, 290, (k, W, H) => { k.fillStyle = "#fff"; k.fillRect(0, 0, W, H); k.fillStyle = c; k.fillRect(0, 0, W, 96); k.fillStyle = "#fff"; k.font = "700 58px Outfit,sans-serif"; k.textAlign = "center"; k.fillText(l, W / 2, 68); k.fillStyle = "#d5dae4"; for (let i = 0; i < 5; i++) k.fillRect(24, 124 + i * 30, i === 4 ? 90 : 162, 13); }), 0, .725, .04); return h; }; const a = [mk("PDF", "#e8503a", -.6, 0, .25), mk("JPG", "#2f7bff", .6, -.1, -.25), mk("DOC", "#0f9d70", 0, .45, 0)]; return t => a.forEach((h, i) => h.position.y = .15 + Math.max(0, Math.sin(t * 1.4 + i * 2)) * .25); },
    convert(g) { B(g, 2.2, .3, 1.1, "#25304f"); const d = B(g, .9, 1.4, 1.1, "#e8503a", 0, .3); B(g, .5, .5, .05, L("#ffd58a"), 0, .9, .57); const f = [0, 1].map(i => sign(G(g), i ? "MP3" : "MP4", .62, .5, i ? "#0f9d70" : "#2f7bff", "#fff", 0, 0, 0).parent); return t => { const k = (t * .35) % 1; f[0].position.set(-1.5 + Math.min(k * 2, 1) * 1.4, .62, .1); f[0].visible = k < .5; f[1].position.set(Math.max(0, k * 2 - 1) * 1.5, .62, .1); f[1].visible = k > .5; d.scale.x = .9 + (Math.abs(k - .5) < .1 ? .12 : 0); }; },
    bot(g) { C(g, .45, .7, .5, "#aab2c4"); const h = G(g, 0, 1.25, 0); B(h, 1.6, 1.15, 1.1, "#eef1f5", 0, -.55); B(h, 1.3, .7, .06, "#1a2233", 0, -.35, .56); const e = [-.3, .3].map(x => S(h, .13, L("#6fd3ff"), x, 0, .6, 1)); C(h, .04, .04, .4, "#aab2c4", 0, .6); S(h, .12, L("#ff9d42"), 0, 1.08, 0, 1); for (const x of [-.88, .88]) { const c = C(h, .22, .22, .16, "#e8503a", x, 0, 0, 14); c.rotation.z = Math.PI / 2; c.position.y = 0; } return t => { h.rotation.y = Math.sin(t * .8) * .45; e.forEach(m => m.scale.y = (t % 3.4) < .12 ? .1 : 1); }; },
    rover(g) { B(g, 1.7, .35, 1, "#f58e37", 0, .45); B(g, 1.1, .3, .7, "#25304f", -.1, .8); const w = []; for (const x of [-.65, 0, .65]) for (const z of [-.6, .6]) { const c = C(g, .3, .3, .22, "#1a2233", x, .2, z, 12); c.rotation.x = Math.PI / 2; } C(g, .05, .05, .8, "#aab2c4", .45, 1.1); const h = G(g, .45, 2, 0); B(h, .55, .32, .4, "#eef1f5", 0, -.16); S(h, .11, L("#6fd3ff"), .1, 0, .22, 1); const s = B(g, .9, .05, 1.2, "#2f5fbf", -.5, 1.15); s.rotation.z = .2; return t => h.rotation.y = Math.sin(t) * .8; },
    tea(g) { C(g, 1.05, .8, .12, "#f7f2e8", 0, 0, 0, 24); C(g, .72, .45, .95, "#f58e37", 0, .12, 0, 20); C(g, .62, .62, .04, "#8a4a22", 0, 1.05, 0, 20); T(g, .32, .08, "#f58e37", .78, .65, 0); const p = [0, 1, 2].map(i => put(g, new THREE.IcosahedronGeometry(.16, 1), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: .4, depthWrite: false }), 0, 0, 0)); return t => p.forEach((m, i) => { const k = (t * .3 + i / 3) % 1; m.position.set(Math.sin(k * 6 + i) * .15, 1.2 + k * 1.2, 0); m.material.opacity = .45 * (1 - k); m.scale.setScalar(.6 + k); }); },
    cap(g) { const h = G(g, 0, .3, 0); C(h, .72, .78, .6, "#1a2540", 0, 0, 0, 16); const b = B(h, 2, .12, 2, "#25345a", 0, .6); b.rotation.y = Math.PI / 4; S(h, .09, "#f58e37", 0, .76, 0, 1); B(h, .05, .03, 1.1, "#f58e37", .35, .73, .38).rotation.y = .75; C(h, .03, .1, .6, "#f58e37", .75, .15, .78, 8); return t => { h.position.y = .45 + Math.sin(t * 1.3) * .12; h.rotation.y = Math.sin(t * .5) * .4; }; },
    postbox(g) { C(g, .62, .68, .2, "#1a2233"); C(g, .58, .58, 1.5, "#d63c2a", 0, .2, 0, 18); C(g, .68, .68, .14, "#b02c1c", 0, 1.7, 0, 18); put(g, new THREE.SphereGeometry(.62, 18, 8, 0, TAU, 0, Math.PI / 2), "#d63c2a", 0, 1.84, 0); B(g, .62, .1, .1, "#1a2233", 0, 1.42, .55); const l = B(g, .55, .38, .03, "#ffffff", 0, 1.4, .8); l.rotation.x = -1.2; return t => l.position.z = .62 + Math.abs(Math.sin(t)) * .35; },
    rocket(g) { const k = rocket(g); k.scale.setScalar(.78); k.position.y = .25; C(g, 1, 1.15, .25, "#25304f"); return t => k.position.y = .35 + Math.sin(t * 1.4) * .12; },
    chip(g) { const k = chip(g); k.scale.setScalar(.62); k.position.y = 1.1; k.rotation.x = .5; C(g, .1, .1, 1, "#25304f"); return t => k.rotation.y = t * .5; },
    bull(g) { const b = bull(g); b.scale.setScalar(.72); return t => b.userData.head.rotation.x = Math.sin(t * 1.1) * .12; },
    dial(g) { C(g, .7, .9, .2, "#232a55"); C(g, .08, .08, .5, "#232a55", 0, .2); return dial(G(g, 0, 1.65, 0), .95); },
    phone(g) { B(g, 1.7, .5, 1.3, "#0f9d70"); const top = B(g, 1.2, .5, .9, "#13b581", 0, .5, -.1); const d = C(g, .42, .42, .08, "#f7f2e8", 0, 0, 0, 20); d.position.set(0, .72, .42); d.rotation.x = 1.1; const h = G(g, 0, 1.25, -.1); B(h, 1.8, .2, .3, "#0b7a57", 0, 0); for (const x of [-.75, .75]) C(h, .3, .26, .28, "#0b7a57", x, -.22, 0, 14); return t => { h.rotation.z = (t % 3) < .8 ? Math.sin(t * 45) * .05 : 0; h.position.y = (t % 3) < .8 ? 1.32 : 1.25; }; },
    pin(g) { const m = B(g, 2.2, .1, 1.7, "#f0e6cf"); B(g, .22, .02, 1.7, "#8fb9d8", -.4, .1); B(g, 2.2, .02, .2, "#e0b06a", 0, .105, .35); const h = G(g, .3, .1, 0); S(h, .48, "#e8503a", 0, 1.35); const c = C(h, .42, 0, 1.15, "#e8503a", 0, .02, 0, 16); S(h, .2, "#ffffff", 0, 1.4, .34); return t => h.position.y = .12 + Math.abs(Math.sin(t * 2)) * .25; }
      ,lock(g) { B(g, 1.9, 1.5, .8, "#f5b83d", 0, .2); T(g, .6, .16, "#dfe5ee", 0, 1.75, 0, 0, 0, Math.PI); S(g, .2, "#1a2233", 0, 1.05, .42, 1); B(g, .15, .45, .08, "#1a2233", 0, .55, .42); const h = G(g, 0, 1, 0), b = [...Array(10)].map((_, i) => sign(h, "01"[i % 2], .36, .36, null, i % 2 ? "#7fd4ff" : "#c9b8ff", 0, 0, 0)); return t => b.forEach((m, i) => { const a = i / 10 * TAU + t * .6; m.position.set(Math.cos(a) * 1.55, Math.sin(t + i) * .5 + .1, Math.sin(a) * 1.55); }); }
  };
  const wrap = (c, s, x, y, w, lh, max = 9) => { let l = ""; for (const k of s.split(" ")) { if (c.measureText(l + k).width > w) { c.fillText(l, x, y); y += lh; l = ""; if (!--max) return y; } l += k + " "; } c.fillText(l, x, y); return y + lh; };
  /* what stands on the demonstration platform and beside the applications screen in each building */
  const EXHIBIT = { hq: ["globe", "laptop"], kls: ["arm", "rover"], qbitro: ["dial", "laptop"], quanta: ["bloch", "books"], security: ["lock", "chip"], hardware: ["chandelier", "bloch"], robotics: ["arm", "rover"], spandrya: ["cradle", "orrery"], techbench: ["chip", "gears"], qringet: ["printer", "qrstand"], getfilepilot: ["convert", "pages"], campus: ["cap", "college"], vision: ["rocket", "globe"] };
  /* the view through the glass: the campus and the city at dusk */
  let duskTex; const outside = () => duskTex ||= tex(2048, 700, (c, W, H) => { const q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, "#0c1a33"); q.addColorStop(.5, "#1f3c68"); q.addColorStop(.72, "#4f6c98"); q.addColorStop(.8, "#a98a7c"); q.addColorStop(.82, "#16263f"); q.addColorStop(1, "#0c1728"); c.fillStyle = q; c.fillRect(0, 0, W, H); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { const w = 26 + r() * 70, h = 30 + r() ** 2 * 170, x = r() * W, y = H * .84 - h; c.fillStyle = ["#13233c", "#182b48", "#101d33"][i % 3]; c.fillRect(x, y, w, h); for (let a = x + 6; a < x + w - 8; a += 11) for (let b = y + 8; b < H * .84; b += 14) if (r() > .55) { c.fillStyle = r() > .4 ? "#ffd59a" : "#dbe8ff"; c.globalAlpha = .35 + r() * .6; c.fillRect(a, b, 6, 6); c.globalAlpha = 1; } } for (let i = 0; i < 260; i++) { c.fillStyle = "#ffb765"; c.globalAlpha = r(); c.beginPath(); c.arc(r() * W, H * (.85 + r() * .14), 1.5 + r() * 2, 0, 7); c.fill(); } c.globalAlpha = 1; });
  const rooms = {};
  function room(i) {
    const p = TOWERS[i]; if (rooms[p.id]) return rooms[p.id];
    const ac = DISTRICTS[p.district].c, s = new THREE.Scene(), anim = [], spots = [], hit = [], dk = "#1b2739", wh = "#eef2f7";
    s.background = new THREE.Color("#0c1626"); s.add(new THREE.HemisphereLight("#e6efff", "#98a0b0", 1.02));
    const key = new THREE.DirectionalLight("#fff4e6", 1.75); key.position.set(-6, 20, 12); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = .05; key.shadow.radius = 6; Object.assign(key.shadow.camera, { left: -20, right: 20, top: 16, bottom: -14, near: 1, far: 50 }); s.add(key);
    /* hall: polished floor, steel frame, full-height glass, gallery and light lines */
    const fl = tex(1024, 768, (c, W, H) => { c.fillStyle = "#aeb7c3"; c.fillRect(0, 0, W, H); for (let k = 0; k < 7; k++) { const x = (k + .5) / 7 * W, q = c.createLinearGradient(x - 60, 0, x + 60, 0); q.addColorStop(0, "#ffffff00"); q.addColorStop(.5, "#ffffff77"); q.addColorStop(1, "#ffffff00"); c.fillStyle = q; c.fillRect(x - 60, 0, 120, H); } const q = c.createLinearGradient(0, 0, 0, H * .5); q.addColorStop(0, "#3f6697bb"); q.addColorStop(1, "#3f669700"); c.fillStyle = q; c.fillRect(0, 0, W, H); c.strokeStyle = "#8f9aaa"; c.lineWidth = 2; for (let k = 0; k <= 12; k++) { c.beginPath(); c.moveTo(k * W / 12, 0); c.lineTo(k * W / 12, H); c.stroke(); } for (let k = 0; k <= 9; k++) { c.beginPath(); c.moveTo(0, k * H / 9); c.lineTo(W, k * H / 9); c.stroke(); } });
    const f0 = put(s, new THREE.PlaneGeometry(44, 40), campus.polish(new THREE.MeshStandardMaterial({ map: fl, roughness: .32, metalness: .1, envMapIntensity: .5 })), 0, 0, 7); f0.rotation.x = -Math.PI / 2; f0.castShadow = false; f0.receiveShadow = true; s.userData.floor = f0;
    const o = put(s, new THREE.PlaneGeometry(64, 22), new THREE.MeshBasicMaterial({ map: outside() }), 0, 9, -17); o.receiveShadow = false;
    for (let k = -9; k <= 9; k++) B(s, k % 3 ? .1 : .34, 13, k % 3 ? .16 : .42, k % 3 ? "#56647a" : dk, k * 2.2, 0, -12); for (const y of [0, 4.2, 8.6, 12.7]) B(s, 42, y % 4.2 ? .2 : .26, .3, dk, 0, y, -12);
    for (const x of [-19.5, 19.5]) { B(s, .3, 13, 40, wh, x, 0, 8).castShadow = false; for (let z = -8; z < 22; z += 6) B(s, .5, 13, .5, dk, x * .985, 0, z); }
    B(s, 42, .3, 40, "#27344a", 0, 13, 8).castShadow = false; for (let k = 0; k < 7; k++) { const l = B(s, .34, .1, 24, L("#eaf3ff"), -16 + k * 5.33, 12.86, 0); l.castShadow = false; } for (let k = 0; k < 6; k++) B(s, 40, .5, .4, dk, 0, 12.3, -10 + k * 5).castShadow = false;
    for (const x of [-1, 1]) { B(s, 9, .35, 6.4, "#cfd6df", x * 15, 7.2, -8.6); B(s, 9, .08, .08, "#dfe6ee", x * 15, 8.75, -5.5); put(s, new THREE.PlaneGeometry(9, 1.2), glass("#bfe0ff", .25), x * 15, 8.1, -5.45); B(s, 9, .1, .12, L(ac), x * 15, 7.2, -5.36); for (let k = 0; k < 3; k++) { const q = G(s, x * (12.4 + k * 2.6), 7.55, -8.3 - k % 2); C(q, .2, .24, 1, ["#22324c", "#dfe5ee", "#8a95a8"][k], 0, 0, 0, 10); S(q, .17, ["#8d5a3b", "#a9714b", "#6f4530"][k], 0, 1.2, 0, 1); } }
    /* laboratory benches with instruments */
    for (const x of [-1, 1]) for (const z of [-7.6]) { const b = G(s, x * 14.5, 0, z); B(b, 7, .14, 1.7, "#f4f6f9", 0, 1.35); B(b, 6.8, .6, 1.5, "#8793a5", 0, .7); for (const u of [-3.2, 3.2]) B(b, .14, 1.35, 1.5, dk, u); for (let k = 0; k < 3; k++) { const m = G(b, -2.2 + k * 2.1, 1.49, -.2); B(m, 1.5, .95, .08, dk, 0, .35); B(m, .2, .4, .1, dk); const q = panel(m, 1.36, .8, scope(k, ac), 0, .83, .05); q.material.transparent = false; } }
    const r0 = C(s, 4.5, 4.5, .06, ac, 0, 0, 1.4, 56); r0.castShadow = false; const r1 = C(s, 4.25, 4.25, .07, "#dfe5ec", 0, 0, 1.4, 56); r1.castShadow = false;
    const area = (w, h, d, x, y, z, id, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.rotation.y = ry; m.userData.i = id; s.add(m); hit.push(m); };
    /* glass screens */
    const screen = (k, w, h, x, y, z, ry, title, body) => { const g = G(s, x, y, z); g.rotation.y = ry; B(g, w + .24, h + .24, .1, "#0b1525", 0, -h / 2 - .12, -.09); B(g, w + .24, .1, .14, L(ac), 0, -h / 2 - .2, -.08); for (const u of [-w * .36, w * .36]) C(g, .05, .05, y - h / 2, "#8fa0b8", u, -y, -.1, 6);
      panel(g, w, h, tex(Math.round(w * 120), Math.round(h * 120), (c, W, H) => { const q = c.createLinearGradient(0, 0, W, H); q.addColorStop(0, "#0d2038"); q.addColorStop(1, "#122f52"); c.fillStyle = q; c.fillRect(0, 0, W, H); c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = "#8fd0ff"; c.font = "600 40px Outfit,sans-serif"; c.fillText(title, 36, 70); body(c, W, H); }), 0, 0, 0).material.transparent = false;
      area(w, h, .5, x, y, z, k, ry); spots[k] = { g, at: V(x, y + h / 2 + .25, z + .1), look: V(x, y, z), far: Math.max(w, h * 1.5) * (w < 4 ? 1.9 : 1.3), turn: ry, up: .4 }; };
    const lines = a => (c, W, H) => { let f = 36, L; const fit = () => { c.font = `500 ${f}px Outfit,sans-serif`; L = a.map(t => { const o = [""]; t.split(" ").forEach(w => { const k = o.length - 1; c.measureText(o[k] + w).width > W - 104 && o[k] ? o.push(w + " ") : o[k] += w + " "; }); return o; }); return L.reduce((n, o) => n + o.length * f * 1.22 + f * .42, 0) < H - 155; }; while (!fit() && f > 17) f -= 1; let y = 84 + f; L.forEach(o => { c.fillStyle = ac; c.fillRect(36, y - f * .62, 12, 12); c.fillStyle = "#eaf2ff"; o.forEach(t => { c.fillText(t, 66, y); y += f * 1.22; }); y += f * .42; }); }, para = (t, f = 35) => (c, W, H) => { c.fillStyle = "#eaf2ff"; c.font = `500 ${f}px Outfit,sans-serif`; wrap(c, t, 36, 90 + f * 1.1, W - 72, f * 1.3, Math.floor((H - 100) / (f * 1.3))); };
    const n = k => `${k + 1}. ${ZONES[k][1]}`;
    screen(0, 9.4, 4.7, 0, 6.1, -7.4, 0, p.name, (c, W, H) => { c.fillStyle = "#fff"; c.font = "700 84px Outfit,sans-serif"; const y = wrap(c, p.heading, 36, 180, W - 72, 92, 3); c.fillStyle = "#b9cbe6"; c.font = "500 38px Outfit,sans-serif"; if (y < H - 50) wrap(c, p.category, 36, y + 4, W - 72, 46, 2); });
    screen(1, 5, 3.2, -8.1, 4.9, -5.8, .3, n(1), para(p.problem)); screen(2, 4.6, 3.7, -12.7, 4.9, -2.6, .62, n(2), lines(p.caps.map(x => x[0])));
    screen(3, 5, 3.2, 8.1, 4.9, -5.8, -.3, n(3), (c, W, H) => { const a = p.arch.map(x => x[0]), m = Math.min(5, a.length), h = (H - 110) / m; a.slice(0, m).forEach((t, k) => { const y = 92 + k * h; c.fillStyle = k % 2 ? "#1d4470" : "#235488"; c.fillRect(36, y, W - 72, h - 12); c.fillStyle = "#fff"; let f = Math.min(32, h * .5); c.font = `600 ${f}px Outfit,sans-serif`; f = Math.min(f, f * (W - 110) / c.measureText(t).width); c.font = `600 ${f}px Outfit,sans-serif`; c.fillText(t, 54, y + (h - 12) / 2 + f * .35); }); });
    screen(5, 4.6, 3.7, 12.7, 4.9, -2.6, -.62, n(5), lines(p.industries));
    screen(6, 3, 2.1, -6.3, 2.9, 3.1, .35, n(6), para(p.status[0], 27)); screen(8, 3, 2.1, 6.3, 2.9, 3.1, -.35, n(8), lines(p.roadmap));
    /* the demonstration platform */
    const stand = (x, z, k, kind, id) => { const g = G(s, x, 0, z); C(g, 1.5 * k, 1.62 * k, .8, wh, 0, 0, 0, 40); C(g, 1.56 * k, 1.56 * k, .12, L(ac), 0, .8, 0, 40); const e = G(g, 0, .94, 0); e.scale.setScalar(k); const f = things[kind]?.(e, p); if (f) anim.push(f); area(3.4 * k, 3.6 * k, 3.4 * k, x, 1.9 * k, z, id); return [g, e]; };
    const [dg, de] = stand(0, 1.4, 1.6, EXHIBIT[p.id][0], 4); spots[4] = { g: dg, at: V(0, .35, 4.4), look: V(0, 2.5, 1.4), far: 9.5, turn: 0, up: 1.6 };
    if (["kls", "robotics"].includes(p.id)) { /* the digital twin: the same arm as a blue hologram, one moment ahead */ const h = G(de, 1.25, 0, -.5), f = arm(h, "#5fc8ff", .44), m = new THREE.MeshBasicMaterial({ color: "#5fc8ff", wireframe: true, transparent: true, opacity: .6 }); h.traverse(q => { if (q.isMesh) { q.material = m; q.castShadow = false; } }); de.children[0].position.x = -.55; anim.push(t => f(t + .35)); }
    { const ring = T(s, 3.2, .035, L("#8fd0ff"), 0, 1.5, 1.4, Math.PI / 2); anim.push(t => { ring.position.y = 1 + (Math.sin(t * .7) + 1) * 1.9; }); }
    const [cs] = stand(-10.9, 4, 1, EXHIBIT[p.id][1], 7); spots[7] = { g: cs, at: V(-10.9, 3.9, 4), look: V(-10.9, 1.9, 4), far: 7.6, turn: .35, up: 1.3 };
    /* enquiry desk */
    const d = G(s, 10.9, 0, 4); d.rotation.y = -.35; B(d, 4.2, .16, 1.7, "#ffffff", 0, 1.35); B(d, 3.9, 1.35, .14, dk, 0, 0, .6); B(d, 3.9, .1, .18, L(ac), 0, .12, .6); for (const x of [-1.85, 1.85]) B(d, .16, 1.35, 1.4, "#d5dbe4", x); B(d, 1.3, .85, .08, dk, -.9, 1.75, -.2); B(d, .14, .3, .1, dk, -.9, 1.5, -.25); B(d, .9, .04, .6, "#f3f5f8", .9, 1.51, .1); sign(d, "Enquiry and partnerships", 3.6, .5, null, "#ffffff", 0, .78, .685); C(d, .5, .5, .14, dk, 0, .85, -1.7); C(d, .08, .08, .85, dk, 0, 0, -1.7, 8); B(d, 1, 1.1, .14, dk, 0, 1, -2.15); area(4.6, 3, 3, 10.9, 1.5, 3.8, 9); spots[9] = { g: d, at: V(10.9, 3.3, 4), look: V(10.9, 1.5, 4), far: 8.4, turn: -.35, up: 1.3 };
    for (const [x, z] of [[-17.6, 8], [17.6, 8], [-4.9, -7], [4.9, -7]]) { C(s, .5, .38, .85, "#ffffff", x, 0, z, 14); S(s, .66, "#3f7d54", x, 1.45, z, 1); S(s, .46, "#4f9566", x + .2, 2.1, z - .1, 1); }
    /* lit air above the demonstration platform */
    { const g = new THREE.CylinderGeometry(.9, 3.5, 11.6, 40, 1, true), c = [], n = g.attributes.position; for (let k = 0; k < n.count; k++) { const a = n.getY(k) > 0 ? .5 : 0; c.push(.56 * a, .78 * a, a); } g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(0, 6.9, 1.4); m.renderOrder = 5; s.add(m); s.userData.unseen = [m]; }
    /* smooth, slightly glossy surfaces that reflect this room */
    { const made = new Map(); s.traverse(o => { const q = o.isMesh && o.material; if (!q || !q.isMeshLambertMaterial || q.transparent || q.emissive.getHex()) return; if (!made.has(q)) { const k = q.color, metal = k.r + k.g + k.b < .5; made.set(q, new THREE.MeshStandardMaterial({ color: k, map: q.map, side: q.side, roughness: metal ? .30 : .46, metalness: metal ? .45 : .06, envMapIntensity: .8 })); } o.material = made.get(q); }); s.environment = campus.env(s, 4.5); }
    return rooms[p.id] = { s, anim, spots, hit, i };
  }
  const scopes = {}; function scope(k, ac) { return scopes[k + ac] ||= tex(340, 200, (c, W, H) => { c.fillStyle = "#07182c"; c.fillRect(0, 0, W, H); c.strokeStyle = "#1b3a5e"; c.lineWidth = 1; for (let x = 0; x < W; x += 34) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } c.strokeStyle = k === 1 ? "#ffb35c" : "#5fe0ff"; c.lineWidth = 5; c.beginPath(); for (let x = 0; x < W; x += 3) { const t = x / W * 14, y = k === 0 ? Math.sin(t) * Math.exp(-t / 9) : k === 1 ? 1 - Math.exp(-.5 * t) * Math.cos(1.6 * t) - .6 : Math.sign(Math.sin(t * 1.4)) * .7; c.lineTo(x, H / 2 - y * H * .32); } c.stroke(); }); }
  /* ---------- labels ---------- */
  const tags = $("#tags");
  const tag = (html, fn) => { const b = document.createElement("button"); b.className = "tag"; b.innerHTML = html; b.onclick = fn; tags.append(b); return b; };
  marks.forEach((m, i) => m.tag = tag(`${i + 1}. ${m.p.name}<span>${m.p.line}</span>`, () => UI.enter(i)));
  const roomTags = ZONES.map(([z, n], i) => { const b = tag(`${i + 1}. ${n}`, () => UI.zone(z)); b.hidden = true; return b; });

  /* ---------- state ---------- */
  let mode = "all", t = 0, goal = 0, dest = 0, hold = 0, now = 0, hover = -1, current = null, focus = -1, wide = false, busy = false, view = "iso", zoom = 1, dive = -1;
  const look = { x: 0, y: 0, tx: 0, ty: 0 }, pan = V(0, 0, 0), panT = V(0, 0, 0);
  const cam = new THREE.PerspectiveCamera(36, 1, .5, 1100), camP = V(60, 95, 170), camL = V(0, 0, 0), shift = { x: 0, y: 0 };
  let W = 1, H = 1;
  const N = TOWERS.length - 1, eye = [], aim = [];
  marks.forEach((m, i) => { /* camera path: one point at each stop and one between */
    const [e, a] = VIEW[m.p.id]; eye.push(V(...e)); aim.push(V(...a));
    if (i < N) { const [e2, a2] = VIEW[marks[i + 1].p.id], far = Math.hypot(e2[0] - e[0], e2[2] - e[2]); eye.push(V((e[0] + e2[0]) / 2, Math.max(e[1], e2[1]) + 6 + far * .12, (e[2] + e2[2]) / 2 + 12)); aim.push(V((a[0] + a2[0]) / 2, 5, (a[2] + a2[2]) / 2)); }
  });
  const eyes = new THREE.CatmullRomCurve3(eye, false, "catmullrom", .5), aims = new THREE.CatmullRomCurve3(aim, false, "catmullrom", .5);
  const paused = () => !["home", "pitch", "city"].includes(document.body.dataset.view);
  const report = () => UI.paint({ mode, at: Math.round(goal), dest, view });
  const still = () => { look.x = look.y = look.tx = look.ty = 0; };
  const veil = $("#veil");
  const through = fn => fn(); /* opening, leaving and jumping are instant: only the Next button plays a transition */
  function snap() { const d = eyeNow(); camP.copy(d.p); camL.copy(d.l); shift.x = d.sx; shift.y = d.sy; }
  function drive(i) { mode = "road"; if (view === "aerial" || view === "drone") view = "iso"; dest = Math.max(0, Math.min(N, i)); const at = Math.round(t); goal = calm ? dest : Math.abs(dest - t) <= 1 ? dest : at + Math.sign(dest - at); hold = 0; look.tx = look.ty = 0; if (calm) t = goal; report(); }
  function jump(i) { through(() => { out(); mode = "road"; if (view === "aerial" || view === "drone") view = "iso"; if (Math.round(t) !== i || !i || moving()) came = Math.max(0, i - 1); t = goal = dest = i; hold = 0; still(); snap(); report(); }); }
  function whole(v) { const go = () => { out(); mode = "all"; if (v) view = v; else if (view === "street") view = "iso"; look.tx = look.ty = 0; report(); }; mode === "room" ? through(() => { go(); still(); snap(); }) : go(); }
  function out() { heat(-1); current = null; focus = -1; roomTags.forEach(b => b.hidden = true); }
  function show(i, z = -1, w = false) { heat(-1); dive = -1; mode = "room"; marks.forEach(m => m.tag.hidden = true); ready = i; if (Math.round(t) !== i || moving()) came = Math.max(0, i - 1); t = goal = dest = i; current = room(i); focus = z; wide = w; still(); report(); }
  function enter(i, z = -1, w = false) { show(i, z, w); snap(); }
  function leave() { const i = Math.round(goal); jump(i); }

  /* hover glow */
  const hot = new Map();
  function hotMat(m) { if (!hot.has(m)) { const c = m.clone(); if (c.emissive) { c.emissive.set("#ff8a1f"); c.emissiveIntensity = .5; } else if (!c.map) c.color.lerp(new THREE.Color("#ffe2ad"), .6); hot.set(m, c); } return hot.get(m); }
  function heat(k) {
    if (k === hover) return;
    const grp = j => mode === "room" ? current?.spots[j]?.g : marks[j]?.g, el = j => mode === "room" ? roomTags[j] : marks[j]?.tag;
    if (hover >= 0) { grp(hover)?.traverse(o => { if (o.userData.cold) { o.material = o.userData.cold; o.userData.cold = null; } }); el(hover)?.classList.remove("hot"); }
    hover = k;
    if (k >= 0) { grp(k)?.traverse(o => { if (o.isMesh && o.material.visible && !o.material.isShaderMaterial) { o.userData.cold = o.material; o.material = hotMat(o.material); } }); el(k)?.classList.add("hot"); }
    canvas.classList.toggle("hit", k >= 0);
  }

  /* pointer and wheel. Drag orbits, right-drag or Shift-drag pans, wheel zooms the city */
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), fingers = new Map();
  function under(e) { pt.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(pt, cam); const h = ray.intersectObjects(mode === "room" ? current.hit : hits)[0]; return h ? h.object.userData.i : -1; }
  const zoomBy = f => zoom = Math.max(.32, Math.min(1.35, zoom * f));
  let drag = null, pinch = 0;
  const wheel = { sum: 0, at: -9, go: -9, armed: true }, moving = () => Math.abs(goal - t) > .02 || goal !== dest;
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  canvas.addEventListener("pointerdown", e => { fingers.set(e.pointerId, e); pinch = 0; drag = { x: e.clientX, y: e.clientY, lx: look.tx, ly: look.ty, px: panT.x, pz: panT.z, pan: e.button === 2 || e.shiftKey, moved: fingers.size > 1 ? 99 : 0, touch: e.pointerType !== "mouse" }; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener("pointermove", e => {
    if (!drag) { if (e.pointerType === "mouse" && !busy) heat(under(e)); return; }
    fingers.set(e.pointerId, e);
    if (fingers.size > 1) { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch && mode === "all") zoomBy(pinch / d); pinch = d; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy)); if (drag.moved < 7) return;
    if (drag.pan && mode === "all") { const a = Math.atan2(camP.x - camL.x, camP.z - camL.z), k = 190 * zoom / H; panT.x = Math.max(-60, Math.min(60, drag.px - (dx * Math.cos(a) + dy * Math.sin(a)) * k)); panT.z = Math.max(-60, Math.min(60, drag.pz - (dy * Math.cos(a) - dx * Math.sin(a)) * k)); return; }
    const lim = mode === "all" ? 9 : mode === "room" ? .5 : .7;
    look.tx = Math.max(-lim, Math.min(lim, drag.lx - dx / W * (mode === "all" ? 3 : 1.6)));
    if (!(drag.touch && mode === "road")) look.ty = Math.max(-.3, Math.min(.5, drag.ly + dy / H * .9));
  });
  const up = e => { fingers.delete(e.pointerId); if (!drag) return; const d = drag, tap = d.moved < 7 && e.type === "pointerup", dy = e.clientY - d.y, dx = e.clientX - d.x; if (fingers.size) return; drag = null;
    if (tap && !busy) { const k = under(e); if (k >= 100) return UI.gate(k); if (k >= 0) mode === "room" ? UI.zone(ZONES[k][0]) : UI.enter(k); else UI.closeZone(); } };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.addEventListener("pointerleave", () => heat(-1));
  canvas.addEventListener("wheel", e => {
    e.preventDefault(); if (mode === "room" || busy || document.body.dataset.view !== "city") return;
    const d = Math.max(-120, Math.min(120, (e.deltaY || e.deltaX) * (e.deltaMode ? 30 : 1)));
    if (mode === "all") zoomBy(Math.exp(d * .0016)); /* at a stop the wheel does nothing: travel starts only from the buttons */
  }, { passive: false });

  /* ---------- camera ---------- */
  const Y = V(0, 1, 0), narrow = () => W / H < 1, home = () => document.body.dataset.view === "home", pitch = () => document.body.dataset.view === "pitch";
  function swing(p, l) { const d = p.clone().sub(l).applyAxisAngle(Y, look.x); d.y *= 1 + look.y * 1.6; return d.add(l); }
  function allEye() {
    if (view === "drone" && !home()) { const back = (du - 6.2 / flyL + 1) % 1, p = fly.getPointAt(back), l = fly.getPointAt((du + 11 / flyL) % 1); p.y += 1.9; l.y -= .4; l.lerp(drone.position, .35); if (narrow()) p.sub(l).multiplyScalar(1.15).add(l); return { p: swing(p, l), l, sx: 0, sy: 0 }; }
    const hm = home(), l = V(hm ? 4 : 4, -2, hm ? 8 : 14).add(hm ? V(0, 0, 0) : pan), asp = W / H, k = (hm ? 1 : zoom) * (narrow() ? 1.62 : Math.max(hm ? 1 : 1.04, 1.7 / asp)), a = calm || !hm ? 0 : Math.sin(now * .07) * .09, air = view === "aerial" && !hm;
    const p = air ? V(l.x, 425 * k, l.z + 58 * k) : V(l.x + Math.sin(a) * 190 * k, 88 * k, l.z + Math.cos(a) * 190 * k);
    return { p: swing(p, l), l, sx: narrow() ? 0 : hm ? -.17 : .06, sy: hm ? narrow() ? .2 : .02 : .01 };
  }
  function roadEye() {
    const u = t / N, p = eyes.getPoint(u), l = aims.getPoint(u), leg = Math.min(N - 1, Math.floor(t)), k = Math.sin(Math.PI * Math.max(0, Math.min(1, t - leg)));
    if (view !== "street" && k > .01) { const at = trips[leg].at; const air = trips[leg].pos ? 1 : 0; l.lerp(V(at.x, at.y + air * 1.5, at.z), Math.min(.96, k * 1.5)); p.lerp(V(at.x - 4, at.y + (air ? 9 : leg === 6 ? 38 : 15), at.z + (air ? 44 : 32)), k * (air ? .8 : .85)); } /* follow whatever is travelling */
    if (view === "street") { const g = STREET[marks[Math.round(t)].p.id]; if (k < .5) { p.set(g[0], 3.2, g[1]); l.set(g[2], g[4] ?? 7, g[3]); } else { p.y = Math.min(p.y, 24); } if (narrow()) p.add(p.clone().sub(l).setY(0).multiplyScalar(.5)); return { p: swing(p, l), l, sx: narrow() ? 0 : -.08, sy: 0 }; }
    if (narrow()) p.add(p.clone().sub(l).multiplyScalar(.45)); return { p: swing(p, l), l, sx: narrow() ? 0 : -.13 * (1 - k), sy: narrow() ? .1 : .07 };
  }
  function roomEye() {
    if (focus >= 0) { const s = current.spots[focus], sm = narrow(); return { p: swing(s.look.clone().add(V(Math.sin(s.turn) * s.far * (sm ? 2 : wide ? 1.45 : 1.15), s.up, Math.cos(s.turn) * s.far * (sm ? 2 : wide ? 1.45 : 1.15))), s.look), l: s.look, sx: sm ? 0 : wide ? .32 : .2, sy: sm ? .3 : pitch() ? .06 : .02 }; }
    const k = narrow() ? (W / H > .6 ? 1.5 : .95) / (W / H) : Math.max(1, 1.7 / (W / H)), l = V(0, 4.6, -3); return { p: swing(V(0, 7.4, -3 + 29 * k), l), l, sx: 0, sy: .03 };
  }
  const eyeNow = () => mode === "room" ? roomEye() : mode === "road" ? roadEye() : allEye();
  let slim = 1, slow = 0, seen = 0;
  function resize() { W = innerWidth; H = innerHeight; const r = Math.min(devicePixelRatio, low ? 1.6 : 1.5) * slim; gl.setPixelRatio(r); gl.setSize(W, H, false); campus.size(Math.round(W * r), Math.round(H * r)); cam.aspect = W / H; }
  addEventListener("resize", resize); resize();

  const v = V(0, 0, 0);
  function place(el, at, on) {
    if (!on) { if (!el.hidden) el.hidden = true; return; }
    v.copy(at).project(cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
    if (v.z > 1 || x < -60 || x > W + 60 || y < 70 || y > H - 60) { el.hidden = true; return; }
    el.hidden = false; const hw = el.offsetWidth / 2; el.px = Math.round(Math.max(hw + 4, Math.min(W - hw - 4, x))); el.py = Math.round(y);
    el.style.transform = `translate(${Math.round(Math.max(hw + 4, Math.min(W - hw - 4, x)))}px,${Math.round(y)}px) translate(-50%,-100%)`;
  }

  /* building names never cover one another: the one behind moves up */
  function spread() { const a = marks.filter(m => !m.tag.hidden).map(m => { return { el: m.tag, x: m.tag.px, y: m.tag.py, w: m.tag.offsetWidth + 6, h: m.tag.offsetHeight + 3 }; }).sort((p, q) => q.y - p.y); const edge = W > 760 ? W - 335 : 1e9; a.forEach((b, i) => { if (b.x + b.w / 2 > edge && b.y - b.h < 190) b.x = edge - b.w / 2; for (let n = 0; n < 9; n++) { const c = a.slice(0, i).find(c => Math.abs(c.x - b.x) < (c.w + b.w) / 2 && b.y > c.y - c.h && b.y - b.h < c.y); if (!c) break; b.y = c.y - c.h; } if (b.y - b.h < 64) { b.el.hidden = true; return; } b.el.style.transform = `translate(${b.x}px,${b.y}px) translate(-50%,-100%)`; }); }
  let prev = 0;
  function frame(ms) { requestAnimationFrame(frame); if (paused()) { prev = ms; return; } const raw = (ms - prev) / 1000 || .016, dt = Math.min(.05, raw); prev = ms; step(dt);
    /* keep it smooth: lower the resolution on slow graphics */ if (raw < .5 && ++seen > 20) { slow = slow * .95 + raw * .05; if (slow > .042 && seen > 90 && slim > .55) { slim *= .78; seen = 0; slow = 0; campus.lite(slim < .7); resize(); } } }
  /* the leg being travelled. It is tied to the stop we are heading for, so it cannot switch early just before arriving */
  const legNow = gap => Math.max(0, Math.min(N - 1, gap > 0 ? Math.min(Math.floor(t + .01), goal - 1) : Math.max(Math.ceil(t - .01) - 1, goal)));
  function step(dt) {
    now += dt;
    const time = calm ? 2 : now, ease = k => calm ? 1 : 1 - Math.exp(-dt * k);
    if (mode === "road" && Math.abs(goal - t) < .015) { if (!hold) { hold = now; wheel.go = performance.now() / 1000; UI.moving(goal !== dest); } if (goal !== dest && now - hold > 1.3) { goal += Math.sign(dest - goal); hold = 0; report(); } } /* halt at every building on the way */
    if (mode === "road" && Math.abs(goal - t) > .12) UI.moving(true, legNow(goal - t));
    const gap = goal - t;
    if (calm) t = goal; else { const v1 = Math.min(Math.abs(dest - t) > 1.2 ? .36 : .19, Math.abs(gap) * 1.6 + .02) * dt; t += Math.max(-v1, Math.min(v1, gap)); }
    const rest = Math.abs(goal - t) < .015 && goal === dest;
    if (!rest) { ready = -1; tick += dt; if (gap) came = legNow(gap); }
    const here = Math.round(t), leg = rest && ready === here && here < N ? here : came; /* whoever arrived stays here. The next traveller shows only after this building was opened and left, or when Next is clicked */
    trips.forEach((q, i) => { const on = i === leg && mode !== "room"; q.w = calm ? +on : Math.max(0, Math.min(1, q.w + (on ? dt : -dt) * 2.6)); q.g.visible = q.w > .01; if (!q.g.visible) q.off?.(); if (on || q.g.visible) q.go(Math.max(0, Math.min(1, t - i)), calm ? 2 : tick, gap < -.02 ? -1 : 1, q.w); });
    look.x += (look.tx - look.x) * ease(7); look.y += (look.ty - look.y) * ease(7); pan.lerp(panT, ease(8));
    let d = eyeNow(); if (dive >= 0) { const g = marks[dive].g.position; d = { p: V(g.x, 4, g.z + 13), l: V(g.x, 4, g.z), sx: 0, sy: 0 }; }
    const k = ease(dive >= 0 ? 4.5 : mode === "all" ? (view === "drone" && !home() ? 7 : 3) : mode === "room" ? 4 : 3.4);
    camP.lerp(d.p, k); camL.lerp(d.l, k); shift.x += (d.sx - shift.x) * k; shift.y += (d.sy - shift.y) * k;
    cam.position.copy(camP); cam.lookAt(camL); cam.setViewOffset(W, H, shift.x * W, shift.y * H, W, H); cam.updateMatrixWorld();
    if (mode === "room") {
      current.anim.forEach(f => f(time));
      roomTags.forEach((el, j) => place(el, current.spots[j].at, focus < 0 && W > 640 && !UI.covered()));
      if (!window.__nodraw) campus.draw(current.s, cam, false, dt);
    } else {
      if (!calm || view === "drone") pilot(dt, now);
      campus.step(calm ? 0 : dt, time);
      spin.forEach(f => f(time));
      const at = Math.round(t), show = dive < 0 && !home() && !UI.covered();
      marks.forEach((m, j) => { const pos = V(m.g.position.x, m.top + .5, m.g.position.z); place(m.tag, pos, show && mode === "all" && view !== "drone"); });
      city.fog.density = .0023 * Math.min(1, 205 / Math.max(1, camP.distanceTo(camL)));
      if (show && mode === "all" && view !== "drone") spread();
      const inFlight = mode === "all" && view === "drone" && !home(); campus.focus(inFlight ? drone.position : mode === "road" && moving() ? trips[came].at : null); campus.rain(rainOn || inFlight && droneShower ? 1 : 0);
      if (now - hudAt > .12 || !inFlight) { hudAt = now; const X = dA.x + dB.x * 30, Z = dA.z + dB.z * 30, off = q => Math.hypot(q.g.position.x - X, q.g.position.z - Z), m = inFlight && marks.reduce((a, b) => off(b) < off(a) ? b : a), near = m && off(m) < 27; UI.hud(inFlight && !UI.covered(), dA.y * 1.8, dv * 1.8 * 3.6, near ? m.p.name : "", du); }
      if (!window.__nodraw) campus.draw(city, cam, true, dt);
    }
  }
  window.city = { shown: () => trips.map((q, i) => q.g.visible ? i : -1).filter(i => i >= 0), drive, jump, enter, show, leave, whole, step, zoomBy,
    focus(z, w) { focus = z; wide = !!w; }, reset() { zoom = 1; panT.set(0, 0, 0); look.tx = look.ty = 0; },
    setView(x) { view = x; zoom = 1; panT.set(0, 0, 0); look.tx = look.ty = 0; if (x === "street") { if (mode === "all") drive(Math.round(goal)); else if (mode === "room") leave(); else report(); } else whole(x); },
    get raining() { return rainOn; }, toggleRain() { rainOn = !rainOn; return rainOn; }, flight: { at: u => fly.getPointAt(u), length: flyL, set(u) { du = u; } },
    skip() { if (mode === "road") jump(dest); }, get busy() { return busy; }, moving,
    map: { roads: campus.ROADS.map(([q, w]) => [q.getPoints(60).map(p => [p.x, p.z]), w, q.closed]), lake: campus.LAKE, plan: campus.plan, at: marks.map(m => [m.g.position.x, m.g.position.z]) }, state: () => ({ mode, t: +t.toFixed(2), goal, dest, view, focus, calls: gl.info.render.calls, tris: gl.info.render.triangles }) };
  snap(); report(); UI.ready();
  if (!window.__still) requestAnimationFrame(frame);
})();
