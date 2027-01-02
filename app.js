/* Application state, zone panels, presenter mode, demo centre, enquiries, map, search and the classic view.
   The 3D engine (city.js) is optional: everything here also works without it. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("kep." + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("kep." + k, JSON.stringify(v)); } catch {} } };
if (store.get("calm", false)) calm = true;
let ride = store.get("ride", true), draft = {}, no3d = false, cs = { mode: "all", at: 0, view: "iso" };
let open = null, running = null, tour = null; /* open zone, running demo, running presentation */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const idx = id => TOWERS.findIndex(t => t.id === id), view = () => document.body.dataset.view, eng = () => window.city;
/* Hook for an analytics service: events go to window.dataLayer only when the host page defines it */
const track = (event, data = {}) => window.dataLayer?.push({ event, ...data });

/* ---------- content of the six zones ---------- */
const chip = s => `<span class="st ${s}">${STATUS[s]}</span>`;
const caps = a => a.map(([t, d, s]) => `<div class="cap"><b>${t}</b>${s ? chip(s) : ""}<p>${d}</p></div>`).join("");
const siteBtn = (t, ghost) => t.url ? `<button class="btn${ghost ? " ghost" : ""}" data-site="${t.url}">Open the website</button>` : "";
const founder = () => `<div class="founder"><img src="rakesh.jpg" alt="Rakesh Veerapaneni" width="128" height="128"><div><b>Rakesh Veerapaneni</b><span>Founder and CEO</span><p>Robotics researcher and entrepreneur, leading KEP Labs in building deep-tech and engineering platforms.</p></div></div>`;
const years = () => `<ol class="journey">${JOURNEY.map(j => `<li${j[3] ? ' class="flip"' : ""}>${j[3] ? '<div class="face">' : ""}<b class="stone"><i>KEP</i>${j[0]}</b><h4>${j[1]}</h4><p>${j[2]}</p>${j[3] ? `<button class="turn" aria-expanded="false">See more</button></div><div class="back"><h4>Key collaborations, ${j[0]}</h4><ul>${j[3].map(x => `<li>${x}</li>`).join("")}</ul><button class="turn">Turn back</button></div>` : ""}</li>`).join("")}</ol>`;
/* a milestone with names turns over: on hover with a mouse, or with its button */
const flip = (li, on) => { li.classList.toggle("open", on); li.querySelector(".turn").setAttribute("aria-expanded", on); };
document.addEventListener("pointerover", e => { if (e.pointerType !== "mouse") return; const li = e.target.closest(".flip"); document.querySelectorAll(".flip.open").forEach(x => x !== li && !x.contains(document.activeElement) && flip(x, false)); if (li) flip(li, true); });
document.addEventListener("click", e => { const b = e.target.closest(".turn"); if (!b) return; const li = b.closest(".flip"), on = !b.closest(".back"); flip(li, on); li.querySelector(on ? ".back .turn" : ".face .turn").focus({ preventScroll: true }); });
/* the winding road behind the years: the KEP auto drives along it as the list is scrolled */
const AUTO = `<g class="auto"><ellipse cx="0" cy="17" rx="25" ry="4" fill="#0e1a2e33"/><path d="M-21-4h36l8 8v9h-44z" fill="#ffb35c"/><path d="M-22-19q0-3 3-3h27q4 0 6 4l6 14h-5l-5-11h-27v11h-5z" fill="#0e1a2e"/><rect x="-19" y="-2" width="29" height="11" rx="2" fill="#0e1a2e"/><text x="-4.5" y="7" text-anchor="middle">KEP</text><circle cx="-12" cy="13" r="5.5" fill="#0e1a2e"/><circle cx="14" cy="13" r="5.5" fill="#0e1a2e"/><circle cx="-12" cy="13" r="2" fill="#fff"/><circle cx="14" cy="13" r="2" fill="#fff"/></g>`;
function roads(root) {
  root.querySelectorAll(".journey").forEach(ol => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("aria-hidden", "true"); ol.append(svg); let path, len = 0, ys = [];
    let box = ol.parentElement; while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement; box ||= document.documentElement;
    const drive = () => {
      if (!path || !ol.isConnected) return; const a = ol.getBoundingClientRect(), b = box.getBoundingClientRect(), end = box.scrollTop + box.clientHeight >= box.scrollHeight - 4, y = end ? 1e6 : Math.max(0, b.top + box.clientHeight * .5 - a.top);
      let lo = 0, hi = len; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; path.getPointAtLength(m).y < y ? lo = m : hi = m; }
      const s = Math.min(len - 24, Math.max(24, lo)), p = path.getPointAtLength(s), q = path.getPointAtLength(s + 6), back = q.x < p.x - .5, tilt = Math.atan2(q.y - p.y, Math.abs(q.x - p.x)) * 180 / Math.PI;
      const auto = svg.querySelector(".auto"); auto.setAttribute("transform", `translate(${p.x} ${p.y - 6}) scale(${back ? -1 : 1} 1) rotate(${Math.min(24, tilt * .3)})`); auto.querySelector("text").setAttribute("transform", back ? "translate(-9 0) scale(-1 1)" : "");
      svg.querySelector(".gone").style.strokeDasharray = `${s} ${len}`; ol.querySelectorAll(":scope > li").forEach((l, i) => l.classList.toggle("past", ys[i] <= p.y + 12));
    };
    const lay = () => {
      const w = ol.clientWidth, h = ol.offsetHeight; if (!w) return; const e = Math.max(30, Math.min(110, w * .13)); let d = "", px = 0, py = 0; ys = [];
      [...ol.querySelectorAll(":scope > li")].forEach((l, i) => { const x = i % 2 ? w - e : e, t = l.offsetTop, b = t + l.offsetHeight; ys.push(t + 30); d += i ? `C${px} ${py + 70} ${x} ${t - 60} ${x} ${t + 10}` : `M${x} ${t}`; d += `L${x} ${b - 10}`; px = x; py = b - 10; });
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.style.height = h + "px"; svg.innerHTML = `<path class="edge" d="${d}"/><path class="tar" d="${d}"/><path class="gone" d="${d}"/><path class="dash" d="${d}"/>${ys.map((y, i) => `<circle cx="${i % 2 ? w - e : e}" cy="${y}" r="7"/>`).join("")}${AUTO}`; path = svg.querySelector(".tar"); len = path.getTotalLength(); drive();
    };
    new ResizeObserver(lay).observe(ol); (box === document.documentElement ? window : box).addEventListener("scroll", drive, { passive: true }); lay();
  });
}
const people = () => `<div class="people">${LEADERS.map(l => `<p><b>${l[0]}</b>, ${l[1]}. ${l[2]}</p>`).join("")}</div>`;
const contacts = () => `<dl class="facts"><div><dt>Business and partnerships</dt><dd><a href="mailto:${CONFIG.businessEmail}">${CONFIG.businessEmail}</a></dd></div><div><dt>Phone</dt><dd><a href="tel:${CONFIG.phoneRaw}">${CONFIG.phone}</a></dd></div><div><dt>Careers and internships</dt><dd><a href="mailto:${CONFIG.careersEmail}">${CONFIG.careersEmail}</a></dd></div><div><dt>Corporate website</dt><dd><a href="https://${CONFIG.site}" target="_blank" rel="noopener">${CONFIG.site}</a></dd></div><div><dt>Experience City</dt><dd><a href="https://${CONFIG.experience}" target="_blank" rel="noopener">${CONFIG.experience}</a></dd></div><div><dt>Offices</dt><dd>Hyderabad<br>Narsapur, Ongole (our first office)</dd></div></dl>`;
const ticks = a => `<ul class="ticks">${a.map(x => `<li>${x}</li>`).join("")}</ul>`, tagsOf = a => `<ul class="words">${a.map(x => `<li>${x}</li>`).join("")}</ul>`;
const chain = a => `<ol class="chain">${a.map(x => `<li>${x}</li>`).join("")}</ol>`;
const company = () => `<h3>Our vision</h3><p>${COMPANY.vision}</p><h3>Our mission</h3>${ticks(COMPANY.mission)}<h3>Engineering philosophy</h3>${chain(COMPANY.philosophy)}`;
/* the road to 2030: one year at a time */
const vision = () => `<div class="road30"><div class="seg30" role="group" aria-label="Year">${VISION.years.map((y, i) => `<button data-year="${i}" aria-pressed="${!i}"${i ? "" : ' class="on"'}>${y[0]}</button>`).join("")}</div><div class="year30">${yearCard(0)}</div></div>`;
const yearCard = i => { const y = VISION.years[i]; return `<h3>${y[1]}</h3>${y[4] ? `<p class="big" style="margin-bottom:8px">${y[4]}</p>` : ""}<p>${y[2]}</p>${ticks(y[3])}`; };
document.addEventListener("click", e => { const b = e.target.closest("[data-year]"); if (!b) return; const r = b.closest(".road30"); r.querySelectorAll("[data-year]").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); r.querySelector(".year30").innerHTML = yearCard(+b.dataset.year); });
const tile = t => `<button style="--c:${DISTRICTS[t.district].c}" data-tower="${t.id}"><b>${t.name}</b><span>${t.category}</span></button>`;
const ecosystem = () => `<div class="eco">${TOWERS.filter(t => t.id !== "hq").map(tile).join("")}</div>`;
const demoOf = k => `<button class="btn ghost sm" data-demo="${k}">Try it</button>`;
/* the floors of KLS Studio: choose a floor to see its laboratory */
const floorCard = (t, k) => { const f = t.floors[k]; return `<h4>${f[0] === "G" ? "Ground floor" : "Floor " + f[0]}: ${f[1]}</h4>${f[2] ? chip(f[2]) : ""}<p>${f[3]}</p>${f[4] ? demoOf(f[4]) : ""}`; };
const floorsOf = t => `<h3>Choose a floor</h3><div class="lift"><ol class="floors">${t.floors.map((f, k) => `<li><button data-floor="${k}" aria-pressed="${!k}"><b>${f[0]}</b><span>${f[1]}</span></button></li>`).join("")}</ol><div class="floorcard" aria-live="polite">${floorCard(t, 0)}</div></div><figure class="pics">${[["lab-silicon.jpg", "Two engineers reviewing a chip layout"], ["lab-twin.jpg", "A robot arm beside its digital twin"], ["lab-pcb.jpg", "An engineer working on a circuit board layout"], ["lab-hall.jpg", "An engineering laboratory hall"]].map(p => `<img src="${p[0]}" alt="${p[1]}" loading="lazy">`).join("")}<figcaption>Concept images of the Engineering Park, not photographs of KEP facilities.</figcaption></figure>`;
document.addEventListener("click", e => { const b = e.target.closest("[data-floor]"); if (!b || !open) return; const t = TOWERS[open.i]; b.closest("ol").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); b.closest(".lift").querySelector(".floorcard").innerHTML = floorCard(t, +b.dataset.floor); });
/* the ten sections of every building */
const ZONE = {
  intro: t => `<p class="big">${t.heading}</p>${t.about.map(a => `<p>${a}</p>`).join("")}<div class="row" style="margin-top:16px"><button class="btn" data-zone="demo">See the demonstration</button>${siteBtn(t, 1)}</div>${t.company ? company() : ""}`,
  problem: t => `<h3>The problem</h3><p class="big">${t.problem}</p><h3>${t.proposed || t.vision ? "Our approach" : "How we solve it"}</h3><p class="big">${t.solution}</p>`,
  caps: t => `${t.floors ? floorsOf(t) + "<h3>Core capabilities</h3>" : ""}<div class="num">${caps(t.caps)}</div>`,
  arch: t => `<ol class="stack" style="--c:${DISTRICTS[t.district].c}">${t.arch.map(a => `<li><b>${a[0]}</b><span>${a[1]}</span></li>`).join("")}</ol>`,
  demo: t => t.vision ? vision() : t.ecosystem ? `<p class="obj">Choose a centre to go straight there.</p>${ecosystem()}` : `${t.demos.length > 1 ? `<div class="tabs" role="group" aria-label="Demonstrations">${t.demos.map(d => `<button data-demo="${d}">${DEMOS[d].t}</button>`).join("")}</div>` : ""}<div id="demoHost"></div>`,
  industries: t => `<ul class="plain">${t.industries.map(x => `<li>${x}</li>`).join("")}</ul>`,
  status: t => `<p class="big">${t.status[0]}</p><p>${t.status[1]}</p><h3>By capability</h3><div>${t.caps.map(c => `<div class="cap one"><b>${c[0]}</b>${chip(c[2])}</div>`).join("")}</div>`,
  apps: t => t.apps.map(([a, b]) => `<div class="cap"><b>${a}</b><p>${b}</p></div>`).join(""),
  roadmap: t => `<ol class="next" style="--c:${DISTRICTS[t.district].c}">${t.roadmap.map(x => `<li>${x}</li>`).join("")}</ol><p style="margin-top:18px">These are plans, not released features.</p><div class="row" style="margin-top:16px"><button class="btn ghost" data-view-to="vision2030">See Vision 2030</button></div>`,
  desk: t => `${ticks(t.desk.points)}${t.desk.register ? `<div class="row" style="margin-top:14px"><a class="btn ghost" href="https://${t.desk.register}" target="_blank" rel="noopener">Register on the QRinGet site</a></div>` : ""}${form("z", t.desk.type, t.product ? t.name : "")}`
};
const zoneTitle = (t, z) => ({ intro: t.category, problem: "Problem being solved", caps: t.capsTitle || "Core capabilities", arch: t.archTitle || "Technology architecture", demo: t.demoTitle || "Interactive demonstration", industries: "Target industries", status: "Development status", apps: "Applications and use cases", roadmap: "Future roadmap", desk: t.desk.cta })[z];

const panel = $("#zone");
function stopDemo() { running?.stop(); running = null; }
function runDemo(id, host) { stopDemo(); const d = DEMOS[id]; host.innerHTML = `${d.tag ? `<span class="pill">${d.tag}</span>` : ""}<div></div>`; const el = host.lastElementChild; running = d.mount ? d.mount(el) : lab(el, d, id); track("demo_open", { demo: d.code }); }
function openZone(i, z, focus = true) {
  const t = TOWERS[i], wide = z === "demo"; stopDemo(); open = { i, z };
  $("#zoneOf").textContent = t.name; $("#zoneT").textContent = zoneTitle(t, z); $("#zoneB").innerHTML = ZONE[z](t); roads($("#zoneB")); $("#zoneB").scrollTop = 0;
  panel.hidden = false; panel.classList.toggle("wide", wide || z === "desk" && view() === "pitch"); document.body.classList.add("zoned");
  if (wide && t.demos.length) pickDemo(t.demos[0]);
  if (z === "desk") fill("z");
  eng()?.focus(ZONES.findIndex(x => x[0] === z), panel.classList.contains("wide")); bar();
  if (focus) $("#zoneT").focus({ preventScroll: true }); track("zone_open", { tower: t.id, zone: z });
}
function closeZone() { if (!open) return; stopDemo(); open = null; panel.hidden = true; expand(false); document.body.classList.remove("zoned"); eng()?.focus(-1); bar(); }
function pickDemo(id) { if (open && open.z !== "demo") openZone(open.i, "demo"); $$("#zoneB .tabs button").forEach(b => { const on = b.dataset.demo === id; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); runDemo(id, $("#demoHost")); }
function expand(on = !panel.classList.contains("full")) { panel.classList.toggle("full", on); $("#zoneFull").textContent = on ? "Shrink" : "Expand"; $("#zoneFull").setAttribute("aria-pressed", on); }
$("#zoneX").onclick = () => closeZone(); $("#zoneFull").onclick = () => expand();

/* ---------- views ---------- */
const PAGE_IDS = ["ecosystem", "rnd", "industries", "academics", "vision2030", "contact"], VIEWS = ["pitch", "city", "demos", "classic", ...PAGE_IDS];
function setView(v, keep) {
  endTour(); if (!keep) closeZone(); stopDemo(); $("#picker").hidden = v !== "pitch";
  if (no3d && v === "city") v = "classic";
  document.body.dataset.view = v; $$("[data-view-to]").forEach(b => b.classList.toggle("on", b.dataset.viewTo === v)); $("#modeSel").value = v;
  if (v === "home") eng()?.whole("iso"); if (v === "city" && !keep) { eng()?.reset(); eng()?.whole("iso"); }
  if (v === "demos") demoCentre(); if (v === "classic") classic(); if (PAGE_IDS.includes(v)) page(v);
  hash(v === "home" ? "" : v === "classic" ? "company" : v); track("mode", { mode: v });
}
const hash = h => { try { history.replaceState(null, "", h ? "#" + h : location.pathname + location.search); } catch {} };
document.addEventListener("click", e => {
  const b = e.target.closest("[data-view-to],[data-site],[data-tower],[data-zone],[data-demo],[data-close],[data-copy],[data-cv],[data-zoom],[data-try]"); if (!b) return; const d = b.dataset;
  if (d.viewTo) { $$("dialog[open]").forEach(x => x.close()); setView(d.viewTo); } else if (d.site) openSite(d.site); else if (d.tower) { $$("dialog[open]").forEach(x => x.close()); goTower(idx(d.tower), d.z); }
  else if (d.zone) UI.zone(d.zone); else if (d.try) { setView("demos"); demoRun(d.try); } else if (d.demo) view() === "demos" ? demoRun(d.demo) : pickDemo(d.demo);
  else if ("close" in d) b.closest("dialog").close(); else if (d.cv) eng()?.setView(d.cv); else if (d.zoom) eng()?.zoomBy(+d.zoom);
  else if (d.copy) { const was = b.textContent; navigator.clipboard.writeText($("#" + d.copy).textContent).then(() => b.textContent = "Copied", () => b.textContent = "Select the text and copy it"); setTimeout(() => b.textContent = was, 2000); }
});
$("#modeSel").onchange = e => setView(e.target.value);

/* go straight inside a tower, from anywhere, without driving */
function goTower(i, z) {
  if (view() !== "city") setView("city", true); if (no3d || !eng()) return openZone(i, z || "intro");
  if (!z && innerWidth < 760) z = "intro"; closeZone(); eng().enter(i); hash(TOWERS[i].id); if (z) openZone(i, z);
}
function goStop(i) { closeZone(); if (!eng() || eng().busy) return; if (cs.mode === "room" || !ride) eng().jump(i); else eng().drive(i); }

/* ---------- the 3D engine reports here ---------- */
const ol = $("#route ol"); ol.innerHTML = TOWERS.map(t => `<li><button>${t.nav}</button></li>`).join("");
const navs = $$("#route button"); navs.forEach((b, i) => b.onclick = () => goStop(i));
function bar() {
  const el = $("#bar"), inRoom = cs.mode === "room"; el.hidden = !inRoom; $("#route").hidden = inRoom; if (!inRoom) return; const t = TOWERS[cs.at];
  el.innerHTML = `<div><button class="back" data-b="back">Back to City</button>${ZONES.map(([z, n], i) => `<button data-zone="${z}"${open?.z === z ? ' class="on" aria-current="true"' : ""}><i>${i + 1}</i>${n}</button>`).join("")}${t.url ? `<button data-site="${t.url}">Website</button>` : ""}<button data-b="map">City Map</button></div>`;
  const on = el.querySelector(".on"); if (on) el.scrollLeft = on.offsetLeft - el.clientWidth / 2 + on.offsetWidth / 2;
}
$("#bar").onclick = e => { const b = e.target.closest("[data-b]"); if (!b) return; b.dataset.b === "map" ? showMap() : (closeZone(), eng()?.leave(), hash("city")); };
window.UI = {
  stage(p, s) { $("#load").firstChild.textContent = s; $("#load u").style.width = p + "%"; },
  ready() { $("#load").hidden = true; route(); },
  no3d() { no3d = true; document.body.classList.add("no3d"); $("#load").textContent = "3D is not available on this device. Every other mode works."; route(); },
  paint(s) {
    cs = s; document.body.dataset.mode = s.mode; const all = s.mode === "all", t = TOWERS[s.at];
    navs.forEach((b, i) => { b.className = all ? "" : i < s.at ? "done" : i === s.at ? "on" : ""; !all && i === s.at ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); });
    if (s.mode === "road") { const b = navs[s.at], r = $("#route"); r.scrollLeft = b.offsetLeft - r.clientWidth / 2 + b.offsetWidth / 2; }
    $("#stop").hidden = s.mode !== "road"; $("#stop h2").textContent = t.name; $("#stop p").textContent = t.category; $("#goNext").textContent = TRIPS[s.at]?.[0] || "Whole city";
    if (s.mode !== "road") document.body.classList.remove("moving"), $("#skip").hidden = $("#say").hidden = true; $$("[data-cv]").forEach(b => b.classList.toggle("on", b.dataset.cv === s.view)); bar();
  },
  moving(on, leg) { $("#stop").classList.toggle("moving", on); document.body.classList.toggle("moving", on); $("#skip").hidden = !on; const c = $("#say"), s = on && TRIPS[leg]?.[1] || ""; c.hidden = !s; if (c.textContent !== s) c.textContent = s; },
  hud(on, h, v, name, u) { const e = $("#hud"); if (e.hidden === on) { e.hidden = !on; document.body.classList.toggle("flying", on); } if (!on) return; $("#hudH").textContent = Math.round(h) + " m"; $("#hudV").textContent = Math.round(v) + " km/h"; $("#hudN").textContent = name; e.querySelector("u").style.width = u * 100 + "%"; },
  covered: () => !!open || !!document.querySelector("dialog[open]") || !$("#picker").hidden,
  enter(i) { if (view() === "city") goTower(i); }, gate() { if (view() === "city") setView("contact"); }, zone(z) { openZone(tour ? idx(TOURS[tour.a][tour.k][0]) : open && no3d ? open.i : cs.at, z); }, closeZone() { if (!tour) closeZone(); },
  step(d) { if (cs.mode === "all") return goStop(d > 0 ? 0 : TOWERS.length - 1); const n = cs.at + d; if (n < 0 || n >= TOWERS.length) eng().whole("iso"); else goStop(n); }
};
$("#goIn").onclick = () => goTower(cs.at); $("#goNext").onclick = () => UI.step(1); $("#skip").onclick = () => eng()?.skip();
$("#resetCam").onclick = () => eng()?.reset();
const MODES = [["Corporate Pitch", "pitch", "Company vision, capabilities, products and partnerships"], ["Explore City", "city", "Interactive 3D technology districts and building interiors"], ["Technical Experience", "demos", "Working product demonstrations and engineering workflows"], ["Research & Innovation", "rnd", "Research initiatives, experimental evidence and collaboration"], ["Academic Partnerships", "academics", "Virtual laboratories, CoEs, training and institutional licensing"], ["Vision 2030", "vision2030", "Future technologies, industrial development and company roadmap"]];
$("#ways").innerHTML = MODES.map(m => `<button data-view-to="${m[1]}"><b>${m[0]}</b><span>${m[2]}</span></button>`).join("");
$("#menuB").innerHTML = `<div><h3>Experience modes</h3>${MODES.map(m => `<button data-view-to="${m[1]}">${m[0]}</button>`).join("")}</div><div><h3>Company</h3><button data-view-to="classic">Our Company</button><button data-view-to="ecosystem">Technology Ecosystem</button><button data-view-to="industries">Industries</button><button data-view-to="contact">Contact</button></div>` + Object.entries(DISTRICTS).filter(([, d]) => d.no).reduce((a, [k, d], i) => { a[i % 2] += `<h3>${d.no}</h3>${TOWERS.filter(t => t.district === k).map(t => `<button data-tower="${t.id}">${t.name}</button>`).join("")}`; return a; }, ["", ""]).map(x => `<div>${x}</div>`).join("");
$("#rainB").onclick = e => { const on = !!eng()?.toggleRain(); e.target.classList.toggle("on", on); e.target.setAttribute("aria-pressed", on); };
$("#openMenu").onclick = () => $("#menu").showModal();
$("#mSearch").onclick = () => { $("#menu").close(); showSearch(); }; $("#mMap").onclick = () => { $("#menu").close(); showMap(); };

/* ---------- presenter mode ---------- */
$("#auds").innerHTML = Object.keys(TOURS).map(a => `<button data-aud="${a}"><b>${a}</b><span>${[...new Set(TOURS[a].map(s => s[2]))].join(", ")}</span></button>`).join("");
$("#auds").onclick = e => { const b = e.target.closest("[data-aud]"); if (!b) return; endTour(); tour = { a: b.dataset.aud, k: 0, mins: +$("#mins").value, t0: Date.now() }; $("#picker").hidden = true; $("#pitch").hidden = false; tour.timer = setInterval(clock, 1000); draft.audience = tour.a; show(0); track("tour_start", { audience: tour.a }); };
function show(k) {
  const T = TOURS[tour.a], n = T.length; if (k < 0 || k >= n) return; tour.k = k; tour.ts = Date.now(); const [id, z, label, note] = T[k], i = idx(id), t = TOWERS[i];
  eng()?.show(i, ZONES.findIndex(x => x[0] === z), z === "demo" || z === "desk"); openZone(i, z, false);
  $("#pS").textContent = `${label}: ${zoneTitle(t, z)}`; $("#pNote").textContent = note; $("#pitch .bar i").style.width = (k + 1) / n * 100 + "%";
  $("#pPrev").disabled = !k; $("#pNext").disabled = k === n - 1; $("#pDemo").disabled = !t.demos.length; demoLabel(); clock();
}
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function clock() { const n = TOURS[tour.a].length; $("#pT").textContent = `${tour.a}, step ${tour.k + 1} of ${n}. Step time ${mmss((Date.now() - tour.ts) / 1000)}/${mmss(tour.mins * 60 / n)}, total ${mmss((Date.now() - tour.t0) / 1000)}/${tour.mins}:00`; }
const demoLabel = () => $("#pDemo").textContent = open?.z === "demo" && running ? "Play or pause" : "Play demo";
function playDemo() { if (open?.z === "demo" && running) running.toggle(); else { const t = tour ? TOWERS[idx(TOURS[tour.a][tour.k][0])] : TOWERS[cs.at]; if (t.demos.length) openZone(idx(t.id), "demo", false); } demoLabel(); }
function endTour() { if (!tour) return; clearInterval(tour.timer); tour = null; $("#pitch").hidden = true; closeZone(); }
const full = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); } catch {} };
$("#pPrev").onclick = () => show(tour.k - 1); $("#pNext").onclick = () => show(tour.k + 1); $("#pDemo").onclick = playDemo; $("#pFull").onclick = full; $("#pExit").onclick = () => no3d ? setView("pitch") : setView("city");
/* a mouse click must not leave the focus on a button, or Space would press it again instead of playing the demo */
for (const id of ["#pitch", "#auds"]) $(id).addEventListener("click", e => { if (e.detail) document.activeElement?.blur(); });
$("#pNotes").onclick = e => { const n = $("#pNote"); n.hidden = !n.hidden; e.target.setAttribute("aria-pressed", !n.hidden); };

/* ---------- keyboard: ignored while typing or when a dialog is open ---------- */
addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") || e.target.closest("input,select,textarea,summary,[contenteditable]")) return;
  const v = view(), k = e.key.length === 1 ? e.key.toLowerCase() : e.key, d = { ArrowRight: 1, ArrowLeft: -1 }[k]; let used = true;
  if (k === "Escape") { if (panel.classList.contains("full")) expand(false); else if (tour) $("#pExit").click(); else if (open) closeZone(); else if (v === "city" && cs.mode === "room") eng()?.leave(); else if (v === "city" && cs.mode === "road") eng()?.whole("iso"); else if (v !== "home") setView("home"); }
  else if (d && tour) show(tour.k + d); else if (d && v === "city" && cs.mode === "room") { const z = ZONES[(ZONES.findIndex(x => x[0] === open?.z) + d + (open ? ZONES.length : d < 0 ? ZONES.length + 1 : ZONES.length)) % ZONES.length][0]; openZone(cs.at, z, false); }
  else if (d && v === "city") UI.step(d); else if (k === " " && !e.target.closest("button,a") && (open?.z === "demo" || tour || v === "demos")) v === "demos" ? running?.toggle() : playDemo();
  else if (k === "f") full(); else if (k === "m") showMap(); else if (k === "/") showSearch(); else if (k === "h") { if (tour) { const i = TOURS[tour.a].findIndex(s => s[0] === "hq"); i >= 0 ? show(i) : eng()?.show(idx("hq"), 0); } else goTower(idx("hq")); } else if (k === "r") eng()?.reset(); else used = false;
  if (used) e.preventDefault();
});

/* ---------- map and search ---------- */
function showMap() {
  const m = eng()?.map; $("#mapS").style.display = m ? "" : "none";
  if (m) { const P = a => a.map(p => p.map(x => x.toFixed(1)).join()).join(" "), on = j => cs.mode !== "all" && j === cs.at, off = { quanta: [6, -11], security: [-6, 14], hardware: [4, 21], hq: [0, 20], qbitro: [-6, -19], qringet: [0, -12], getfilepilot: [6, -12] };
    $("#mapS").innerHTML = `<rect x="-132" y="-126" width="264" height="282" rx="10" fill="#dfe9dc"/>${m.roads.map(([p, w, c]) => `<polyline points="${P(c ? [...p, p[0]] : p)}" fill="none" stroke="#fff" stroke-width="${w + 1}" stroke-linejoin="round"/>`).join("")}<polygon points="${P(m.lake)}" fill="#8cc3e4"/><path d="M38 50L40 92" stroke="#fff" stroke-width="4"/>${m.plan.map(p => `<polygon points="${P(p)}" fill="#b9c4d2"/>`).join("")}` + TOWERS.map((t, j) => { const [x, z] = m.at[j], [a, b] = off[t.id] || [0, 0]; return `<g tabindex="0" role="button" aria-label="Go to ${t.name}" data-tower="${t.id}"><circle cx="${x}" cy="${z}" r="7.500" fill="${DISTRICTS[t.district].c}"${on(j) ? ' stroke="#0e1a2e" stroke-width="3"' : ""}/><text class="n" x="${x}" y="${z + 2.6}">${j + 1}</text><text x="${x + a}" y="${z + (b || 15)}">${t.name.replace("KEP Quantum", "Quantum").replace("Quantum Security Centre", "Quantum Security")}</text></g>`; }).join(""); }
  $("#mapL").innerHTML = TOWERS.map((t, i) => `<li><button data-tower="${t.id}"${cs.mode !== "all" && i === cs.at ? ' class="here"' : ""}><i style="background:${DISTRICTS[t.district].c}"></i>${i + 1}. ${t.name}</button></li>`).join("");
  $("#oRide").checked = ride; $("#oCalm").checked = calm; $("#map").showModal();
}
$("#mapS").onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.target.closest("[data-tower]")?.dispatchEvent(new MouseEvent("click", { bubbles: true })); } };
$("#oRide").onchange = e => store.set("ride", ride = e.target.checked); $("#oCalm").onchange = e => { store.set("calm", calm = e.target.checked); document.body.classList.toggle("calm", calm); }; document.body.classList.toggle("calm", calm);
const INDEX = TOWERS.flatMap(t => [{ h: t.name, s: `${t.category}. ${DISTRICTS[t.district].name}`, a: `data-tower="${t.id}"`, w: t.about.join(" ") + t.line }, ...[...t.caps, ...(t.floors || []).map(f => [f[1], f[3]])].map(x => ({ h: x[0], s: `${t.name}: ${x[1]}`, a: `data-tower="${t.id}" data-z="caps"`, w: "" })), ...t.apps.map(x => ({ h: x[0], s: `${t.name}: ${x[1]}`, a: `data-tower="${t.id}" data-z="apps"`, w: "" }))])
  .concat(Object.entries(DEMOS).map(([k, d]) => ({ h: d.t, s: "Working demo, " + d.code, a: `data-try="${k}"`, w: (d.objective || "") + " demo" })));
function hits() { const q = $("#q").value.trim().toLowerCase().split(/\s+/).filter(Boolean), r = q.length ? INDEX.map(x => { const h = x.h.toLowerCase(), all = (h + " " + x.s + " " + x.w).toLowerCase(); return [q.every(w => all.includes(w)) ? 1 + (q.every(w => h.includes(w)) ? 2 : 0) : 0, x]; }).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 14).map(x => x[1]) : INDEX.filter(x => !x.a.includes("data-z") && x.a.includes("tower")); $("#hits").innerHTML = r.map(x => `<li><button ${x.a}><b>${x.h}</b><span>${x.s}</span></button></li>`).join("") || `<p>Nothing matches. Try a product name, or a word such as “robotics” or “printing”.</p>`; }
function showSearch() { $("#q").value = ""; hits(); $("#search").showModal(); $("#q").focus(); }
$("#q").oninput = hits; $("#q").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("#hits button")?.click(); } }; $("#hits").addEventListener("click", () => $("#search").open && $("#search").close());
$("#openMap").onclick = showMap; $("#openSearch").onclick = showSearch;
$$("dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d) d.close(); }));

/* ---------- product websites inside the portfolio ---------- */
const LIVE = CONFIG.liveHosts.test(location.hostname);
function openSite(url, live = LIVE) {
  const t = TOWERS.find(x => x.url === url) || byId("hq"), v = $("#siteView"), shot = t.id === "hq" ? "keplabs-page.jpg" : t.page;
  $("#siteName").textContent = t.id === "hq" ? "KEP Labs" : t.name; $("#siteUrl").textContent = url; $("#siteTab").href = "https://" + url;
  v.innerHTML = live ? `<iframe src="https://${url}" title="${t.name} website" allow="fullscreen; clipboard-write"></iframe>` : shot ? `<img src="${shot}" alt="Preview of the ${t.name} website">` : `<div class="plain"><h2>${t.name}</h2><p>${t.about[0]}</p><p>A preview is not available here. Open the website in a new tab, or try the demo in this portfolio.</p><div class="row"><a class="btn" href="https://${url}" target="_blank" rel="noopener">Open in a new tab</a>${t.demos.length ? `<button class="btn ghost" data-close data-go="${t.demos[0]}">Try the demo</button>` : ""}</div></div>`;
  v.querySelector("[data-go]")?.addEventListener("click", e => { setView("demos"); demoRun(e.target.dataset.go); });
  const m = $("#siteMode"); m.hidden = !LIVE; m.textContent = live ? "Not loading? Show preview" : "Show live site"; m.onclick = () => openSite(url, !live);
  if (!$("#site").open) $("#site").showModal(); v.scrollTop = 0; track("site_open", { url, live });
}
$("#site").addEventListener("close", () => $("#siteView").innerHTML = "");

/* ---------- technical demo mode ---------- */
let demoNow = "led";
function demoCentre() {
  const seen = new Set(), g = TOWERS.filter(t => t.demos.length && t.id !== "campus").map(t => [t.name, t.demos.filter(d => !seen.has(d) && seen.add(d))]);
  $("#demos").innerHTML = `<div class="wrap head"><h1>Technical demonstrations</h1><p>Working models that calculate on your device. They are small versions built for this portfolio; the full tools are on each product’s site. Proposed centres are marked in their own pages.</p></div><div class="wrap centre"><nav class="dl" aria-label="Demonstrations">${g.map(([n, d]) => `<h3>${n}</h3>${d.map(k => `<button data-demo="${k}">${DEMOS[k].t}</button>`).join("")}`).join("")}</nav><div class="run"><h2 id="dT"></h2><div id="dHost"></div></div></div>`;
  demoRun(demoNow);
}
function demoRun(id) { demoNow = id; const t = TOWERS.find(p => p.demos.includes(id)); $$("#demos [data-demo]").forEach(b => { const on = b.dataset.demo === id; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); $("#dT").textContent = DEMOS[id].t; runDemo(id, $("#dHost")); $("#dHost").insertAdjacentHTML("beforeend", `<div class="row" style="margin-top:22px"><button class="btn" data-tower="${t.id}" data-z="desk">${t.desk.cta}</button>${siteBtn(t, 1)}</div>`); }

/* ---------- business enquiry ---------- */
const field = (p, k, l, o = {}) => `<div class="${o.h ? "h" : ""}"><label for="${p}-${k}">${l}${o.opt ? " (optional)" : ""}</label>${o.area ? `<textarea id="${p}-${k}" name="${k}" rows="4"${o.opt ? "" : " required"}></textarea>` : o.pick ? `<select id="${p}-${k}" name="${k}">${o.pick.map(x => `<option>${x}</option>`).join("")}</select>` : `<input id="${p}-${k}" name="${k}" type="${o.type || "text"}" autocomplete="${o.ac || "off"}"${o.opt ? "" : " required"}>`}</div>`;
function form(p, type = ENQUIRIES[5], product = "") {
  return `<form data-form="${p}" data-type="${type}" data-product="${product}" novalidate>${field(p, "name", "Full name", { h: 1, ac: "name" })}${field(p, "org", "Company or institution", { h: 1, ac: "organization" })}${field(p, "email", "Work email", { h: 1, type: "email", ac: "email" })}${field(p, "phone", "Contact number", { h: 1, type: "tel", ac: "tel", opt: 1 })}${field(p, "type", "Enquiry type", { h: 1, pick: ENQUIRIES })}${field(p, "product", "Interested product", { h: 1, pick: ["Not sure yet", ...TOWERS.filter(t => !["hq", "vision"].includes(t.id)).map(t => t.name)] })}
  <fieldset data-inst><legend>About your institution</legend>${field(p, "role", "Your designation", { opt: 1 })}${field(p, "dept", "Department", { opt: 1 })}${field(p, "students", "Number of students", { opt: 1, type: "number" })}${field(p, "prog", "Programme of interest", { pick: ["Not decided", "Virtual laboratory", "Workshop", "Faculty development", "Centre of Excellence", "Research collaboration"] })}${field(p, "when", "Expected timeline", { pick: ["Not decided", "Within a month", "This term", "Next academic year"] })}</fieldset>
  ${field(p, "msg", "What do you need?", { area: 1 })}<div class="trap" aria-hidden="true"><label for="${p}-website">Leave this empty</label><input id="${p}-website" name="website" tabindex="-1" autocomplete="off"></div>
  <label class="agree"><input type="checkbox" id="${p}-ok" name="ok" required><span>KEP Labs may use these details to reply to my enquiry. <a href="${CONFIG.privacyUrl}" target="_blank" rel="noopener">Privacy policy</a></span></label><p class="err" role="alert"></p><button class="btn" type="submit">${CONFIG.leadEndpoint ? "Send enquiry" : "Prepare enquiry"}</button></form>`;
}
function fill(p) { const f = $(`[data-form="${p}"]`); if (!f) return; for (const el of f.elements) if (el.name && el.name !== "ok" && draft[el.name]) el.value = draft[el.name]; f.elements.type.value = f.dataset.type; if (f.dataset.product) f.elements.product.value = f.dataset.product; inst(f); }
const inst = f => f.querySelector("[data-inst]").hidden = f.elements.type.value !== "Institutional Partnership";
document.addEventListener("input", e => { const f = e.target.closest("[data-form]"); if (!f || !e.target.name) return; if (!["website", "ok"].includes(e.target.name)) draft[e.target.name] = e.target.value; e.target.removeAttribute("aria-invalid"); if (e.target.name === "type") inst(f); });
document.addEventListener("submit", async e => {
  const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault(); const el = f.elements, err = f.querySelector(".err"); err.textContent = "";
  const bad = [...el].filter(x => x.name && x.willValidate && !x.checkValidity()); [...el].forEach(x => x.removeAttribute?.("aria-invalid")); bad.forEach(x => x.setAttribute("aria-invalid", "true"));
  if (bad.length) { const b = bad[0]; err.textContent = b.name === "ok" ? "Please agree to be contacted so that we can reply." : b.name === "email" && b.value ? "That email address does not look complete." : "Please fill in the marked fields."; b.focus(); return; }
  if (el.website.value) return; const v = k => el[k].value.trim(), isInst = v("type") === "Institutional Partnership";
  const lead = { category: isInst ? "Institutional lead" : v("type"), name: v("name"), organisation: v("org"), email: v("email"), phone: v("phone"), enquiryType: v("type"), product: v("product"), requirements: v("msg"), ...(isInst ? { designation: v("role"), department: v("dept"), students: v("students"), programme: v("prog"), timeline: v("when") } : {}), source: "KEP Labs Experience City", audience: draft.audience || "", consent: true, createdAt: new Date().toISOString() };
  const box = document.createElement("div"); box.className = "done-box"; track("lead_ready", { type: lead.enquiryType, product: lead.product });
  if (CONFIG.leadEndpoint) { const b = f.querySelector("[type=submit]"); b.disabled = true; b.textContent = "Sending"; try { const r = await fetch(CONFIG.leadEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lead) }); if (!r.ok) throw 0; box.innerHTML = `<h3>Enquiry received</h3><p>Thank you. The KEP Labs team will reply to ${esc(lead.email)}.</p>`; draft = {}; f.replaceWith(box); } catch { b.disabled = false; b.textContent = "Send enquiry"; err.textContent = `The enquiry could not be sent. Try again, or write to ${CONFIG.businessEmail}.`; } return; }
  const text = [["Category", lead.category], ["Name", lead.name], ["Organisation", lead.organisation], ["Email", lead.email], ["Phone", lead.phone], ["Product", lead.product], ["Designation", lead.designation], ["Department", lead.department], ["Students", lead.students], ["Programme", lead.programme], ["Timeline", lead.timeline], ["Requirement", lead.requirements]].filter(x => x[1] && !/^Not (sure|decided)/.test(x[1])).map(x => x.join(": ")).join("\n"), id = f.dataset.form + "-out";
  box.innerHTML = `<h3 tabindex="-1">Your enquiry is ready, but not sent yet</h3><p>Send it to ${CONFIG.businessEmail} from your own email.</p><pre id="${id}">${esc(text)}</pre><div class="row"><a class="btn" href="mailto:${CONFIG.businessEmail}?subject=${encodeURIComponent(`${lead.enquiryType}: ${lead.organisation}`)}&body=${encodeURIComponent(text)}">Open in email</a><button class="btn ghost" data-copy="${id}">Copy text</button><button class="btn ghost" data-edit>Edit</button></div>`;
  f.hidden = true; f.after(box); box.querySelector("h3").focus(); box.querySelector("[data-edit]").onclick = () => { box.remove(); f.hidden = false; };
});

/* ---------- the pages of the main menu ---------- */
const talk = (type, h = "Let’s Build the Future Together.") => `<div class="wrap talk"><h2>${h}</h2><div class="cols"><div><p>We welcome collaboration with academic institutions, researchers, government organisations, technology companies, industrial enterprises and strategic partners.</p>${contacts()}</div><div>${form("c", type)}</div></div></div>`;
function classic() {
  $("#classic").innerHTML = `<div class="wrap hero"><h1>About KEP Labs</h1><p>${COMPANY.about[0]}</p></div>
  <div class="wrap"><div class="cols"><div class="lead2">${COMPANY.about.slice(1).map(a => `<p>${a}</p>`).join("")}<h3>Our vision</h3><p>${COMPANY.vision}</p></div><div><h2>Our mission</h2><br>${ticks(COMPANY.mission)}</div></div><br><h3>Our engineering philosophy</h3>${chain(COMPANY.philosophy)}</div>
  <div class="wrap tw"><div class="cols"><div>${founder()}</div><div><h2>Team</h2><br>${people()}</div></div></div>
  <div class="wrap tw"><h2>Our journey</h2>${years()}</div>${talk("General Enquiry")}`;
  fill("c"); $("#classic").scrollTop = 0; roads($("#classic"));
}
function page(v) {
  const el = $("#page"), cards = ids => `<div class="eco">${ids.map(byId).map(tile).join("")}</div>`;
  if (v === "vision2030") el.innerHTML = `<div class="wrap hero"><h1>${VISION.title}</h1><p>${VISION.text}</p></div><div class="wrap"><ol class="steps30">${VISION.years.map(y => `<li><b class="stone"><i>KEP</i>${y[0]}</b><div><h2>${y[1]}</h2><p>${y[2]}</p>${tagsOf(y[3])}</div></li>`).join("")}</ol><p class="big">${VISION.close}</p><div class="row" style="margin-top:22px"><button class="btn" data-tower="vision">Visit the exhibition centre</button><button class="btn ghost" data-tower="vision" data-z="desk">Discuss a Partnership</button></div></div>`;
  else if (v === "ecosystem") el.innerHTML = `<div class="wrap hero"><h1>Our Technology Ecosystem</h1><p>${CONFIG.explore}</p></div>${Object.entries(DISTRICTS).filter(([, d]) => d.no).map(([k, d]) => `<div class="wrap tw dist" style="--c:${d.c}"><p class="cat">${d.no}</p><h2>${d.name}</h2>${d.intro ? `<p class="h">${d.head}</p><p style="max-width:70ch">${d.intro}</p>` : ""}${TOWERS.filter(t => t.district === k).map(t => `<div class="cols"><div><h3>${t.name}</h3><p class="h">${t.heading}</p><p>${t.about.join(" ")}</p><p style="margin-top:10px"><b>Status:</b> ${t.status[0]}</p><div class="row"><button class="btn" data-tower="${t.id}">Enter the building</button><button class="btn ghost" data-tower="${t.id}" data-z="desk">${t.desk.cta}</button></div></div><div>${ticks(t.caps.map(c => c[0]))}</div></div>`).join("")}</div>`).join("")}`;
  else if (v === "industries") el.innerHTML = `<div class="wrap hero"><h1>Industries and Applications</h1><p>Our technology ecosystem is designed to address engineering and scientific opportunities across these fields.</p></div><div class="wrap"><div class="ind">${INDUSTRIES.map((x, i) => `<section><h2>${x}</h2><div class="row">${SERVES[i].map(byId).map(t => `<button class="btn ghost sm" data-tower="${t.id}">${t.name}</button>`).join("")}</div></section>`).join("")}</div><p class="big" style="margin-top:34px">We welcome opportunities to jointly evaluate technologies, develop proof-of-concept systems and address complex engineering challenges.</p><div class="row" style="margin-top:20px"><button class="btn" data-view-to="contact">Discuss a Partnership</button></div></div>`;
  else if (v === "contact") { el.innerHTML = `<div class="wrap hero"><h1>Partner With KEP Labs</h1><p>Whether you are looking to explore our products, establish an engineering laboratory, collaborate on scientific research or develop an industrial technology solution, we invite you to connect with KEP Labs.</p></div>${talk(draft.type || "Request a Demonstration")}<div class="wrap made2"><b>KEP Labs</b><span>${CONFIG.words}</span><span>${CONFIG.corporate}</span></div>`; fill("c"); }
  else { const p = PAGES[v]; el.innerHTML = `<div class="wrap hero"><h1>${p.title}</h1><p>${p.lead}</p>${p.steps ? chain(p.steps) : ""}</div><div class="wrap"><div class="cols"><div><h2>${p.listTitle}</h2><br>${ticks(p.list)}</div><div><h2>Visit the centres</h2><br>${cards(p.towers)}<p style="margin-top:20px">${p.note}</p><div class="row" style="margin-top:18px"><button class="btn" data-ask="${p.type}">${p.cta}</button></div></div></div></div>`; }
  el.scrollTop = 0;
}
document.addEventListener("click", e => { const b = e.target.closest("[data-ask]"); if (b) { draft.type = b.dataset.ask; setView("contact"); } });

/* ---------- addresses such as #kls, #pitch or #demos ---------- */
function route() { const h = location.hash.slice(1).replace("spandraya", "spandrya").replace(/^(about|company)$/, "classic").replace(/^(ongole|research)$/, ""); if (VIEWS.includes(h)) { if (view() !== h) setView(h); } else if (idx(h) >= 0) goTower(idx(h)); }
addEventListener("hashchange", route);
{ const start = d => { if (d?.draft) draft = d.draft; }; const hot = window.claude?.hot; hot?.snapshot?.(() => ({ draft })); hot?.ready ? hot.ready(start) : start(hot?.data); }
{ const h = location.hash.slice(1).replace(/^(about|company)$/, "classic").replace(/^(ongole|research)$/, ""); if (VIEWS.includes(h) && h !== "city") setView(h); }
/* offline copy for presentations, on the hosted site only */
if (LIVE && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
