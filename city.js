/* The 3D city: buildings, rooms, camera and the ride between them. */
(() => {
  const canvas = $("#stage");
  let gl;
  try {
    if (!window.THREE) throw 0;
    gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch { classic(true); $("#toCity").hidden = true; return; }
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const TAU = Math.PI * 2;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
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
      lit.setMatrixAt(n, o.matrix); lit.setColorAt(n++, new THREE.Color(rnd() < chance ? on : "#1c2a45"));
    }
    g.add(lit); return g;
  }

  /* ---------- the city ---------- */
  const city = new THREE.Scene();
  const HAZE = "#48506f";
  city.fog = new THREE.Fog(HAZE, 130, 400);
  city.add(new THREE.HemisphereLight("#9db4ea", "#5a4a4a", 1.5));
  const moon = new THREE.DirectionalLight("#c9d6ff", 1.9);
  moon.position.set(-70, 95, 60); moon.castShadow = true;
  moon.shadow.mapSize.set(4096, 4096); moon.shadow.bias = -.0006; moon.shadow.normalBias = .3;
  Object.assign(moon.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 1, far: 280 });
  city.add(moon);
  const rim = new THREE.DirectionalLight("#ff9a4a", .8); rim.position.set(80, 25, -40); city.add(rim);
  {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 p;void main(){float h=clamp(normalize(p).y,0.,1.);vec3 a=vec3(.282,.314,.435),b=vec3(.13,.18,.33),c=vec3(.035,.06,.13);
        vec3 k=mix(a,b,smoothstep(0.,.22,h));k=mix(k,c,smoothstep(.18,.6,h));gl_FragColor=vec4(k,1.);}` }));
    city.add(sky);
    const pos = []; for (let i = 0; i < 420; i++) { const a = rnd() * TAU, h = .1 + rnd() * .85, r = Math.sqrt(1 - h * h); pos.push(480 * r * Math.cos(a), 480 * h, 480 * r * Math.sin(a)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    city.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: "#dfe7ff", size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: .75 })));
    put(city, new THREE.SphereGeometry(20, 28, 18), new THREE.MeshBasicMaterial({ color: "#ffe9c9", fog: false }), 130, 120, -420);
  }
  const ground = put(city, new THREE.CircleGeometry(500, 48), "#667092", 0, 0, 0); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;

  /* road: three streets joined by two bends */
  const ROWS = [40, -4, -48];
  const way = [[-66, 0], [-36, 0, 0], [-18, 0], [0, 0, 1], [18, 0], [36, 0, 2], [52, 0], [62, .22], [66, .5], [62, .78], [52, 1], [36, 1, 3], [18, 1], [0, 1, 4], [-18, 1], [-36, 1, 5], [-52, 1], [-62, 1.22], [-66, 1.5], [-62, 1.78], [-52, 2], [-26, 2, 6], [0, 2], [26, 2, 7], [60, 2]];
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
  for (const x of [-18, 18]) { const s = B(city, 5, .05, 170, "#2e3750", x, .01, -10); s.castShadow = false; }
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
  function tree(x, z, s = 1) {
    trunks.push([x, .7 * s, z, .35 * s, 1.4 * s, .35 * s, "#4b3a3a"]);
    if (rnd() > .5) { cones.push([x, 2.3 * s, z, 2.1 * s, 3 * s, 2.1 * s, "#2f6a58"]); cones.push([x, 3.9 * s, z, 1.5 * s, 2.3 * s, 1.5 * s, "#3a7d63"]); }
    else balls.push([x, 2.7 * s, z, 2.7 * s, 2.7 * s, 2.7 * s, pick(["#3b7a5c", "#2f6a58", "#548a5a"])]);
  }
  function lamp(x, z) { poles.push([x, 2.2, z, .16, 4.4, .16, "#222b45"]); bulbs.push([x, 4.5, z, .62, .62, .62, "#ffd994"]); pools.push([x, .2, z, 9, 9, 1, "#fff"]); }
  ROWS.forEach((z, r) => {
    const line = z - 12, spots = r < 2 ? [-49, -24.5, -11.5, 11.5, 24.5, 49] : [-52, -43, -11, 0, 8, 42, 52];
    spots.forEach(x => block(x, line - rnd() * 2, 6 + rnd() * .8, 7 + rnd() * (r === 2 ? 11 : 6), 7));
    if (r < 2) for (let x = -47; x <= 48; x += 8.6) if (Math.abs(Math.abs(x) - 18) > 6) house(x, z - 25 - rnd() * 2);
    for (let x = -50; x <= 50; x += 10) { const s = Math.abs(Math.abs(x) - 18) < 4 ? 4 : 0; lamp(x + s, z - 5.2); if (rnd() > .3) tree(x + 5 + s, z - 6.6, .7 + rnd() * .3); if (rnd() > .5) tree(x + 3, z + 7, .7 + rnd() * .4); }
  });
  for (let x = -60; x <= 60; x += 9) for (const z of [-80, -91, -102]) if (rnd() > .12) block(x + rnd() * 3, z, 6.5, 12 + rnd() * 20, 6.5);
  for (const s of [-1, 1]) for (let z = -72; z < 62; z += 9) { if (rnd() > .25) block(s * (80 + rnd() * 6), z, 6.5, 6 + rnd() * 9, 6.5); if (rnd() > .4) house(s * (92 + rnd() * 5), z); }
  for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = 105 + rnd() * 70; tree(Math.cos(a) * r, Math.sin(a) * r, 1 + rnd()); }
  for (let x = -74; x <= 74; x += 12) if (rnd() > .3) tree(x, 52 + rnd() * 5, .9);
  function flush(geo, list, material, setup) {
    const m = new THREE.InstancedMesh(geo, material, list.length), o = new THREE.Object3D();
    list.forEach((e, i) => { setup(o, e); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color(e[6])); });
    m.castShadow = m.receiveShadow = material.isMeshLambertMaterial; m.frustumCulled = false; city.add(m); return m;
  }
  const plain = (o, e) => { o.position.set(e[0], e[1], e[2]); o.scale.set(e[3], e[4], e[5]); }, white = () => new THREE.MeshLambertMaterial({ flatShading: true });
  flush(unit, [...bodies, ...slabs, ...trunks, ...poles], white(), plain);
  const pyr = new THREE.ConeGeometry(.78, 1, 4); pyr.rotateY(Math.PI / 4); flush(pyr, roofs, white(), plain);
  flush(new THREE.ConeGeometry(.6, 1, 7), cones, white(), plain);
  flush(new THREE.IcosahedronGeometry(.5, 1), balls, white(), plain);
  flush(new THREE.IcosahedronGeometry(.5, 1), bulbs, new THREE.MeshBasicMaterial(), plain);
  flush(new THREE.PlaneGeometry(1, 1), panes, new THREE.MeshBasicMaterial(), (o, e) => { o.position.set(e[0], e[1], e[2]); o.rotation.set(0, e[3], 0); o.scale.set(e[4], e[5], 1); });
  const glowTex = tex(128, 128, (g, W) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,180,90,.6)"); r.addColorStop(1, "rgba(255,150,60,0)"); g.clearRect(0, 0, W, W); g.fillStyle = r; g.fillRect(0, 0, W, W); });
  flush(new THREE.PlaneGeometry(1, 1), pools, new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false }), (o, e) => { plain(o, e); o.rotation.x = -Math.PI / 2; });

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
    spandraya(g) {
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
      const fl = plane(g, 1.5); spin.push(t => { const a = t * .55; fl.position.set(-1 + Math.cos(a) * 8.5, 15.5 + Math.sin(t * 1.1) * 1.4, Math.sin(a) * 8.5); fl.rotation.set(0, -a, 0); fl.children[0].rotation.z = -.4; });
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
  const BOARDS = { hq: [8.6, 1.7, 0, 9.3, 5.1], kls: [11.6, 2.5, 1, 8.8, 5.15], quanta: [12.4, 2.5, 0, 11.4, 5.7], spandraya: [11.4, 2.5, 0, 7.8, 7.1], qringet: [10.4, 2.5, 0, 11.5, 4.7], getfilepilot: [11.6, 2.4, 2.4, 6.7, 4.6], campus: [10.4, 1.7, 0, 6.9, 5.75], contact: [9, 1.5, 0, 9.4, 5.85] };
  /* No official logo was available for these two: replace by adding logo-<id>.png and listing it in LOGOS */
  const LOGOS = { kls: "logo-kls.png", quanta: "logo-quanta.png", qringet: "logo-qringet.png" };
  const ICONS = {
    spandraya(g, S) { g.fillStyle = "#23a39c"; g.fillRect(0, 0, S, S); g.strokeStyle = "#fff"; g.fillStyle = "#fff"; g.lineWidth = S * .05; g.lineCap = "round"; g.beginPath(); g.moveTo(S * .2, S * .2); g.lineTo(S * .8, S * .2); g.moveTo(S * .5, S * .2); g.lineTo(S * .7, S * .66); g.stroke(); g.beginPath(); g.arc(S * .71, S * .7, S * .12, 0, 7); g.fill(); g.globalAlpha = .45; g.beginPath(); g.arc(S * .29, S * .7, S * .1, 0, 7); g.fill(); g.beginPath(); g.arc(S * .5, S * .77, S * .1, 0, 7); g.fill(); g.globalAlpha = 1; },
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
  PLACES.forEach((p, i) => {
    const r = road.getPoint(stopU[i]), g = G(city, r.x, 0, r.z - (i === 7 ? 14 : 12.5));
    const top = BUILD[p.id](g); board(g, p);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(i === 6 ? 22 : 15, top - 2, 13), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, top / 2 - 1, 0); hit.userData.i = i; g.add(hit); hits.push(hit);
    marks.push({ g, top, p });
  });

  /* auto-rickshaw */
  const car = G(city);
  {
    const y = "#ffb52e", k = "#1a2233"; B(car, 2, .9, 3.2, y, 0, .5); B(car, 2, 1.3, .15, y, 0, 1.3, -1.55); const w = B(car, 1.8, 1, .1, glass("#bfe4ff", .45), 0, 1.4, 1.35); w.rotation.x = -.25;
    B(car, 2.1, .28, 3.3, k, 0, 2.6, -.1); for (const x of [-.95, .95]) { B(car, .12, 1.3, .12, k, x, 1.4, 1.1); B(car, .12, 1.3, .12, k, x, 1.4, -1.45); }
    const nose = C(car, .35, .85, 1, y, 0, .4, 1.7, 10); nose.scale.z = .7; S(car, .2, L("#fff0c0"), 0, 1.05, 2.25, 1);
    for (const [x, z] of [[0, 1.8], [-.95, -1], [.95, -1]]) { const c = C(car, .45, .45, .3, k, x, .3, z, 14); c.rotation.z = Math.PI / 2; }
    B(car, .3, .15, .06, L("#ff4a2a"), -.7, .9, -1.65); B(car, .3, .15, .06, L("#ff4a2a"), .7, .9, -1.65);
    const pool = put(car, new THREE.PlaneGeometry(7, 11), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false }), 0, .24, 6.5); pool.rotation.x = -Math.PI / 2;
    car.scale.setScalar(1.25);
  }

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
    phone(g) { B(g, 1.7, .5, 1.3, "#0f9d70"); const top = B(g, 1.2, .5, .9, "#13b581", 0, .5, -.1); const d = C(g, .42, .42, .08, "#f7f2e8", 0, 0, 0, 20); d.position.set(0, .72, .42); d.rotation.x = 1.1; const h = G(g, 0, 1.25, -.1); B(h, 1.8, .2, .3, "#0b7a57", 0, 0); for (const x of [-.75, .75]) C(h, .3, .26, .28, "#0b7a57", x, -.22, 0, 14); return t => { h.rotation.z = (t % 3) < .8 ? Math.sin(t * 45) * .05 : 0; h.position.y = (t % 3) < .8 ? 1.32 : 1.25; }; },
    pin(g) { const m = B(g, 2.2, .1, 1.7, "#f0e6cf"); B(g, .22, .02, 1.7, "#8fb9d8", -.4, .1); B(g, 2.2, .02, .2, "#e0b06a", 0, .105, .35); const h = G(g, .3, .1, 0); S(h, .48, "#e8503a", 0, 1.35); const c = C(h, .42, 0, 1.15, "#e8503a", 0, .02, 0, 16); S(h, .2, "#ffffff", 0, 1.4, .34); return t => h.position.y = .12 + Math.abs(Math.sin(t * 2)) * .25; }
  };
  const ROOMS = {
    hq: { wall: "#d9b58c", low: "#8b5e45", floor: "#a9764f", o: ["globe", "beacon", "gears"] },
    kls: { wall: "#a9bfe8", low: "#4a67a8", floor: "#8d9bb8", o: ["laptop", "college", "arm"] },
    quanta: { wall: "#b8abe6", low: "#5a4aa0", floor: "#6f659c", o: ["bloch", "chandelier", "books"] },
    spandraya: { wall: "#a5d3d2", low: "#2f7a7f", floor: "#6f9a98", o: ["cradle", "orrery", "board"] },
    qringet: { wall: "#cfe8dc", low: "#15875f", floor: "#9fb0a4", o: ["qrstand", "pay", "printer"] },
    getfilepilot: { wall: "#f0c3b4", low: "#a8483b", floor: "#a88474", o: ["pages", "convert", "bot"] },
    campus: { wall: "#ecd3a8", low: "#a5673a", floor: "#b08357", o: ["rover", "tea", "cap"] },
    contact: { wall: "#edd0a0", low: "#b5784a", floor: "#c19a6b", o: ["postbox", "phone", "pin"] }
  };
  const wrap = (c, s, x, y, w, lh) => { let l = ""; for (const k of s.split(" ")) { if (c.measureText(l + k).width > w) { c.fillText(l, x, y); y += lh; l = ""; } l += k + " "; } c.fillText(l, x, y); return y + lh; };
  function screenTex(p) {
    if (p.img) return loadImg(p.img);
    return tex(960, 600, (c, W, H) => {
      c.fillStyle = p.demo === "pendulum" ? "#0c2430" : "#0e1a2e"; c.fillRect(0, 0, W, H); c.textAlign = "left"; c.textBaseline = "alphabetic";
      const head = s => { c.fillStyle = "#fff"; c.font = "700 74px Outfit,sans-serif"; return wrap(c, s, 60, 130, 860, 80); };
      if (p.demo === "pendulum") { c.fillStyle = "#dfeeee"; c.fillRect(120, 60, 720, 10); for (let i = 0; i < 15; i++) { const x0 = 190 + i * 41, a = .42 * Math.cos(6.2832 * (22 + i) / 60 * 7), l = 420 - i * 15, x = x0 + Math.sin(a) * l * .42, y = 70 + Math.cos(a) * l; c.strokeStyle = "#7fa9ab"; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, 70); c.lineTo(x, y); c.stroke(); c.fillStyle = `hsl(${174 - i * 10} 65% 56%)`; c.beginPath(); c.arc(x, y, 19, 0, 7); c.fill(); } }
      else if (p.demo) { head("50+ free tools"); TOOLS.slice(0, 9).forEach((t, i) => { const x = 60 + i % 3 * 285, y = 190 + Math.floor(i / 3) * 125; c.fillStyle = ["#e8503a", "#2f7bff", "#7a5cff"][Math.floor(i / 3)]; c.fillRect(x, y, 268, 108); c.fillStyle = "#fff"; c.font = "600 32px Outfit,sans-serif"; c.fillText(t, x + 20, y + 66); }); }
      else if (p.id === "hq") { head("Our journey so far"); c.fillStyle = "#f58e37"; c.fillRect(60, 330, 840, 8); JOURNEY.forEach((j, i) => { const x = 95 + i * 192; c.beginPath(); c.arc(x, 334, 22, 0, 7); c.fillStyle = "#f58e37"; c.fill(); c.font = "700 52px Outfit,sans-serif"; c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(j[0], x, 430); }); }
      else { const y = head(p.id === "campus" ? "We bring the lab to your campus" : "Thank you! Let’s connect."); c.font = "500 44px Outfit,sans-serif"; c.fillStyle = "#ffb35c"; wrap(c, p.id === "campus" ? "Hands-on workshops where students learn by building" : "keplabs.in", 60, y + 40, 820, 58); }
    });
  }
  const rooms = {};
  function room(i) {
    const p = PLACES[i]; if (rooms[p.id]) return rooms[p.id];
    const R = ROOMS[p.id], s = new THREE.Scene(), anim = [], spots = [], hit = [];
    s.background = new THREE.Color("#13203a");
    s.add(new THREE.HemisphereLight("#ffffff", "#8a7f90", 2.2));
    const key = new THREE.DirectionalLight("#fff1dc", 1.7); key.position.set(-7, 14, 11); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = .04; key.shadow.radius = 5;
    Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -9, near: 1, far: 40 }); s.add(key);
    B(s, 17, .4, 11.4, R.floor, 0, -.4); for (let k = 1; k < 9; k++) B(s, 17, .012, .05, R.low, 0, 0, -5.5 + k * 1.25).castShadow = false;
    B(s, 17, 9, .3, R.wall, 0, 0, -5.55); B(s, 17, 2.2, .1, R.low, 0, 0, -5.37); B(s, 17, .16, .2, "#fff3dd", 0, 2.2, -5.33);
    for (const x of [-8.35, 8.35]) { B(s, .3, 9, 11.4, R.wall, x).castShadow = false; B(s, .1, 2.2, 11.4, R.low, x * .98); }
    const rug = C(s, 4.6, 4.6, .05, R.low, 0, 0, .9, 40); rug.castShadow = false; const rug2 = C(s, 4.1, 4.1, .06, R.wall, 0, 0, .9, 40); rug2.castShadow = false;
    /* wall screen */
    B(s, 7.1, 4.6, .2, "#1a2233", 0, 3.5, -5.3); const scr = panel(s, 6.7, 4.2, screenTex(p), 0, 5.8, -5.17); scr.material.transparent = false;
    /* windows with the night outside, lamps, plants, shelf, door */
    B(s, 1.9, 2.8, .15, "#fff3dd", -5.9, 4, -5.36); B(s, 1.6, 2.5, .05, L("#26406e"), -5.9, 4.15, -5.27); B(s, .1, 2.5, .08, "#fff3dd", -5.9, 4.15, -5.23); B(s, 1.6, .1, .08, "#fff3dd", -5.9, 5.35, -5.23); S(s, .2, L("#ffe9c9"), -5.5, 6.1, -5.24, 2);
    B(s, 2.2, 4.4, .15, "#25304f", 6, 0, -5.34); B(s, 1.8, 4.1, .08, "#f2dcb4", 6, 0, -5.24); S(s, .12, "#c98a3a", 6.65, 2, -5.12, 1); sign(s, "EXIT", 1.7, .6, "#f58e37", "#1b0f02", 6, 4.95, -5.2);
    for (const x of [-7.2, 7.2]) { C(s, .35, .4, .1, "#25304f", x, 0, -3.6); C(s, .05, .05, 3.2, "#25304f", x, .1, -3.6, 8); C(s, .4, .7, .8, L("#ffd994"), x, 3.2, -3.6, 14); }
    for (const [x, z] of [[-7.3, 3.8], [7.3, 3.8]]) { C(s, .42, .32, .7, "#c8683e", x, 0, z, 12); S(s, .55, "#4f8f62", x, 1.2, z, 1); S(s, .4, "#5fa572", x + .2, 1.75, z - .1, 1); }
    const area = (w, h, d, x, y, z, id) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData.i = id; s.add(m); hit.push(m); };
    R.o.forEach((o, k) => {
      const x = (k - 1) * 4.7, z = k === 1 ? .4 : 1.4, g = G(s, x, 0, z);
      C(g, 1.45, 1.55, 1.1, "#f6efe2", 0, 0, 0, 28); C(g, 1.52, 1.52, .16, "#f58e37", 0, 1.1, 0, 28);
      const e = G(g, 0, 1.26, 0), f = things[o](e, p); if (f) anim.push(f);
      area(3.2, 4.2, 3, x, 2.1, z, k); spots.push({ g, at: V(x, 4.35, z), look: V(x, 2.2, z) });
    });
    area(7.1, 4.6, .6, 0, 5.8, -5.3, 3); spots.push({ g: null, at: V(0, 8.35, -5.2), look: V(0, 5.8, -5.3) });
    area(2.2, 5, .6, 6, 2.5, -5.3, 4); spots.push({ g: null, at: V(6, 5.6, -5.2), look: V(6, 2, -5) });
    return rooms[p.id] = { s, anim, spots, hit, i };
  }

  /* ---------- labels ---------- */
  const tags = $("#tags");
  const tag = (html, fn, cls = "") => { const b = document.createElement("button"); b.className = "tag " + cls; b.innerHTML = html; b.onclick = fn; tags.append(b); return b; };
  marks.forEach((m, i) => m.tag = tag(`${m.p.name}<span>Go inside</span>`, () => enter(i)));
  let roomTags = [];
  function drawTags(i) {
    roomTags.forEach(t => t.remove()); roomTags = [];
    if (i < 0) return;
    const p = PLACES[i];
    roomTags = [...p.items.map((it, k) => tag(it.t, () => act(k))), ...(p.screen.same === undefined ? [tag(p.screen.label, () => act(3), "main")] : [])];
  }

  /* ---------- state ---------- */
  let mode = "all", t = 0, goal = 0, dest = 0, hold = 0, now = 0, hover = -1, current = null, focus = -1, busy = false;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  const cam = new THREE.PerspectiveCamera(36, 1, .5, 900), camP = V(60, 95, 170), camL = V(0, 0, 0), shift = { x: 0, y: 0 };
  let W = 1, H = 1;
  const N = PLACES.length - 1;
  /* camera path: one point at each stop and one between */
  const eye = [], aim = [];
  marks.forEach((m, i) => {
    const s = i % 2 ? -1 : 1, x = m.g.position.x, z = m.g.position.z;
    eye.push(V(x + s * 12, 20, z + 46)); aim.push(V(x, m.top * .36, z + 3));
    if (i < N) {
      const n = marks[i + 1].g.position, bend = Math.abs(n.z - z) > 10, side = Math.sign(x);
      eye.push(bend ? V(side * 84, 34, (z + n.z) / 2 + 34) : V((x + n.x) / 2, 25, z + 50));
      aim.push(bend ? V(side * 42, 2, (z + n.z) / 2) : V((x + n.x) / 2, 5, z + 4));
    }
  });
  const eyes = new THREE.CatmullRomCurve3(eye, false, "catmullrom", .5), aims = new THREE.CatmullRomCurve3(aim, false, "catmullrom", .5);

  const ol = $("#route ol");
  ol.innerHTML = PLACES.map(p => `<li><button>${p.nav}</button></li>`).join("");
  const navs = [...ol.querySelectorAll("button")];
  navs.forEach((b, i) => b.onclick = () => { if (mode === "room") leave(() => drive(i)); else drive(i); });

  function paint() {
    const at = Math.round(goal), inRoom = mode === "room";
    navs.forEach((b, i) => { b.className = mode === "all" ? "" : i < at ? "done" : i === at ? "on" : ""; i === at && mode !== "all" ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); });
    if (mode !== "all") { const b = navs[at], r = $("#route"); r.scrollTo({ left: b.offsetLeft - r.clientWidth / 2 + b.offsetWidth / 2, behavior: calm ? "auto" : "smooth" }); }
    document.body.dataset.mode = mode; $("#hero").hidden = mode !== "all"; $("#stop").hidden = mode !== "road"; $("#back").hidden = mode === "all"; $("#back").textContent = inRoom ? "Back to city" : "Whole city";
    const p = PLACES[at]; $("#stop h2").textContent = p.name; $("#stop p").textContent = p.line; $("#next").textContent = at === N ? "See the whole city" : "Next stop";
    if (!document.body.classList.contains("classic")) try { history.replaceState(null, "", mode === "all" ? "#city" : "#" + p.id); } catch {}
  }
  function drive(i) { mode = "road"; dest = Math.max(0, Math.min(N, i)); const at = Math.round(t); goal = calm ? dest : Math.abs(dest - t) <= 1 ? dest : at + Math.sign(dest - at); hold = 0; look.tx = look.ty = 0; if (calm) t = goal; paint(); }
  function whole() { mode = "all"; look.tx = look.ty = 0; paint(); }
  const veil = $("#veil");
  function through(fn) { if (busy) return; busy = true; veil.classList.add("on"); setTimeout(() => { fn(); veil.classList.remove("on"); setTimeout(() => busy = false, calm ? 0 : 300); }, calm ? 0 : 470); }
  function enter(i) {
    if (busy) return; heat(-1); goal = dest = i; dive = i;
    through(() => { dive = -1; mode = "room"; marks.forEach(m => m.tag.hidden = true); t = i; current = room(i); focus = -1; drawTags(i); look.x = look.y = look.tx = look.ty = 0; const d = roomEye(); camP.copy(d.p).add(V(0, 0, 9)); camL.copy(d.l); paint(); });
  }
  let dive = -1;
  function leave(then) { closeCard(); through(() => { heat(-1); mode = "road"; current = null; drawTags(-1); look.tx = look.ty = look.x = look.y = 0; const d = roadEye(); camP.copy(d.p); camL.copy(d.l); paint(); then?.(); }); }
  function swapRoom(i) { if (mode !== "room") return; heat(-1); goal = dest = t = i; current = room(i); focus = -1; drawTags(i); paint(); }
  const card = $("#card");
  function closeCard() { card.hidden = true; focus = -1; }
  function act(k) {
    if (busy) return;
    const p = PLACES[current.i];
    if (k === 4) return leave();
    if (k === 3 && p.product) { closeCard(); return openProject(p); }
    const it = k === 3 ? (p.screen.same === undefined ? p.screen : p.items[p.screen.same]) : p.items[k];
    focus = k; heat(-1);
    $("#cardT").textContent = it.t; card.querySelector(".body").innerHTML = it.b.startsWith("<") ? it.b : `<p class="big">${it.b}</p>`; card.hidden = false; card.scrollTop = 0; $("#cardT").focus({ preventScroll: true });
  }
  $("#cardX").onclick = closeCard;
  $("#start").onclick = () => { t = 0; drive(0); };
  $("#home").onclick = () => mode === "room" ? leave(whole) : whole();
  $("#back").onclick = () => mode === "room" ? leave() : whole();
  $("#enter").onclick = () => enter(Math.round(goal));
  $("#next").onclick = () => Math.round(goal) === N ? whole() : drive(Math.round(goal) + 1);
  window.city = { swapRoom };

  /* hover glow */
  const hot = new Map();
  function hotMat(m) { if (!hot.has(m)) { const c = m.clone(); if (c.emissive) { c.emissive.set("#ff8a1f"); c.emissiveIntensity = .62; } else if (!c.map) c.color.lerp(new THREE.Color("#fff2c8"), .6); hot.set(m, c); } return hot.get(m); }
  function heat(k) {
    if (k === hover) return;
    const grp = j => mode === "room" ? current?.spots[j]?.g : marks[j]?.g, el = j => mode === "room" ? roomTags[j] : marks[j]?.tag;
    if (hover >= 0) { grp(hover)?.traverse(o => { if (o.userData.cold) { o.material = o.userData.cold; o.userData.cold = null; } }); el(hover)?.classList.remove("hot"); }
    hover = k;
    if (k >= 0) { grp(k)?.traverse(o => { if (o.isMesh && o.material.visible && !o.material.isShaderMaterial) { o.userData.cold = o.material; o.material = hotMat(o.material); } }); el(k)?.classList.add("hot"); }
    canvas.classList.toggle("hit", k >= 0);
  }

  /* pointer, wheel, keys */
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  function under(e) { pt.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(pt, cam); const h = ray.intersectObjects(mode === "room" ? current.hit : hits)[0]; return h ? h.object.userData.i : -1; }
  let drag = null;
  const wheel = { sum: 0, at: -9, go: -9, armed: true }, moving = () => Math.abs(goal - t) > .02 || goal !== dest;
  canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, lx: look.tx, ly: look.ty, moved: 0, touch: e.pointerType !== "mouse" }; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener("pointermove", e => {
    if (!drag) { if (e.pointerType === "mouse" && !busy) heat(under(e)); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    if (drag.moved < 7) return;
    const lim = mode === "all" ? 9 : mode === "room" ? .55 : .7;
    look.tx = Math.max(-lim, Math.min(lim, drag.lx - dx / W * (mode === "all" ? 3 : 1.6)));
    if (!(drag.touch && mode === "road")) look.ty = Math.max(-.12, Math.min(.35, drag.ly + dy / H * .8));
  });
  const up = e => { if (!drag) return; const tap = drag.moved < 7 && e.type === "pointerup", dy = e.clientY - drag.y, dx = e.clientX - drag.x, flick = drag.touch && mode === "road" && Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx); drag = null; if (flick) { const n = goal + (dy < 0 ? 1 : -1); n < 0 ? whole() : drive(n); return; } if (tap && !busy) { const k = under(e); if (k >= 0) mode === "room" ? act(k) : enter(k); else if (focus >= 0) closeCard(); } };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", () => heat(-1));
  addEventListener("wheel", e => {
    if (document.body.classList.contains("classic") || project.open || mode === "room" || busy || e.target.closest?.("#card,#route")) return;
    const d = Math.max(-120, Math.min(120, e.deltaY || e.deltaX)) * (e.deltaMode ? 30 : 1);
    /* one scroll gesture drives exactly one stop; the vehicle must halt before the next */
    const clock = performance.now() / 1000;
    if (clock - wheel.at > .2 || clock - wheel.go > 1.6 && !moving()) wheel.sum = 0, wheel.armed = true;
    wheel.at = clock;
    if (!wheel.armed || mode === "road" && moving()) return;
    wheel.sum += d; if (Math.abs(wheel.sum) < 24) return;
    wheel.armed = false; const f = Math.sign(wheel.sum);
    if (mode === "all") { if (f > 0) { t = 0; drive(0); wheel.go = clock; } }
    else if (goal + f < 0) whole(); else if (goal + f <= N) drive(goal + f);
  }, { passive: true });
  addEventListener("keydown", e => {
    if (document.body.classList.contains("classic") || project.open) return;
    if (e.key === "Escape") { if (focus >= 0) closeCard(); else if (mode === "room") leave(); else if (mode === "road") whole(); return; }
    if (mode === "room" || e.target.closest?.("#route,#card")) return;
    const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (s) { e.preventDefault(); mode === "all" ? (t = 0, drive(0)) : goal + s < 0 ? whole() : drive(Math.round(goal) + s); }
  });

  /* ---------- camera ---------- */
  const Y = V(0, 1, 0), narrow = () => W / H < 1;
  function swing(p, l) { const d = p.clone().sub(l).applyAxisAngle(Y, look.x); d.y *= 1 + look.y * 1.6; return d.add(l); }
  function allEye() { const l = V(0, 0, -8), k = narrow() ? 1.75 : Math.max(1.06, 1.72 / (W / H)); const a = .42 + (calm ? 0 : Math.sin(now * .09) * .1); const p = V(Math.sin(a) * 158 * k, 92 * k, Math.cos(a) * 158 * k - 8); return { p: swing(p, l), l, sx: narrow() ? 0 : -.19, sy: narrow() ? -.13 : .03 }; }
  function roadEye() { const u = t / N, p = eyes.getPoint(u), l = aims.getPoint(u); if (narrow()) p.add(p.clone().sub(l).multiplyScalar(.45)); return { p: swing(p, l), l, sx: narrow() ? 0 : -.13, sy: narrow() ? .1 : .07 }; }
  function roomEye() {
    const k = narrow() ? 1.12 / (W / H) : Math.max(1, 1.32 / (W / H));
    if (focus >= 0) { const s = current.spots[focus], far = focus === 3 ? 11.5 : 8.5; return { p: swing(s.look.clone().add(V(0, focus === 3 ? 0 : 1.6, far * (narrow() ? 1.25 : 1))), s.look), l: s.look, sx: narrow() ? 0 : .17, sy: narrow() ? .22 : 0 }; }
    const l = V(0, 3.9, 0); return { p: swing(V(0, 9, 23 * k), l), l, sx: 0, sy: narrow() ? .13 : .035 };
  }

  function resize() { W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(W, H, false); cam.aspect = W / H; }
  addEventListener("resize", resize); resize();

  const v = V(0, 0, 0);
  function place(el, at, show) {
    if (!show) { if (!el.hidden) el.hidden = true; return; }
    v.copy(at).project(cam); let x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
    if (v.z > 1 || x < -60 || x > W + 60 || y < 40 || y > H - 40) { el.hidden = true; return; }
    el.hidden = false; const hw = el.offsetWidth / 2;
    el.style.transform = `translate(${Math.round(Math.max(hw + 4, Math.min(W - hw - 4, x)))}px,${Math.round(y)}px) translate(-50%,-100%)`;
  }

  let prev = 0;
  function frame(ms) {
    requestAnimationFrame(frame);
    if (document.body.classList.contains("classic")) { prev = ms; return; }
    const dt = Math.min(.05, (ms - prev) / 1000 || .016); prev = ms; step(dt);
  }
  function step(dt) {
    now += dt;
    const time = calm ? 2 : now, ease = k => calm ? 1 : 1 - Math.exp(-dt * k);
    /* halt at every building on the way to a far one */
    if (mode === "road") {
      if (Math.abs(goal - t) < .015) { if (!hold) { hold = now; wheel.go = performance.now() / 1000; } if (goal !== dest && now - hold > 1.3) { goal += Math.sign(dest - goal); hold = 0; paint(); } }
      $("#stop").classList.toggle("moving", Math.abs(goal - t) > .12);
    }
    const gap = goal - t, v1 = Math.max(.9, Math.abs(gap) * 1.1) * dt; t = calm ? goal : t + Math.max(-v1, Math.min(v1, gap * ease(2.6)));
    look.x += (look.tx - look.x) * ease(7); look.y += (look.ty - look.y) * ease(7);
    let d = mode === "room" ? roomEye() : mode === "road" ? roadEye() : allEye();
    if (dive >= 0) { const g = marks[dive].g.position; d = { p: V(g.x, 4, g.z + 13), l: V(g.x, 4, g.z), sx: 0, sy: 0 }; }
    const k = ease(dive >= 0 ? 4.5 : mode === "all" ? 1.9 : mode === "room" ? 4 : 3.4);
    camP.lerp(d.p, k); camL.lerp(d.l, k); shift.x += (d.sx - shift.x) * k; shift.y += (d.sy - shift.y) * k;
    cam.position.copy(camP); cam.lookAt(camL); cam.setViewOffset(W, H, shift.x * W, shift.y * H, W, H); cam.updateMatrixWorld();
    if (mode === "room") {
      current.anim.forEach(f => f(time)); gl.shadowMap.autoUpdate = true;
      const clear = focus < 0 && !project.open;
      roomTags.forEach((el, j) => {
        if (!narrow()) return place(el, current.spots[j].at, clear);
        el.hidden = !clear; el.style.transform = `translate(${W / 2}px,${H - 104 - (roomTags.length - 1 - j) * 50}px) translate(-50%,-100%)`; /* phones: a list under the room */
      });
      gl.render(current.s, cam);
    } else {
      const f = Math.min(N - 1e-4, Math.max(0, t)), i = Math.floor(f), u = stopU[i] + (stopU[i + 1] - stopU[i]) * (f - i), p = road.getPoint(u), g = road.getTangent(u);
      car.position.set(p.x - g.z * -1.7, .1, p.z + g.x * -1.7 * -1); car.rotation.y = Math.atan2(g.x, g.z) + (gap < -.05 ? Math.PI : 0);
      const n = Math.floor((mode === "all" ? 1 : u) * SEG) * 6; trail.geometry.setDrawRange(0, n); halo.geometry.setDrawRange(0, n);
      spin.forEach(f => f(time));
      const at = Math.round(t);
      marks.forEach((m, j) => { v.copy(m.g.position); v.y = m.top + .5; const pos = v.clone(); place(m.tag, pos, dive < 0 && (mode === "all" || j !== at && Math.abs(m.g.position.z - marks[at].g.position.z) < 50 && camP.distanceTo(pos) > 24 && !narrow())); });
      gl.shadowMap.autoUpdate = false; if (!city.ready) { gl.shadowMap.needsUpdate = true; city.ready = 1; }
      const far = camP.distanceTo(camL); city.fog.near = Math.max(130, far * .95); city.fog.far = city.fog.near + 270 + far * .3;
      gl.render(city, cam);
    }
  }
  const from = PLACES.findIndex(p => "#" + p.id === location.hash);
  if (from >= 0) { t = from; drive(from); const d = roadEye(); camP.copy(d.p); camL.copy(d.l); } else if (!document.body.classList.contains("classic")) paint();
  addEventListener("hashchange", () => { const i = PLACES.findIndex(p => "#" + p.id === location.hash); if (location.hash === "#classic") classic(true); else if (i >= 0 && i !== Math.round(goal)) { document.body.classList.remove("classic"); mode === "room" ? leave(() => drive(i)) : drive(i); } });
  Object.assign(window.city, { step, enter, act, drive, whole, state: () => ({ mode, t: +t.toFixed(2), goal, dest, calls: gl.info.render.calls, tris: gl.info.render.triangles }) });
  if (!window.__still) requestAnimationFrame(frame);
})();
