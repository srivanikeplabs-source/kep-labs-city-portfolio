/* Demo engine. Each demo computes a real model; nothing is a recorded animation.
   SIM holds the maths on its own so that it can be tested. */
const SIM = (() => {
  const agm = (a, b) => { for (let i = 0; i < 30; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]; return a; };
  const pendStep = (s, L, g, dt) => { /* 4th-order Runge-Kutta on theta'' = -(g/L) sin(theta) */
    const f = (th, w) => [w, -g / L * Math.sin(th)], [a1, b1] = f(s.th, s.w), [a2, b2] = f(s.th + a1 * dt / 2, s.w + b1 * dt / 2), [a3, b3] = f(s.th + a2 * dt / 2, s.w + b2 * dt / 2), [a4, b4] = f(s.th + a3 * dt, s.w + b3 * dt);
    s.th += dt * (a1 + 2 * a2 + 2 * a3 + a4) / 6; s.w += dt * (b1 + 2 * b2 + 2 * b3 + b4) / 6;
  };
  const pendPeriod = (L, g, th0) => 2 * Math.PI * Math.sqrt(L / g) / agm(1, Math.cos(th0 / 2));
  /* quantum: state = array of [re, im], qubit 0 is the leftmost */
  const r = Math.SQRT1_2, GATES = { H: [[r, 0], [r, 0], [r, 0], [-r, 0]], X: [[0, 0], [1, 0], [1, 0], [0, 0]], Z: [[1, 0], [0, 0], [0, 0], [-1, 0]], S: [[1, 0], [0, 0], [0, 0], [0, 1]], Y: [[0, 0], [0, -1], [0, 1], [0, 0]], T: [[1, 0], [0, 0], [0, 0], [r, r]], Ry: a => [[Math.cos(a / 2), 0], [-Math.sin(a / 2), 0], [Math.sin(a / 2), 0], [Math.cos(a / 2), 0]], Rz: a => [[Math.cos(a / 2), -Math.sin(a / 2)], [0, 0], [0, 0], [Math.cos(a / 2), Math.sin(a / 2)]] };
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], p2 = a => a[0] * a[0] + a[1] * a[1];
  const gate = (s, n, q, u) => { const m = 1 << (n - 1 - q), o = s.map(x => [...x]); for (let i = 0; i < s.length; i++) if (!(i & m)) { o[i] = add(mul(u[0], s[i]), mul(u[1], s[i | m])); o[i | m] = add(mul(u[2], s[i]), mul(u[3], s[i | m])); } return o; };
  const cnot = (s, n, c, t) => { const mc = 1 << (n - 1 - c), mt = 1 << (n - 1 - t); return s.map((x, i) => i & mc ? s[i ^ mt] : x); };
  const qubit = (th, ph) => [[Math.cos(th / 2), 0], [Math.sin(th / 2) * Math.cos(ph), Math.sin(th / 2) * Math.sin(ph)]];
  const bloch = ([a, b]) => [2 * (a[0] * b[0] + a[1] * b[1]), 2 * (a[0] * b[1] - a[1] * b[0]), p2(a) - p2(b)];
  const bellState = () => cnot(gate([[1, 0], [0, 0], [0, 0], [0, 0]], 2, 0, GATES.H), 2, 0, 1);
  const sample = (p, n, rnd = Math.random) => { const c = p.map(() => 0); for (let i = 0; i < n; i++) { let x = rnd(), k = 0; while (k < p.length - 1 && x >= p[k]) x -= p[k++]; c[k]++; } return c; };
  const teleport = (inp, rnd = Math.random) => {
    let s = Array.from({ length: 8 }, () => [0, 0]); s[0] = inp[0]; s[4] = inp[1];
    s = gate(s, 3, 1, GATES.H); s = cnot(s, 3, 1, 2); s = cnot(s, 3, 0, 1); s = gate(s, 3, 0, GATES.H);
    const k = sample([0, 1, 2, 3].map(j => p2(s[j * 2]) + p2(s[j * 2 + 1])), 1, rnd).indexOf(1), n = Math.sqrt(p2(s[k * 2]) + p2(s[k * 2 + 1]));
    let o = [s[k * 2].map(x => x / n), s[k * 2 + 1].map(x => x / n)], raw = o;
    if (k & 1) o = gate(o, 1, 0, GATES.X); if (k & 2) o = gate(o, 1, 0, GATES.Z);
    const ip = add(mul([inp[0][0], -inp[0][1]], o[0]), mul([inp[1][0], -inp[1][1]], o[1]));
    return { m: [k >> 1, k & 1], raw, out: o, fidelity: p2(ip) };
  };
  const pid = (kp, ki, kd, T = 10, dt = .002) => { /* plant: x'' + x' = u, reference 1 */
    let x = 0, v = 0, I = 0; const out = [];
    for (let i = 0; i <= T / dt; i++) { const e = 1 - x; I += e * dt; const u = Math.max(-50, Math.min(50, kp * e + ki * I - kd * v)); v += (u - v) * dt; x += v * dt; if (i % 10 === 0) out.push(x); }
    const peak = Math.max(...out); let set = out.length; while (set > 0 && Math.abs(out[set - 1] - 1) < .02) set--;
    return { out, overshoot: Math.max(0, (peak - 1) * 100), settle: set >= out.length ? null : set * dt * 10, final: out[out.length - 1] };
  };
  const arm = { L1: 1, L2: .8, fk(a, b) { const x = this.L1 * Math.cos(a), y = this.L1 * Math.sin(a); return [x, y, x + this.L2 * Math.cos(a + b), y + this.L2 * Math.sin(a + b)]; }, ik(x, y) { const d = Math.min(1.795, Math.max(.205, Math.hypot(x, y))), th = Math.atan2(y, x), c = (d * d - this.L1 ** 2 - this.L2 ** 2) / (2 * this.L1 * this.L2), b = -Math.acos(Math.max(-1, Math.min(1, c))); return [th - Math.atan2(this.L2 * Math.sin(b), this.L1 + this.L2 * Math.cos(b)), b]; } };
  const rules = src => src.split("\n").map(l => l.replace(/(#|\/\/).*/, "").trim()).filter(Boolean).map((l, i) => { const m = l.match(/^if\s+(temp|light)\s*(>=|<=|>|<)\s*(-?\d+(?:\.\d+)?)\s*:\s*(fan|lamp|alarm)\s+(on|off)$/i); if (!m) throw Error(`Line ${i + 1} is not understood: "${l}"`); return { s: m[1].toLowerCase(), op: m[2], v: +m[3], o: m[4].toLowerCase(), on: m[5].toLowerCase() === "on" }; });
  const runRules = (R, inp) => { const o = { fan: false, lamp: false, alarm: false }; for (const r of R) { const x = inp[r.s]; if (r.op === ">" ? x > r.v : r.op === "<" ? x < r.v : r.op === ">=" ? x >= r.v : x <= r.v) o[r.o] = r.on; } return o; };
  return { pendStep, pendPeriod, GATES, gate, cnot, qubit, bloch, bellState, sample, teleport, pid, arm, rules, runRules, p2 };
})();

const DEG = Math.PI / 180, fx = (x, n = 2) => (Math.abs(x) < .5 * 10 ** -n ? 0 : x).toFixed(n);
const INK = "#0e1a2e", BLUE = "#1f6feb", OR = "#e0700f", GREY = "#8893a7", PALE = "#dfe5ee";

/* ---- the standard experiment interface: objective, controls, picture, readings, model, limits, reset ---- */
/* two-tone alarm made in the browser. It sounds only while an alarm is on and the demo is open */
const ALARM = { on: false, mute: false,
  set(on) { on = on && !this.mute && !document.hidden; if (on === this.on) return; this.on = on;
    if (on && !this.ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const ac = this.ac = new A(), o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(); this.g = ac.createGain(); this.g.gain.value = 0; o.type = l.type = "square"; o.frequency.value = 800; l.frequency.value = 1.6; lg.gain.value = 170; f.type = "lowpass"; f.frequency.value = 2200; l.connect(lg).connect(o.frequency); o.connect(f).connect(this.g).connect(ac.destination); o.start(); l.start(); }
    if (!this.ac) return; if (on) this.ac.resume?.(); this.g.gain.setTargetAtTime(on ? .09 : 0, this.ac.currentTime, .02); } };
document.addEventListener("visibilitychange", () => { if (document.hidden) ALARM.set(false); });
function lab(el, d, id) {
  const st = {}, vars = {}; let run = true, raf = 0, last = 0, dead = false, paused = false;
  const reset = () => { (d.controls || []).forEach(c => st[c.k] = c.v); d.init?.(st, vars); };
  reset();
  const ctl = c => c.type === "select" ? `<label for="c-${id}-${c.k}">${c.label}</label><select id="c-${id}-${c.k}" data-k="${c.k}">${c.options.map(o => `<option${o === c.v ? " selected" : ""}>${o}</option>`).join("")}</select>`
    : c.type === "code" ? `<label for="c-${id}-${c.k}">${c.label}</label><textarea id="c-${id}-${c.k}" data-k="${c.k}" rows="6" spellcheck="false"></textarea>`
    : `<label for="c-${id}-${c.k}">${c.label}<output></output></label><input type="range" id="c-${id}-${c.k}" data-k="${c.k}" min="${c.min}" max="${c.max}" step="${c.step}">`;
  el.innerHTML = `<p class="obj">${d.objective}</p><div class="lab"><div class="pic"><canvas role="img" aria-label="${d.alt || d.t}"></canvas></div><div class="ctl">${(d.controls || []).map(ctl).join("")}<div class="row">${(d.buttons || []).map((b, i) => `<button type="button" class="btn sm" data-b="${i}">${b[0]}</button>`).join("")}${d.step ? `<button type="button" class="btn sm ghost" data-play>Pause</button>` : ""}${d.alarm ? `<button type="button" class="btn sm ghost" data-sound>${ALARM.mute ? "Sound off" : "Sound on"}</button>` : ""}<button type="button" class="btn sm ghost" data-reset>Reset</button></div><p class="err" role="alert"></p></div></div>
  <dl class="read" aria-live="off"></dl><div class="model"><div><h4>Model</h4><p>${d.model}</p></div><div><h4>Method</h4><p>${d.method}</p></div><div><h4>Limits</h4><p>${d.limits}</p></div></div>`;
  const cv = el.querySelector("canvas"), g = cv.getContext("2d"), rd = el.querySelector(".read"), err = el.querySelector(".err");
  const sync = () => el.querySelectorAll("[data-k]").forEach(i => { const c = d.controls.find(c => c.k === i.dataset.k); i.value = st[c.k]; const o = i.previousElementSibling?.querySelector("output"); if (o) o.textContent = st[c.k] + (c.unit ? " " + c.unit : ""); });
  const paint = () => {
    const w = cv.clientWidth; if (!w) return; const r = Math.min(devicePixelRatio || 1, 2), h = Math.round(w * (w < 420 ? .78 : .56));
    if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); g.font = "500 14px Outfit,sans-serif"; g.lineJoin = g.lineCap = "round"; g.textAlign = "left"; g.textBaseline = "alphabetic";
    d.draw(g, w, h, st, vars); rd.innerHTML = d.read(st, vars).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");
    if (d.alarm) ALARM.set(!dead && !paused && !!d.alarm(st, vars));
  };
  const tick = ms => { if (dead) return; const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; if (run && d.step) { d.step(st, vars, dt); paint(); } raf = requestAnimationFrame(tick); };
  el.oninput = e => { const k = e.target.dataset.k; if (!k) return; const c = d.controls.find(c => c.k === k); st[k] = c.type ? e.target.value : +e.target.value; err.textContent = ""; try { d.change?.(st, vars, k); } catch (x) { err.textContent = x.message; } if (!c.type) sync(); paint(); };
  el.onclick = e => { const b = e.target.closest("button"); if (!b) return; err.textContent = "";
    if (b.dataset.b) { try { d.buttons[b.dataset.b][1](st, vars); } catch (x) { err.textContent = x.message; } sync(); paint(); }
    else if ("play" in b.dataset) { run = !run; paused = !run; b.textContent = run ? "Pause" : "Play"; paint(); }
    else if ("sound" in b.dataset) { ALARM.mute = !ALARM.mute; b.textContent = ALARM.mute ? "Sound off" : "Sound on"; paint(); }
    else if ("reset" in b.dataset) { reset(); sync(); paint(); } };
  sync(); paint(); const ro = new ResizeObserver(paint); ro.observe(cv);
  if (d.step) { if (calm) { run = false; const p = el.querySelector("[data-play]"); if (p) p.textContent = "Play"; } raf = requestAnimationFrame(tick); }
  return { toggle: () => el.querySelector("[data-play]")?.click(), stop() { dead = true; if (d.alarm) ALARM.set(false); cancelAnimationFrame(raf); ro.disconnect(); el.oninput = el.onclick = null; } };
}

/* drawing helpers */
const line = (g, pts, c, w = 2) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const txt = (g, s, x, y, c = INK, a = "left", f) => { g.fillStyle = c; g.textAlign = a; if (f) g.font = f; g.fillText(s, x, y); g.font = "500 14px Outfit,sans-serif"; g.textAlign = "left"; };
function plot(g, x, y, w, h, series, o) { /* small line chart with its axes labelled */
  line(g, [[x, y], [x, y + h], [x + w, y + h]], GREY, 1); const [lo, hi] = o.range;
  if (o.mark !== undefined) { const m = y + h - (o.mark - lo) / (hi - lo) * h; g.setLineDash([4, 4]); line(g, [[x, m], [x + w, m]], GREY, 1); g.setLineDash([]); }
  for (const s of series) line(g, s.d.map((v, i) => [x + i / Math.max(1, (o.n || s.d.length) - 1) * w, y + h - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * h]), s.c, 2.4);
  txt(g, o.label, x + 6, y + 12, INK); if (o.xl) txt(g, o.xl, x + w, y + h - 6, "#5b667a", "right");
}
function sphere(g, cx, cy, r, v, label, c = OR) {
  const P = ([x, y, z]) => [cx + (y * .94 - x * .34) * r, cy - (z * .95 - (x * .94 + y * .34) * .3) * r];
  g.fillStyle = "#f1eefd"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = "#b9adea"; g.lineWidth = 1.4; g.stroke();
  for (const f of [t => [Math.cos(t), Math.sin(t), 0], t => [Math.cos(t), 0, Math.sin(t)]]) line(g, Array.from({ length: 49 }, (_, i) => P(f(i / 48 * 6.2832))), "#cfc6f2", 1.2);
  for (const a of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) line(g, [P(a.map(x => -x)), P(a)], "#a79ad8", 1);
  txt(g, "|0⟩", cx, cy - r - 8, INK, "center"); txt(g, "|1⟩", cx, cy + r + 18, INK, "center"); txt(g, "x", ...P([1.16, 0, 0]), "#5b667a", "center"); txt(g, "y", ...P([0, 1.12, 0]), "#5b667a", "center");
  const [ex, ey] = P(v); line(g, [[cx, cy], [ex, ey]], c, 4); dot(g, ex, ey, 7, c); if (label) txt(g, label, cx, cy + r + 38, "#5b667a", "center");
}
function bars(g, x, y, w, h, groups, labels) {
  const n = labels.length, gw = w / n; line(g, [[x, y + h], [x + w, y + h]], GREY, 1);
  labels.forEach((l, i) => { const k = groups.length, bw = Math.min(46, gw * .7 / k); groups.forEach((s, j) => { const v = s.d[i], bh = v * (h - 22), bx = x + gw * (i + .5) + (j - k / 2) * bw; g.fillStyle = s.c; g.fillRect(bx + 1, y + h - bh, bw - 2, bh); txt(g, Math.round(v * 100) + "%", bx + bw / 2, y + h - bh - 5, INK, "center", "500 13px Outfit,sans-serif"); }); txt(g, l, x + gw * (i + .5), y + h + 18, INK, "center"); });
}
const ket = (z, k) => { const [a, b] = z; return Math.hypot(a, b) < .005 ? "" : `(${fx(a)}${b < -.005 ? " − " + fx(-b) + "i" : b > .005 ? " + " + fx(b) + "i" : ""})|${k}⟩`; };
const ketOf = s => s.map((z, i) => ket(z, i.toString(2).padStart(Math.log2(s.length), "0"))).filter(Boolean).join(" + ");

/* three ways to plan the same path, each limited to the same number of cost evaluations */
const PLAN = (() => {
  const K = 9, OBS = r => [[3, 3.4, 1.15 * r], [5.6, 2.1, 1.05 * r], [7.6, 3.7, .95 * r]], rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pts = y => [[0, 3], ...Array.from(y, (v, i) => [i + 1, v]), [10, 3]], len = p => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  const clear = (p, o) => { let m = 9; for (let i = 1; i < p.length; i++) for (let k = 0; k <= 12; k++) { const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / 12, y = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / 12; for (const [a, b, r] of o) m = Math.min(m, Math.hypot(x - a, y - b) - r); } return m; };
  const hyp = (a, b) => Math.sqrt(a * a + b * b);
  function cost(y, o) { let s = 0, px = 0, py = 3; for (let i = 1; i <= K + 1; i++) { const x = i, q = i > K ? 3 : y[i - 1]; s += hyp(x - px, q - py); for (let k = 1; k <= 4; k++) { const a = px + (x - px) * k / 4, b = py + (q - py) * k / 4; for (const [c, d, r] of o) { if (a - c > r + .15 || c - a > r + .15) continue; const e = r + .15 - hyp(a - c, b - d); if (e > 0) s += 6 * e * e + 1.5 * e; } } if (q < .2 || q > 5.8) s += 20 * Math.max(.2 - q, q - 5.8) ** 2; px = x; py = q; } for (let i = 0; i < K; i++) { const l = i ? y[i - 1] : 3, n = i < K - 1 ? y[i + 1] : 3; s += .12 * (l - 2 * y[i] + n) ** 2; } return s; }
  function track(o, budget) { const t = { n: 0, best: 1e9, y: null, hist: [], f(y) { const c = cost(y, o); this.n++; if (c < this.best) { this.best = c; this.y = Float64Array.from(y); } if (this.hist.length < 120 * this.n / budget) this.hist.push(this.best); return c; }, get left() { return budget - this.n; } }; return t; }
  const gauss = R => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R()), start = R => Float64Array.from({ length: K }, () => 3 + .3 * gauss(R));
  function descent(o, B, R) { const t = track(o, B), y = start(R), m = new Float64Array(K), v = new Float64Array(K); let k = 0; while (t.left > 2 * K) { k++; const g = new Float64Array(K); for (let i = 0; i < K; i++) { const q = y[i]; y[i] = q + 1e-3; const a = t.f(y); y[i] = q - 1e-3; g[i] = (a - t.f(y)) / 2e-3; y[i] = q; } for (let i = 0; i < K; i++) { m[i] = .9 * m[i] + .1 * g[i]; v[i] = .99 * v[i] + .01 * g[i] ** 2; y[i] -= .05 * (m[i] / (1 - .9 ** k)) / (Math.sqrt(v[i] / (1 - .99 ** k)) + 1e-8); } } return t; }
  function anneal(o, B, R) { const t = track(o, B), y = start(R); let c = t.f(y); while (t.left > 0) { const p = t.n / B, T = 1.2 * (.002 / 1.2) ** p, i = R() * K | 0, q = y[i]; y[i] += gauss(R) * (.9 * (1 - p) + .05); const n = t.f(y); if (n <= c || R() < Math.exp((c - n) / T)) c = n; else y[i] = q; } return t; }
  function quantum(o, B, R) { const M = 8, t = track(o, B), ys = Array.from({ length: M }, () => start(R)), cs = ys.map(y => t.f(y)); while (t.left > 0) { const p = t.n / B, T = .5 * (.004 / .5) ** p, J = .02 * (40 / .02) ** p; /* the links between copies tighten as the quantum term fades */ const k = R() * M | 0, i = R() * K | 0, a = ys[(k + 1) % M][i], b = ys[(k + M - 1) % M][i], q = ys[k][i], n = q + gauss(R) * (.9 * (1 - p) + .05); ys[k][i] = n; const c = t.f(ys[k]), d = (c - cs[k]) + J * T * ((n - a) ** 2 + (n - b) ** 2 - (q - a) ** 2 - (q - b) ** 2); if (d <= 0 || R() < Math.exp(-d / T)) cs[k] = c; else ys[k][i] = q; } return t; }
  return { OBS, cost, clear, all(r, B, seed) { const o = OBS(r); return [[descent, "Gradient descent", "Gradient", "#e0700f"], [anneal, "Simulated annealing", "Annealing", "#1f6feb"], [quantum, "Quantum-inspired annealing", "Quantum-insp.", "#8a3fd1"]].map(([f, name, short, c], i) => { const t = f(o, B, rng(seed * 97 + i * 1009)), path = pts(t.y); return { name, short, c, path, cost: t.best, len: len(path), clear: clear(path, o), hist: t.hist, used: t.n }; }); } };
})();
/* expected against measured response of one controller */
const BENCH = { run(f, tol) {
  const sim = w => { let x = 0, v = 0; const o = []; for (let i = 0; i <= 6000; i++) { if (i % 20 === 0) o.push(x); v += (w * w * (1 - x) - 2 * .6 * w * v) * .001; x += v * .001; } return o; }, exp = sim(3), base = sim(f === "slow" ? 2 : 3); let q = 7; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
  const meas = base.map((x, i) => (f === "drop" && i >= 125 && i < 145 ? 0 : x + (f === "offset" ? .08 : 0)) + Math.sqrt(-2 * Math.log(R())) * Math.cos(2 * Math.PI * R()) * .004), dev = Math.max(...meas.map((m, i) => Math.abs(m - exp[i])));
  const rise = d => (d.findIndex(x => x >= .9) - d.findIndex(x => x >= .1)) * .02, over = d => Math.max(0, (Math.max(...d) - 1) * 100), end = Math.abs(meas.slice(-25).reduce((a, b) => a + b) / 25 - 1);
  return { exp, meas, dev, pass: dev <= tol / 100, rise: rise(meas), riseE: rise(exp), over: over(meas), overE: over(exp), end }; } };

const DEMOS = {
  /* ---------------- KLS Studio ---------------- */
  led: { code: "KLS-D01", t: "LED circuit", objective: "Choose a supply and a resistor that light the LED without damaging it.",
    controls: [{ k: "V", label: "Supply voltage", min: 1.5, max: 12, step: .5, v: 5, unit: "V" }, { k: "R", label: "Series resistor", min: 50, max: 1000, step: 10, v: 220, unit: "Ω" }],
    calc: s => Math.max(0, (s.V - 2) / s.R) * 1000,
    draw(g, W, H, s) {
      const i = this.calc(s), over = i > 30, L = W * .14, R = W * .86, T = H * .22, B = H * .78, on = over ? 0 : Math.min(1, i / 20);
      line(g, [[L, H * .44], [L, T], [W * .34, T]], INK, 3); line(g, [[W * .56, T], [R, T], [R, H * .4]], INK, 3); line(g, [[R, H * .58], [R, B], [L, B], [L, H * .54]], INK, 3);
      line(g, [[L - 24, H * .44], [L + 24, H * .44]], INK, 4); line(g, [[L - 12, H * .54], [L + 12, H * .54]], INK, 4); txt(g, s.V + " V", L + 32, H * .5 + 5);
      line(g, Array.from({ length: 9 }, (_, k) => [W * (.34 + .22 * k / 8), T + (k === 0 || k === 8 ? 0 : k % 2 ? -12 : 12)]), OR, 3); txt(g, s.R + " Ω", W * .45, T - 22, INK, "center");
      if (on > .02) { const h = g.createRadialGradient(R, H * .49, 4, R, H * .49, 26 + 60 * on); h.addColorStop(0, `rgba(255,70,50,${.75 * on})`); h.addColorStop(1, "rgba(255,70,50,0)"); g.fillStyle = h; g.fillRect(R - 100, H * .49 - 100, 200, 200); }
      g.fillStyle = over ? "#6b7280" : i ? "#ef3b2c" : "#d9a9a4"; g.beginPath(); g.moveTo(R - 18, H * .4); g.lineTo(R + 18, H * .4); g.lineTo(R, H * .58); g.fill(); line(g, [[R - 18, H * .58], [R + 18, H * .58]], INK, 4);
      if (!over && i) for (let k = 0; k < 6; k++) { const u = (k / 6 + performance.now() / 1000 * Math.min(.5, i / 40)) % 1, per = [[L, T], [R, T], [R, B], [L, B], [L, T]], seg = u * 4 | 0, f = u * 4 - seg; dot(g, per[seg][0] + (per[seg + 1][0] - per[seg][0]) * f, per[seg][1] + (per[seg + 1][1] - per[seg][1]) * f, 4, BLUE); }
      txt(g, over ? "Too much current: the LED would burn out" : i < 1 ? "Too little current to light the LED" : "LED is lit", W / 2, H * .55, over ? "#b42318" : INK, "center", "600 17px Outfit,sans-serif");
    }, step() {}, read(s) { const i = this.calc(s); return [["Current", fx(i, 1) + " mA"], ["Resistor voltage", fx(i * s.R / 1000) + " V"], ["Resistor power", fx(i * i * s.R / 1000, 0) + " mW"], ["Safe range", "5 to 20 mA"]]; },
    model: "I = (V − 2.0 V) ÷ R, with a fixed LED forward voltage of 2.0 V.", method: "Direct solution of one series loop.", limits: "Real LEDs have a curved response and vary with colour and temperature. The 30 mA limit is a typical rating." },
  controller: { code: "KLS-D02", t: "Embedded controller", objective: "Edit the control rules, then change the sensors. Go above 45 °C and the alarm sounds.",
    alarm: (s, v) => SIM.runRules(v.rules, s).alarm, buttons: [["Trigger alarm", s => { s.temp = 55; }]],
    controls: [{ k: "src", type: "code", label: "Controller program", v: "if temp > 30: fan on\nif temp > 45: alarm on\nif light < 40: lamp on" }, { k: "temp", label: "Temperature sensor", min: 0, max: 60, step: 1, v: 33, unit: "°C" }, { k: "light", label: "Light sensor", min: 0, max: 100, step: 1, v: 25, unit: "%" }],
    init(s, v) { v.rules = SIM.rules(s.src); v.a = 0; }, change(s, v, k) { if (k === "src") v.rules = SIM.rules(s.src); },
    step(s, v, dt) { if (SIM.runRules(v.rules, s).fan) v.a += dt * 9; },
    draw(g, W, H, s, v) { const o = SIM.runRules(v.rules, s), y = H * .5, r = Math.min(W / 9, H * .2);
      g.fillStyle = "#14532d"; g.beginPath(); g.roundRect(W * .05, H * .08, W * .9, H * .84, 14); g.fill(); [["Fan", o.fan], ["Lamp", o.lamp], ["Alarm", o.alarm]].forEach(([n, on], i) => { const x = W * (.22 + .28 * i); dot(g, x, y, r + 6, "#0b3b20");
        if (n === "Fan") for (let k = 0; k < 4; k++) { g.save(); g.translate(x, y); g.rotate(v.a + k * Math.PI / 2); g.fillStyle = on ? "#8ecbff" : "#7c8a83"; g.beginPath(); g.ellipse(r * .5, 0, r * .45, r * .19, .3, 0, 7); g.fill(); g.restore(); }
        else dot(g, x, y, r * .72, on ? n === "Lamp" ? "#ffd84d" : "#ff4a3d" : "#50635a");
        txt(g, `${n} ${on ? "on" : "off"}`, x, y + r + 28, "#fff", "center", "600 16px Outfit,sans-serif"); }); },
    read(s, v) { const o = SIM.runRules(v.rules, s); return [["Rules running", v.rules.length], ["Fan", o.fan ? "On" : "Off"], ["Lamp", o.lamp ? "On" : "Off"], ["Alarm", o.alarm ? "On" : "Off"]]; },
    model: "Rules run top to bottom on every sensor reading: if temp or light (&gt;, &lt;, &gt;=, &lt;=) number: fan, lamp or alarm, on or off.", method: "The program is parsed and executed in your browser.", limits: "A simplified rule language. KLS Studio itself uses C++ and block programming." },
  iot: { code: "KLS-D03", t: "IoT monitoring", objective: "Change the simulated sensor. When it passes the limit, the dashboard raises an alert and the alarm sounds.",
    alarm: (s, v) => v.h[79] > s.lim,
    controls: [{ k: "T", label: "Room temperature", min: 10, max: 50, step: .5, v: 27, unit: "°C" }, { k: "lim", label: "Alert above", min: 15, max: 45, step: 1, v: 35, unit: "°C" }, { k: "n", label: "Sensor noise", min: 0, max: 2, step: .1, v: .4, unit: "°C" }],
    init(s, v) { v.x = s.T; v.h = Array(80).fill(s.T); v.c = 0; }, step(s, v, dt) { v.x += (s.T - v.x) * dt / 1.5; v.c += dt; if (v.c > .15) { v.c = 0; v.h.push(v.x + (Math.random() + Math.random() - 1) * s.n); v.h.shift(); } },
    draw(g, W, H, s, v) { plot(g, 40, 24, W - 60, H - 60, [{ d: v.h, c: v.h[79] > s.lim ? "#d92d20" : BLUE }], { range: [5, 55], mark: s.lim, label: "Temperature, °C", xl: "last 12 seconds" }); txt(g, v.h[79] > s.lim ? "Alert: above the limit" : "Normal", W - 20, 36, v.h[79] > s.lim ? "#b42318" : "#0b6b43", "right", "600 17px Outfit,sans-serif"); },
    read: (s, v) => [["Latest reading", fx(v.h[79], 1) + " °C"], ["Average", fx(v.h.reduce((a, b) => a + b) / 80, 1) + " °C"], ["Alert limit", s.lim + " °C"], ["Reports", "Every 0.15 s"]],
    model: "The sensor follows the room with a 1.5 s first-order lag, plus random noise.", method: "Time stepping with a new report every 0.15 s.", limits: "Simulated data only. No device or cloud service is connected." },
  arm: { code: "KLS-D04", t: "Robot arm", objective: "Move the two joints yourself, or run a pick-and-place cycle solved by inverse kinematics.",
    controls: [{ k: "a", label: "Shoulder joint", min: 0, max: 180, step: 1, v: 70, unit: "°" }, { k: "b", label: "Elbow joint", min: -150, max: 0, step: 1, v: -60, unit: "°" }],
    buttons: [["Run pick and place", (s, v) => { v.t = 0; v.held = false; v.box = [1.4, .1]; }]], init(s, v) { v.t = -1; v.box = [1.4, .1]; v.held = false; },
    change(s, v) { v.t = -1; if (v.held) { v.held = false; v.box = [1.4, .1]; } },
    step(s, v, dt) { if (v.t < 0) return; v.t += dt / 1.1; const way = [[.95, 1.1], [1.4, .7], [1.4, .2], [1.4, .7], [1, 1.1], [.6, .8], [.6, .2], [.6, .8], [.95, 1.1]], i = Math.floor(v.t); if (i >= way.length - 1) { v.t = -1; return; } let f = v.t - i; f = f * f * (3 - 2 * f); const x = way[i][0] + (way[i + 1][0] - way[i][0]) * f, y = way[i][1] + (way[i + 1][1] - way[i][1]) * f, [a, b] = SIM.arm.ik(x, y); v.held = v.t >= 2 && v.t < 6; if (v.held) v.box = [x, y - .1]; else if (v.t >= 6) v.box = [.6, .1]; s.a = Math.round(a / DEG); s.b = Math.round(b / DEG); v.q = [a, b]; },
    draw(g, W, H, s, v) { const k = Math.min(W / 4.4, H / 2.25), ox = W / 2, oy = H - 26, P = (x, y) => [ox + x * k, oy - y * k], [a, b] = v.t >= 0 && v.q ? v.q : [s.a * DEG, s.b * DEG], [x1, y1, x2, y2] = SIM.arm.fk(a, b);
      g.fillStyle = "#e6ebf2"; g.fillRect(0, oy, W, 26); for (const [x, c, t] of [[1.4, "#dbe7fb", "Pick"], [.6, "#dff3e8", "Place"]]) { const [px] = P(x, 0); g.fillStyle = c; g.fillRect(px - 34, oy - 4, 68, 8); txt(g, t, px, oy + 20, INK, "center"); }
      g.strokeStyle = PALE; g.lineWidth = 1.5; g.beginPath(); g.arc(ox, oy, 1.8 * k, Math.PI, 0); g.stroke(); const [bx, by] = P(...v.box); g.fillStyle = "#c98a3a"; g.fillRect(bx - 11, by - 11, 22, 22);
      line(g, [P(0, 0), P(x1, y1)], OR, 15); line(g, [P(x1, y1), P(x2, y2)], "#3d5a8a", 11); dot(g, ox, oy, 15, INK); dot(g, ...P(x1, y1), 10, INK); dot(g, ...P(x2, y2), 7, v.held ? "#0f9d70" : INK); },
    read(s, v) { const [, , x, y] = SIM.arm.fk(s.a * DEG, s.b * DEG); return [["Gripper x", fx(x) + " m"], ["Gripper y", fx(y) + " m"], ["Reach used", Math.round(Math.hypot(x, y) / 1.8 * 100) + "%"], ["Cycle", v.t >= 0 ? v.held ? "Carrying" : "Moving" : "Manual"]]; },
    model: "Two links of 1.0 m and 0.8 m. Position comes from forward kinematics; the cycle solves the joint angles with the law of cosines.", method: "Closed-form inverse kinematics along smoothed waypoints.", limits: "Planar geometry only: no mass, motor or collision model." },
  pcb: { code: "KLS-D05", t: "PCB design", objective: "Follow one LED circuit from its schematic to a two-layer board.",
    controls: [{ k: "view", type: "select", label: "Show", v: "Schematic and board", options: ["Schematic and board", "Schematic", "Board"] }, { k: "lay", type: "select", label: "Board layers", v: "All layers", options: ["All layers", "Top copper", "Bottom copper", "Silkscreen"] }],
    draw(g, W, H, s) { const both = s.view[9] === " ", sch = s.view[0] === "S", w = both ? W / 2 : W;
      if (sch) { const L = w * .16, R = w * .84, T = H * .28, B = H * .76, n = [["VCC", L, T - 14], ["LED_A", w * .74, T - 14], ["GND", w * .5, B + 22]]; line(g, [[L, T], [w * .36, T]], BLUE, 2.5); line(g, [[w * .58, T], [R, T], [R, H * .44]], "#0f9d70", 2.5); line(g, [[R, H * .6], [R, B], [L, B], [L, H * .58]], "#7a5cff", 2.5); line(g, [[L, T], [L, H * .46]], BLUE, 2.5); g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(w * .36, T - 11, w * .22, 22); txt(g, "R1 220 Ω", w * .47, T + 30, INK, "center"); g.strokeRect(L - 18, H * .46, 36, H * .12); txt(g, "J1 5 V", L + 26, H * .54); g.fillStyle = "#ef3b2c"; g.beginPath(); g.moveTo(R - 15, H * .44); g.lineTo(R + 15, H * .44); g.lineTo(R, H * .6); g.fill(); txt(g, "D1", R - 26, H * .54, INK, "right"); n.forEach(([t, x, y], i) => txt(g, t, x, y, [BLUE, "#0b6b43", "#5a3fd6"][i], "center")); }
      if (!sch || both) { const x0 = both ? W / 2 + 12 : W * .12, bw = both ? W / 2 - 24 : W * .76, y0 = H * .14, bh = H * .72, X = u => x0 + u * bw, Yy = u => y0 + u * bh, all = s.lay[0] === "A"; g.fillStyle = "#12623f"; g.beginPath(); g.roundRect(x0, y0, bw, bh, 10); g.fill();
        if (all || s.lay[0] === "B") line(g, [[X(.84), Yy(.7)], [X(.84), Yy(.86)], [X(.14), Yy(.86)], [X(.14), Yy(.62)]], "#8f7bff", 7);
        if (all || s.lay[0] === "T") { line(g, [[X(.14), Yy(.38)], [X(.14), Yy(.22)], [X(.34), Yy(.22)]], "#ffb04d", 7); line(g, [[X(.6), Yy(.22)], [X(.84), Yy(.22)], [X(.84), Yy(.5)]], "#ffb04d", 7); }
        for (const [a, b] of [[.14, .38], [.14, .62], [.34, .22], [.6, .22], [.84, .5], [.84, .7]]) { dot(g, X(a), Yy(b), 9, "#ffd89a"); dot(g, X(a), Yy(b), 4, "#0a3d26"); }
        if (all || s.lay[1] === "i") { g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(X(.38), Yy(.15), bw * .18, bh * .14); g.beginPath(); g.arc(X(.84), Yy(.6), bw * .1, 0, 7); g.stroke(); g.strokeRect(X(.07), Yy(.29), bw * .14, bh * .42); txt(g, "R1", X(.47), Yy(.42), "#fff", "center"); txt(g, "D1", X(.67), Yy(.62), "#fff", "center"); txt(g, "J1", X(.27), Yy(.53), "#fff", "center"); } } },
    read: () => [["Parts", "3"], ["Nets", "3"], ["Layers", "2"], ["Pads", "6"]], model: "Three nets, VCC, LED_A and GND, keep the same connections in both views.", method: "A fixed example layout with switchable layers.", limits: "For viewing only. Routing and design-rule checks belong to PCB Studio." },
  pid: { code: "KLS-D06", t: "PID control", tag: "Planned in KLS Studio", objective: "Tune three gains so that the system reaches its target quickly without overshooting.",
    controls: [{ k: "p", label: "Proportional gain", min: 0, max: 20, step: .5, v: 6 }, { k: "i", label: "Integral gain", min: 0, max: 5, step: .1, v: 0 }, { k: "d", label: "Derivative gain", min: 0, max: 10, step: .25, v: 1 }],
    init(s, v) { v.r = SIM.pid(s.p, s.i, s.d); }, change(s, v) { v.r = SIM.pid(s.p, s.i, s.d); },
    draw(g, W, H, s, v) { plot(g, 40, 24, W - 60, H - 60, [{ d: v.r.out, c: BLUE }], { range: [0, 2], mark: 1, label: "Position (target is the dashed line)", xl: "10 seconds" }); },
    read: (s, v) => [["Overshoot", fx(v.r.overshoot, 1) + "%"], ["Settling time", v.r.settle === null ? "Not in 10 s" : fx(v.r.settle, 1) + " s"], ["Final position", fx(v.r.final)], ["Settling band", "±2%"]],
    model: "Plant: x″ + x′ = u. Controller: u = Kp·e + Ki·∫e dt − Kd·x′, limited to ±50.", method: "Fixed-step integration at 2 ms.", limits: "One ideal plant without delay, noise or friction changes." },
  trajectory: { code: "QR-R01", t: "Robot path planning", tag: "Research model", objective: "Give three methods the same robot, the same obstacles and the same number of tries, then compare their paths.",
    controls: [{ k: "r", label: "Obstacle size", min: .6, max: 1.2, step: .05, v: 1 }, { k: "n", label: "Tries for each method", min: 1000, max: 9000, step: 500, v: 4000 }],
    buttons: [["Run again", (s, v) => { v.seed++; DEMOS.trajectory.go(s, v); }]], go(s, v) { v.res = PLAN.all(s.r, s.n, v.seed); }, init(s, v) { v.seed = 1; DEMOS.trajectory.go(s, v); }, change(s, v) { DEMOS.trajectory.go(s, v); },
    draw(g, W, H, s, v) { const u = Math.min((W - 24) / 10, (H * .64) / 4.6), ox = (W - u * 10) / 2, oy = 10, P = ([x, y]) => [ox + x * u, oy + (5.3 - y) * u]; g.fillStyle = "#fff"; g.fillRect(ox, oy, u * 10, u * 4.6);
      PLAN.OBS(s.r).forEach(([x, y, r]) => { g.fillStyle = "#c6cfdd"; g.beginPath(); g.arc(...P([x, y]), r * u, 0, 7); g.fill(); }); v.res.forEach((m, i) => line(g, m.path.map(P), m.c, 8 - i * 2.5)); dot(g, ...P([0, 3]), 7, INK); dot(g, ...P([10, 3]), 7, "#0f9d70"); txt(g, "Start", ox + 10, P([0, 3])[1] + 24); txt(g, "Goal", ox + 10 * u - 10, P([0, 3])[1] + 24, INK, "right");
      const top = oy + u * 4.6 + 26, lw = (W - 40) / 3; v.res.forEach((m, i) => { g.fillStyle = m.c; g.fillRect(20 + i * lw, top - 11, 12, 12); txt(g, lw < 215 ? m.short : m.name, 38 + i * lw, top); });
      const low = Math.min(...v.res.map(m => m.cost)), hi = low * 1.35, lo = low * .97; const x0 = 20, y0 = top + 16, w = W - 40, h = H - y0 - 24; g.fillStyle = "#fff"; g.fillRect(x0, y0, w, h); v.res.forEach(m => line(g, m.hist.map((c, i) => [x0 + w * i / (m.hist.length - 1), y0 + h - h * Math.min(1, Math.max(0, (Math.min(c, hi) - lo) / (hi - lo)))]), m.c, 2.5)); txt(g, "Best cost so far (lower is better), from first to last try", x0, H - 6, "#5b667a"); },
    read: (s, v) => v.res.map(m => [m.name, `Cost ${fx(m.cost)}, ${m.clear < 0 ? "hits an obstacle" : "length " + fx(m.len)}`]),
    model: "Nine waypoints join start to goal. Cost = path length + bending + a large penalty for entering an obstacle’s safety margin.", method: "Gradient descent, simulated annealing, and path-integral (simulated quantum) annealing with eight linked copies. Each gets the same number of cost checks.", limits: "All three run on your device’s ordinary processor. The third is quantum-inspired. One small example does not show a quantum advantage, and results change from run to run." },
  validate: { code: "TB-D01", t: "Controller validation", tag: "Simulated test data", objective: "Compare a controller’s measured response with what it should do, then read the validation report.",
    controls: [{ k: "tol", label: "Allowed error", min: 2, max: 15, step: 1, v: 5, unit: "%" }],
    buttons: [["No fault", "none"], ["Sensor offset", "offset"], ["Slow actuator", "slow"], ["Signal dropout", "drop"]].map(([n, k]) => [n, (s, v) => { v.f = k; v.r = BENCH.run(k, s.tol); }]), init(s, v) { v.f = "none"; v.r = BENCH.run("none", s.tol); }, change(s, v) { v.r = BENCH.run(v.f, s.tol); },
    draw(g, W, H, s, v) { plot(g, 40, 44, W - 60, H - 84, [{ d: v.r.exp, c: GREY }, { d: v.r.meas, c: v.r.pass ? "#0f9d70" : "#d0402b" }], { range: [0, 1.4], mark: 1, label: "Response to a step command (target is the dashed line)", xl: "6 seconds" }); g.fillStyle = GREY; g.fillRect(44, 10, 12, 12); txt(g, "Expected", 62, 21); g.fillStyle = v.r.pass ? "#0f9d70" : "#d0402b"; g.fillRect(150, 10, 12, 12); txt(g, "Measured (simulated)", 168, 21); },
    read: (s, v) => [["Result", v.r.pass ? "Pass" : "Fail"], ["Fault added", { none: "None", offset: "Sensor offset", slow: "Slow actuator", drop: "Signal dropout" }[v.f]], ["Largest deviation", fx(v.r.dev * 100, 1) + "%"], ["Rise time", `${fx(v.r.rise)} s (expected ${fx(v.r.riseE)})`], ["Overshoot", `${fx(v.r.over, 1)}% (expected ${fx(v.r.overE, 1)}%)`], ["Final error", fx(v.r.end * 100, 1) + "%"]],
    model: "Expected: a second-order closed loop, ωₙ = 3 rad/s and ζ = 0.6. Pass when the largest deviation stays within the allowed error.", method: "Integrated at 1 ms. The measured signal adds sensor noise of 0.4% and the chosen fault.", limits: "An example report with simulated data. No physical controller was tested." },
  /* ---------------- quantum ---------------- */
  qubit: { code: "Q-D01", t: "Single qubit", objective: "Rotate one qubit and see how the angles set the measurement probabilities.",
    controls: [{ k: "th", label: "Polar angle θ", min: 0, max: 180, step: 1, v: 60, unit: "°" }, { k: "ph", label: "Phase angle φ", min: 0, max: 360, step: 1, v: 45, unit: "°" }],
    q: s => SIM.qubit(s.th * DEG, s.ph * DEG), draw(g, W, H, s) { const q = this.q(s); sphere(g, W * .28, H * .48, Math.min(W * .2, H * .34), SIM.bloch(q)); bars(g, W * .56, H * .14, W * .38, H * .66, [{ d: q.map(SIM.p2), c: "#7a5cff" }], ["|0⟩", "|1⟩"]); },
    read(s) { const q = this.q(s); return [["State", ketOf(q)], ["P(0)", fx(SIM.p2(q[0]) * 100, 1) + "%"], ["P(1)", fx(SIM.p2(q[1]) * 100, 1) + "%"], ["Total", "100%"]]; },
    model: "|ψ⟩ = cos(θ/2)|0⟩ + e<sup>iφ</sup> sin(θ/2)|1⟩, and P(0) = cos²(θ/2).", method: "Exact two-component state vector, simulated classically.", limits: "One ideal, noise-free qubit. Phase does not change these probabilities." },
  gates: { code: "Q-D02", t: "Quantum circuit", objective: "Design a one-qubit circuit. Add gates, watch the state turn on the Bloch sphere and measure it.",
    controls: [{ k: "a", label: "Angle θ for Ry and Rz", min: 0, max: 360, step: 5, v: 90, unit: "°" }, { k: "n", label: "Shots", min: 16, max: 4096, step: 16, v: 1024 }],
    run(s, v) { v.q = v.log.reduce((q, [g, a]) => SIM.gate(q, 1, 0, a === undefined ? SIM.GATES[g] : SIM.GATES[g](a * DEG)), [[1, 0], [0, 0]]); v.c = SIM.sample(v.q.map(SIM.p2), s.n); },
    buttons: ["H", "X", "Y", "Z", "S", "T", "Ry", "Rz"].map(n => [n, (s, v) => { if (v.log.length > 9) throw Error("Ten gates is the limit here. Undo one or clear the circuit."); v.log.push(n[0] === "R" ? [n, s.a] : [n]); DEMOS.gates.run(s, v); }]).concat([["Measure again", (s, v) => DEMOS.gates.run(s, v)], ["Undo", (s, v) => { v.log.pop(); DEMOS.gates.run(s, v); }]]),
    init(s, v) { v.log = [["H"]]; this.run(s, v); }, change(s, v, k) { if (k === "n") this.run(s, v); },
    draw(g, W, H, s, v) { const y = 30, u = Math.min(58, (W - 130) / 10); txt(g, "|0⟩", 14, y + 5); line(g, [[46, y], [W - 46, y]], GREY, 2); v.log.forEach(([n, a], i) => { const x = 54 + i * u, w = u - 6; g.fillStyle = n[0] === "R" ? "#c9660d" : "#5a3fd6"; g.fillRect(x, y - 16, w, 32); txt(g, n, x + w / 2, y + (a === undefined ? 5 : 0), "#fff", "center"); if (a !== undefined) { g.font = "500 11px Outfit,sans-serif"; txt(g, a + "°", x + w / 2, y + 12, "#fff", "center"); g.font = "500 14px Outfit,sans-serif"; } }); g.fillStyle = INK; g.fillRect(W - 46, y - 16, 32, 32); g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(W - 30, y + 7, 9, Math.PI, 0); g.moveTo(W - 30, y + 7); g.lineTo(W - 23, y - 7); g.stroke();
      sphere(g, W * .27, H * .56, Math.min(W * .19, H * .29), SIM.bloch(v.q)); g.fillStyle = "#cfc6f2"; const lx = Math.min(W * .58, W - 166); g.fillRect(lx, 62, 12, 12); txt(g, "Theory", lx + 18, 73, "#5b667a"); g.fillStyle = "#7a5cff"; g.fillRect(lx + 78, 62, 12, 12); txt(g, "Measured", lx + 96, 73, "#5b667a"); bars(g, W * .54, H * .24, W * .42, H * .6, [{ d: v.q.map(SIM.p2), c: "#cfc6f2" }, { d: v.c.map(c => c / s.n), c: "#7a5cff" }], ["|0⟩", "|1⟩"]); },
    read: (s, v) => [["State", ketOf(v.q)], ["Probability of 0", fx(SIM.p2(v.q[0]) * 100, 1) + "%"], ["Probability of 1", fx(SIM.p2(v.q[1]) * 100, 1) + "%"], ["Measured 0", v.c[0]], ["Measured 1", v.c[1]]],
    model: "Each gate is a 2×2 unitary matrix. Measurement gives 0 with probability |α|² and 1 with probability |β|².", method: "Exact state vector on your device, then random sampling of each shot.", limits: "One ideal qubit, simulated classically. Not run on quantum hardware." },
  lwe: { code: "Q-D06", t: "Post-quantum encryption", objective: "Hide one bit using learning with errors, the idea behind modern post-quantum encryption.",
    controls: [{ k: "e", label: "Noise added to the public key", min: 0, max: 12, step: 1, v: 2 }], key(s, v) { const q = 97, R = n => Math.floor(Math.random() * n); v.s = Array.from({ length: 4 }, () => R(q)); v.A = Array.from({ length: 8 }, () => Array.from({ length: 4 }, () => R(q))); v.b = v.A.map(a => (a.reduce((t, x, i) => t + x * v.s[i], 0) + R(2 * s.e + 1) - s.e + q) % q); },
    send(s, v, bit) { const q = 97, pick = v.A.map(() => Math.random() > .5), u = [0, 1, 2, 3].map(i => v.A.reduce((t, a, k) => t + (pick[k] ? a[i] : 0), 0) % q), c = (v.b.reduce((t, b, k) => t + (pick[k] ? b : 0), 0) + bit * 48) % q; const d = ((c - u.reduce((t, x, i) => t + x * v.s[i], 0)) % q + q) % q; return { bit, u, c, d, out: d > 24 && d < 73 ? 1 : 0 }; },
    test(s, v) { let bad = 0; for (let i = 0; i < 400; i++) { const w = {}; this.key(s, w); const r = this.send(s, w, i % 2); bad += r.out !== r.bit; } v.bad = bad / 4; }, init(s, v) { this.key(s, v); v.r = this.send(s, v, 1); this.test(s, v); }, change(s, v) { this.init(s, v); },
    buttons: [["Send 0", (s, v) => v.r = DEMOS.lwe.send(s, v, 0)], ["Send 1", (s, v) => v.r = DEMOS.lwe.send(s, v, 1)], ["New key", (s, v) => DEMOS.lwe.init(s, v)]],
    draw(g, W, H, s, v) { const r = Math.min(W * .2, H * .34), cx = W * .27, cy = H * .5, A = x => x / 97 * 2 * Math.PI - Math.PI / 2; for (const [a, b, c] of [[-24.25, 24.25, "#cfe0ff"], [24.25, 72.75, "#ffd9b0"]]) { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, A(a), A(b)); g.fillStyle = c; g.fill(); } txt(g, "reads as 0", cx, cy - r * .5, INK, "center"); txt(g, "reads as 1", cx, cy + r * .6, INK, "center"); const a = A(v.r.d); line(g, [[cx, cy], [cx + Math.cos(a) * r, cy + Math.sin(a) * r]], INK, 3); dot(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 8, v.r.out === v.r.bit ? "#0f9d70" : "#d0402b"); const x = W * .54; ["What an observer sees", "numbers (" + v.r.u.join(", ") + ")", "value " + v.r.c, "", "With the secret key", "value becomes " + v.r.d + " out of 97", "bit read: " + v.r.out + (v.r.out === v.r.bit ? "" : " (wrong)")].forEach((t, i) => { g.font = (i % 4 ? "500" : "700") + " 15px Outfit,sans-serif"; txt(g, t, x, H * .22 + i * 25); }); },
    read: (s, v) => [["Bit sent", v.r.bit], ["Bit received", v.r.out], ["Wrong bits in 400 tests", fx(v.bad, 1) + "%"], ["Noise range", s.e ? "−" + s.e + " to " + s.e : "None, not secure"]],
    model: "b = A·s + e (mod 97). Without the secret s, the small error e hides the pattern.", method: "A toy version of learning with errors: 4 secret numbers and 8 public rows.", limits: "For learning only. Real methods such as ML-KEM use far larger keys. This example gives no security." },
  bell: { code: "Q-D03", t: "Bell state", objective: "Entangle two qubits, measure them many times and compare the counts with theory.",
    controls: [{ k: "n", label: "Shots", min: 10, max: 5000, step: 10, v: 1000 }], buttons: [["Measure", (s, v) => v.c = SIM.sample([.5, 0, 0, .5], s.n)]], init(s, v) { v.c = SIM.sample(SIM.bellState().map(SIM.p2), s.n); }, change(s, v) { v.c = SIM.sample(SIM.bellState().map(SIM.p2), s.n); },
    draw(g, W, H, s, v) { const y = [H * .1, H * .22]; y.forEach((q, i) => { txt(g, `q${i} |0⟩`, 16, q + 5); line(g, [[70, q], [W * .5, q]], GREY, 2); }); g.fillStyle = "#5a3fd6"; g.fillRect(92, y[0] - 13, 28, 26); txt(g, "H", 106, y[0] + 5, "#fff", "center"); const cx = Math.min(180, W * .4); line(g, [[cx, y[0]], [cx, y[1] + 9]], INK, 2); dot(g, cx, y[0], 5, INK); g.strokeStyle = INK; g.beginPath(); g.arc(cx, y[1], 9, 0, 7); g.stroke(); txt(g, "Theory", W - 90, H * .1 + 5, "#5b667a"); g.fillStyle = "#cfc6f2"; g.fillRect(W - 110, H * .1 - 6, 13, 13); txt(g, "Measured", W - 90, H * .22 + 5, "#5b667a"); g.fillStyle = "#7a5cff"; g.fillRect(W - 110, H * .22 - 6, 13, 13);
      bars(g, 20, H * .3, W - 40, H * .58, [{ d: [.5, 0, 0, .5], c: "#cfc6f2" }, { d: v.c.map(c => c / s.n), c: "#7a5cff" }], ["|00⟩", "|01⟩", "|10⟩", "|11⟩"]); },
    read: (s, v) => [["Counts 00", v.c[0]], ["Counts 11", v.c[3]], ["Counts 01 and 10", v.c[1] + v.c[2]], ["Largest error", fx(Math.max(Math.abs(v.c[0] / s.n - .5), Math.abs(v.c[3] / s.n - .5)) * 100, 1) + " points"]],
    model: "H on q0, then CNOT, gives (|00⟩ + |11⟩)/√2.", method: "Exact state vector, then random sampling of each shot.", limits: "Classical simulation with ideal gates. Not run on quantum hardware." },
  teleport: { code: "Q-D04", t: "Quantum teleportation", objective: "Send an unknown qubit state using one shared Bell pair and two classical bits.",
    controls: [{ k: "th", label: "Input angle θ", min: 0, max: 180, step: 1, v: 70, unit: "°" }, { k: "ph", label: "Input phase φ", min: 0, max: 360, step: 1, v: 120, unit: "°" }], go(s, v) { v.r = SIM.teleport(SIM.qubit(s.th * DEG, s.ph * DEG)); },
    buttons: [["Teleport again", (s, v) => DEMOS.teleport.go(s, v)]], init(s, v) { DEMOS.teleport.go(s, v); }, change(s, v) { DEMOS.teleport.go(s, v); },
    draw(g, W, H, s, v) { const r = Math.min(W * .14, H * .27); sphere(g, W * .18, H * .42, r, SIM.bloch(SIM.qubit(s.th * DEG, s.ph * DEG)), "Input"); sphere(g, W * .5, H * .42, r, SIM.bloch(v.r.raw), "Before correction", GREY); sphere(g, W * .82, H * .42, r, SIM.bloch(v.r.out), "Output", "#0f9d70"); },
    read: (s, v) => [["Classical bits sent", v.r.m.join("")], ["Corrections", (v.r.m[1] ? "X " : "") + (v.r.m[0] ? "Z" : "") || "None"], ["Fidelity", fx(v.r.fidelity * 100, 1) + "%"], ["Input state", ketOf(SIM.qubit(s.th * DEG, s.ph * DEG))]],
    model: "Three qubits: the input, plus one Bell pair shared by sender and receiver.", method: "Exact 8-component state vector with a random measurement and conditional X and Z.", limits: "Ideal gates and measurement. The two classical bits still travel no faster than light." },
  noise: { code: "Q-D05", t: "Noise simulation", objective: "Add noise to a Bell state and compare it with the ideal result.",
    controls: [{ k: "p", label: "Depolarizing noise", min: 0, max: 100, step: 1, v: 20, unit: "%" }],
    draw(g, W, H, s) { const p = s.p / 100, n = [(1 - p) / 2 + p / 4, p / 4, p / 4, (1 - p) / 2 + p / 4]; g.fillStyle = "#cfc6f2"; g.fillRect(24, 14, 13, 13); txt(g, "Ideal", 44, 26); g.fillStyle = OR; g.fillRect(104, 14, 13, 13); txt(g, "With noise", 124, 26); bars(g, 20, H * .12, W - 40, H * .74, [{ d: [.5, 0, 0, .5], c: "#cfc6f2" }, { d: n, c: OR }], ["|00⟩", "|01⟩", "|10⟩", "|11⟩"]); },
    read: s => { const p = s.p / 100, F = 1 - 3 * p / 4; return [["Fidelity with Bell state", fx(F * 100, 1) + "%"], ["Wrong outcomes", fx(p * 50, 1) + "%"], ["CHSH value", fx((1 - p) * 2 * Math.SQRT2)], ["Still entangled", p < 2 / 3 ? "Yes" : "No"]]; },
    model: "ρ = (1 − p)|Φ⁺⟩⟨Φ⁺| + p·I/4.", method: "Exact density-matrix formula for a two-qubit depolarizing channel.", limits: "A textbook noise model, not data from a real device." },
  /* ---------------- Spandrya ---------------- */
  projectile: { code: "S-D01", t: "Projectile motion", objective: "Find the launch angle that sends the ball furthest.",
    controls: [{ k: "v", label: "Launch speed", min: 5, max: 30, step: 1, v: 20, unit: "m/s" }, { k: "a", label: "Launch angle", min: 5, max: 85, step: 1, v: 45, unit: "°" }, { k: "g", label: "Gravity", min: 1.6, max: 25, step: .01, v: 9.81, unit: "m/s²" }],
    init(s, v) { v.t = 0; }, change(s, v) { v.t = 0; }, T: s => 2 * s.v * Math.sin(s.a * DEG) / s.g, step(s, v, dt) { const T = this.T(s); v.t = v.t > T + .6 ? 0 : v.t + dt * Math.max(1, T / 4); },
    draw(g, W, H, s, v) { const T = this.T(s), R = s.v * Math.cos(s.a * DEG) * T, hm = (s.v * Math.sin(s.a * DEG)) ** 2 / 2 / s.g, k = Math.min((W - 80) / Math.max(R, 10), (H - 80) / Math.max(hm, 5)), P = t => [40 + s.v * Math.cos(s.a * DEG) * t * k, H - 34 - (s.v * Math.sin(s.a * DEG) * t - s.g * t * t / 2) * k], t = Math.min(v.t, T);
      g.fillStyle = "#dcebd7"; g.fillRect(0, H - 34, W, 34); g.setLineDash([5, 6]); line(g, Array.from({ length: 60 }, (_, i) => P(T * i / 59)), GREY, 2); g.setLineDash([]); line(g, Array.from({ length: 40 }, (_, i) => P(t * i / 39)), BLUE, 3); dot(g, ...P(t), 9, OR); txt(g, `Range ${fx(R, 1)} m`, Math.min(W - 8, P(T)[0]), H - 12, INK, "right"); txt(g, `Height ${fx(hm, 1)} m`, P(T / 2)[0], Math.max(16, P(T / 2)[1] - 12), INK, "center"); },
    read(s) { const T = this.T(s); return [["Range", fx(s.v * Math.cos(s.a * DEG) * T, 1) + " m"], ["Maximum height", fx((s.v * Math.sin(s.a * DEG)) ** 2 / 2 / s.g, 1) + " m"], ["Flight time", fx(T) + " s"], ["Best angle", "45°"]]; },
    model: "x = v cosα·t and y = v sinα·t − ½gt².", method: "Exact solution, drawn in time.", limits: "No air resistance, flat ground, launched from ground level." },
  pendulum: { code: "S-D02", t: "Simple pendulum", objective: "Change the length, angle and gravity, and test what really sets the period.",
    controls: [{ k: "L", label: "Length", min: .2, max: 3, step: .1, v: 1, unit: "m" }, { k: "a", label: "Initial angle", min: 5, max: 170, step: 1, v: 25, unit: "°" }, { k: "g", label: "Gravity", min: 1.6, max: 25, step: .01, v: 9.81, unit: "m/s²" }],
    init(s, v) { v.s = { th: s.a * DEG, w: 0 }; v.h = []; v.acc = 0; }, change(s, v) { this.init(s, v); },
    step(s, v, dt) { v.acc += dt; while (v.acc > .005) { SIM.pendStep(v.s, s.L, s.g, .005); v.acc -= .005; } v.h.push(v.s.th / DEG); if (v.h.length > 420) v.h.shift(); },
    draw(g, W, H, s, v) { const cx = W * .27, big = s.a > 90, cy = big ? H * .5 : H * .1, r = (big ? H * .38 : H * .74) * (.45 + .55 * s.L / 3), x = cx + r * Math.sin(v.s.th), y = cy + r * Math.cos(v.s.th), m = s.a;
      line(g, [[cx - 40, cy], [cx + 40, cy]], INK, 5); g.setLineDash([4, 5]); line(g, [[cx, cy], [cx, cy + r]], PALE, 2); g.setLineDash([]); line(g, [[cx, cy], [x, y]], INK, 2.5); dot(g, x, y, 14, OR); plot(g, W * .56, H * .1, W * .4, H * .42, [{ d: v.h, c: BLUE }], { range: [-m * 1.15, m * 1.15], mark: 0, n: 420, label: "Angle, degrees" });
      const E = 1 - Math.cos(s.a * DEG), pe = (1 - Math.cos(v.s.th)) / E, w = W * .4; txt(g, "Energy", W * .56, H * .68); g.fillStyle = BLUE; g.fillRect(W * .56, H * .72, w * Math.min(1, pe), 18); g.fillStyle = OR; g.fillRect(W * .56 + w * Math.min(1, pe), H * .72, w * Math.max(0, 1 - pe), 18); txt(g, "Potential", W * .56, H * .72 + 38, BLUE); txt(g, "Kinetic", W * .96, H * .72 + 38, "#a34d08", "right"); },
    read: s => { const T0 = 2 * Math.PI * Math.sqrt(s.L / s.g), T = SIM.pendPeriod(s.L, s.g, s.a * DEG); return [["Small-angle period", fx(T0) + " s"], ["True period", fx(T) + " s"], ["Frequency", fx(1 / T, 3) + " Hz"], ["Formula error", fx((T / T0 - 1) * 100, 1) + "%"]]; },
    model: "θ″ = −(g/L) sinθ. The small-angle formula is T = 2π√(L/g).", method: "Fourth-order Runge-Kutta at 5 ms; true period from the elliptic integral.", limits: "A point mass on a rigid, massless rod, with no friction or air resistance." },
  ohm: { code: "S-D03", t: "Ohm’s law", objective: "See how current follows voltage and resistance.",
    controls: [{ k: "V", label: "Voltage", min: 0, max: 24, step: .5, v: 12, unit: "V" }, { k: "R", label: "Resistance", min: 1, max: 50, step: 1, v: 12, unit: "Ω" }],
    draw(g, W, H, s) { const x = 50, y = 24, w = W - 80, h = H - 70, im = 24 / s.R, top = [.5, 1, 2.5, 5, 10, 25].find(t => t >= im); line(g, [[x, y], [x, y + h], [x + w, y + h]], GREY, 1.5); line(g, [[x, y + h], [x + w, y + h - im / top * h]], BLUE, 3.5); const px = x + s.V / 24 * w, py = y + h - s.V / s.R / top * h; g.setLineDash([4, 5]); line(g, [[px, y + h], [px, py], [x, py]], OR, 1.5); g.setLineDash([]); dot(g, px, py, 9, OR); txt(g, `Current, up to ${top} A`, x + 8, y + 12); txt(g, "Voltage, up to 24 V", x + w, y + h + 22, "#5b667a", "right"); txt(g, fx(s.V / s.R) + " A", Math.max(px - 14, x + 60), Math.max(py - 14, 44), "#a34d08", "right", "600 17px Outfit,sans-serif"); },
    read: s => [["Current", fx(s.V / s.R) + " A"], ["Power", fx(s.V * s.V / s.R, 1) + " W"], ["Slope of the line", "1/R"], ["Energy in a minute", fx(s.V * s.V / s.R * 60, 0) + " J"]], model: "V = I·R and P = V·I.", method: "Direct calculation.", limits: "An ideal resistor whose value does not change with temperature." },
  refraction: { code: "S-D04", t: "Refraction of light", objective: "Bend a light ray, then find the angle where it can no longer escape.",
    controls: [{ k: "a", label: "Incoming angle", min: 0, max: 89, step: 1, v: 40, unit: "°" }, { k: "n1", label: "Upper refractive index", min: 1, max: 2.4, step: .01, v: 1 }, { k: "n2", label: "Lower refractive index", min: 1, max: 2.4, step: .01, v: 1.5 }],
    r: s => s.n1 * Math.sin(s.a * DEG) / s.n2, draw(g, W, H, s) { const cx = W / 2, cy = H / 2, L = Math.max(W, H), a = s.a * DEG, q = this.r(s), sh = n => `rgba(31,111,235,${(n - 1) * .3 + .03})`; g.fillStyle = sh(s.n1); g.fillRect(0, 0, W, cy); g.fillStyle = sh(s.n2); g.fillRect(0, cy, W, cy); line(g, [[0, cy], [W, cy]], GREY, 1.5); g.setLineDash([5, 6]); line(g, [[cx, 10], [cx, H - 10]], GREY, 1.5); g.setLineDash([]);
      line(g, [[cx - Math.sin(a) * L, cy - Math.cos(a) * L], [cx, cy]], "#d92d20", 4); line(g, [[cx, cy], [cx + Math.sin(a) * L, cy - Math.cos(a) * L]], q >= 1 ? "#d92d20" : "rgba(217,45,32,.3)", q >= 1 ? 4 : 2); if (q < 1) { const b = Math.asin(q); line(g, [[cx, cy], [cx + Math.sin(b) * L, cy + Math.cos(b) * L]], "#d92d20", 4); } txt(g, "n = " + fx(s.n1), 14, 26); txt(g, "n = " + fx(s.n2), 14, H - 16); if (q >= 1) txt(g, "Total internal reflection", cx, H * .78, INK, "center", "600 18px Outfit,sans-serif"); },
    read(s) { const q = this.r(s); return [["Refracted angle", q < 1 ? fx(Math.asin(q) / DEG, 1) + "°" : "None"], ["Critical angle", s.n1 > s.n2 ? fx(Math.asin(s.n2 / s.n1) / DEG, 1) + "°" : "Does not occur"], ["Speed below", fx(299.792 / s.n2, 0) + " Mm/s"], ["Direction", s.n2 > s.n1 ? "Towards the normal" : s.n2 < s.n1 ? "Away from the normal" : "Unchanged"]]; },
    model: "Snell’s law: n₁ sinθ₁ = n₂ sinθ₂.", method: "Direct calculation.", limits: "One colour and a flat boundary. The faint reflected ray is not to scale." },
  waves: { code: "S-D05", t: "Wave interference", objective: "Move two sources apart and watch where the waves add and cancel.",
    controls: [{ k: "d", label: "Source separation", min: 0, max: 6, step: .1, v: 3, unit: "cm" }, { k: "l", label: "Wavelength", min: .6, max: 3, step: .1, v: 1.2, unit: "cm" }], init(s, v) { v.t = 0; }, step(s, v, dt) { v.t += dt; },
    draw(g, W, H, s, v) { const nx = 132, ny = Math.round(nx * H / W); if (!v.c || v.c.height !== ny) { v.c = document.createElement("canvas"); v.c.width = nx; v.c.height = ny; } const c = v.c.getContext("2d"), im = c.createImageData(nx, ny), k = 2 * Math.PI / s.l, sc = 16 / nx, y0 = ny * sc / 2, w = 5 * v.t; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * sc - .8, y = j * sc - y0, r1 = Math.hypot(x, y - s.d / 2), r2 = Math.hypot(x, y + s.d / 2), a = (Math.sin(k * r1 - w) + Math.sin(k * r2 - w)) / 2, o = (j * nx + i) * 4; im.data[o] = 128 + 110 * a; im.data[o + 1] = 150 + 70 * a; im.data[o + 2] = 190 - 90 * a; im.data[o + 3] = 255; } c.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(v.c, 0, 0, W, H); for (const q of [-1, 1]) dot(g, .8 / 16 * W, H / 2 + q * s.d / 2 / 16 * W, 7, INK); },
    read: s => { const m = Math.floor(s.d / s.l + 1e-9); return [["Directions that add", 2 * m + 1], ["First cancelling angle", s.d >= s.l / 2 ? fx(Math.asin(s.l / 2 / s.d) / DEG, 1) + "°" : "None"], ["Separation ÷ wavelength", fx(s.d / s.l)], ["Sources", "In step"]]; },
    model: "Waves add where d·sinθ = mλ and cancel at half-way values.", method: "The two waves are summed at every point of the picture, in time.", limits: "Amplitude is kept constant with distance so that the pattern stays visible." },
  heat: { code: "S-D06", t: "Heat conduction", objective: "Heat one end of a rod and see how the material changes the flow.",
    controls: [{ k: "a", label: "Left end", min: 0, max: 100, step: 1, v: 100, unit: "°C" }, { k: "b", label: "Right end", min: 0, max: 100, step: 1, v: 20, unit: "°C" }, { k: "m", type: "select", label: "Material", v: "Copper", options: ["Copper", "Aluminium", "Iron", "Glass"] }], al: { Copper: 1.11e-4, Aluminium: 9.7e-5, Iron: 2.3e-5, Glass: 3.4e-7 },
    init(s, v) { v.u = Array(50).fill(20); v.t = 0; }, change(s, v, k) { if (k === "m") this.init(s, v); },
    step(s, v, dt) { const dx = .3 / 49, n = 60, h = dt * 60 / n, q = this.al[s.m] * h / dx / dx; for (let k = 0; k < n; k++) { v.u[0] = s.a; v.u[49] = s.b; const o = v.u.slice(); for (let i = 1; i < 49; i++) v.u[i] = o[i] + q * (o[i + 1] - 2 * o[i] + o[i - 1]); } v.t += dt * 60; },
    draw(g, W, H, s, v) { const w = (W - 60) / 50; v.u.forEach((u, i) => { g.fillStyle = `hsl(${220 - u * 2.1} 80% ${58 - u * .08}%)`; g.fillRect(40 + i * w, H * .1, w + 1, H * .16); }); plot(g, 40, H * .36, W - 60, H * .5, [{ d: v.u, c: OR }], { range: [0, 105], label: "Temperature along the rod, °C", xl: "30 cm" }); },
    read: (s, v) => [["Time passed", v.t < 120 ? fx(v.t, 0) + " s" : fx(v.t / 60, 1) + " min"], ["Middle", fx(v.u[25], 1) + " °C"], ["Final middle", fx((s.a + s.b) / 2, 1) + " °C"], ["Playback", "60× real time"]],
    model: "∂T/∂t = α ∂²T/∂x², with α from standard tables.", method: "Explicit finite differences on 50 points.", limits: "Heat flows only along the rod; none is lost from its sides." },
  /* ---------------- business products ---------------- */
  print: { code: "QR-D01", t: "Print order, start to finish", mount: mountPrint },
  image: { code: "GFP-D01", t: "Resize and compress an image", mount: mountImage }
};

const SHOP = [];
function mountPrint(el) {
  const steps = ["Scan", "Upload", "Settings", "Pay", "Print", "Collect"], rate = { "Black and white": 2, Colour: 10 }, o = { pages: 6, copies: 1, colour: "Black and white", sides: "Both sides" }; let at = 0, timer = 0;
  const cost = () => o.pages * o.copies * rate[o.colour], sheets = () => Math.ceil(o.pages / (o.sides[0] === "B" ? 2 : 1)) * o.copies, seg = (k, a) => `<div class="seg" role="group" aria-label="${k}">${a.map(x => `<button type="button" data-set="${k}" data-v="${x}" aria-pressed="${String(o[k]) === String(x)}">${x}</button>`).join("")}</div>`;
  const view = [
    () => `<div class="two"><canvas class="qr" width="260" height="260" role="img" aria-label="QR code that opens the QRinGet site"></canvas><div><h3>Scan the shop’s QR code</h3><p>Customers scan the code at the counter. This one opens the QRinGet site if you point a phone at it.</p></div></div>`,
    () => `<h3>Upload a document</h3><p>This demo uses a sample file, so nothing leaves your device.</p><div class="file"><b>Sample-report.pdf</b><span>${o.pages} pages</span></div>`,
    () => `<h3>Choose print settings</h3><h4>Copies</h4>${seg("copies", [1, 2, 3, 5])}<h4>Colour</h4>${seg("colour", Object.keys(rate))}<h4>Sides</h4>${seg("sides", ["One side", "Both sides"])}`,
    () => `<h3>Pay</h3><p class="cost">₹${cost()}</p><p>${o.pages} pages × ${o.copies} ${o.copies > 1 ? "copies" : "copy"} at a sample rate of ₹${rate[o.colour]} a page. This is a simulated payment. No money moves.</p>`,
    () => `<h3>Printing</h3><div class="prog"><i></i></div><p>${sheets()} ${sheets() === 1 ? "sheet" : "sheets"} on the counter printer.</p>`,
    () => `<h3>Ready to collect</h3><p>Show pickup code <b class="code">${SHOP[SHOP.length - 1]?.code}</b> at the counter.</p>`];
  const next = ["Code scanned", "Use this file", "Continue to payment", "Simulate payment", "", "Start another order"];
  const draw = () => {
    el.innerHTML = `<p class="obj">Follow one customer order, then see what the shop owner sees.</p><ol class="steps">${steps.map((s, i) => `<li class="${i < at ? "done" : i === at ? "on" : ""}"${i === at ? ' aria-current="step"' : ""}>${s}</li>`).join("")}</ol><div class="stage">${view[at]()}${next[at] ? `<div class="row"><button type="button" class="btn" data-next>${next[at]}</button>${at && at < 4 ? `<button type="button" class="btn ghost" data-prev>Back</button>` : ""}</div>` : ""}</div>
    <h3>Shop dashboard</h3>${SHOP.length ? `<dl class="read"><div><dt>Orders this session</dt><dd>${SHOP.length}</dd></div><div><dt>Pages printed</dt><dd>${SHOP.reduce((a, j) => a + j.pages, 0)}</dd></div><div><dt>Simulated revenue</dt><dd>₹${SHOP.reduce((a, j) => a + j.cost, 0)}</dd></div></dl><ul class="jobs">${SHOP.slice(-4).reverse().map(j => `<li><b>${j.code}</b> ${j.pages} pages, ${j.colour.toLowerCase()}, ₹${j.cost}</li>`).join("")}</ul>` : "<p>Complete an order and it appears here.</p>"}
    <p class="note">Sample data and sample rates, for demonstration only. Real shops set their own prices in QRinGet.</p>`;
    const c = el.querySelector(".qr"); if (c) { const g = c.getContext("2d"), n = QR.length, u = Math.floor(260 / (n + 4)), z = (260 - u * n) / 2; g.fillStyle = "#fff"; g.fillRect(0, 0, 260, 260); g.fillStyle = INK; QR.forEach((r, y) => [...r].forEach((b, x) => b === "1" && g.fillRect(z + x * u, z + y * u, u, u))); }
    if (at === 4) timer = setTimeout(() => { SHOP.push({ code: "K" + (101 + SHOP.length), pages: o.pages * o.copies, colour: o.colour, cost: cost() }); at = 5; draw(); }, calm ? 200 : 2400);
  };
  const move = () => { if (!next[at]) return; at = (at + 1) % 6; draw(); el.querySelector("[data-next]")?.focus(); };
  el.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.set) { o[b.dataset.set] = isNaN(b.dataset.v) ? b.dataset.v : +b.dataset.v; draw(); el.querySelector(`[data-set="${b.dataset.set}"][data-v="${b.dataset.v}"]`)?.focus(); } else if ("next" in b.dataset) move(); else if ("prev" in b.dataset) { at--; draw(); } };
  draw(); return { toggle: move, stop() { clearTimeout(timer); el.onclick = null; } };
}

function mountImage(el) {
  let src = null, name = "Sample chart", orig = 0, url = "", dead = false, job = 0; const kb = n => n > 1048576 ? fx(n / 1048576, 2) + " MB" : fx(n / 1024, 0) + " KB";
  el.innerHTML = `<p class="obj">Make an image smaller before sharing it. Everything happens in your browser; no file is uploaded.</p><div class="lab"><div class="pic"><img alt="Result after resizing and compressing" id="gfpOut"></div><div class="ctl"><label for="gfpFile">Use your own image</label><input type="file" id="gfpFile" accept="image/*"><label for="gfpW">Maximum width<output></output></label><input type="range" id="gfpW" min="200" max="2000" step="50" value="900"><label for="gfpQ">Quality<output></output></label><input type="range" id="gfpQ" min="10" max="95" step="5" value="70"><p class="err" role="alert"></p></div></div><dl class="read"></dl><div class="model"><div><h4>Method</h4><p>The picture is redrawn at the chosen width and encoded as JPEG by your browser.</p></div><div><h4>Limits</h4><p>Transparency becomes white. This is a small model of one tool, not the GetFilePilot service.</p></div></div>`;
  const q = s => el.querySelector(s);
  const go = () => { if (!src) return; const id = ++job, W = Math.min(+q("#gfpW").value, src.width), H = Math.round(src.height * W / src.width), c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(src, 0, 0, W, H); el.querySelectorAll("output")[0].textContent = q("#gfpW").value + " px"; el.querySelectorAll("output")[1].textContent = q("#gfpQ").value + "%";
    c.toBlob(b => { if (dead || !b || id !== job) return; URL.revokeObjectURL(url); url = URL.createObjectURL(b); q("#gfpOut").src = url; const d = (1 - b.size / orig) * 100; q(".read").innerHTML = [["Before", `${src.width} × ${src.height}, ${kb(orig)}`], ["After", `${W} × ${H}, ${kb(b.size)}`], [d >= 0 ? "Smaller by" : "Larger by", fx(Math.abs(d), 0) + "%"], ["File", name.replace(/[<>&"]/g, "")]].map(([a, x]) => `<div><dt>${a}</dt><dd>${x}</dd></div>`).join(""); }, "image/jpeg", q("#gfpQ").value / 100); };
  { const c = document.createElement("canvas"); c.width = 1600; c.height = 1000; const g = c.getContext("2d"), k = g.createLinearGradient(0, 0, 0, 1000); k.addColorStop(0, "#1c3a6b"); k.addColorStop(1, "#f3a35c"); g.fillStyle = k; g.fillRect(0, 0, 1600, 1000); for (let i = 0; i < 260; i++) { g.fillStyle = `hsla(${200 + i * 7 % 60} 50% ${30 + i % 40}% / .5)`; g.fillRect(i * 37 % 1600, 1000 - (i * 53 % 520) - 80, 34, 620); } g.fillStyle = "#fff"; g.font = "700 120px Outfit,sans-serif"; g.fillText("Quarterly report", 90, 190); src = c; c.toBlob(b => { orig = b.size; go(); }); }
  q("#gfpFile").onchange = e => { const f = e.target.files[0]; if (!f) return; const i = new Image(), u = URL.createObjectURL(f); q(".err").textContent = ""; i.onload = () => { src = i; name = f.name; orig = f.size; go(); }; i.onerror = () => q(".err").textContent = "That file could not be read as an image. Try a JPG or PNG."; i.src = u; };
  q("#gfpW").oninput = q("#gfpQ").oninput = go;
  return { toggle() {}, stop() { dead = true; URL.revokeObjectURL(url); } };
}
