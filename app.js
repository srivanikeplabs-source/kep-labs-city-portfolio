/* Application state, zone panels, presenter mode, demo centre, enquiries, map, search and the classic view.
   The 3D engine (city.js) is optional: everything here also works without it. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("kep." + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("kep." + k, JSON.stringify(v)); } catch {} } };
if (store.get("calm", false)) calm = true;
let ride = store.get("ride", true), draft = {}, no3d = false, cs = { mode: "all", at: 0, view: "iso", night: false };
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
const years = () => `<ol class="journey">${JOURNEY.map(j => `<li><b class="stone"><i>KEP</i>${j[0]}</b><h4>${j[1]}</h4><p>${j[2]}</p></li>`).join("")}</ol>`;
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
      svg.querySelector(".gone").style.strokeDasharray = `${s} ${len}`; ol.querySelectorAll("li").forEach((l, i) => l.classList.toggle("past", ys[i] <= p.y + 12));
    };
    const lay = () => {
      const w = ol.clientWidth, h = ol.offsetHeight; if (!w) return; const e = Math.max(30, Math.min(110, w * .13)); let d = "", px = 0, py = 0; ys = [];
      [...ol.querySelectorAll("li")].forEach((l, i) => { const x = i % 2 ? w - e : e, t = l.offsetTop, b = t + l.offsetHeight; ys.push(t + 30); d += i ? `C${px} ${py + 70} ${x} ${t - 60} ${x} ${t + 10}` : `M${x} ${t}`; d += `L${x} ${b - 10}`; px = x; py = b - 10; });
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.style.height = h + "px"; svg.innerHTML = `<path class="edge" d="${d}"/><path class="tar" d="${d}"/><path class="gone" d="${d}"/><path class="dash" d="${d}"/>${ys.map((y, i) => `<circle cx="${i % 2 ? w - e : e}" cy="${y}" r="7"/>`).join("")}${AUTO}`; path = svg.querySelector(".tar"); len = path.getTotalLength(); drive();
    };
    new ResizeObserver(lay).observe(ol); (box === document.documentElement ? window : box).addEventListener("scroll", drive, { passive: true }); lay();
  });
}
const people = () => `<div class="people">${LEADERS.map(l => `<p><b>${l[0]}</b>, ${l[1]}. ${l[2]}</p>`).join("")}</div>`;
const contacts = () => `<dl class="facts"><div><dt>Business and partnerships</dt><dd><a href="mailto:${CONFIG.businessEmail}">${CONFIG.businessEmail}</a></dd></div><div><dt>Phone</dt><dd><a href="tel:${CONFIG.phoneRaw}">${CONFIG.phone}</a></dd></div><div><dt>Careers and internships</dt><dd><a href="mailto:${CONFIG.careersEmail}">${CONFIG.careersEmail}</a></dd></div><div><dt>Offices</dt><dd>Hyderabad<br>Narsapur, Ongole (our first office)</dd></div></dl>`;
const ecosystem = () => `<div class="eco">${TOWERS.filter(t => t.id !== "hq").map(t => `<button style="--c:${DISTRICTS[t.district].c}" data-tower="${t.id}"><b>${t.name}</b><span>${t.category}</span></button>`).join("")}</div>`;
const ZONE = {
  overview: t => `<p class="big">${t.heading}</p>${t.about.map(a => `<p>${a}</p>`).join("")}<div class="row" style="margin-top:16px">${siteBtn(t)}</div>
    <dl class="facts">${[["The problem", t.problem], ["Our solution", t.solution], ["Built for", t.audience]].filter(x => x[1]).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>
    ${t.flow ? `<h3>From idea to prototype</h3><ol class="flow">${t.flow.map(f => `<li><b>${f[0]}</b><span>${f[1]}</span></li>`).join("")}</ol>` : ""}
    ${t.founder ? `${founder()}<h3>Leadership and engineering team</h3>${people()}<h3>Our journey</h3>${years()}` : ""}${t.timeline ? `<h3>The journey so far</h3>${years()}` : ""}${t.contact || t.timeline ? contacts() : ""}`,
  demo: t => t.ecosystem ? `<p class="obj">Choose a product centre to go straight there.</p>${ecosystem()}` : `<div class="tabs" role="group" aria-label="Demonstrations">${t.demos.map(d => `<button data-demo="${d}">${DEMOS[d].t}</button>`).join("")}</div><div id="demoHost"></div>`,
  tech: t => `<div class="num">${caps(t.tech)}</div>${t.honest ? `<h3>What kind of result you are seeing</h3>${caps(t.honest)}` : ""}`,
  apps: t => `<div class="num">${t.apps.map(([a, b], i) => `<details${i ? "" : " open"}><summary>${a}</summary><p>${b}</p></details>`).join("")}</div>`,
  cases: t => `${t.cases ? caps(t.cases) : ""}<p class="big"${t.cases ? ' style="margin-top:20px"' : ""}>${t.proposed ? "Results are published here once a project has experimental evidence." : "Case studies appear here once the customer has approved them."}</p><p>Ask us for references that match your sector.</p><div class="row" style="margin-top:16px"><button class="btn" data-zone="desk">Request references</button></div>`,
  desk: t => `${t.desk.points.length ? `<ul class="ticks">${t.desk.points.map(p => `<li>${p}</li>`).join("")}</ul>` : contacts()}${t.desk.register ? `<div class="row" style="margin-top:14px"><a class="btn ghost" href="https://${t.desk.register}" target="_blank" rel="noopener">Register on the QRinGet site</a></div>` : ""}${form("z", t.desk.type, t.product ? t.name : "")}`
};
const zoneTitle = (t, z) => z === "demo" ? t.demoTitle || "Live demonstration" : z === "tech" ? t.techTitle || "Technology" : z === "cases" ? t.casesTitle || "Customer success" : z === "desk" ? t.desk.cta : z === "apps" ? "Applications" : t.category;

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
function pickDemo(id) { $$("#zoneB .tabs button").forEach(b => { const on = b.dataset.demo === id; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); runDemo(id, $("#demoHost")); }
function expand(on = !panel.classList.contains("full")) { panel.classList.toggle("full", on); $("#zoneFull").textContent = on ? "Shrink" : "Expand"; $("#zoneFull").setAttribute("aria-pressed", on); }
$("#zoneX").onclick = () => closeZone(); $("#zoneFull").onclick = () => expand();

/* ---------- views ---------- */
function setView(v, keep) {
  endTour(); if (!keep) closeZone(); stopDemo(); $("#picker").hidden = v !== "pitch";
  if (no3d && v === "city") v = "classic";
  document.body.dataset.view = v; $$("[data-view-to]").forEach(b => b.classList.toggle("on", b.dataset.viewTo === v)); $("#modeSel").value = v;
  if (v === "home") eng()?.whole("iso"); if (v === "city" && !keep) { eng()?.reset(); eng()?.whole("iso"); }
  if (v === "demos") demoCentre(); if (v === "classic") classic();
  hash(v === "home" ? "" : v === "classic" ? "about" : v); track("mode", { mode: v });
}
const hash = h => { try { history.replaceState(null, "", h ? "#" + h : location.pathname + location.search); } catch {} };
document.addEventListener("click", e => {
  const b = e.target.closest("[data-view-to],[data-site],[data-tower],[data-zone],[data-demo],[data-close],[data-copy],[data-cv],[data-zoom],[data-try]"); if (!b) return; const d = b.dataset;
  if (d.viewTo) setView(d.viewTo); else if (d.site) openSite(d.site); else if (d.tower) { $$("dialog[open]").forEach(x => x.close()); goTower(idx(d.tower), d.z); }
  else if (d.zone) UI.zone(d.zone); else if (d.try) { setView("demos"); demoRun(d.try); } else if (d.demo) view() === "demos" ? demoRun(d.demo) : pickDemo(d.demo);
  else if ("close" in d) b.closest("dialog").close(); else if (d.cv) eng()?.setView(d.cv); else if (d.zoom) eng()?.zoomBy(+d.zoom);
  else if (d.copy) { const was = b.textContent; navigator.clipboard.writeText($("#" + d.copy).textContent).then(() => b.textContent = "Copied", () => b.textContent = "Select the text and copy it"); setTimeout(() => b.textContent = was, 2000); }
});
$("#modeSel").onchange = e => setView(e.target.value);

/* go straight inside a tower, from anywhere, without driving */
function goTower(i, z) {
  if (view() !== "city") setView("city", true); if (no3d || !eng()) return openZone(i, z || "overview");
  if (!z && innerWidth < 760) z = "overview"; closeZone(); eng().enter(i); hash(TOWERS[i].id); if (z) openZone(i, z);
}
function goStop(i) { closeZone(); if (!eng() || eng().busy) return; if (cs.mode === "room" || !ride) eng().jump(i); else eng().drive(i); }

/* ---------- the 3D engine reports here ---------- */
const ol = $("#route ol"); ol.innerHTML = TOWERS.map(t => `<li><button>${t.nav}</button></li>`).join("");
const navs = $$("#route button"); navs.forEach((b, i) => b.onclick = () => goStop(i));
function bar() {
  const el = $("#bar"), inRoom = cs.mode === "room"; el.hidden = !inRoom; $("#route").hidden = inRoom; if (!inRoom) return; const t = TOWERS[cs.at];
  el.innerHTML = `<div><button class="back" data-b="back">Back to City</button>${ZONES.map(([z, n], i) => `<button data-zone="${z}"${open?.z === z ? ' class="on" aria-current="true"' : ""}><i>${i + 1}</i>${z === "desk" ? t.product ? "Book Demo" : "Business Desk" : n}</button>`).join("")}${t.url ? `<button data-site="${t.url}">Website</button>` : ""}<button data-b="map">City Map</button></div>`;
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
    if (s.mode !== "road") document.body.classList.remove("moving"), $("#skip").hidden = $("#say").hidden = true; $$("[data-cv]").forEach(b => b.classList.toggle("on", b.dataset.cv === s.view)); $("#night").textContent = s.night ? "Day" : "Night"; bar();
  },
  moving(on, leg) { $("#stop").classList.toggle("moving", on); document.body.classList.toggle("moving", on); $("#skip").hidden = !on; const c = $("#say"), s = on && TRIPS[leg]?.[1] || ""; c.hidden = !s; if (c.textContent !== s) c.textContent = s; },
  covered: () => !!open || !!document.querySelector("dialog[open]") || !$("#picker").hidden,
  enter(i) { if (view() === "city") goTower(i); }, zone(z) { openZone(tour ? idx(TOURS[tour.a].steps[tour.k][0]) : open && no3d ? open.i : cs.at, z); }, closeZone() { if (!tour) closeZone(); },
  step(d) { if (cs.mode === "all") return goStop(d > 0 ? 0 : TOWERS.length - 1); const n = cs.at + d; if (n < 0 || n >= TOWERS.length) eng().whole("iso"); else goStop(n); }
};
$("#goIn").onclick = () => goTower(cs.at); $("#goNext").onclick = () => UI.step(1); $("#skip").onclick = () => eng()?.skip();
$("#resetCam").onclick = () => eng()?.reset(); $("#night").onclick = () => eng()?.setNight(!cs.night);

/* ---------- presenter mode ---------- */
$("#auds").innerHTML = Object.keys(TOURS).map(a => `<button data-aud="${a}"><b>${a}</b><span>${[...new Set(TOURS[a].steps.map(s => byId(s[0]).nav))].join(", ")}</span></button>`).join("");
$("#auds").onclick = e => { const b = e.target.closest("[data-aud]"); if (!b) return; endTour(); tour = { a: b.dataset.aud, k: 0, mins: +$("#mins").value, t0: Date.now() }; $("#picker").hidden = true; $("#pitch").hidden = false; tour.timer = setInterval(clock, 1000); draft.audience = tour.a; show(0); track("tour_start", { audience: tour.a }); };
function show(k) {
  const T = TOURS[tour.a], n = T.steps.length; if (k < 0 || k >= n) return; tour.k = k; tour.ts = Date.now(); const [id, z, note] = T.steps[k], i = idx(id), t = TOWERS[i];
  eng()?.show(i, ZONES.findIndex(x => x[0] === z), z === "demo" || z === "desk"); openZone(i, z, false);
  $("#pS").textContent = `${t.name}: ${z === "demo" ? t.demoTitle || "Live demonstration" : zoneTitle(t, z)}`; $("#pNote").textContent = note; $("#pitch .bar i").style.width = (k + 1) / n * 100 + "%";
  $("#pPrev").disabled = !k; $("#pNext").disabled = k === n - 1; $("#pDemo").disabled = !t.demos.length; demoLabel(); clock();
}
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function clock() { const n = TOURS[tour.a].steps.length; $("#pT").textContent = `${TOURS[tour.a].title}, step ${tour.k + 1} of ${n}. Step time ${mmss((Date.now() - tour.ts) / 1000)}/${mmss(tour.mins * 60 / n)}, total ${mmss((Date.now() - tour.t0) / 1000)}/${tour.mins}:00`; }
const demoLabel = () => $("#pDemo").textContent = open?.z === "demo" && running ? "Play or pause" : "Play demo";
function playDemo() { if (open?.z === "demo" && running) running.toggle(); else { const t = tour ? TOWERS[idx(TOURS[tour.a].steps[tour.k][0])] : TOWERS[cs.at]; if (t.demos.length) openZone(idx(t.id), "demo", false); } demoLabel(); }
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
  else if (d && tour) show(tour.k + d); else if (d && v === "city" && cs.mode === "room") { const z = ZONES[(ZONES.findIndex(x => x[0] === open?.z) + d + (open ? 6 : d < 0 ? 7 : 6)) % 6][0]; openZone(cs.at, z, false); }
  else if (d && v === "city") UI.step(d); else if (k === " " && !e.target.closest("button,a") && (open?.z === "demo" || tour || v === "demos")) v === "demos" ? running?.toggle() : playDemo();
  else if (k === "f") full(); else if (k === "m") showMap(); else if (k === "/") showSearch(); else if (k === "h") { if (tour) { const i = TOURS[tour.a].steps.findIndex(s => s[0] === "hq"); i >= 0 ? show(i) : eng()?.show(idx("hq"), 0); } else goTower(idx("hq")); } else if (k === "r") eng()?.reset(); else used = false;
  if (used) e.preventDefault();
});

/* ---------- map and search ---------- */
function showMap() {
  const m = eng()?.map; $("#mapS").style.display = m ? "" : "none";
  if (m) $("#mapS").innerHTML = `<rect x="-82" y="-84" width="164" height="152" rx="8" fill="#e6eee0"/><polyline points="${m.road.map(p => p.join()).join(" ")}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><polyline points="${m.road.map(p => p.join()).join(" ")}" fill="none" stroke="#f58e37" stroke-width="1.6"/>` + TOWERS.map((t, i) => { const [x, z] = m.at[i], here = cs.mode !== "all" && i === cs.at; return `<g tabindex="0" role="button" aria-label="Go to ${t.name}" data-tower="${t.id}"><rect x="${x - 8}" y="${z - 7}" width="16" height="12" rx="2.5" fill="${DISTRICTS[t.district].c}"/><text x="${x}" y="${["campus", "contact"].includes(t.id) ? z + 11.5 : z - 9.5}">${t.name}</text>${here ? `<circle cx="${x}" cy="${z - 1}" r="3.600" fill="#fff" stroke="#0e1a2e" stroke-width="1.600"/>` : ""}</g>`; }).join("");
  $("#mapL").innerHTML = TOWERS.map((t, i) => `<li><button data-tower="${t.id}"${cs.mode !== "all" && i === cs.at ? ' class="here"' : ""}><i style="background:${DISTRICTS[t.district].c}"></i>${t.name}</button></li>`).join("");
  $("#oRide").checked = ride; $("#oCalm").checked = calm; $("#map").showModal();
}
$("#mapS").onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.target.closest("[data-tower]")?.dispatchEvent(new MouseEvent("click", { bubbles: true })); } };
$("#oRide").onchange = e => store.set("ride", ride = e.target.checked); $("#oCalm").onchange = e => { store.set("calm", calm = e.target.checked); document.body.classList.toggle("calm", calm); }; document.body.classList.toggle("calm", calm);
const INDEX = TOWERS.flatMap(t => [{ h: t.name, s: `${t.category}. ${DISTRICTS[t.district].name}`, a: `data-tower="${t.id}"`, w: t.about.join(" ") + t.line }, ...t.tech.map(x => ({ h: x[0], s: `${t.name}: ${x[1]}`, a: `data-tower="${t.id}" data-z="tech"`, w: "" })), ...t.apps.map(x => ({ h: x[0], s: `${t.name}: ${x[1]}`, a: `data-tower="${t.id}" data-z="apps"`, w: "" }))])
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
  const seen = new Set(), g = PRODUCTS.map(t => [t.name, t.demos.filter(d => !seen.has(d) && seen.add(d))]);
  $("#demos").innerHTML = `<div class="wrap head"><h1>Technical demonstrations</h1><p>Working models that calculate on your device. They are small versions built for this portfolio; the full tools are on each product’s site.</p></div><div class="wrap centre"><nav class="dl" aria-label="Demonstrations">${g.map(([n, d]) => `<h3>${n}</h3>${d.map(k => `<button data-demo="${k}">${DEMOS[k].t}</button>`).join("")}`).join("")}</nav><div class="run"><h2 id="dT"></h2><div id="dHost"></div></div></div>`;
  demoRun(demoNow);
}
function demoRun(id) { demoNow = id; const t = PRODUCTS.find(p => p.demos.includes(id)); $$("#demos [data-demo]").forEach(b => { const on = b.dataset.demo === id; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); $("#dT").textContent = DEMOS[id].t; runDemo(id, $("#dHost")); $("#dHost").insertAdjacentHTML("beforeend", `<div class="row" style="margin-top:22px"><button class="btn" data-tower="${t.id}" data-z="desk">${t.desk.cta}</button>${siteBtn(t, 1)}</div>`); }

/* ---------- business enquiry ---------- */
const field = (p, k, l, o = {}) => `<div class="${o.h ? "h" : ""}"><label for="${p}-${k}">${l}${o.opt ? " (optional)" : ""}</label>${o.area ? `<textarea id="${p}-${k}" name="${k}" rows="4"${o.opt ? "" : " required"}></textarea>` : o.pick ? `<select id="${p}-${k}" name="${k}">${o.pick.map(x => `<option>${x}</option>`).join("")}</select>` : `<input id="${p}-${k}" name="${k}" type="${o.type || "text"}" autocomplete="${o.ac || "off"}"${o.opt ? "" : " required"}>`}</div>`;
function form(p, type = ENQUIRIES[5], product = "") {
  return `<form data-form="${p}" data-type="${type}" data-product="${product}" novalidate>${field(p, "name", "Full name", { h: 1, ac: "name" })}${field(p, "org", "Company or institution", { h: 1, ac: "organization" })}${field(p, "email", "Work email", { h: 1, type: "email", ac: "email" })}${field(p, "phone", "Contact number", { h: 1, type: "tel", ac: "tel", opt: 1 })}${field(p, "type", "Enquiry type", { h: 1, pick: ENQUIRIES })}${field(p, "product", "Interested product", { h: 1, pick: ["Not sure yet", ...PRODUCTS.map(t => t.name)] })}
  <fieldset data-inst><legend>About your institution</legend>${field(p, "role", "Your designation", { opt: 1 })}${field(p, "dept", "Department", { opt: 1 })}${field(p, "students", "Number of students", { opt: 1, type: "number" })}${field(p, "prog", "Programme of interest", { pick: ["Not decided", "Virtual laboratory", "Workshop", "Faculty development", "Centre of Excellence", "Internships"] })}${field(p, "when", "Expected timeline", { pick: ["Not decided", "Within a month", "This term", "Next academic year"] })}</fieldset>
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

/* ---------- about us ---------- */
function classic() {
  const hq = byId("hq"), last = byId("contact");
  $("#classic").innerHTML = `<div class="wrap hero"><h1>${hq.heading}</h1><p class="tagline">${CONFIG.tagline} ${CONFIG.corporate}</p>${hq.about.map(a => `<p>${a}</p>`).join("")}</div>
  <div class="wrap"><div class="cols"><div>${founder()}</div><div><h2>Team</h2><br>${people()}</div></div></div>
  <div class="wrap tw"><h2>Our journey</h2>${years()}</div>
  ${TOWERS.filter(t => t !== hq && t !== last).map(t => `<div class="wrap tw" id="c-${t.id}"><h2>${t.name}</h2><p class="cat">${t.category}</p><div class="cols"><div><p class="h">${t.heading}</p><p>${t.about.join(" ")}</p><div class="row">${siteBtn(t)}${t.demos.length ? `<button class="btn ghost" data-try="${t.demos[0]}">Try a demo</button>` : ""}</div>${t.img ? `<br><img class="shot" src="${t.img}" alt="The ${t.name} website" loading="lazy">` : ""}</div><div><h3>${t.techTitle || "Technology"}</h3>${caps(t.tech)}</div><div><h3>Applications</h3><dl class="facts" style="margin:0">${t.apps.map(a => `<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join("")}</dl></div></div></div>`).join("")}
  <div class="wrap talk"><h2>${last.heading}</h2><div class="cols"><div>${contacts()}</div><div style="grid-column:span 1">${form("c")}</div></div></div>`;
  fill("c"); $("#classic").scrollTop = 0; roads($("#classic"));
}

/* ---------- addresses such as #kls, #pitch or #demos ---------- */
function route() { const h = location.hash.slice(1).replace("spandraya", "spandrya").replace("about", "classic"); if (["pitch", "city", "demos", "classic"].includes(h)) { if (view() !== h) setView(h); } else if (idx(h) >= 0) goTower(idx(h)); }
addEventListener("hashchange", route);
{ const start = d => { if (d?.draft) draft = d.draft; }; const hot = window.claude?.hot; hot?.snapshot?.(() => ({ draft })); hot?.ready ? hot.ready(start) : start(hot?.data); }
{ const h = location.hash.slice(1).replace("about", "classic"); if (["pitch", "demos", "classic"].includes(h)) setView(h); }
/* offline copy for presentations, on the hosted site only */
if (LIVE && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
