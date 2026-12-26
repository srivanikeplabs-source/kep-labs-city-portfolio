/* Cards, classic view and small demos. Works without the 3D city. */
const $ = s => document.querySelector(s);
const PRODUCTS = PLACES.filter(p => p.product);
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const TOOLS = ["Merge PDF", "Split PDF", "Compress", "Convert", "Resize", "Crop", "Video to MP3", "MP4 to GIF", "Excel to PDF", "Resume builder", "Image upscaler", "Summarizer", "OCR"];

function preview(p) {
  const inner = p.img ? `<img src="${p.img}" alt="The ${p.name} website">`
    : p.demo === "tools" ? `<ul class="tools">${TOOLS.map(t => `<li>${t}</li>`).join("")}</ul>`
    : `<canvas class="pend" role="img" aria-label="A row of pendulums swinging in and out of step"></canvas>`;
  const note = p.demo === "tools" ? "A few of the 50+ tools" : p.demo ? "A pendulum wave, drawn for this page" : "";
  return `<div class="browser"><div><i></i><i></i><i></i>${p.url}</div>${inner}</div>${note ? `<small>${note}</small>` : ""}`;
}
const details = p => `<p>${p.about}</p>${dl([...p.items.map(i => [i.t, i.b]), ["Built for", p.forWho]])}`;

/* Pendulum wave: each bob completes one more swing per minute than its neighbour */
function pendulums() {
  let seen = 0;
  for (const c of document.querySelectorAll("canvas.pend")) {
    if (!c.clientWidth) continue;
    seen = 1;
    const W = c.width = c.clientWidth * 2, H = c.height = W / 1.6, g = c.getContext("2d"), t = calm ? 7 : performance.now() / 1000, n = 15;
    g.fillStyle = "#0c2430"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#dfeeee"; g.fillRect(W * .12, H * .1, W * .76, H * .018);
    for (let i = 0; i < n; i++) {
      const f = (22 + i) / 60, L = H * (.72 - i * .026), a = .42 * Math.cos(6.2832 * f * t), x0 = W * (.2 + .6 * i / (n - 1)), y0 = H * .118;
      const x = x0 + L * Math.sin(a) * .42, y = y0 + L * Math.cos(a);
      g.strokeStyle = "#7fa9ab"; g.lineWidth = W / 700; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke();
      g.fillStyle = `hsl(${174 - i * 10} 65% 56%)`; g.beginPath(); g.arc(x, y, W * .02, 0, 7); g.fill();
    }
  }
  if (seen && !calm) requestAnimationFrame(pendulums); else pendulums.on = 0;
}
const runPend = () => { if (!pendulums.on) { pendulums.on = 1; requestAnimationFrame(pendulums); } };

/* Project card */
const project = $("#project");
let shown = null;
function openProject(p) {
  shown = p;
  $(".shot").innerHTML = preview(p);
  const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  $(".info").innerHTML = `<div class="pn"><button data-step="-1" aria-label="Previous project">${arrow("M20 12H4m7-7-7 7 7 7")}</button><button data-step="1" aria-label="Next project">${arrow("M4 12h16m-7-7 7 7-7 7")}</button></div><h2 id="projT" tabindex="-1">${p.name}</h2><p class="sub">${p.line}</p><div class="body">${details(p)}</div>${link(p.url, "Open the website")}`;
  if (!project.open) { project.showModal(); $("#projT").focus(); }
  $(".info").scrollTop = project.scrollTop = 0;
  runPend();
}
$(".info").addEventListener("click", e => {
  const b = e.target.closest("[data-step]"); if (!b) return;
  const i = PRODUCTS.indexOf(shown), n = PRODUCTS.length, p = PRODUCTS[(i + +b.dataset.step + n) % n];
  openProject(p);
  $(`[data-step="${b.dataset.step}"]`).focus();
  window.city?.swapRoom(PLACES.indexOf(p));
});
$("#projX").onclick = () => project.close();
project.addEventListener("click", e => { if (e.target === project) project.close(); });

/* The website, opened inside the portfolio. On the addresses below the real site loads
   live in a frame; anywhere else a scrollable capture of the site is shown.
   To always use the captures, set SHOW_LIVE_SITES to false. */
const SHOW_LIVE_SITES = true;
const LIVE = SHOW_LIVE_SITES && /(^|\.)(keplabs\.in|keshavaeliteprojects\.(co\.)?in|keshavaeliteprojects\.github\.io)$/.test(location.hostname);
const site = $("#site");
function openSite(url) {
  const p = PRODUCTS.find(x => x.url === url) || { name: "KEP Labs", page: "keplabs-page.jpg" };
  $("#siteName").textContent = p.name; $("#siteUrl").textContent = url; $("#siteTab").href = "https://" + url;
  const v = $("#siteView");
  if (LIVE) v.innerHTML = `<iframe src="https://${url}" title="${p.name} website" allow="fullscreen; clipboard-write"></iframe>`;
  else if (p.page) v.innerHTML = `<img src="${p.page}" alt="The ${p.name} website, captured as one long page">`;
  else v.innerHTML = `<div class="plain"><h2>${p.name}</h2><p class="sub">${p.line}</p>${preview(p)}<div class="body">${details(p)}</div></div>`;
  $("#siteNote").textContent = LIVE ? "" : p.page ? "Site preview, scroll to look through" : "Preview";
  if (!site.open) site.showModal();
  v.scrollTop = 0; v.focus(); runPend();
}
document.addEventListener("click", e => { const b = e.target.closest("[data-site]"); if (b) openSite(b.dataset.site); });
$("#siteBack").onclick = () => site.close();
site.addEventListener("close", () => $("#siteView").innerHTML = "");

/* Copy buttons */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-copy]"); if (!b) return;
  const was = b.textContent;
  navigator.clipboard.writeText(b.dataset.copy).then(() => b.textContent = "Copied", () => b.textContent = b.dataset.copy);
  setTimeout(() => b.textContent = was, 1800);
});

/* Classic view */
{
  const [hq] = PLACES, campus = PLACES.find(p => p.id === "campus"), contact = PLACES.find(p => p.id === "contact");
  const col = i => `<div class="body"><h3 style="color:inherit">${i.t}</h3>${i.b}</div>`;
  $("#classic").innerHTML = `<header class="ctop"><nav><img src="logo.png" alt="Keshava Elite Projects, Robotics and Technology"><button class="btn" id="toCity">Back to the city</button></nav><h1>Keshava Elite Projects</h1><p>Powering Industry 5.0 from India</p></header>
  <section><div class="three">${col(hq.items[0])}${col(hq.items[2])}</div></section>
  <section class="vision"><p>${hq.items[1].b.replace(/<[^>]+>/g, "")}</p></section>
  <section><h2>Our journey so far</h2><ol class="years row body">${JOURNEY.map(j => `<li><b>${j[0]}</b><h4>${j[1]}</h4><p>${j[2]}</p></li>`).join("")}</ol></section>
  ${PRODUCTS.map(p => `<section class="prod"><div><h2>${p.name}</h2><p class="sub">${p.line}</p><div class="body">${details(p)}</div>${link(p.url)}</div><div>${preview(p)}</div></section>`).join("")}
  <section class="navyb"><h2>Learn and grow with KEP</h2><div class="three">${campus.items.map(col).join("")}</div></section>
  <section><h2>Let’s connect</h2><div class="three">${contact.items.map(col).join("")}</div></section>`;
}
function classic(on) {
  document.body.classList.toggle("classic", on);
  scrollTo(0, 0);
  if (on) runPend();
  try { history.replaceState(null, "", on ? "#classic" : "#city"); } catch {}
}
$("#toClassic").onclick = () => classic(true);
$("#toCity").onclick = () => classic(false);
if (location.hash === "#classic") classic(true);
