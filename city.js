/* City, room and camera engine. Content comes from config.js; the page around it is app.js (window.UI). */
(() => {
  const canvas = $("#stage");
  let gl;
  try {
    if (!window.THREE) throw 0;
    gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch { window.UI.no3d(); return; }
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const TAU = Math.PI * 2;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const UI = window.UI;
  let night = false;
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
  const panesets = [];
  function windows(p, cols, rows, w, h, gx, gy, x, y, z, ry = 0, chance = .62, on = "#ffc766") {
    const g = G(p, x, y, z); g.rotation.y = ry;
    const lit = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial(), cols * rows), o = new THREE.Object3D();
    let n = 0; const names = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      o.position.set((c - (cols - 1) / 2) * gx, r * gy, .03); o.updateMatrix();
      const shade = rnd() < chance ? on : "#1c2a45"; lit.setMatrixAt(n, o.matrix); lit.setColorAt(n++, new THREE.Color(shade)); names.push(shade);
    }
    panesets.push([lit, names]); g.add(lit); return g;
  }

  /* ---------- the city ---------- */
  const city = new THREE.Scene();
  const HAZE = "#48506f";
  const nightOnly = [];
  city.fog = new THREE.Fog(HAZE, 130, 400);
  const hemi = new THREE.HemisphereLight("#9db4ea", "#5a4a4a", 1.5); city.add(hemi);
  const moon = new THREE.DirectionalLight("#c9d6ff", 1.9);
  moon.position.set(-70, 95, 60); moon.castShadow = true;
  moon.shadow.mapSize.set(4096, 4096); moon.shadow.bias = -.0006; moon.shadow.normalBias = .3;
  Object.assign(moon.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 1, far: 280 });
  city.add(moon);
  const rim = new THREE.DirectionalLight("#ff9a4a", .8); rim.position.set(80, 25, -40); city.add(rim);
  let skyDome;
  {
    const sky = skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, c: { value: new THREE.Vector3() } },
      vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 p;uniform vec3 a,b,c;void main(){float h=clamp(normalize(p).y,0.,1.);
        vec3 k=mix(a,b,smoothstep(0.,.22,h));k=mix(k,c,smoothstep(.18,.6,h));gl_FragColor=vec4(k,1.);}` }));
    city.add(sky);
    const pos = []; for (let i = 0; i < 420; i++) { const a = rnd() * TAU, h = .1 + rnd() * .85, r = Math.sqrt(1 - h * h); pos.push(480 * r * Math.cos(a), 480 * h, 480 * r * Math.sin(a)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    nightOnly.push(new THREE.Points(sg, new THREE.PointsMaterial({ color: "#dfe7ff", size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: .75 })));
    city.add(nightOnly[0]); nightOnly.push(put(city, new THREE.SphereGeometry(20, 28, 18), new THREE.MeshBasicMaterial({ color: "#ffe9c9", fog: false }), 130, 120, -420));
  }
  const ground = put(city, new THREE.CircleGeometry(500, 48), "#667092", 0, 0, 0); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;

  /* road: three streets joined by two bends */
  const ROWS = [40, -4, -48];
  const way = [[-66, 0], [-45, 0, 0], [-30, 0], [-15, 0, 1], [0, 0], [15, 0, 2], [30, 0], [45, 0, 3], [54, .03], [62.5, .22], [66, .5], [62.5, .78], [54, .97], [45, 1, 4], [30, 1], [15, 1], [0, 1, 5], [-15, 1], [-30, 1], [-45, 1, 6], [-54, 1.03], [-62.5, 1.22], [-66, 1.5], [-62.5, 1.78], [-54, 1.97], [-45, 2, 7], [-30, 2], [-15, 2, 8], [0, 2], [15, 2, 9], [30, 2], [45, 2, 10], [66, 2]];
  const roadPts = way.map(([x, r]) => V(x, 0, 40 - 44 * r)), stopU = [];
  way.forEach((w, i) => { if (w.length > 2) stopU[w[2]] = i / (way.length - 1); });
  const road = new THREE.CatmullRomCurve3(roadPts, false, "catmullrom", .5);
  const SEG = 480;
  function ribbon(width, y, c) {
    const pos = [], idx = [];
    for (let i = 0; i <= SEG; i++) {
      const p = road.getPoint(i / SEG), t = road.getTangent(i / SEG), nx = -t.z * width / 2, nz = t.x * width / 2;
      pos.push(p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz);
      if (i < SEG) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = put(city, g, c, 0, 0, 0); m.material.side = THREE.DoubleSide; m.castShadow = false; return m;
  }
  for (const x of [-30, 30]) { const s = B(city, 5, .05, 170, "#2e3750", x, .01, -10); s.castShadow = false; }
  ribbon(9.4, .07, "#8a90a8"); ribbon(7, .1, "#2a324a");
  ribbon(.5, .13, L("#5d6888"));
  const trail = ribbon(.95, .16, L("#ff9d42"));
  const halo = ribbon(3.6, .14, new THREE.MeshBasicMaterial({ color: "#ff8a2a", transparent: true, opacity: .2, depthWrite: false }));

  /* everyday buildings, trees and lamps, all instanced */
  const bodies = [], slabs = [], roofs = [], panes = [], trunks = [], cones = [], balls = [], poles = [], bulbs = [], pools = [];
  const WALLS = ["#d79a58", "#c98a50", "#8f8ba6", "#a9848a", "#7d86a8", "#dcab6c", "#6f7899"];
  function face(x, z, w, h, d, floors, chance) {
    const fh = h / floors;
    for (const [n, dx, dz, ry] of [[Math.max(2, Math.round(w / 2.1)), 0, 1, 0], [Math.max(2, Math.round(d / 2.1)), 1, 0, Math.PI / 2], [Math.max(2, Math.round(d / 2.1)), -1, 0, -Math.PI / 2]])
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
        const span = dz ? w : d, o = ((i + .5) / n - .5) * span;
        panes.push([x + (dz ? o : dx * (w / 2 + .03)), fh * (f + .55), z + (dz ? d / 2 + .03 : o), ry, Math.min(1.1, span / n * .55), fh * .5, rnd() < chance ? pick(["#ffc766", "#ffb545", "#ffd994"]) : "#22304e"]);
      }
  }
  function block(x, z, w, h, d) {
    bodies.push([x, h / 2, z, w, h, d, pick(WALLS)]); slabs.push([x, h + .25, z, w + .7, .5, d + .7, "#2b3450"]);
    if (rnd() > .45) slabs.push([x + w * .2, h + 1.1, z - d * .15, w * .3, 1.4, d * .3, "#3a4463"]);
    face(x, z, w, h, d, Math.max(2, Math.round(h / 2.7)), .5);
  }
  function house(x, z) {
    const w = 4.6 + rnd() * 1.4, h = 2.7 + rnd(), d = 4.4;
    bodies.push([x, h / 2, z, w, h, d, pick(["#7f88a5", "#9a8d9b", "#b88c6a", "#6f7a9c"])]); roofs.push([x, h + 1, z, w * .86, 2, d * .9, pick(["#38415f", "#4a4058", "#5b4550"])]);
    panes.push([x - w * .22, h * .52, z + d / 2 + .03, 0, .95, 1, "#ffc766"], [x + w * .24, h * .42, z + d / 2 + .03, 0, .9, 1.7, "#2a2135"], [x + w / 2 + .03, h * .52, z, Math.PI / 2, .95, 1, rnd() > .5 ? "#ffc766" : "#22304e"]);
  }
  const SIGNS = [["business", -58, 47.5], ["corporate", -5, 47.5], ["enterprise", 24, 47.5], ["engineering", 54, 47.5], ["scientific", 9, 3.5], ["scientific", -36, -40.5], ["academic", 0, -40.5], ["business", 54, -40.5]];
  function tree(x, z, s = 1) {
    if (SIGNS.some(q => Math.abs(q[1] - x) < 6 && z > q[2] - 2 && z < q[2] + 11)) return; /* keep the direction signs readable */
    trunks.push([x, .7 * s, z, .35 * s, 1.4 * s, .35 * s, "#4b3a3a"]);
    if (rnd() > .5) { cones.push([x, 2.3 * s, z, 2.1 * s, 3 * s, 2.1 * s, "#2f6a58"]); cones.push([x, 3.9 * s, z, 1.5 * s, 2.3 * s, 1.5 * s, "#3a7d63"]); }
    else balls.push([x, 2.7 * s, z, 2.7 * s, 2.7 * s, 2.7 * s, pick(["#3b7a5c", "#2f6a58", "#548a5a"])]);
  }
  function lamp(x, z) { poles.push([x, 2.2, z, .16, 4.4, .16, "#222b45"]); bulbs.push([x, 4.5, z, .62, .62, .62, "#ffd994"]); pools.push([x, .2, z, 9, 9, 1, "#fff"]); }
  ROWS.forEach((z, r) => {
    const line = z - 12, spots = [[-57.5], [57.5, 16.5, -16.5], [0.5, 59.5]][r];
    spots.forEach(x => block(x, line - rnd() * 2, 6 + rnd() * .8, 7 + rnd() * (r === 2 ? 11 : 6), 7));
    if (r < 2) for (let x = -47; x <= 48; x += 8.6) if (Math.abs(Math.abs(x) - 30) > 6) house(x, z - 25 - rnd() * 2);
    for (let x = -50; x <= 50; x += 10) { const s = Math.abs(Math.abs(x) - 30) < 4 ? 4 : 0; lamp(x + s, z - 5.2); if (rnd() > .3) tree(x + 5 + s, z - 6.6, .7 + rnd() * .3); if (rnd() > .5) tree(x + 3, z + 7, .7 + rnd() * .4); }
  });
  for (let x = -60; x <= 60; x += 9) for (const z of [-80, -91, -102]) if (rnd() > .12) block(x + rnd() * 3, z, 6.5, 12 + rnd() * 20, 6.5);
  for (const s of [-1, 1]) for (let z = -72; z < 62; z += 9) { if (rnd() > .25) block(s * (80 + rnd() * 6), z, 6.5, 6 + rnd() * 9, 6.5); if (rnd() > .4) house(s * (92 + rnd() * 5), z); }
  for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = 105 + rnd() * 70; tree(Math.cos(a) * r, Math.sin(a) * r, 1 + rnd()); }
  for (let x = -74; x <= 74; x += 12) if (rnd() > .3) tree(x, 52 + rnd() * 5, .9);
  function flush(geo, list, material, setup) {
    const m = new THREE.InstancedMesh(geo, material, list.length), o = new THREE.Object3D();
    list.forEach((e, i) => { setup(o, e); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color(e[6])); });
    m.castShadow = m.receiveShadow = material.isMeshLambertMaterial; m.frustumCulled = false; city.add(m); panesets.push([m, list.map(e => e[6])]); return m;
  }
  const plain = (o, e) => { o.position.set(e[0], e[1], e[2]); o.scale.set(e[3], e[4], e[5]); }, white = () => new THREE.MeshLambertMaterial({ flatShading: true });
  flush(unit, [...bodies, ...slabs, ...trunks, ...poles], white(), plain);
  const pyr = new THREE.ConeGeometry(.78, 1, 4); pyr.rotateY(Math.PI / 4); flush(pyr, roofs, white(), plain);
  flush(new THREE.ConeGeometry(.6, 1, 7), cones, white(), plain);
  flush(new THREE.IcosahedronGeometry(.5, 1), balls, white(), plain);
  flush(new THREE.IcosahedronGeometry(.5, 1), bulbs, new THREE.MeshBasicMaterial(), plain);
  flush(new THREE.PlaneGeometry(1, 1), panes, new THREE.MeshBasicMaterial(), (o, e) => { o.position.set(e[0], e[1], e[2]); o.rotation.set(0, e[3], 0); o.scale.set(e[4], e[5], 1); });
  const glowTex = tex(128, 128, (g, W) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,180,90,.6)"); r.addColorStop(1, "rgba(255,150,60,0)"); g.clearRect(0, 0, W, W); g.fillStyle = r; g.fillRect(0, 0, W, W); });
  nightOnly.push(flush(new THREE.PlaneGeometry(1, 1), pools, new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false }), (o, e) => { plain(o, e); o.rotation.x = -Math.PI / 2; }));

  /* ---------- the eight landmarks ---------- */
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
  const BUILD = {
    hq(g) {
      B(g, 13, 1, 11, "#8a90a8"); B(g, 11, 8, 9, "#e09a50", 0, 1); B(g, 8.4, 7, 7, "#eaaa62", 0, 9); B(g, 5.6, 5, 5, "#f3bd7c", 0, 16);
      for (const [w, d, y] of [[11.8, 9.8, 9], [9.2, 7.8, 16], [6.4, 5.8, 21]]) B(g, w, .5, d, "#25304f", 0, y - .1);
      windows(g, 5, 2, 1.1, 1.5, 2, 2.4, 0, 4.7, 4.5); windows(g, 4, 2, 1.1, 1.5, 1.9, 2.6, 0, 11.4, 3.5); windows(g, 4, 2, 1.1, 1.5, 2, 2.4, 5.5, 4.7, 0, Math.PI / 2); windows(g, 3, 2, 1.1, 1.5, 2, 2.6, 4.2, 11.4, 0, Math.PI / 2);
      windows(g, 4, 2, 1.1, 1.5, 2, 2.4, -5.5, 4.7, 0, -Math.PI / 2); windows(g, 3, 2, 1.1, 1.5, 2, 2.6, -4.2, 11.4, 0, -Math.PI / 2);
      B(g, 2.4, 2.8, .2, L("#ffe2ac"), 0, 1, 4.55); B(g, 4, .3, 1.8, "#25304f", 0, 4, 5.2);
      B(g, 7.6, 3.9, .3, "#05080f", 0, 16.9, 2.6); panel(g, 7, 3.2, loadImg("logo.png"), 0, 18.85, 2.79);
      C(g, .12, .2, 6, "#25304f", 0, 21.4); const r = S(g, .5, L("#ff9d42"), 0, 27.6); spin.push(t => r.scale.setScalar(1 + .25 * Math.sin(t * 3)));
      return 30;
    },
    kls(g) {
      B(g, 15, .8, 11, "#8a90a8"); B(g, 14, 7, 9, "#5f7fbf", 0, .8); B(g, 14.8, .6, 9.8, "#25304f", 0, 7.8);
      B(g, 6, 5.4, 8.4, "#7f9cd6", -4, 8.4); B(g, 6.6, .5, 9, "#25304f", -4, 13.8);
      for (let i = 0; i < 4; i++) B(g, 2.7, 4, .15, L(i % 3 ? "#ffd58a" : "#9fd0ff"), -4.8 + i * 3.2, 2, 4.5);
      windows(g, 3, 2, 1.1, 1.4, 1.8, 2.3, -4, 10, 4.2); windows(g, 3, 2, 1.1, 1.5, 2.4, 2.6, 7, 3, 0, Math.PI / 2);
      const flask = G(g, -4, 14.3, 0); C(flask, .55, 2, 3, glass("#a9e6ff", .5)); C(flask, .5, .5, 1.4, glass("#a9e6ff", .5), 0, 3); C(flask, 1.3, 1.9, 1.5, L("#4aa8ff"), 0, .1);
      const a = G(g, 3.6, 8.4, .5); spin.push(arm(a, "#f58e37", 1.45));
      return 20;
    },
    quanta(g) {
      C(g, 6.4, 6.8, .8, "#8a90a8", 0, 0, 0, 24); C(g, 4.6, 5.2, 13, "#7566b8", 0, .8, 0, 12);
      for (let i = 0; i < 5; i++) { T(g, 5.12 - i * .11, .17, L(i % 2 ? "#c9b8ff" : "#ffc766"), 0, 2.6 + i * 2.5, 0, Math.PI / 2); }
      C(g, 5.2, 4.7, .7, "#2d2850", 0, 13.8, 0, 12); B(g, 2.2, 2.8, .4, L("#ffe2ac"), 0, .8, 5);
      const o = G(g, 0, 19.2, 0); S(o, 2, L("#b9a5ff")); C(g, .25, .5, 3, "#2d2850", 0, 14.5);
      const rings = [0, 1, 2].map(i => { const h = G(o); h.rotation.set(.5, 0, i * TAU / 6); const r = G(h); T(r, 4.1, .1, "#e9e3ff", 0, 0, 0, Math.PI / 2); S(r, .42, L("#ffb35c"), 4.1, 0, 0, 1); return r; });
      spin.push(t => rings.forEach((r, i) => r.rotation.y = t * (.8 + i * .25)));
      return 25;
    },
    spandrya(g) {
      C(g, 8, 8.3, .8, "#8a90a8", 0, 0, 0, 24); C(g, 6.2, 6.4, 6.4, "#3f8f95", 0, .8, 0, 20); C(g, 6.8, 6.8, .6, "#1f3a4f", 0, 7.2, 0, 20);
      const dome = G(g, 0, 7.8, 0); put(dome, new THREE.SphereGeometry(6, 20, 9, .35, TAU - .7, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: "#d9e6e8", side: THREE.DoubleSide, flatShading: true }), 0, 0, 0); dome.rotation.y = Math.PI / 2 * 3 + .35;
      const scope = G(g, 0, 10, 1.5); scope.rotation.x = .85; C(scope, 1.05, .85, 7.5, "#f58e37", 0, 0, 0, 14); C(scope, 1.2, 1.2, .5, "#1f3a4f", 0, 7.2, 0, 14);
      for (let i = 0; i < 7; i++) { const a = -1.2 + i * .4; if (i !== 3) { const w = B(g, 1, 2.4, .2, L(i % 2 ? "#ffc766" : "#ffdf9e"), Math.sin(a) * 6.36, 3, Math.cos(a) * 6.36); w.rotation.y = a; } }
      B(g, 2.2, 3, .5, L("#ffe2ac"), 0, .8, 6.2);
      const orr = G(g, 0, 17.6, 0); const pl = [["#ffb35c", 1.1, 0, 0], ["#6fd3ff", .55, 3.2, 1.5], ["#ff7d5c", .7, 5, .9]].map(([c, r, d, v]) => { const h = G(orr); S(h, r, L(c), d, 0, 0, 1); if (d) T(orr, d, .05, "#b8d9dd", 0, 0, 0, Math.PI / 2); return [h, v]; });
      orr.rotation.z = .25; spin.push(t => pl.forEach(([h, v]) => h.rotation.y = t * v));
      return 21;
    },
    qringet(g) { /* a shop shaped like a printer, with a QR code that scans */
      B(g, 15, .8, 11, "#8a90a8"); B(g, 13, 8, 9, "#e9ece9", 0, .8); B(g, 13.6, 1.6, 9.6, "#0f9d70", 0, 8.4); B(g, 11, .7, 5, "#26364a", 0, 9.8, -1);
      const back = G(g, 0, 10, -2.6); back.rotation.x = -.22; B(back, 8.4, 5.5, .35, "#cfd8d3"); B(back, 7.4, 6.4, .12, "#ffffff", 0, .3, .3);
      B(g, 6.6, 6.6, .3, "#0e1a2e", -2.4, 1.6, 4.5); panel(g, 6, 6, qrTex, -2.4, 4.9, 4.7);
      B(g, 2.6, 4, .15, L("#ffe2ac"), 4, .8, 4.55);
      for (let i = 0; i < 6; i++) { const a = B(g, .75, .18, 2, i % 2 ? "#ffffff" : "#0f9d70", 2.1 + i * .75, 5.3, 5.3); a.rotation.x = .35; }
      const sheet = B(g, 4.6, .1, 5, "#ffffff", 0, 9.2, 4.6); spin.push(t => { const k = (t * .35) % 1; sheet.position.z = 3 + Math.min(1, k * 1.5) * 3.8; sheet.visible = k < .93; });
      return 18;
    },
    getfilepilot(g) {
      B(g, 15, .8, 11, "#8a90a8"); B(g, 8.4, 4.4, 8, "#c4564a", 3, .8); B(g, 9, .5, 8.6, "#25304f", 3, 5.2); windows(g, 3, 1, 1.5, 1.7, 2.4, 1, 3.4, 3.4, 4, 0, 1);
      C(g, 1.9, 2.5, 13, "#e8e2da", -3.6, .8, 0, 10); T(g, 2.3, .22, "#c4564a", -3.6, 5, 0, Math.PI / 2); T(g, 2.12, .22, "#c4564a", -3.6, 9, 0, Math.PI / 2);
      C(g, 4.3, 3, 1, "#25304f", -3.6, 13.8, 0, 10); C(g, 4.4, 3.9, 2.8, L("#ffd58a"), -3.6, 14.8, 0, 10); C(g, 3.4, 4.8, 1, "#c4564a", -3.6, 17.6, 0, 10); C(g, .1, .1, 3, "#25304f", -3.6, 18.6);
      B(g, 1.8, 2.8, .4, L("#ffe2ac"), -3.6, .8, 2.3);
      for (let i = 0; i < 10; i++) { const m = B(g, .25, 3, .1, "#25304f", -3.6 + Math.sin(i / 10 * TAU) * 4.2, 14.8, Math.cos(i / 10 * TAU) * 4.2); m.rotation.y = i / 10 * TAU; }
      /* no plane of its own: the paper rocket from KEP Tower is the one that lands here */
      return 23;
    },
    campus(g) {
      B(g, 22, .8, 12, "#8a90a8"); B(g, 19, 6.6, 7.5, "#d3a06a", 0, .8, -1); B(g, 20, .6, 8.5, "#25304f", 0, 7.4, -1); windows(g, 8, 2, 1.1, 1.5, 2.2, 2.7, 0, 3, 2.75);
      for (let i = 0; i < 6; i++) C(g, .4, .45, 5.6, "#f3e6d2", -4.5 + i * 1.8, .8, 4.4, 10);
      B(g, 10.8, .8, 3.4, "#f3e6d2", 0, 6.4, 3.8);
      const ped = put(g, new THREE.ExtrudeGeometry(shape([[-5.6, 0], [5.6, 0], [0, 2.7]]), { depth: 3, bevelEnabled: false }), "#e9d3b2", 0, 7.2, 2.2); ped.castShadow = true;
      B(g, 4.4, 9.5, 4.4, "#dcab6c", 0, 7.6, -2); const cone = C(g, .1, 3.9, 4.4, "#b4532a", 0, 17.1, -2, 4); cone.rotation.y = Math.PI / 4;
      const face = C(g, 1.5, 1.5, .2, L("#fff0d0"), 0, 14.6, .2, 24); face.rotation.x = Math.PI / 2; const h1 = G(g, 0, 14.7, .4), h2 = G(g, 0, 14.7, .42); B(h1, .16, 1.2, .06, "#25304f"); B(h2, .2, .8, .06, "#25304f"); spin.push(t => { h1.rotation.z = -t * .5; h2.rotation.z = -t * .5 / 12 - 1; });
      for (const x of [-7.5, 7.5]) { C(g, .1, .1, 5, "#e8e2da", x, 8, 2); const f = B(g, 2.2, 1.3, .1, L("#ff9d42"), x + 1.15, 11.6, 2); spin.push(t => { f.rotation.y = Math.sin(t * 2 + x) * .25; }); }
      return 23;
    },
    research(g) { /* a glass laboratory with a dish and a test ring: proposed */
      B(g, 16, .8, 12, "#8a90a8"); B(g, 13, 6, 8.5, "#7f9cd6", 0, .8); B(g, 13.8, .5, 9.2, "#25304f", 0, 6.8); B(g, 8, 5.4, 7, "#9db4de", -2, 7.3); B(g, 8.7, .5, 7.7, "#25304f", -2, 12.7);
      windows(g, 5, 2, 1.7, 1.6, 2.4, 2.4, 0, 2.6, 4.25, 0, .8); windows(g, 3, 1, 1.8, 2, 2.4, 1, -2, 10.8, 3.5, 0, .8); windows(g, 3, 2, 1.7, 1.6, 2.4, 2.4, 6.5, 2.6, 0, Math.PI / 2, .7);
      const d = G(g, 4.6, 7.3, 0); C(d, .25, .5, 2.6, "#25304f"); const dish = G(d, 0, 3, 0); const bowl = put(dish, new THREE.SphereGeometry(2, 20, 8, 0, TAU, 0, 1.1), new THREE.MeshLambertMaterial({ color: "#eef2f7", side: THREE.DoubleSide }), 0, 1.7, 0); bowl.rotation.x = Math.PI; dish.rotation.z = -.6; C(dish, .06, .06, 1.8, "#25304f"); S(dish, .18, L("#ff9d42"), 0, 1.9, 0, 1);
      C(g, .12, .2, 5, "#25304f", -4.5, 13.2); S(g, .4, L("#ff9d42"), -4.5, 18.4); const ring = T(g, 1.7, .16, L("#ff9d42"), -.6, 15.4, 0); spin.push(t => { ring.rotation.y = t * .8; d.rotation.y = Math.sin(t * .3) * 1.2; });
      return 19;
    },
    qbitro(g) { /* stacked processor blocks with the product's dial on top */
      const d = "#232a55", cy = L("#19c3d6"), pu = "#6d42f0"; B(g, 14, .8, 13, "#8a90a8"); B(g, 11, 7.6, 10, d, 0, .8); B(g, 11.4, .35, 10.4, cy, 0, 8.4); B(g, 8.4, 4.6, 7.8, "#35407c", 0, 8.75); B(g, 8.8, .3, 8.2, L("#8f6bff"), 0, 13.3); B(g, 3, 1.4, 3, d, 0, 13.6);
      for (let i = 0; i < 6; i++) { const x = -4.6 + i * 1.84; B(g, .16, 2.6, .1, cy, x, 1.2, 5.02); B(g, .42, .42, .12, L("#8f6bff"), x, 3.8, 5.02); } B(g, 2.2, 3, .24, L("#ffe2ac"), 0, .8, 5); windows(g, 4, 2, 1.2, 1.2, 1.9, 1.9, 0, 9.9, 3.92, 0, .8); windows(g, 3, 1, 1.6, 1.6, 2.6, 1, 5.52, 5.2, 0, Math.PI / 2, .8);
      const o = dial(G(g, 0, 18.4, 0), 3); spin.push(o); return 23;
    },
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
  /* lit name boards on the fronts: width, height, x, y (middle), z. Products carry their logo. */
  const BOARDS = { qbitro: [12, 2.5, 0, 7.4, 5.3], hq: [8.6, 1.7, 0, 9.3, 5.1], kls: [11.6, 2.5, 1, 8.8, 5.15], quanta: [12.4, 2.5, 0, 11.4, 5.7], spandrya: [11.4, 2.5, 0, 7.8, 7.1], qringet: [10.4, 2.5, 0, 11.5, 4.7], getfilepilot: [11.6, 2.4, 2.4, 6.7, 4.6], campus: [10.4, 1.7, 0, 6.9, 5.75], research: [10.6, 1.7, 0, 7.3, 4.85], contact: [9, 1.5, 0, 9.4, 5.85], ongole: [9.6, 1.6, 0, 9.55, 5.32] };
  /* No official logo was available for these two: replace by adding logo-<id>.png and listing it in LOGOS */
  const LOGOS = { qbitro: "logo-qbitro.png", kls: "logo-kls.png", quanta: "logo-quanta.png", qringet: "logo-qringet.png" };
  const ICONS = {
    spandrya(g, S) { g.fillStyle = "#23a39c"; g.fillRect(0, 0, S, S); g.strokeStyle = "#fff"; g.fillStyle = "#fff"; g.lineWidth = S * .05; g.lineCap = "round"; g.beginPath(); g.moveTo(S * .2, S * .2); g.lineTo(S * .8, S * .2); g.moveTo(S * .5, S * .2); g.lineTo(S * .7, S * .66); g.stroke(); g.beginPath(); g.arc(S * .71, S * .7, S * .12, 0, 7); g.fill(); g.globalAlpha = .45; g.beginPath(); g.arc(S * .29, S * .7, S * .1, 0, 7); g.fill(); g.beginPath(); g.arc(S * .5, S * .77, S * .1, 0, 7); g.fill(); g.globalAlpha = 1; },
    getfilepilot(g, S) { g.fillStyle = "#e8503a"; g.fillRect(0, 0, S, S); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(S * .14, S * .5); g.lineTo(S * .86, S * .18); g.lineTo(S * .64, S * .82); g.lineTo(S * .46, S * .6); g.fill(); g.fillStyle = "#ffc9bf"; g.beginPath(); g.moveTo(S * .46, S * .6); g.lineTo(S * .86, S * .18); g.lineTo(S * .4, S * .8); g.fill(); }
  };
  function board(g, p) {
    const b = BOARDS[p.id]; if (!b) return; const [w, h, x, y, z] = b;
    B(g, w + .35, h + .35, .22, L("#ff9d42"), x, y - h / 2 - .175, z);
    if (!p.product) return sign(g, p.name, w, h, "#0b1424", "#ffffff", x, y, z + .13);
    const img = LOGOS[p.id] && new Image();
    const draw = (c, W, H) => {
      c.fillStyle = "#0b1424"; c.fillRect(0, 0, W, H);
      const S = H * .8, m = H * .1;
      c.save(); c.beginPath(); c.roundRect ? c.roundRect(m, m, S, S, S * .16) : c.rect(m, m, S, S); c.clip(); c.translate(m, m);
      if (img) { if (img.complete && img.naturalWidth) c.drawImage(img, 0, 0, S, S); } else ICONS[p.id](c, S);
      c.restore();
      let f = H * .56; const room = W - S - m * 4; c.font = `700 ${f}px Outfit,sans-serif`; f = Math.min(f, f * room / c.measureText(p.name).width);
      c.font = `700 ${f}px Outfit,sans-serif`; c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(p.name, m * 2 + S + room / 2 + m / 2, H * .54);
    };
    const t = tex(1024, Math.round(1024 * h / w), draw);
    if (img) { img.onload = () => { draw(t.image.getContext("2d"), t.image.width, t.image.height); t.needsUpdate = true; }; img.src = LOGOS[p.id]; }
    panel(g, w, h, t, x, y, z + .13);
  }
  const hits = [], marks = [];
  TOWERS.forEach((p, i) => {
    const r = road.getPoint(stopU[i]), g = G(city, r.x, 0, r.z - (p.id === "contact" ? 14 : 12.5));
    const top = BUILD[p.id](g); board(g, p);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(p.id === "campus" ? 22 : 15, top - 2, 13), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, top / 2 - 1, 0); hit.userData.i = i; g.add(hit); hits.push(hit);
    marks.push({ g, top, p });
  });

  /* district grounds, direction signs, company flags and people */
  for (const m of marks) { const q = put(city, new THREE.PlaneGeometry(m.p.id === "campus" ? 27 : 21, 17), new THREE.MeshBasicMaterial({ color: DISTRICTS[m.p.district].c, transparent: true, opacity: .2, depthWrite: false }), m.g.position.x, .06, m.g.position.z); q.rotation.x = -Math.PI / 2; }
  for (const [k, x, z] of SIGNS) { const g = G(city, x, 0, z); for (const a of [-3.6, 3.6]) C(g, .12, .14, 3.6, "#25304f", a, 0, 0, 8); B(g, 8, 1.5, .2, DISTRICTS[k].c, 0, 2.5); sign(g, DISTRICTS[k].name, 7.8, 1.35, null, "#ffffff", 0, 3.25, .13); }
  for (const x of [-23.5, -21.5, -9.5, -7.5]) { C(city, .08, .1, 7, "#e8e2da", x, 0, 35.2, 8); const f = B(city, 1.9, 1.15, .06, L("#ff9d42"), x + 1, 5.7, 35.2); spin.push(t => f.rotation.y = Math.sin(t * 2 + x) * .25); }
  { const bod = [], heads = []; for (let i = 0; i < 90; i++) { const r = pick(ROWS), x = -58 + rnd() * 116, z = r + (rnd() > .5 ? -5.9 - rnd() * 1.6 : 5.9 + rnd() * .8); if (Math.abs(Math.abs(x) - 30) < 3) continue; bod.push([x, .75, z, .55, 1.3, .4, pick(["#2f7bff", "#e8503a", "#0f9d70", "#1c2a45", "#f3f5f8", "#7a5cff"])]); heads.push([x, 1.65, z, .5, .5, .5, pick(["#8d5a3b", "#a9714b", "#6f4530"])]); }
    flush(unit, bod, white(), plain); flush(new THREE.IcosahedronGeometry(.5, 1), heads, white(), plain); }

  /* ---------- daylight and night ---------- */
  const DAY = { "#d79a58": "#dbe6f0", "#c98a50": "#b7d0e6", "#8f8ba6": "#c6d3e0", "#a9848a": "#e6eaef", "#7d86a8": "#a7c6de", "#dcab6c": "#d3dfe9", "#6f7899": "#9dbcd6", "#2b3450": "#f3f6f9", "#3a4463": "#d4dbe3", "#7f88a5": "#eceff3", "#9a8d9b": "#e2ddd6", "#b88c6a": "#efe6da", "#38415f": "#8d99ab", "#4a4058": "#a08f86", "#5b4550": "#b08872",
    "#ffc766": "#79b4e0", "#ffb545": "#8fc3e8", "#ffd994": "#a6d2ef", "#22304e": "#5d97c6", "#2a2135": "#6c7f95", "#1c2a45": "#5d97c6", "#4b3a3a": "#7a5c46", "#2f6a58": "#4f9a5f", "#3a7d63": "#62ad6d", "#3b7a5c": "#58a565", "#548a5a": "#76b86f", "#222b45": "#7f8a9a" };
  const DAYMAT = { "#8a90a8": "#dde2e8", "#25304f": "#3d4b66", "#2a324a": "#4b5363", "#2e3750": "#59616f" }, DAYLIT = { "#ffe2ac": "#8cc4ea", "#ffd58a": "#8cc4ea", "#ffc766": "#8cc4ea", "#ffdf9e": "#a9d5f1", "#9fd0ff": "#a9d5f1", "#5d6888": "#f3f5f8" };
  const col = new THREE.Color(), vec = (u, h) => { col.set(h); u.value.set(...col.toArray().map(x => x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055)); };
  function paintTime(n) {
    night = n; const U = skyDome.material.uniforms; [["a", n ? "#48506f" : "#dcebf6"], ["b", n ? "#212e54" : "#a9d0ee"], ["c", n ? "#090f21" : "#5fa3dc"]].forEach(([k, h]) => vec(U[k], h));
    city.fog.color.set(n ? "#48506f" : "#dcebf6"); hemi.color.set(n ? "#9db4ea" : "#ffffff"); hemi.groundColor.set(n ? "#5a4a4a" : "#a9b39a"); hemi.intensity = n ? 1.5 : 1.9; moon.color.set(n ? "#c9d6ff" : "#fff4e0"); moon.intensity = n ? 1.9 : 2.5; rim.intensity = n ? .8 : .25;
    ground.material.color.set(n ? "#667092" : "#a9c394"); nightOnly.forEach(m => m.visible = n);
    for (const k in DAYMAT) mats[k]?.color.set(n ? k : DAYMAT[k]); for (const k in DAYLIT) lights[k]?.color.set(n ? k : DAYLIT[k]);
    for (const [m, a] of panesets) { a.forEach((h, i) => m.setColorAt(i, col.set(n ? h : DAY[h] || h))); m.instanceColor.needsUpdate = true; }
    halo.material.opacity = n ? .2 : .34;
  }

  /* the KEP auto, parked beside KEP Tower */
  const car = G(city);
  {
    /* KEP livery: orange body, navy cover, the logo and name on both sides, the back, the front and the roof sign */
    const y = "#f58e37", k = "#0e1a2e", hub = "#f1eee8";
    B(car, 2, .95, 3.3, y, 0, .5); B(car, 2.04, .1, 3.34, "#ffffff", 0, .5); B(car, 2, 1.35, .14, k, 0, 1.4, -1.58); for (const x of [-.98, .98]) B(car, .08, 1.3, 1.25, k, x, 1.42, -1); B(car, 1.7, .5, .7, "#7a3d12", 0, 1.35, -1.05);
    const w = B(car, 1.8, 1.05, .08, glass("#bfe4ff", .45), 0, 1.45, 1.38); w.rotation.x = -.25; for (const x of [-.95, .95]) B(car, .1, 1.35, .1, k, x, 1.42, 1.15);
    B(car, 2.16, .3, 3.45, k, 0, 2.7, -.1); B(car, 2.2, .1, 3.5, y, 0, 2.66, -.1);
    const nose = C(car, .38, .92, 1.05, y, 0, .4, 1.75, 12); nose.scale.z = .7; S(car, .2, L("#fff0c0"), 0, 1.2, 2.25, 1); B(car, .6, .1, .8, k, 0, .72, 2.1);
    for (const [x, z] of [[0, 1.9], [-.98, -1], [.98, -1]]) for (const [r, d, c] of [[.46, .3, k], [.2, .34, hub]]) { const c0 = C(car, r, r, d, c, x, 0, z, 16); c0.rotation.z = Math.PI / 2; c0.position.y = .46; }
    for (const x of [-.75, .75]) B(car, .3, .15, .06, L("#ff4a2a"), x, .85, -1.7);
    const logo = new Image(), skins = [], skin = (w, h, x, y, z, ry, draw, par = car) => { const t = tex(Math.round(w * 230), Math.round(h * 230), draw); skins.push([t, draw]); const m = panel(par, w, h, t, x, y, z); m.rotation.y = ry; m.material.transparent = false; };
    const mark = (c, x, y, h) => { if (logo.naturalWidth) { const sw = logo.naturalWidth, sh = logo.naturalHeight * .62; c.drawImage(logo, sw * .2, 0, sw * .6, sh, x, y, h * (sw * .6) / sh, h); } };
    const side = (c, W, H) => { c.fillStyle = "#0e1a2e"; c.fillRect(0, 0, W, H); c.fillStyle = "#f58e37"; c.fillRect(0, H - 12, W, 12); mark(c, 8, 12, H - 36); c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = `700 ${H * .54}px Outfit,sans-serif`; c.fillText("KEP Labs", W * .42, H * .47, W * .55); };
    for (const s of [-1, 1]) skin(2.5, .72, s * 1.03, 1, .1, s * Math.PI / 2, side);
    skin(1.7, 1.02, 0, 2.02, -1.67, Math.PI, (c, W, H) => { c.fillStyle = "#0e1a2e"; c.fillRect(0, 0, W, H); if (logo.naturalWidth) { const h = Math.min(H - 16, (W - 16) * logo.naturalHeight / logo.naturalWidth), w = h * logo.naturalWidth / logo.naturalHeight; c.drawImage(logo, (W - w) / 2, (H - h) / 2, w, h); } });
    const top = G(car, 0, 3, -.1); B(top, .5, .82, 2.7, y); const name = (c, W, H) => { c.fillStyle = "#fff7ea"; c.fillRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#0e1a2e"; c.font = `700 ${H * .78}px Outfit,sans-serif`; c.fillText("KEP LABS", W / 2, H * .54, W - 24); };
    for (const s of [-1, 1]) skin(2.5, .64, s * .27, .41, 0, s * Math.PI / 2, name, top);
    B(car, 1.5, .5, .16, y, 0, 3, 1.55); skin(1.38, .4, 0, 3.25, 1.64, 0, (c, W, H) => { c.fillStyle = "#0e1a2e"; c.fillRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#ffc06f"; c.font = `700 ${H * .82}px Outfit,sans-serif`; c.fillText("KEP", W / 2, H * .54); });
    const redo = () => skins.forEach(([t, d]) => { d(t.image.getContext("2d"), t.image.width, t.image.height); t.needsUpdate = true; }); logo.onload = redo; logo.src = "logo.png"; document.fonts?.ready.then(redo);
    const pool = put(car, new THREE.PlaneGeometry(7, 11), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false }), 0, .24, 6.5); pool.rotation.x = -Math.PI / 2; nightOnly.push(pool);
    car.scale.setScalar(1.7); car.position.set(-1, 0, 32.2); car.rotation.y = Math.PI / 2 - .25; B(city, 9, .12, 6.4, "#8a90a8", -1, 0, 32.2);
  }

  /* ---------- what travels between the stops ---------- */
  let came = 0, tick = 0, ready = -1; /* the leg last travelled, a clock that runs only while travelling, and the stop whose building was opened */
  let kit = 0; /* 0: the first robot lies in parts, 1: assembled */
  /* go(f, time, direction, w): f is progress along the leg, w fades the traveller in and out. at is its position for the camera */
  const uAt = (i, f) => stopU[i] + (stopU[i + 1] - stopU[i]) * f, legLen = i => { let d = 0, a = road.getPoint(stopU[i]); for (let k = 1; k <= 30; k++) { const b = road.getPoint(uAt(i, k / 30)); d += a.distanceTo(b); a = b; } return d; };
  const PERCH = { hq: 21.5, getfilepilot: 16, spandrya: 16, quanta: 20.5, qbitro: 20, campus: 18, research: 13.5, contact: 20 };
  const roof = i => V(marks[i].g.position.x + (marks[i].p.id === "hq" ? 3.5 : 0), PERCH[marks[i].p.id], marks[i].g.position.z + (marks[i].p.id === "hq" ? 3 : 0));
  const text = (s, bg, fg) => (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = fg; c.font = `700 ${H * .7}px Outfit,sans-serif`; c.fillText(s, W / 2, H * .54, W - 16); };
  const plate = (p, w, h, draw, x, y, z, ry = 0) => { const m = panel(p, w, h, tex(Math.round(w * 150), Math.round(h * 150), draw), x, y, z); m.rotation.y = ry; m.material.transparent = false; return m; };
  const shadow = (p, r) => { const m = put(p, new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: "#0e1a2e", transparent: true, opacity: .28, depthWrite: false }), 0, .1, 0); m.rotation.x = -Math.PI / 2; return m; };
  function onRoad(i, make, size) { /* rides or walks on the road */
    const g = G(city), at = V(0, 0, 0), len = legLen(i), act = make(g); shadow(g, 1.3);
    return { g, at, w: 0, go(f, time, dir, w) { const u = uAt(i, f), p = road.getPoint(u), d = road.getTangent(u); g.position.set(p.x - d.z * 1.7, .1, p.z + d.x * 1.7); g.rotation.y = Math.atan2(d.x, d.z) + (dir < 0 ? Math.PI : 0); g.scale.setScalar(size * w); at.set(p.x, i === 3 ? 6 : 3, p.z); act(f * len / size, time, f); } };
  }
  function flight(i, lift, size, make, front = 0) { /* flies from roof to roof */
    const g = G(city), at = V(0, 0, 0), a = roof(i), b = roof(i + 1), act = make(g), pos = (f, o) => { const h = Math.sin(Math.PI * f); return o.set(a.x + (b.x - a.x) * f, a.y + 2 + (b.y - a.y) * f + h * lift, a.z + (b.z - a.z) * f + h * front); }, q = V(0, 0, 0); pos(0, at);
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
  const kitHit = new THREE.Mesh(new THREE.BoxGeometry(8, 7, 7), new THREE.MeshBasicMaterial({ visible: false })); kitHit.userData.i = 99; hits.push(kitHit); city.add(kitHit);
  const trips = [
    onRoad(0, g => { const run = humanoid(g, "#f58e37", text("KEP", "#0e1a2e", "#ffc06f")); return (d, time, f) => run(d, time, f > .005 && f < .995, kit); }, 1.75),
    (() => { /* the paper rocket */
      const dots = [...Array(12)].map((_, k) => { const m = S(city, .2, new THREE.MeshBasicMaterial({ color: "#ffffff" }), 0, 0, 0, 1); m.visible = false; return m; });
      const me = flight(1, 7, 2.5, g => { const b = G(g), m = plane(b, 1); const fold = B(b, .08, .06, 2.6, "#f58e37", 0, .06, .1); for (const s of [-1, 1]) { const p = plate(b, .95, .42, text("KEP", "#ffffff", "#c45f10"), s * .72, .22, -.75); p.rotation.set(-Math.PI / 2, s * .22, -Math.PI / 2); } return (f, time, q, dir) => { g.lookAt(q); if (dir < 0) g.rotateY(Math.PI); b.rotation.z = dir * (.55 + Math.sin(f * Math.PI * 4) * .35); b.position.y = Math.sin(time * 3) * .06; }; }, 7), go = me.go;
      me.go = (f, time, dir, w) => { go(f, time, dir, w); dots.forEach((m, k) => { const s = f - dir * (.04 + k * .022); m.visible = w > .3 && f > .01 && f < .99 && s > 0 && s < 1; if (m.visible) { me.pos(s, m.position); m.scale.setScalar(1 - k / 14); } }); }; me.off = () => dots.forEach(m => m.visible = false); return me;
    })(),
    onRoad(2, g => { /* mobile robot with an arm on top */
      B(g, 1.7, .95, 2.7, "#f58e37", 0, .5); B(g, 1.74, .14, 2.74, "#0e1a2e", 0, .5); B(g, 1.5, .16, 2.4, "#25304f", 0, 1.45); for (const s of [-1, 1]) plate(g, 2.3, .46, text("KEP Labs", "#0e1a2e", "#ffffff"), s * .88, 1.2, 0, s * Math.PI / 2); B(g, 1, .22, .08, "#0e1a2e", 0, .72, 1.36); for (const x of [-.3, .3]) S(g, .09, L("#5fe3ff"), x, .83, 1.4, 1);
      const roll = wheel4(g, .46, [-.95, .95], [-.85, .85]), a = G(g, 0, 1.61, -.35), move = arm(a, "#ffb35c", .48), mast = C(g, .04, .04, .8, "#8a93a6", .55, 1.61, .85, 6); C(g, .2, .2, .16, "#1a2540", .55, 2.4, .85, 12);
      return (d, time) => { roll(d); move(time * 1.5); };
    }, 1.95),
    onRoad(3, g => { /* humanoid holding the shop's QR code up */
      const run = humanoid(g, "#0f9d70", text("QR", "#0f9d70", "#ffffff")), s = G(g, 0, 3.15, 0); B(s, .16, 2.3, 2.3, "#ffffff", 0, .15); B(s, .2, .34, 2.3, "#0f9d70", 0, 2.45); for (const x of [-1, 1]) { const m = panel(s, 2.1, 2.1, qrTex, x * .09, 1.3, 0); m.rotation.y = x * Math.PI / 2; }
      return (d, time, f) => { s.rotation.y = Math.atan2(camP.x - g.position.x, camP.z - g.position.z) - g.rotation.y - Math.PI / 2; run(d, time, f > .005 && f < .995, 1, true); };
    }, 1.75),
    onRoad(4, g => { /* thrown balls push the cart forward; a flywheel shows moment of inertia */
      B(g, 1.6, .85, 3, "#1f6f78", 0, .45); for (const s of [-1, 1]) plate(g, 2.7, .42, text("Action = Reaction", "#0e3a40", "#ffffff"), s * .83, 1.05, 0, s * Math.PI / 2);
      const roll = wheel4(g, .42, [-.9, .9], [-1, 1]), fw = G(g, 0, 2.85, .45), rim = T(fw, 1.2, .2, "#f58e37", 0, 0, 0, 0, Math.PI / 2); S(fw, .28, "#0e3a40"); for (let i = 0; i < 3; i++) { const b = B(fw, .14, 2.3, .14, "#e8edf2"); b.position.y = 0; b.rotation.x = i * Math.PI / 3; } for (const x of [-.32, .32]) { const p = B(g, .1, 1.7, .22, "#0e3a40", x, 1.25, .45); }
      const gun = C(g, .3, .36, 1.3, "#25304f", 0, 0, 0, 14); gun.rotation.x = Math.PI / 2; gun.position.set(0, 1.62, -1.4); const balls = [0, 1, 2].map(i => S(g, .27, L(["#ff7d5c", "#ffb35c", "#6fd3ff"][i]), 0, 1.3, -2, 1));
      return (d, time, f) => { roll(d); const on = f > .005 && f < .995; fw.rotation.x = on ? d * .9 : time * .8; balls.forEach((b, i) => { const k = (time * .9 + i / 3) % 1; b.visible = on; b.position.set(0, 1.62 - k * k * 1.36, -2.1 - k * 4.6); }); };
    }, 1.85),
    wave(5, "#19b8d6", "#7a5cff", 5), wave(6, "#7a5cff", "#ff7ab8", 5),
    flight(7, 5, 2.1, g => { /* research drone with a sample flask */
      const k = "#1a2540", rot = []; B(g, 1.3, .36, .9, "#f4f6f9", 0, 0); B(g, 1.32, .12, .92, "#f58e37", 0, .1); for (const x of [-1, 1]) for (const z of [-1, 1]) { const r = B(g, 1.25, .09, .12, k, x * .72, .2, z * .5); r.rotation.y = -x * z * .6; const h = G(g, x * 1.25, .36, z * .88); C(h, .08, .08, .2, k, 0, -.12, 0, 8); B(h, 1.15, .03, .14, "#5d6b86", 0, .08); rot.push(h); }
      for (const x of [-.2, .2]) C(g, .02, .02, .7, k, x, -.7, 0, 5); C(g, .5, .55, .1, "#ffffff", 0, -1.75, 0, 16).material = glass("#dff4ff", .5); const f1 = C(g, .16, .56, .85, "#fff", 0, -1.62, 0, 16); f1.material = glass("#dff4ff", .5); C(g, .38, .53, .36, L("#28d17c"), 0, -1.6, 0, 16); C(g, .18, .18, .1, k, 0, -.78, 0, 10);
      return (f, time, q, dir) => { g.rotation.set(.12, Math.atan2(q.x - g.position.x, q.z - g.position.z), Math.sin(time * 2) * .06); rot.forEach((h, i) => h.rotation.y = time * 26 * (i % 2 ? 1 : -1)); };
    }, 11),
    flight(8, 5, 2.2, g => { /* atom */
      const n = G(g); [["#ff7d5c", 0, .2, .1], ["#5f9bff", .24, -.06, .1], ["#ff7d5c", -.2, -.12, .14], ["#5f9bff", 0, .02, -.24], ["#ff7d5c", .12, .12, -.1], ["#5f9bff", -.16, .14, -.1]].forEach(([c, x, y, z]) => S(n, .26, c, x, y, z, 1));
      const r = [0, 1, 2].map(i => { const h = G(g); h.rotation.set(0, 0, i * Math.PI / 3); const o = G(h); o.scale.set(1, .42, 1); T(o, 1.7, .045, "#7a5cff"); return [o, S(g, .17, L("#ffb35c"), 0, 0, 0, 1), i]; });
      return (f, time) => { n.rotation.set(time, time * 1.3, 0); g.rotation.y = Math.sin(time * .7) * .5; r.forEach(([o, e, i]) => { const a = time * 3.4 + i * 2, x = Math.cos(a) * 1.7, y = Math.sin(a) * 1.7 * .42, b = i * Math.PI / 3; e.position.set(x * Math.cos(b) - y * Math.sin(b), x * Math.sin(b) + y * Math.cos(b), 0); }); };
    }, 11),
    flight(9, 6, 2.1, g => { /* research satellite with a scanning beam */
      B(g, .9, 1, .9, "#e9b44c", 0, -.5); B(g, .94, .2, .94, "#0e1a2e", 0, -.1); for (const x of [-1, 1]) { B(g, .4, .08, .08, "#8a93a6", x * .62, 0); B(g, 1.7, .9, .06, "#2f5fbf", x * 1.65, -.45); for (let i = 0; i < 3; i++) B(g, .04, .9, .08, "#bcd0f5", x * (1.1 + i * .55), -.45); }
      const d = put(g, new THREE.SphereGeometry(.55, 18, 6, 0, TAU, 0, 1.1), new THREE.MeshLambertMaterial({ color: "#f4f6f9", side: THREE.DoubleSide }), 0, 1.05, 0); d.rotation.x = Math.PI; C(g, .03, .03, .5, "#8a93a6", 0, .5, 0, 6); plate(g, .8, .42, text("KEP", "#0e1a2e", "#ffc06f"), 0, .22, .46);
      const beam = put(g, new THREE.ConeGeometry(1.7, 5, 24, 1, true), new THREE.MeshBasicMaterial({ color: "#5fe3ff", transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide }), 0, -3, 0);
      return (f, time) => { g.rotation.set(0, Math.sin(time * .6) * .5, Math.sin(time) * .08); beam.scale.set(1 + Math.sin(time * 3) * .15, 1, 1 + Math.sin(time * 3) * .15); };
    }, 11)
  ];
  trips.forEach(q => q.g.traverse(o => o.castShadow = false)); trips[0].go(0, 0, 1, 1); kitHit.position.copy(trips[0].g.position).setY(3);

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
    bull(g) { const b = bull(g); b.scale.setScalar(.72); return t => b.userData.head.rotation.x = Math.sin(t * 1.1) * .12; },
    dial(g) { C(g, .7, .9, .2, "#232a55"); C(g, .08, .08, .5, "#232a55", 0, .2); return dial(G(g, 0, 1.65, 0), .95); },
    phone(g) { B(g, 1.7, .5, 1.3, "#0f9d70"); const top = B(g, 1.2, .5, .9, "#13b581", 0, .5, -.1); const d = C(g, .42, .42, .08, "#f7f2e8", 0, 0, 0, 20); d.position.set(0, .72, .42); d.rotation.x = 1.1; const h = G(g, 0, 1.25, -.1); B(h, 1.8, .2, .3, "#0b7a57", 0, 0); for (const x of [-.75, .75]) C(h, .3, .26, .28, "#0b7a57", x, -.22, 0, 14); return t => { h.rotation.z = (t % 3) < .8 ? Math.sin(t * 45) * .05 : 0; h.position.y = (t % 3) < .8 ? 1.32 : 1.25; }; },
    pin(g) { const m = B(g, 2.2, .1, 1.7, "#f0e6cf"); B(g, .22, .02, 1.7, "#8fb9d8", -.4, .1); B(g, 2.2, .02, .2, "#e0b06a", 0, .105, .35); const h = G(g, .3, .1, 0); S(h, .48, "#e8503a", 0, 1.35); const c = C(h, .42, 0, 1.15, "#e8503a", 0, .02, 0, 16); S(h, .2, "#ffffff", 0, 1.4, .34); return t => h.position.y = .12 + Math.abs(Math.sin(t * 2)) * .25; }
  };
  const wrap = (c, s, x, y, w, lh, max = 9) => { let l = ""; for (const k of s.split(" ")) { if (c.measureText(l + k).width > w) { c.fillText(l, x, y); y += lh; l = ""; if (!--max) return y; } l += k + " "; } c.fillText(l, x, y); return y + lh; };
  /* what stands on the case-study stand and on the demo plinth of each tower */
  const EXHIBIT = { qbitro: ["dial", "laptop"], ongole: ["bull", "pin"], hq: ["globe", "beacon"], kls: ["arm", "rover"], quanta: ["bloch", "chandelier"], spandrya: ["cradle", "orrery"], qringet: ["printer", "qrstand"], getfilepilot: ["convert", "pages"], campus: ["rover", "cap"], research: ["gears", "arm"], contact: ["phone", "pin"] };
  const rooms = {};
  function room(i) {
    const p = TOWERS[i]; if (rooms[p.id]) return rooms[p.id];
    const ac = DISTRICTS[p.district].c, s = new THREE.Scene(), anim = [], spots = [], hit = [], dk = "#1c2a45", light = "#eef1f5";
    s.background = new THREE.Color("#16233e");
    s.add(new THREE.HemisphereLight("#ffffff", "#a9a4ae", 2.4));
    const key = new THREE.DirectionalLight("#fff6e8", 1.7); key.position.set(-8, 16, 13); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = .04; key.shadow.radius = 5;
    Object.assign(key.shadow.camera, { left: -14, right: 14, top: 13, bottom: -11, near: 1, far: 46 }); s.add(key);
    B(s, 70, .4, 60, "#cfd5de", 0, -.41, 23).castShadow = false; B(s, 24, .4, 13, "#cfd5de", 0, -.4); B(s, 70, 26, .3, "#e2e6ec", 0, 0, -6.7).castShadow = false; for (let k = 1; k < 8; k++) B(s, .05, .012, 13, "#b9c1cd", -12 + k * 3, 0, 0).castShadow = false;
    B(s, 24, 9.4, .3, light, 0, 0, -6.4); B(s, 24, .5, .12, ac, 0, 0, -6.2); B(s, 24, .35, .5, dk, 0, 9.2, -6.3);
    for (const x of [-11.9, 11.9]) { B(s, .3, 9.4, 13, light, x).castShadow = false; B(s, .12, .5, 13, ac, x * .985); }
    for (const x of [-9, 9]) { const c = C(s, 2.7, 2.7, .05, dk, x * .78, 0, 1.7, 40); c.castShadow = false; } const r0 = C(s, 3.6, 3.6, .05, ac, 0, 0, 1.2, 44); r0.castShadow = false; const r1 = C(s, 3.3, 3.3, .06, "#e4e8ee", 0, 0, 1.2, 44); r1.castShadow = false;
    const wall = (w, h, x, y, draw) => { B(s, w + .3, h + .3, .2, dk, x, y - h / 2 - .15, -6.15); const m = panel(s, w, h, tex(Math.round(w * 130), Math.round(h * 130), draw), x, y, -6.03); m.material.transparent = false; };
    const list = (title, items) => (c, W, H) => { c.fillStyle = "#ffffff"; c.fillRect(0, 0, W, H); c.fillStyle = ac; c.fillRect(0, 0, W, 14); c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = "#0e1a2e"; c.font = "700 50px Outfit,sans-serif"; c.fillText(title, 34, 82); c.font = "500 35px Outfit,sans-serif"; items.slice(0, 6).forEach((t, k) => { c.fillStyle = "#0e1a2e"; c.beginPath(); c.arc(54, 129 + k * 58, 23, 0, 7); c.fill(); c.fillStyle = "#fff"; c.textAlign = "center"; c.font = "700 30px Outfit,sans-serif"; c.fillText(k + 1, 54, 140 + k * 58); c.textAlign = "left"; c.font = "500 35px Outfit,sans-serif"; c.fillStyle = "#2b3a55"; c.fillText(t.length > 31 ? t.slice(0, 30) + "…" : t, 92, 141 + k * 58); }); };
    wall(8.2, 4.7, 0, 5.7, (c, W, H) => { c.fillStyle = "#0e1a2e"; c.fillRect(0, 0, W, H); c.fillStyle = ac; c.fillRect(0, H - 16, W, 16); c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = "#ffc890"; c.font = "600 46px Outfit,sans-serif"; c.fillText(p.name, 60, 100); c.fillStyle = "#fff"; c.font = "700 88px Outfit,sans-serif"; const y = wrap(c, p.heading, 60, 215, W - 120, 98, 4); c.fillStyle = "#c9d3e6"; c.font = "500 40px Outfit,sans-serif"; if (y < H - 60) wrap(c, p.category, 60, y + 6, W - 120, 48, 2); });
    wall(5.4, 3.9, -7.9, 5.6, list("Technology", p.tech.map(t => t[0]))); wall(5.4, 3.9, 7.9, 5.6, list("Applications", p.apps.map(t => t[0])));
    const area = (w, h, d, x, y, z, id) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData.i = id; s.add(m); hit.push(m); };
    const stand = (x, z, k, o, id) => { const g = G(s, x, 0, z); C(g, 1.45 * k, 1.55 * k, .95, "#ffffff", 0, 0, 0, 32); C(g, 1.52 * k, 1.52 * k, .16, ac, 0, .95, 0, 32); const e = G(g, 0, 1.11, 0); e.scale.setScalar(k); const f = things[o]?.(e, p); if (f) anim.push(f); area(3.2 * k, 3.7 * k, 3 * k, x, 1.9 * k, z, id); return g; };
    const demo = stand(0, 1.2, 1.35, EXHIBIT[p.id][0], 1), cs = stand(-7, 1.7, 1, EXHIBIT[p.id][1], 4);
    /* business desk */
    const d = G(s, 7, 0, 1.7); B(d, 4.2, .16, 1.7, "#ffffff", 0, 1.35); B(d, 3.9, 1.35, .14, ac, 0, 0, .6); for (const x of [-1.85, 1.85]) B(d, .16, 1.35, 1.4, "#d5dbe4", x); B(d, 1.3, .85, .08, dk, -.9, 1.75, -.2); B(d, .14, .3, .1, dk, -.9, 1.5, -.25); B(d, .5, .05, .3, dk, -.9, 1.51, -.2); B(d, .9, .04, .6, "#f3f5f8", .9, 1.51, .1); B(d, .6, .03, .42, ac, 1, 1.55, .05); C(d, .13, .1, .28, "#fff", 1.7, 1.51, -.2); sign(d, "Business Desk", 3, .62, null, "#ffffff", 0, .78, .685);
    C(d, .5, .5, .14, dk, 0, .85, -1.7); C(d, .08, .08, .85, dk, 0, 0, -1.7, 8); B(d, 1, 1.1, .14, dk, 0, 1, -2.15); area(4.4, 3.2, 2.6, 7, 1.6, 1.4, 5);
    for (const [x, z] of [[-10.9, 5], [10.9, 5], [-10.9, -5], [10.9, -5]]) { C(s, .45, .34, .75, "#ffffff", x, 0, z, 14); S(s, .6, "#4f8f62", x, 1.3, z, 1); S(s, .42, "#5fa572", x + .2, 1.9, z - .1, 1); }
    area(8.2, 4.7, .6, 0, 5.7, -6.2, 0); area(5.4, 3.9, .6, -7.9, 5.6, -6.2, 2); area(5.4, 3.9, .6, 7.9, 5.6, -6.2, 3);
    /* in the order of ZONES */
    spots.push({ g: null, at: V(0, 8.35, -6), look: V(0, 5.7, -6.2), far: 12 }, { g: demo, at: V(0, .2, 3.4), look: V(0, 2.4, 1.2), far: 9.5 }, { g: null, at: V(-7.9, 7.85, -6), look: V(-7.9, 5.6, -6.2), far: 9.5 }, { g: null, at: V(7.9, 7.85, -6), look: V(7.9, 5.6, -6.2), far: 9.5 }, { g: cs, at: V(-7, 4, 1.7), look: V(-7, 2, 1.7), far: 8.5 }, { g: d, at: V(7, 3.3, 1.7), look: V(7, 1.6, 1.7), far: 9 });
    return rooms[p.id] = { s, anim, spots, hit, i };
  }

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
    const up = [0, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1], row = Math.floor((m.g.position.z < -40) + (m.g.position.z < 0)), x = m.g.position.x, z = m.g.position.z;
    eye.push(V(x + [12, 12, 12, -12, -15, 0, 15, 15, -13, 13, -15][i], [20, 21, 21][row], z + [46, 44, 43][row] + ({ 1: 23, 2: 16, 3: 6, 5: 10 }[i] ?? (up[i] ? 6 : 0)))); aim.push(V(x, { 1: 12.6, 2: 8.2, 3: 5, 5: 9.4 }[i] ?? m.top * (up[i] ? .56 : .36), z + 3)); /* far enough back to see both the road and the roof */ /* rows two and three are seen through the avenues */
    if (i < N) { const n = marks[i + 1].g.position, bend = Math.abs(n.z - z) > 10, side = Math.sign(x);
      eye.push(bend ? V(side * 84, 34, (z + n.z) / 2 + 34) : V((x + n.x) / 2, row ? 28 : 25, z + (row ? 42 : 50))); aim.push(bend ? V(side * 42, 2, (z + n.z) / 2) : V((x + n.x) / 2, 5, z + 4)); }
  });
  const eyes = new THREE.CatmullRomCurve3(eye, false, "catmullrom", .5), aims = new THREE.CatmullRomCurve3(aim, false, "catmullrom", .5);
  const paused = () => ["demos", "classic"].includes(document.body.dataset.view);
  const report = () => UI.paint({ mode, at: Math.round(goal), dest, view, night });
  const still = () => { look.x = look.y = look.tx = look.ty = 0; };
  const veil = $("#veil");
  const through = fn => fn(); /* opening, leaving and jumping are instant: only the Next button plays a transition */
  function snap() { const d = eyeNow(); camP.copy(d.p); camL.copy(d.l); shift.x = d.sx; shift.y = d.sy; }
  function drive(i) { mode = "road"; if (view === "aerial") view = "iso"; dest = Math.max(0, Math.min(N, i)); const at = Math.round(t); goal = calm ? dest : Math.abs(dest - t) <= 1 ? dest : at + Math.sign(dest - at); hold = 0; look.tx = look.ty = 0; if (calm) t = goal; report(); }
  function jump(i) { through(() => { out(); mode = "road"; if (view === "aerial") view = "iso"; if (Math.round(t) !== i || !i || moving()) { came = Math.max(0, i - 1); kit = i ? 1 : 0; } t = goal = dest = i; hold = 0; still(); snap(); report(); }); }
  function whole(v) { const go = () => { out(); mode = "all"; if (v) view = v; else if (view === "street") view = "iso"; look.tx = look.ty = 0; report(); }; mode === "room" ? through(() => { go(); still(); snap(); }) : go(); }
  function out() { heat(-1); current = null; focus = -1; roomTags.forEach(b => b.hidden = true); }
  function show(i, z = -1, w = false) { heat(-1); dive = -1; mode = "room"; marks.forEach(m => m.tag.hidden = true); ready = i; if (Math.round(t) !== i || moving()) { came = Math.max(0, i - 1); kit = i ? 1 : 0; } t = goal = dest = i; current = room(i); focus = z; wide = w; still(); report(); }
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
    if (tap && !busy) { const k = under(e); if (k === 99) return UI.step(1); if (k >= 0) mode === "room" ? UI.zone(ZONES[k][0]) : UI.enter(k); else UI.closeZone(); } };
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
    const hm = home(), l = V(hm ? 0 : 8, 0, -10).add(hm ? V(0, 0, 0) : pan), z = hm ? 1 : zoom, k = z * (narrow() ? 1.75 : Math.max(hm ? 1.06 : 1.12, (hm ? 1.72 : 1.62) / (W / H))), a = .42 + (calm || !hm ? 0 : Math.sin(now * .09) * .1), air = view === "aerial" && !hm;
    const p = air ? V(l.x, 235 * k, l.z + 30 * k) : V(l.x + Math.sin(a) * 158 * k, 92 * k, l.z + Math.cos(a) * 158 * k);
    return { p: swing(p, l), l, sx: hm && !narrow() ? -.22 : 0, sy: hm ? narrow() ? .27 : .03 : -.01 };
  }
  function roadEye() {
    const u = t / N, p = eyes.getPoint(u), l = aims.getPoint(u), leg = Math.min(N - 1, Math.floor(t)), k = Math.sin(Math.PI * Math.max(0, Math.min(1, t - leg)));
    if (view !== "street" && k > .01) { const at = trips[leg].at; const air = trips[leg].pos ? 1 : 0; l.lerp(V(at.x, at.y + air * 1.5, at.z), Math.min(.96, k * 1.5)); p.lerp(V(at.x - 4, at.y + (air ? 6 : 9), at.z + (air ? 40 : 27)), k * (air ? .75 : .5)); } /* follow whatever is travelling */
    if (view === "street") { p.lerp(l, .4); p.y = 5.2; l.y = 7.5; if (narrow()) p.add(p.clone().sub(l).setY(0).multiplyScalar(.5)); return { p: swing(p, l), l, sx: narrow() ? 0 : -.08, sy: 0 }; }
    if (narrow()) p.add(p.clone().sub(l).multiplyScalar(.45)); return { p: swing(p, l), l, sx: narrow() ? 0 : -.13 * (1 - k), sy: narrow() ? .1 : .07 };
  }
  function roomEye() {
    if (focus >= 0) { const s = current.spots[focus], sm = narrow(); return { p: swing(s.look.clone().add(V(0, s.look.z < -5 ? 0 : 1.6, s.far * (sm ? 2.15 : wide ? 1.5 : 1.15))), s.look), l: s.look, sx: sm ? 0 : wide ? .33 : .2, sy: sm ? .3 : pitch() ? .06 : .03 }; }
    const k = narrow() ? (W / H > .6 ? 1.52 : 1) / (W / H) : Math.max(1, 1.62 / (W / H)), l = V(0, 3.9, 0); return { p: swing(V(0, 9.5, 25 * k), l), l, sx: 0, sy: .035 };
  }
  const eyeNow = () => mode === "room" ? roomEye() : mode === "road" ? roadEye() : allEye();
  function resize() { W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(W, H, false); cam.aspect = W / H; }
  addEventListener("resize", resize); resize();

  const v = V(0, 0, 0);
  function place(el, at, on) {
    if (!on) { if (!el.hidden) el.hidden = true; return; }
    v.copy(at).project(cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
    if (v.z > 1 || x < -60 || x > W + 60 || y < 70 || y > H - 60) { el.hidden = true; return; }
    el.hidden = false; const hw = el.offsetWidth / 2;
    el.style.transform = `translate(${Math.round(Math.max(hw + 4, Math.min(W - hw - 4, x)))}px,${Math.round(y)}px) translate(-50%,-100%)`;
  }

  let prev = 0;
  function frame(ms) { requestAnimationFrame(frame); if (paused()) { prev = ms; return; } const dt = Math.min(.05, (ms - prev) / 1000 || .016); prev = ms; step(dt); }
  /* the leg being travelled. It is tied to the stop we are heading for, so it cannot switch early just before arriving */
  const legNow = gap => Math.max(0, Math.min(N - 1, gap > 0 ? Math.min(Math.floor(t + .01), goal - 1) : Math.max(Math.ceil(t - .01) - 1, goal)));
  function step(dt) {
    now += dt;
    const time = calm ? 2 : now, ease = k => calm ? 1 : 1 - Math.exp(-dt * k);
    if (mode === "road" && Math.abs(goal - t) < .015) { if (!hold) { hold = now; wheel.go = performance.now() / 1000; UI.moving(goal !== dest); } if (goal !== dest && now - hold > 1.3) { goal += Math.sign(dest - goal); hold = 0; report(); } } /* halt at every building on the way */
    if (mode === "road" && Math.abs(goal - t) > .12) UI.moving(true, legNow(goal - t));
    const gap = goal - t, built = mode === "road" && goal > 0 || t > .02 ? 1 : 0; if (built) kit = calm ? 1 : Math.min(1, kit + dt / 2.8);
    if (calm) t = goal; else if (!(t < .02 && gap > 0 && kit < 1)) { const v1 = Math.min(Math.abs(dest - t) > 1.2 ? .4 : .21, Math.abs(gap) * 1.6 + .02) * dt; t += Math.max(-v1, Math.min(v1, gap)); } /* the robot is built before it walks */
    const rest = Math.abs(goal - t) < .015 && goal === dest;
    if (!rest) { ready = -1; tick += dt; if (gap) came = legNow(gap); }
    const here = Math.round(t), leg = rest && ready === here && here < N ? here : came; /* whoever arrived stays here. The next traveller shows only after this building was opened and left, or when Next is clicked */
    trips.forEach((q, i) => { const on = i === leg && mode !== "room"; q.w = calm ? +on : Math.max(0, Math.min(1, q.w + (on ? dt : -dt) * 2.6)); q.g.visible = q.w > .01; if (!q.g.visible) q.off?.(); if (on || q.g.visible) q.go(Math.max(0, Math.min(1, t - i)), calm ? 2 : tick, gap < -.02 ? -1 : 1, q.w); });
    kitHit.visible = t < .02;
    look.x += (look.tx - look.x) * ease(7); look.y += (look.ty - look.y) * ease(7); pan.lerp(panT, ease(8));
    let d = eyeNow(); if (dive >= 0) { const g = marks[dive].g.position; d = { p: V(g.x, 4, g.z + 13), l: V(g.x, 4, g.z), sx: 0, sy: 0 }; }
    const k = ease(dive >= 0 ? 4.5 : mode === "all" ? 3 : mode === "room" ? 4 : 3.4);
    camP.lerp(d.p, k); camL.lerp(d.l, k); shift.x += (d.sx - shift.x) * k; shift.y += (d.sy - shift.y) * k;
    cam.position.copy(camP); cam.lookAt(camL); cam.setViewOffset(W, H, shift.x * W, shift.y * H, W, H); cam.updateMatrixWorld();
    if (mode === "room") {
      current.anim.forEach(f => f(time)); gl.shadowMap.autoUpdate = true;
      roomTags.forEach((el, j) => place(el, current.spots[j].at, focus < 0 && W > 640 && !UI.covered()));
      gl.render(current.s, cam);
    } else {
      const f = Math.min(N - 1e-4, Math.max(0, t)), i = Math.floor(f), u = stopU[i] + (stopU[i + 1] - stopU[i]) * (f - i);
      const n = Math.floor((mode === "all" ? 1 : u) * SEG) * 6; trail.geometry.setDrawRange(0, n); halo.geometry.setDrawRange(0, n);
      spin.forEach(f => f(time));
      const at = Math.round(t), show = dive < 0 && !home() && !UI.covered();
      marks.forEach((m, j) => { const pos = V(m.g.position.x, m.top + (narrow() && ["research", "ongole"].includes(m.p.id) ? -9 : .5), m.g.position.z); place(m.tag, pos, show && mode === "all"); });
      gl.shadowMap.autoUpdate = false; if (!city.ready) { gl.shadowMap.needsUpdate = true; city.ready = 1; }
      const far = camP.distanceTo(camL); city.fog.near = Math.max(130, far * .95); city.fog.far = city.fog.near + 270 + far * .3;
      gl.render(city, cam);
    }
  }
  window.city = { shown: () => trips.map((q, i) => q.g.visible ? i : -1).filter(i => i >= 0), drive, jump, enter, show, leave, whole, step, zoomBy,
    focus(z, w) { focus = z; wide = !!w; }, reset() { zoom = 1; panT.set(0, 0, 0); look.tx = look.ty = 0; },
    setView(x) { view = x; zoom = 1; panT.set(0, 0, 0); look.tx = look.ty = 0; if (x === "street") { if (mode === "all") drive(Math.round(goal)); else if (mode === "room") leave(); else report(); } else whole(x); },
    skip() { if (mode === "road") jump(dest); }, setNight(n) { paintTime(n); report(); }, get busy() { return busy; }, moving,
    map: { road: Array.from({ length: 121 }, (_, i) => { const p = road.getPoint(i / 120); return [p.x, p.z]; }), at: marks.map(m => [m.g.position.x, m.g.position.z]) }, state: () => ({ mode, t: +t.toFixed(2), goal, dest, view, focus, calls: gl.info.render.calls, tris: gl.info.render.triangles }) };
  paintTime(false); snap(); report(); UI.ready();
  if (!window.__still) requestAnimationFrame(frame);
})();
