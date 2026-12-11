import { analyze, SAMPLE, PROMPTS, ringLayout, buildStory, parseMomentLines, readiness, communityContext } from "/insights.js";
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MONTHS_FULL = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const CATEGORIES = ["Work","Build","Learn","Health","Family","Money","Travel","Life"];
const $ = (s) => document.querySelector(s);
const ART = "/images/year-night.webp";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));


let draft = loadDraft();
function loadDraft() {
  try { return JSON.parse(localStorage.getItem("yearkeep-draft")) || {name:"",handle:"",headline:"",moments:[]}; }
  catch { return {name:"",handle:"",headline:"",moments:[]}; }
}
function persist() { localStorage.setItem("yearkeep-draft", JSON.stringify(draft)); }

const stats = (moments) => analyze(moments);

// GSAP 3.15.1, vendored locally (no CDN). Revised 11 Dec after IWAN opened
// the preview and asked "only a picture? no animation?" — the first pass was
// under a second of small fades, so it read as static. Motion now has to be
// SEEN: the ring is drawn around the year, dots land month by month, numbers
// count up, sections arrive as they are scrolled to, story slides travel in
// the direction pressed. Still one house language (motion-design): transform
// and opacity only, no bounce, no loops, nothing moves twice. ScrollTrigger
// was not added: IntersectionObserver does the reveal with no extra library.
// Without GSAP, or under prefers-reduced-motion, everything is simply visible.
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const gsapPresent = () => typeof window !== "undefined" && !!window.gsap;
// force = the visitor pressed "Replay animation" themselves. That button says
// exactly what it does, so an explicit press plays even under
// prefers-reduced-motion; nothing ever moves on its own under that setting.
const gsapOK = (force = false) => gsapPresent() && (force || !reducedMotion());

// IWAN opened the preview twice and saw no animation: a one-shot entrance that
// starts at script time can be over before a viewer paints, scrolls or looks.
// So entrances are staged, then played only once the element is really on
// screen and the document is visible, after a short beat, and every ring
// carries a Replay button so the motion is never a thing you had to catch.
function whenSeen(el, play, delay = 350) {
  if (!el) return;
  let done = false, io = null;
  const go = () => {
    if (done || !el.isConnected) return;
    if (document.visibilityState === "hidden") {
      document.addEventListener("visibilitychange", go, { once: true }); return;
    }
    done = true; io?.disconnect(); setTimeout(() => { if (el.isConnected) play(); }, delay);
  };
  if (!("IntersectionObserver" in window)) { go(); return; }
  io = new IntersectionObserver((e) => { if (e.some(x => x.isIntersecting)) go(); },
    { threshold: .3 });
  io.observe(el);
  // A viewer that never delivers the first intersection still gets the show,
  // but only for something measurably inside the viewport.
  setTimeout(() => { const r = el.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) go(); }, 1200);
}

// The signature entrance, about 2.4 seconds for a full year: the ring turns
// into place while its track is drawn from January, labels follow, then one
// dot lands per real moment with a readable 110ms between them, highlights
// pulse once, and the centre settles last.
function animateRing(svg, force = false) {
  if (!svg || !gsapOK(force)) return;
  const g = window.gsap, dots = [...svg.querySelectorAll(".ring-dot")];
  const track = svg.querySelector(".ring-track"), C = 2 * Math.PI * 84;
  g.killTweensOf(svg); g.killTweensOf(svg.querySelectorAll("*"));
  const tl = g.timeline({ defaults: { ease: "power3.out" },
    onComplete: () => g.set(track, { clearProps: "strokeDasharray,strokeDashoffset" }) });
  tl.fromTo(svg, { rotation: -24, transformOrigin: "50% 50%" }, { rotation: 0, duration: 1.6, ease: "power2.out" }, 0)
    .fromTo(track, { strokeDasharray: C, strokeDashoffset: C },
      { strokeDashoffset: 0, duration: 1.15, ease: "power2.inOut" }, 0)
    .fromTo(svg.querySelectorAll(".ring-tick,.ring-label"), { opacity: 0 },
      { opacity: 1, duration: .4, stagger: .035 }, .15);
  if (dots.length) tl.fromTo(dots, { scale: 0, opacity: 0 },
    { scale: 1, opacity: 1, duration: .5, stagger: .11, ease: "back.out(1.6)" }, .4);
  const hl = dots.filter(d => d.classList.contains("hl"));
  if (hl.length) tl.to(hl, { scale: 1.45, duration: .22, ease: "power2.out", stagger: .08, yoyo: true, repeat: 1 }, ">-0.05");
  tl.fromTo(svg.querySelectorAll(".ring-centre,.ring-sub"), { opacity: 0, y: 8 },
    { opacity: 1, y: 0, duration: .5, stagger: .1 }, dots.length ? "<0.1" : .5);
  return tl;
}

// Staged first frame, so waiting for the viewport never flashes the finished
// ring and then snatches it away. Only ever staged when motion will run.
function stageRing(svg) {
  if (!svg || !gsapOK()) return false;
  const g = window.gsap, C = 2 * Math.PI * 84;
  g.set(svg.querySelector(".ring-track"), { strokeDasharray: C, strokeDashoffset: C });
  g.set(svg.querySelectorAll(".ring-tick,.ring-label,.ring-centre,.ring-sub"), { opacity: 0 });
  g.set(svg.querySelectorAll(".ring-dot"), { scale: 0, opacity: 0 });
  return true;
}
function ringWhenSeen(svg) { if (stageRing(svg)) whenSeen(svg, () => animateRing(svg)); }
function countsWhenSeen(box, els) {
  const list = [...(els || [])]; if (!box || !list.length || !gsapOK()) return;
  list.forEach(el => { const dec = (String(el.dataset.count).split(".")[1] || "").length;
    el.textContent = (0).toFixed(dec); });
  whenSeen(box, () => countUp(list));
}
const replayBtn = () => gsapPresent()
  ? `<button type="button" class="btn ghost replay" data-replay>Replay animation</button>` : "";
function wireReplay(scope, svg, els) {
  const b = scope?.querySelector("[data-replay]"); if (!b) return;
  b.onclick = () => { animateRing(svg, true); countUp(els, true); };
}

// Numbers count up from zero over 1.6s. The final value is in the markup and
// in aria-label, so no-JS, reduced motion and screen readers get it at once.
function countUp(els, force = false) {
  if (!gsapOK(force)) return;
  for (const el of els || []) {
    const end = Number(el.dataset.count); if (!Number.isFinite(end)) continue;
    const dec = (String(el.dataset.count).split(".")[1] || "").length, o = { n: 0 };
    el.textContent = (0).toFixed(dec); el._ykCount?.kill();
    el._ykCount = window.gsap.to(o, { n: end, duration: 1.6, ease: "power2.out", delay: .2,
      onUpdate: () => { el.textContent = o.n.toFixed(dec); },
      onComplete: () => { el.textContent = String(end); } });
  }
}
const num = (v) => `data-count="${esc(v)}" aria-label="${esc(v)}"`;

// Scroll reveal: elements are only hidden once an observer is watching them,
// revealed once, and force-shown if anything about that goes wrong.
function revealOnScroll(els, { y = 36, stagger = .12 } = {}) {
  const list = [...(els || [])]; if (!list.length || !gsapOK()) return;
  const g = window.gsap;
  const show = (batch) => g.to(batch, { autoAlpha: 1, y: 0, duration: .75,
    ease: "power3.out", stagger, clearProps: "transform,opacity,visibility", overwrite: true });
  if (!("IntersectionObserver" in window)) { show(list); return; }
  g.set(list, { autoAlpha: 0, y });
  const io = new IntersectionObserver((entries) => {
    const hit = entries.filter(e => e.isIntersecting).map(e => e.target);
    if (!hit.length) return;
    hit.forEach(el => io.unobserve(el)); show(hit);
  }, { threshold: .15, rootMargin: "0px 0px -6% 0px" });
  list.forEach(el => io.observe(el));
  setTimeout(() => list.filter(el => el.style.visibility === "hidden" &&
    el.getBoundingClientRect().top < innerHeight).forEach(el => { io.unobserve(el); show([el]); }), 3000);
}
function animateIn(els, stagger = .1) {
  if (!els?.length || !gsapOK()) return;
  window.gsap.fromTo(els, { opacity: 0, y: 26 },
    { opacity: 1, y: 0, duration: .8, ease: "power3.out", stagger, clearProps: "transform,opacity" });
}
// Hero copy waits to be looked at too, staged only when motion will run.
function heroWhenSeen(box, els, stagger = .12) {
  const list = [...(els || [])]; if (!box || !list.length || !gsapOK()) return;
  window.gsap.set(list, { opacity: 0, y: 26 });
  whenSeen(box, () => animateIn(list, stagger), 200);
}
let previewAnimated = false;


// Signature visual: the twelve months as a ring, January at the top, one dot
// per real moment. Plain SVG, local CSS colours, text summary for screen readers.
function ringSVG(moments, cls = "", interactive = false) {
  const { months, dots } = ringLayout(moments);
  const summary = months.filter(m => m.count).map(m => `${m.name} ${m.count}`).join(", ") || "no moments yet";
  return `<svg class="ring ${cls}" viewBox="0 0 220 220" role="${interactive ? "group" : "img"}" aria-label="Ring of months: ${esc(summary)}${interactive ? ". Select a dot to read its moment." : ""}">
    <circle class="ring-halo" cx="110" cy="110" r="66"></circle>
    <circle class="ring-track" cx="110" cy="110" r="84"></circle>
    ${months.map(m => `<circle class="ring-tick" cx="${m.tick.x}" cy="${m.tick.y}" r="1.6"></circle>
      <text class="ring-label${m.count ? " on" : ""}" x="${m.x}" y="${m.y}">${m.short}</text>`).join("")}
    ${dots.map(x => `<circle class="ring-dot cat-${esc(String(x.category).toLowerCase())}${x.highlight ? " hl" : ""}" cx="${x.x}" cy="${x.y}" r="${x.r}"${interactive ? ` tabindex="0" data-month="${x.month}" data-category="${esc(x.category)}" data-title="${esc(x.title)}" data-note="${esc(x.note)}" data-metric="${esc(x.metric_value != null && x.metric_label ? `${x.metric_value} ${x.metric_label}` : "")}" data-highlight="${x.highlight ? 1 : 0}" aria-label="${esc(MONTHS_FULL[x.month-1])}, ${esc(x.title)}"` : ""}><title>${esc(MONTHS_FULL[x.month-1])} — ${esc(x.title)}</title></circle>`).join("")}
    <text class="ring-centre" x="110" y="106">2026</text>
    <text class="ring-sub" x="110" y="126">${dots.length} kept</text></svg>`;
}
// The ring is the product, so it answers back: hover, tap or keyboard focus
// on any dot reads that exact moment out underneath. No tooltip guessing.
function ringReadout(moments) {
  const m = moments.find(x => x.highlight) || moments[0];
  if (!m) return `<p class="ring-readout"><span>The ring is empty</span><strong>Add a moment and it lands here.</strong><small>January sits at the top.</small></p>`;
  return `<p class="ring-readout" aria-live="polite"><span>${esc(MONTHS_FULL[m.month-1])} / ${esc(m.category)}${m.highlight ? " / highlight" : ""}</span><strong>${esc(m.title)}</strong><small>${esc([m.note, m.metric_value != null && m.metric_label ? `${m.metric_value} ${m.metric_label}` : ""].filter(Boolean).join("  ") || "Select any dot to read its moment.")}</small></p>`;
}
function wireRing(scope) {
  const box = scope?.querySelector(".ring-readout"); if (!box) return;
  const dots = [...scope.querySelectorAll(".ring-dot[tabindex]")];
  const select = (dot) => {
    dots.forEach(d => d.classList.toggle("active", d === dot));
    box.querySelector("span").textContent =
      `${MONTHS_FULL[Number(dot.dataset.month)-1]} / ${dot.dataset.category}${dot.dataset.highlight === "1" ? " / highlight" : ""}`;
    box.querySelector("strong").textContent = dot.dataset.title;
    box.querySelector("small").textContent =
      [dot.dataset.note, dot.dataset.metric].filter(Boolean).join("  ") || "Select any dot to read its moment.";
    if (gsapOK()) window.gsap.fromTo(box, { opacity: .35, y: 6 },
      { opacity: 1, y: 0, duration: .35, ease: "power2.out", overwrite: true, clearProps: "transform,opacity" });
  };
  dots.forEach(dot => {
    dot.addEventListener("pointerenter", () => select(dot));
    dot.addEventListener("focus", () => select(dot));
    dot.addEventListener("click", () => select(dot));
    dot.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(dot); } });
  });
  const first = dots.find(d => d.dataset.highlight === "1") || dots[0];
  first?.classList.add("active");
}

// Diagram-design: a polar chart earns a legend only for kinds actually present.
function ringLegend(moments) {
  const kinds = [...new Set(moments.map(m => m.category))];
  return kinds.length ? `<ul class="ring-legend">${kinds.map(k =>
    `<li><i class="legend-${esc(String(k).toLowerCase())}"></i>${esc(k)}</li>`).join("")}</ul>` : "";
}
// The year as a place, at night. One original illustration (2048x1152, no
// text, nobody's face): a ring island of lit paths around a dark lake, with
// the dark left third left empty for type. The ring of real moments sits in
// that lake, placed by measurement rather than by eye: the lake was measured
// on the asset itself, and the same cover maths the browser uses for
// object-fit puts the ring on it at every viewport. A pixel mock at 1440x900
// (mock-layar-pertama.py) locked this geometry before the code was written.
// Close-ups are camera moves on the same drawing, never new data, and the
// words step out of the frame while you look.
const ART_ALT = "Original illustration of one year as a ring island at night: snow forest, a lit town and workshop, a train over a bridge, a sunset inlet, autumn trees and a night market, all on lit paths around a dark lake.";
const ART_W = 2048, ART_H = 1152;
const LAKE = { x0: .518, y0: .286, x1: .789, y1: .727 };   // measured on the asset
const SCENE_VIEWS = {
  whole:    { label: "Whole year", scale: 1.03, note: "One year, drawn as a ring. Your moments sit in the lake." },
  winter:   { label: "Winter",     scale: 2.0, x: .66, y: .16, note: "The snow forest, early in the year." },
  market:   { label: "Market",     scale: 2.1, x: .44, y: .48, note: "The night market, lights on." },
  workshop: { label: "Workshop",   scale: 2.0, x: .86, y: .60, note: "The lit workshop, where the building happened." },
  coast:    { label: "Coast",      scale: 1.9, x: .66, y: .85, note: "The sunset inlet and the last train." },
};
// Exactly what object-fit: cover did to the painting, including the phone's
// recentred object-position, so painted places can be found in pixels.
function coverGeom(scene) {
  const W = scene.clientWidth, H = scene.clientHeight;
  const k = Math.max(W / ART_W, H / ART_H), rw = ART_W * k, rh = ART_H * k;
  const pos = (getComputedStyle(scene.querySelector(".scene-art")).objectPosition || "50% 50%")
    .split(/\s+/).map(v => Number.isFinite(parseFloat(v)) ? parseFloat(v) / 100 : .5);
  return { W, H, rw, rh, ox: (W - rw) * (pos[0] ?? .5), oy: (H - rh) * (pos[1] ?? .5) };
}
function fitRing(scene) {
  const box = scene?.querySelector(".scene-ring"); if (!box || !scene.clientWidth) return;
  const g = coverGeom(scene);
  const size = .96 * Math.min((LAKE.x1 - LAKE.x0) * g.rw, (LAKE.y1 - LAKE.y0) * g.rh);
  box.style.left = (g.ox + (LAKE.x0 + LAKE.x1) / 2 * g.rw) + "px";
  box.style.top = (g.oy + (LAKE.y0 + LAKE.y1) / 2 * g.rh) + "px";
  box.style.width = size + "px";
}
function stageHTML(moments, { id = "", headline = "", priority = false } = {}) {
  return `<div class="stage" data-stage>
    <div class="scene" data-scene>
      <div class="scene-stage">
        <img class="scene-art" src="${ART}" alt="${ART_ALT}" width="2048" height="1152" decoding="async"${priority ? ' fetchpriority="high"' : ' loading="lazy"'}>
        <canvas class="scene-life" aria-hidden="true"></canvas>
        <div class="scene-ring">${ringSVG(moments, "ring-lake", true)}</div>
      </div>
      <div class="scene-scrim" aria-hidden="true"></div>
    </div>
    <div class="stage-readout">
      ${id ? `<p class="stage-id">${esc(id)}</p>` : ""}
      ${headline ? `<p class="stage-headline">“${esc(headline)}”</p>` : ""}
      ${ringReadout(moments)}
      <p class="stage-hint">Select any dot in the lake to read its moment.</p>
      <p class="ring-actions">${replayBtn()}</p>
    </div>
    <div class="stage-controls">
      <p class="scene-caption" aria-live="polite">${SCENE_VIEWS.whole.note}</p>
      <div class="scene-views" role="group" aria-label="Look closer at the illustration">
        ${Object.entries(SCENE_VIEWS).map(([k, v]) =>
          `<button type="button" class="view-btn${k === "whole" ? " on" : ""}" data-view="${k}" aria-pressed="${k === "whole"}">${v.label}</button>`).join("")}
        <button type="button" class="view-btn story-btn" data-story>Play the story</button>
      </div>
    </div>
  </div>`;
}
// gsap.utils clamp keeps a close-up from ever showing past the edge of the
// drawing. The whole camera moves (painting, life and ring together), so
// the ring can never drift off the lake. Without GSAP, or under reduced
// motion, the same framing is set in one step: the buttons still work.
function frameScene(scene, camera, view, animate = true) {
  let px = .5, py = .5;
  if (view.x != null) { const g = coverGeom(scene);
    px = (g.ox + view.x * g.rw) / g.W; py = (g.oy + view.y * g.rh) / g.H; }
  const lim = (view.scale - 1) / 2 * 100;
  const clamp = window.gsap ? window.gsap.utils.clamp : (a, b, n) => Math.max(a, Math.min(b, n));
  const xPercent = clamp(-lim, lim, -view.scale * (px - .5) * 100);
  const yPercent = clamp(-lim, lim, -view.scale * (py - .5) * 100);
  if (animate && gsapOK()) return window.gsap.to(camera, { scale: view.scale, xPercent, yPercent, x: 0, y: 0,
    duration: 1.1, ease: "power3.inOut", overwrite: true });
  else if (window.gsap) window.gsap.set(camera, { scale: view.scale, xPercent, yPercent, x: 0, y: 0 });
  else camera.style.transform = `translate(${xPercent}%,${yPercent}%) scale(${view.scale})`;
}
// Ambient life, placed on the painting itself in asset coordinates and
// mapped through the same cover maths as the ring: snow over the winter
// forest, stars in the empty sky the type sits in, lantern fireflies at the
// market, leaves under the autumn trees, light moving on the lake and the
// sunset inlet, smoke from the two chimneys. Nothing is drawn over a face,
// and no second train is invented over the painted one.
const LIFE_ZONES = [
  { kind: "snow",    n: 36, x: [.52, .79], y: [.02, .27] },
  { kind: "star",    n: 26, x: [.02, .36], y: [.03, .44] },
  { kind: "firefly", n: 20, x: [.37, .50], y: [.38, .57] },
  { kind: "leaf",    n: 14, x: [.37, .54], y: [.58, .87] },
  { kind: "sparkle", n: 16, x: [.53, .78], y: [.31, .70] },
  { kind: "sparkle", n: 12, x: [.54, .73], y: [.80, .96] },
  { kind: "smoke",   n: 6,  x: [.812, .824], y: [.10, .17] },
  { kind: "smoke",   n: 6,  x: [.868, .880], y: [.46, .53] },
];
function glowSprite(rgba) {
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const x = c.getContext("2d"); if (!x) return c;
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, rgba); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c;
}
function sceneLife(canvas, scene) {
  if (!canvas || !gsapOK()) return;              // reduced motion: truly still
  let ctx = null; try { ctx = canvas.getContext("2d"); } catch {} if (!ctx) return;
  const sprites = { snow: glowSprite("rgba(255,255,255,.95)"),
    star: glowSprite("rgba(255,246,220,1)"), firefly: glowSprite("rgba(255,176,58,.95)"),
    sparkle: glowSprite("rgba(255,220,160,1)"), smoke: glowSprite("rgba(201,206,220,.5)") };
  const rnd = (a, b) => a + Math.random() * (b - a);
  let W = 0, H = 0, geom = null, parts = [], raf = 0, running = false, last = 0;
  const spawn = () => {
    const k = W < 560 ? .55 : 1;                 // fewer particles on a phone
    parts = LIFE_ZONES.flatMap(z => Array.from({ length: Math.round(z.n * k) }, () => ({
      z, x: rnd(...z.x), y: rnd(...z.y), p: rnd(0, Math.PI * 2),
      s: rnd(.6, 1.4), v: rnd(.5, 1.3) })));
  };
  const size = () => {
    if (!scene.clientWidth) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = scene.clientWidth; H = scene.clientHeight; geom = coverGeom(scene);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); spawn();
  };
  const draw = (t, dt) => {
    ctx.clearRect(0, 0, W, H);
    for (const q of parts) {
      const z = q.z; q.p += dt * q.v;
      if (z.kind === "snow") { q.y += dt * .030 * q.v; q.x += Math.sin(q.p * 1.7) * dt * .005;
        if (q.y > z.y[1]) { q.y = z.y[0]; q.x = rnd(...z.x); } }
      else if (z.kind === "leaf") { q.y += dt * .024 * q.v; q.x += Math.sin(q.p * 2.2) * dt * .010;
        if (q.y > z.y[1]) { q.y = z.y[0]; q.x = rnd(...z.x); } }
      else if (z.kind === "smoke") { q.y -= dt * .022 * q.v; q.x += dt * .006;
        if (q.y < z.y[0]) { q.y = z.y[1]; q.x = rnd(...z.x); } }
      else if (z.kind === "firefly") { q.x += Math.sin(q.p * .9) * dt * .007;
        q.y += Math.cos(q.p * 1.3) * dt * .005; }
      const px = geom.ox + q.x * geom.rw, py = geom.oy + q.y * geom.rh;
      if (z.kind === "leaf") {
        ctx.save(); ctx.translate(px, py); ctx.rotate(q.p * 2);
        ctx.globalAlpha = .55; ctx.fillStyle = q.s > 1 ? "#c96f2e" : "#e09a3a";
        ctx.beginPath(); ctx.ellipse(0, 0, 4.4 * q.s, 2.1 * q.s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore(); continue;
      }
      const tw = z.kind === "snow" ? .85 : z.kind === "smoke" ? .45
        : .30 + .70 * Math.abs(Math.sin(q.p * (z.kind === "sparkle" ? 2.6 : 1.4)));
      const d = (z.kind === "smoke" ? 34 : z.kind === "firefly" ? 13 : 8) * q.s;
      ctx.globalAlpha = tw; ctx.drawImage(sprites[z.kind], px - d / 2, py - d / 2, d, d);
    }
    ctx.globalAlpha = 1;
  };
  const loop = (t) => {
    if (!running || !canvas.isConnected) { running = false; return; }
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
    if (W && geom) draw(t, dt);
    raf = requestAnimationFrame(loop);
  };
  const start = () => { if (running) return; if (!W) size(); running = true; last = performance.now();
    raf = requestAnimationFrame(loop); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  size();
  if ("ResizeObserver" in window) new ResizeObserver(() => canvas.isConnected && size()).observe(scene);
  if ("IntersectionObserver" in window)
    new IntersectionObserver(e => e.some(x => x.isIntersecting) ? start() : stop(),
      { threshold: .05 }).observe(scene);
  else start();
  document.addEventListener("visibilitychange", () =>
    document.visibilityState === "hidden" ? stop() : canvas.isConnected && start());
}

function wireScene(scope) {
  const root = scope?.querySelector("[data-stage]"); if (!root) return null;
  const scene = root.querySelector("[data-scene]"), camera = root.querySelector(".scene-stage");
  const caption = root.querySelector(".scene-caption");
  const btns = [...root.querySelectorAll("[data-view]")];
  const frame = root.closest(".hero,.recap-hero");
  let view = "whole", ambient = null;
  fitRing(scene);
  if (window.gsap) window.gsap.set(camera, { scale: SCENE_VIEWS.whole.scale });
  if ("ResizeObserver" in window)
    new ResizeObserver(() => scene.isConnected && fitRing(scene)).observe(scene);
  const breathe = () => { // the night keeps living after the entrance
    if (!gsapOK() || view !== "whole") return;
    ambient?.kill();
    ambient = window.gsap.to(camera, { scale: 1.065, duration: 8, ease: "sine.inOut", yoyo: true, repeat: -1, onRepeat: () => { if (!camera.isConnected) ambient.kill(); } });
  };
  const go = (k, animate = true) => {
    view = k; ambient?.kill();
    root.classList.toggle("exploring", k !== "whole");
    frame?.classList.toggle("exploring", k !== "whole");
    btns.forEach(b => { b.classList.toggle("on", b.dataset.view === k);
      b.setAttribute("aria-pressed", String(b.dataset.view === k)); });
    if (caption) caption.textContent = SCENE_VIEWS[k].note;
    const t = frameScene(scene, camera, SCENE_VIEWS[k], animate);
    if (k === "whole") { if (t?.eventCallback) t.eventCallback("onComplete", breathe); else breathe(); }
  };
  btns.forEach(b => b.onclick = () => go(b.dataset.view));
  sceneLife(scene.querySelector(".scene-life"), scene);
  // A fine pointer leans the camera a few pixels, painting and ring as one,
  // so depth never costs alignment. Wide shot only, never reduced motion.
  if (gsapOK() && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const g = window.gsap;
    const xTo = g.quickTo(camera, "x", { duration: .8, ease: "power3.out" });
    const yTo = g.quickTo(camera, "y", { duration: .8, ease: "power3.out" });
    scene.addEventListener("pointermove", (e) => {
      if (view !== "whole") return;
      const r = scene.getBoundingClientRect(); if (!r.width) return;
      const m = g.utils.mapRange;
      xTo(m(0, 1, 8, -8, (e.clientX - r.left) / r.width));
      yTo(m(0, 1, 6, -6, (e.clientY - r.top) / r.height));
    });
    scene.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
  }
  return { scene, camera, go, breathe, view: () => view };
}
// Slow establishing move, played only once the stage is really on screen.
function sceneWhenSeen(wired) {
  if (!wired || !gsapOK()) return;
  window.gsap.set(wired.camera, { scale: 1.11, xPercent: 0, yPercent: 0 });
  whenSeen(wired.scene, () => { if (wired.view() === "whole")
    window.gsap.to(wired.camera, { scale: 1.03, duration: 2.6, ease: "power2.out", overwrite: "auto",
      onComplete: wired.breathe }); }, 200);
}

function renderPreview() {
  const showingSample = !draft.name && !draft.headline && !draft.moments.length;
  const view = showingSample ? SAMPLE : draft;
  const s = stats(view.moments);
  const who = view.name || "Your year";
  $("#previewCard").innerHTML = stageHTML(view.moments, {
    id: `${showingSample ? "Sample year, " : ""}${who}${view.handle ? ` @${view.handle}` : ""}, ${s.archetype.name}`,
    headline: view.headline || "", priority: true });
  const card = $("#previewCard"), ring = card.querySelector(".ring");
  const wired = wireScene(card);
  wireReplay(card, ring, []); wireRing(card);
  card.querySelector("[data-story]").onclick = (e) => openStory(view, showingSample, e.currentTarget);
  if (!previewAnimated) { previewAnimated = true;
    sceneWhenSeen(wired); ringWhenSeen(ring); }
  else if (gsapOK()) wired?.breathe();
}

function renderMoments() {
  const list = $("#momentList");
  if (!draft.moments.length) {
    list.innerHTML = `<div class="empty">No moments yet. Add the first thing 2026 gave you — big or small.</div>`;
  } else {
    list.innerHTML = [...draft.moments].sort((a, b) => a.month - b.month).map((m) => {
      const i = draft.moments.indexOf(m);
      return `<article class="moment">
        <div class="when"><b>${MONTHS[m.month - 1]}</b><span>2026</span></div>
        <div><h4>${esc(m.title)}</h4>
          <p><span class="pill">${esc(m.category)}</span>${m.highlight ? `<span class="pill star">★ highlight</span>` : ""}
          ${m.metric_value != null && m.metric_label ? `<span class="pill metric">${esc(m.metric_value)} ${esc(m.metric_label)}</span>` : ""}</p>
          ${m.note ? `<p>${esc(m.note)}</p>` : ""}</div>
        <button class="del" data-del="${i}" title="Remove" aria-label="Remove moment">×</button></article>`;
    }).join("");
    list.querySelectorAll("[data-del]").forEach((b) => b.onclick = () => {
      draft.moments.splice(Number(b.dataset.del), 1); persist(); renderAll();
    });
  }
  const rd = $("#readiness");
  if (rd) { const r = readiness(draft.moments);
    rd.innerHTML = `<b>${esc(r.label)}</b><span>${r.nudges.map(esc).join(" ")}</span>`; }
  renderPreview();
}
function renderAll() { renderMoments(); }

function initBuilder() {
  $("#mMonth").innerHTML = MONTHS_FULL.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("");
  $("#mMonth").value = String(new Date().getMonth() + 1);
  $("#mCategory").innerHTML = CATEGORIES.map((c) => `<option>${c}</option>`).join("");
  for (const [id, key] of [["#fName","name"],["#fHandle","handle"],["#fHeadline","headline"]]) {
    $(id).value = draft[key] || "";
    $(id).addEventListener("input", (e) => { draft[key] = e.target.value; persist(); renderPreview(); });
  }
  $("#momentForm").addEventListener("submit", (e) => {
    e.preventDefault();
    // The import already kept the 40 cap; the form did not (data-baru test,
    // 11 Dec: a 41st moment entered the draft and only failed at save).
    if (draft.moments.length >= 40) {
      $("#saveMsg").textContent = "A recap keeps 40 moments at most — remove one before adding another.";
      return;
    }
    const value = $("#mValue").value;
    if (value !== "" && !$("#mLabel").value.trim()) {
      $("#saveMsg").textContent = "Give the number a label — 312 what? — or clear it.";
      $("#mLabel").focus(); return;
    }
    draft.moments.push({
      title: $("#mTitle").value.trim(), month: Number($("#mMonth").value),
      category: $("#mCategory").value,
      metric_value: value === "" ? null : Number(value),
      metric_label: $("#mLabel").value.trim(), note: $("#mNote").value.trim(),
      highlight: $("#mHighlight").checked,
    });
    e.target.reset();
    $("#mMonth").value = String(new Date().getMonth() + 1);
    persist(); renderAll(); $("#mTitle").focus();
  });
  const pr = $("#prompts");
  if (pr) { pr.innerHTML = PROMPTS.map(([t,c],i)=>`<button type="button" class="chip" data-prompt="${i}">${esc(t)}</button>`).join("");
    pr.querySelectorAll("[data-prompt]").forEach((b)=>b.onclick=()=>{ const [t,c]=PROMPTS[Number(b.dataset.prompt)];
      $("#mCategory").value=c; const el=$("#mTitle"); el.placeholder=t+" — in your words"; el.focus();
      $("#momentForm").scrollIntoView({behavior:"smooth",block:"center"}); }); }
  const imp = $("#importBtn");
  if (imp) imp.onclick = () => {
    const { moments, errors } = parseMomentLines($("#importText").value);
    const room = Math.max(0, 40 - draft.moments.length), added = moments.slice(0, room);
    draft.moments.push(...added); persist(); renderAll();
    $("#importMsg").textContent = [
      added.length ? `Added ${added.length} moment${added.length===1?"":"s"}.` : "Nothing added.",
      moments.length > room ? "A recap keeps 40 moments at most, so the rest stayed out." : "",
      ...errors].filter(Boolean).join(" ");
    if (added.length && !errors.length) $("#importText").value = "";
  };
  $("#saveBtn").onclick = save;
  renderAll();
  heroWhenSeen(document.querySelector(".hero"),
    document.querySelectorAll(".hero h1,.hero .lede,.hero .cta-row"), .13);
  revealOnScroll(document.querySelectorAll("#build .builder-head,#identity,#prompts,#momentForm,.importer,#wall h2,#wall .sub,#how h2,.how-grid article"));
  loadWall();
}

async function loadWall() {
  try {
    const r = await fetch("/api/recaps"); const data = await r.json();
    $("#storageNote").textContent = data.storage === "netlify-database"
      ? "● Live on Netlify Database — saved years persist across visits."
      : "● Local demo mode — saves live in memory here; on Netlify they persist in Netlify Database.";
    const c = data.community, strip = $("#dbStrip");
    if (strip && c) strip.innerHTML = `<span><b>${c.years}</b> year${c.years===1?"":"s"} kept</span><span><b>${c.moments}</b> moment${c.moments===1?"":"s"}</span><span><b>${c.highlights}</b> highlight${c.highlights===1?"":"s"}</span>${c.top_category?`<span>most-kept kind: <b>${esc(c.top_category)}</b></span>`:""}${c.busiest_month?`<span>busiest month: <b>${MONTHS_FULL[c.busiest_month-1]}</b></span>`:""}<small>aggregated live in ${data.storage==="netlify-database"?"Netlify Database":"local memory"} — sample not included</small>${c.by_month?.some(n=>n) ? `<figure class="wall-ring">${ringSVG(c.by_month.flatMap((n,i)=>Array.from({length:n},()=>({month:i+1,category:"Life",highlight:false,title:n+" real moment"+(n===1?"":"s")+" on the wall"}))),"ring-small")}<figcaption>The wall ring: every real moment in the database, by month.</figcaption></figure>` : ""}`;
    $("#wallGrid").innerHTML = data.recaps.length ? data.recaps.map((r) => `
      <a class="wall-card" href="/r/${esc(r.id)}"><div class="year">2026</div>
        <h3>${esc(r.name)}${r.handle ? ` <small>@${esc(r.handle)}</small>` : ""}</h3>
        <p>${esc(r.headline || "A year, kept.")}</p>
        <p><strong>${r.moment_count}</strong> moments · ${new Date(r.created_at).toLocaleDateString()}</p></a>`).join("")
      : `<p class="fineprint">No years kept yet — yours could be the first on the wall.</p>`;
    revealOnScroll(document.querySelectorAll("#dbStrip,#wallGrid .wall-card"));
    ringWhenSeen(document.querySelector("#dbStrip .ring"));
  } catch {
    $("#storageNote").textContent = "Storage unreachable right now — your draft still autosaves in this browser.";
    $("#wallGrid").innerHTML = `<p class="fineprint">Could not load recent years.</p>`;
  }
}

async function save() {
  const btn = $("#saveBtn"), msg = $("#saveMsg");
  if (!draft.name.trim()) { msg.textContent = "Add your name first."; $("#fName").focus(); return; }
  if (!draft.moments.length) { msg.textContent = "Add at least one moment first."; $("#mTitle").focus(); return; }
  btn.disabled = true; btn.textContent = "Keeping your year…"; msg.textContent = "";
  try {
    const r = await fetch("/api/recaps", { method: "POST", headers: {"content-type":"application/json"}, body: JSON.stringify(draft) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "Save failed.");
    localStorage.setItem(`yearkeep-owner-${data.recap.id}`, data.edit_token);
    msg.innerHTML = `Kept. Your year lives at <a href="${data.url}">${location.origin}${data.url}</a>`;
    loadWall();
  } catch (e) {
    // Offline / API down: keep a local-only copy so the work is never lost.
    const id = "local-" + Math.random().toString(36).slice(2, 8);
    localStorage.setItem(`yearkeep-recap-${id}`, JSON.stringify(draft));
    msg.innerHTML = `${esc(e.message)} Saved a local-only copy instead: <a href="/r/${id}">open it</a> (this browser only).`;
  } finally { btn.disabled = false; btn.textContent = "Save & get my link"; }
}

async function renderRecap(slug) {
  $("#home").hidden = true;
  const view = $("#recapView"); view.hidden = false;
  view.innerHTML = `<section class="recap-missing"><p class="fineprint">Opening this year…</p></section>`;
  let recap = null, local = false, community = null, storage = null; const isSample = slug === "sample";
  if (isSample) { recap = SAMPLE; }
  else if (slug.startsWith("local-")) {
    try { recap = JSON.parse(localStorage.getItem(`yearkeep-recap-${slug}`)); local = true; } catch {}
  } else {
    try { const r = await fetch(`/api/recaps/${encodeURIComponent(slug)}`);
      if (r.ok) { const data = await r.json(); recap = data.recap; community = data.community; storage = data.storage; } } catch {}
  }
  if (!recap) {
    view.innerHTML = `<section class="recap-missing"><div class="year">2026</div>
      <h1>No year lives at this link.</h1><p class="headline">It may have been deleted by its owner.</p>
      <div class="share-row"><a class="btn primary" href="/">Build your own 2026</a></div></section>`;
    return;
  }
  if (!community) { try { const d2 = await (await fetch("/api/recaps")).json(); community = d2.community; storage = d2.storage; } catch {} }
  const s = stats(recap.moments);
  const ctx = communityContext(s, community, { sample: isSample });
  document.title = `${recap.name} — 2026, kept`;
  const owner = localStorage.getItem(`yearkeep-owner-${slug}`);
  view.innerHTML = `
    <section class="recap-hero">
      <div class="stage-host" id="recapStage">${stageHTML(recap.moments, { id: s.archetype.name, priority: true })}</div>
      <div class="recap-copy">
        <p class="year">2026, kept</p>
        <h1>${esc(recap.name)}${recap.handle ? ` <small>@${esc(recap.handle)}</small>` : ""}</h1>
        ${recap.headline ? `<p class="headline">“${esc(recap.headline)}”</p>` : ""}
        ${isSample ? `<p class="sample-banner">Sample recap — invented to show the format. It is not a real user and is not stored in the database.</p>` : ""}
        ${local ? `<p class="fineprint">Local-only copy (this browser). Save again while online to get a shareable link.</p>` : ""}
      </div>
    </section>
    <div class="recap-body">
      <div class="recap-stats">
        <div class="stat"><b ${num(s.total)}>${s.total}</b><span>moments kept</span></div>
        <div class="stat"><b ${num(s.highlights)}>${s.highlights}</b><span>highlights</span></div>
        <div class="stat"><b>${esc(s.busiest || "Evenly spread")}</b><span>busiest month</span></div>
        <div class="stat"><b ${s.top ? num(s.top.metric_value) : ""}>${s.top ? esc(s.top.metric_value) : "—"}</b><span>${s.top ? esc(s.top.metric_label) : "no numbers kept"}</span></div>
      </div>
      ${ringLegend(recap.moments)}
    <section class="insights reveal">
      <p class="kicker">Computed from the moments above — no template, no AI</p>
      <h2>${esc(s.archetype.name)}</h2>
      <p class="insight-line">${esc(s.archetype.line)}</p>
      <p class="insight-shape">${esc(s.shape)}</p>
      <ul>${s.lines.map((l)=>`<li>${esc(l)}</li>`).join("")}</ul>
    </section>
    ${ctx ? `<section class="db-context"><h2>Against the real wall</h2>
      ${ctx.lines.map(l=>`<p>${esc(l)}</p>`).join("")}
      <p class="fineprint">Aggregated live from ${storage==="netlify-database"?"Netlify Database":"local memory"}. No average is printed below three real years.</p></section>` : ""}
    <section class="timeline"><div class="moment-list">
      ${[...recap.moments].sort((a,b)=>a.month-b.month).map((m) => `<article class="moment">
        <div class="when"><b>${MONTHS[m.month-1]}</b><span>2026</span></div>
        <div><h4>${esc(m.title)}</h4>
        <p><span class="pill">${esc(m.category)}</span>${m.highlight?`<span class="pill star">★ highlight</span>`:""}
        ${m.metric_value!=null&&m.metric_label?`<span class="pill metric">${esc(m.metric_value)} ${esc(m.metric_label)}</span>`:""}</p>
        ${m.note?`<p>${esc(m.note)}</p>`:""}</div></article>`).join("")}
    </div></section>
    <div class="share-row">
      <button class="btn primary" id="storyBtn">Play this year</button>
      <button class="btn ghost" id="copyBtn">Copy share link</button>
      <button class="btn ghost" id="posterBtn">Download poster PNG</button>
      <button class="btn ghost" onclick="window.print()">Print / save PDF</button>
      <a class="btn ghost" href="/">Build your own 2026</a>
      ${owner ? `<button class="btn ghost" id="deleteBtn">Delete this recap</button>` : ""}
    </div>
    </div>`;
  heroWhenSeen(view.querySelector(".recap-hero"),
    view.querySelectorAll(".recap-copy .year,.recap-copy h1,.recap-copy .headline,.sample-banner"), .12);
  const heroRing = view.querySelector(".ring-lake"), heroCounts = view.querySelectorAll("[data-count]");
  const stageBox = view.querySelector("#recapStage");
  wireReplay(stageBox, heroRing, heroCounts); wireRing(stageBox);
  stageBox.querySelector("[data-story]").onclick = (e) => openStory(recap, isSample, e.currentTarget);
  sceneWhenSeen(wireScene(stageBox));
  ringWhenSeen(heroRing);
  countsWhenSeen(view.querySelector(".recap-stats"), heroCounts);
  revealOnScroll(view.querySelectorAll(".insights,.db-context,.timeline .moment,.share-row"));
  $("#storyBtn").onclick = (e) => openStory(recap, isSample, e.currentTarget);
  $("#posterBtn").onclick = () => downloadPoster(recap, s, isSample);
  $("#copyBtn").onclick = async (e) => {
    await navigator.clipboard.writeText(location.href);
    e.target.textContent = "Link copied ✓";
  };
  if (owner) $("#deleteBtn").onclick = async () => {
    if (!confirm("Delete this recap permanently?")) return;
    const r = await fetch(`/api/recaps/${encodeURIComponent(slug)}`,
      { method: "DELETE", headers: {"x-edit-token": owner} });
    if (r.ok) { localStorage.removeItem(`yearkeep-owner-${slug}`); location.href = "/"; }
    else alert((await r.json()).error || "Delete failed.");
  };
}

const match = location.pathname.match(/^\/r\/([\w-]+)\/?$/);
if (match) renderRecap(match[1]); else initBuilder();


// Story mode: user-paced slides computed from this recap. No auto-advance,
// keyboard and buttons both work, motion is one premium fade (350ms,
// cubic-bezier(.4,0,.2,1)) and disappears under prefers-reduced-motion.
// Each story slide looks at a different part of the same drawing and drifts
// slowly while you read (the Ken Burns move from the house video skills,
// here as one GSAP transform). The ring slide needs no picture behind it.
function storyArt(sl, i) {
  if (sl.visual === "ring") return "";
  const shots = [
    { o: "62% 50%", s: 1.05, alt: "The whole illustrated year at night, a ring island around a dark lake." },
    { o: "66% 85%", s: 2.1, alt: "Close-up of the illustration: the sunset inlet and the train." },
    { o: "86% 60%", s: 2.1, alt: "Close-up of the illustration: a lit workshop at night." },
    { o: "44% 48%", s: 2.1, alt: "Close-up of the illustration: a night market." },
    { o: "66% 16%", s: 2.1, alt: "Close-up of the illustration: the snow forest." },
    { o: "82% 28%", s: 2.0, alt: "Close-up of the illustration: lit houses in the snow." },
  ];
  const shot = shots[Math.min(i, shots.length - 1)];
  return `<div class="story-art"><img src="${ART}" alt="${shot.alt}" width="2048" height="1152"
    decoding="async" data-scale="${shot.s}" style="transform-origin:${shot.o};transform:scale(${shot.s})"></div>`;
}

function openStory(recap, isSample, returnTo) {
  const slides = buildStory(recap); let i = 0;
  document.querySelector("#storyOverlay")?.remove();
  // Modern-web guidance: native <dialog> modal, so the browser owns focus
  // containment, the backdrop, Escape and focus return. No hand-built trap.
  const ov = document.createElement("dialog");
  ov.id = "storyOverlay"; ov.className = "story";
  ov.setAttribute("aria-label", `${recap.name}, 2026 as a story`);
  document.body.appendChild(ov);
  const close = () => { ov.close?.(); ov.remove(); document.removeEventListener("keydown", keys); returnTo?.focus?.(); };
  const go = (n) => { const next = Math.max(0, Math.min(slides.length - 1, n)); const dir = Math.sign(next - i) || 1; i = next; render(dir); };
  const keys = (e) => { if (e.key === "ArrowRight") go(i + 1); else if (e.key === "ArrowLeft") go(i - 1); };
  ov.addEventListener("cancel", () => { document.removeEventListener("keydown", keys); ov.remove(); }); // Escape, natively
  function render(dir = 1) {
    const sl = slides[i];
    ov.innerHTML = `<div class="story-card">
      ${storyArt(sl, i)}
      <p class="story-kicker">${esc(sl.kicker)}${isSample ? " — sample" : ""}</p>
      <div aria-live="polite"><h2>${esc(sl.title)}</h2><p class="story-body">${esc(sl.body)}</p>
      ${sl.visual === "ring" ? ringSVG(recap.moments, "ring-story") : ""}</div>
      <p class="story-progress" aria-label="Slide ${i+1} of ${slides.length}">${slides.map((_,j)=>`<i class="${j===i?"on":""}"></i>`).join("")}</p>
      <div class="story-nav">
        <button class="btn ghost" id="storyPrev" ${i===0?"disabled":""}>Back</button>
        <span>${i+1} / ${slides.length}</span>
        ${i < slides.length-1 ? `<button class="btn primary" id="storyNext">Next</button>`
                               : `<button class="btn primary" id="storyDone">Done</button>`}
        <button class="btn ghost" id="storyClose">Close</button>
      </div></div>`;
    ov.querySelector("#storyPrev").onclick = () => go(i - 1);
    const nx = ov.querySelector("#storyNext"); if (nx) nx.onclick = () => go(i + 1);
    const dn = ov.querySelector("#storyDone"); if (dn) dn.onclick = close;
    ov.querySelector("#storyClose").onclick = close;
    if (gsapOK()) { const g = window.gsap, card = ov.querySelector(".story-card");
      g.killTweensOf(card.querySelectorAll("*")); g.killTweensOf(card);
      // The slide travels in from the side you pressed toward, its lines
      // follow in order, and the progress segment fills. Clearly a move,
      // over in well under a second.
      const art = card.querySelector(".story-art img");
      if (art) g.fromTo(art, { scale: Number(art.dataset.scale) * 1.09 },
        { scale: Number(art.dataset.scale), duration: 6, ease: "power1.out" });
      g.timeline({ defaults: { ease: "power3.out" } })
        .fromTo(card, { opacity: 0, x: 64 * dir, scale: .985 },
          { opacity: 1, x: 0, scale: 1, duration: .55, clearProps: "transform" }, 0)
        .from(card.querySelectorAll(".story-kicker,h2,.story-body"),
          { opacity: 0, x: 34 * dir, duration: .55, stagger: .09 }, .08)
        .from(card.querySelector(".story-progress i.on"),
          { scaleX: 0, transformOrigin: dir > 0 ? "left center" : "right center", duration: .5 }, .15)
        .add(() => animateRing(card.querySelector(".ring")), .2); }
  }
  document.addEventListener("keydown", keys);
  render();
  if (typeof ov.showModal === "function") ov.showModal(); else ov.setAttribute("open", "");
}

// Poster: drawn locally on a canvas, 1080x1350, nothing uploaded. The
// night runs full-bleed across the top with the same ring in the same
// measured lake, so the poster looks like the page it came from. If the
// drawing cannot load, the ring and the words still make a complete poster.
async function downloadPoster(recap, s, isSample) {
  const art = await new Promise((resolve) => {
    const im = new Image(); let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    im.onload = () => finish(im); im.onerror = () => finish(null);
    setTimeout(() => finish(null), 1500); im.src = ART;
  });
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350;
  const x = c.getContext("2d");
  x.fillStyle = "#090e1c"; x.fillRect(0, 0, 1080, 1350);
  const aw = 1080, ah = 500;
  let cx = 540, cy = ah / 2, k = 1.5;
  if (art) { // cover-crop, then find the lake with the page's own maths
    const g = Math.max(aw / art.width, ah / art.height);
    const rw = art.width * g, rh = art.height * g, ox = (aw - rw) / 2, oy = (ah - rh) / 2;
    x.save(); x.beginPath(); x.rect(0, 0, aw, ah); x.clip();
    x.drawImage(art, ox, oy, rw, rh);
    const fade = x.createLinearGradient(0, ah - 130, 0, ah);
    fade.addColorStop(0, "rgba(9,14,28,0)"); fade.addColorStop(1, "#090e1c");
    x.fillStyle = fade; x.fillRect(0, ah - 130, aw, 130); x.restore();
    cx = ox + (LAKE.x0 + LAKE.x1) / 2 * rw; cy = oy + (LAKE.y0 + LAKE.y1) / 2 * rh;
    k = .96 * Math.min((LAKE.x1 - LAKE.x0) * rw, (LAKE.y1 - LAKE.y0) * rh) / 220;
  }
  const rl = ringLayout(recap.moments);
  x.fillStyle = "rgba(7,12,26,.45)";
  x.beginPath(); x.arc(cx, cy, 112 * k, 0, Math.PI * 2); x.fill();
  x.strokeStyle = "rgba(240,180,84,.8)"; x.lineWidth = 2;
  x.beginPath(); x.arc(cx, cy, 84 * k, 0, Math.PI * 2); x.stroke();
  x.font = "700 17px system-ui, sans-serif"; x.textAlign = "center";
  x.strokeStyle = "rgba(7,12,26,.9)"; x.lineWidth = 5; x.lineJoin = "round";
  for (const m of rl.months) { x.fillStyle = m.count ? "#f7f0e2" : "#9aa3b8";
    const lx = cx + (m.x - 110) * k, ly = cy + (m.y - 110) * k + 6;
    x.strokeText(m.short, lx, ly); x.fillText(m.short, lx, ly); }
  for (const dot of rl.dots) { x.fillStyle = dot.highlight ? "#ffb03a" : "#f7f0e2";
    x.beginPath(); x.arc(cx + (dot.x - 110) * k, cy + (dot.y - 110) * k, (dot.highlight ? 5.4 : 3.9) * k, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = "#f0b454"; x.font = "700 38px Georgia, serif"; x.fillText("2026", cx, cy + 6);
  x.fillStyle = "#c9cedc"; x.font = "20px system-ui, sans-serif"; x.fillText(s.total + " kept", cx, cy + 38);
  x.textAlign = "left";
  // Text is laid out before it is drawn, and the whole block scales down
  // until it fits above the footer (data-baru test, 11 Dec: a long name,
  // headline and turning point used to run straight off the canvas).
  const wrapLines = (text, font, max = 920) => {
    x.font = font; const lines = []; let line = "";
    for (let w of String(text).split(/\s+/).filter(Boolean)) {
      while (x.measureText(w).width > max) {          // one huge word still fits
        let n = w.length;
        while (n > 1 && x.measureText(w.slice(0, n)).width > max) n--;
        if (line) { lines.push(line); line = ""; }
        lines.push(w.slice(0, n)); w = w.slice(n);
      }
      if (x.measureText(line + " " + w).width > max && line) { lines.push(line); line = w; }
      else line = line ? line + " " + w : w;
    }
    if (line) lines.push(line); return lines;
  };
  x.fillStyle = "#f0b454"; x.font = "700 34px Georgia, serif"; x.fillText("2026, kept", 80, 588);
  const G = "Georgia, serif", S = "system-ui, sans-serif";
  const blocks = [
    { text: recap.name + (isSample ? "  (sample)" : ""), size: 68, pre: "700", fam: G, color: "#f7f0e2", lh: 80, gap: 0 },
    ...(recap.headline ? [{ text: "\u201c" + recap.headline + "\u201d", size: 40, pre: "italic", fam: G, color: "#c9cedc", lh: 52, gap: 14 }] : []),
    { text: s.archetype.name, size: 58, pre: "700", fam: G, color: "#f0b454", lh: 66, gap: 36 },
    { text: s.archetype.line, size: 36, pre: "", fam: S, color: "#f7f0e2", lh: 48, gap: 10 },
    ...s.lines.map((l, i) => ({ text: "\u00b7  " + l, size: 31, pre: "", fam: S, color: "#c9cedc", lh: 42, gap: i ? 8 : 26 })),
  ];
  const layout = (k) => {
    let y = 676; const out = [];
    for (const b of blocks) {
      y += b.gap * k;
      const font = `${b.pre} ${(b.size * k).toFixed(1)}px ${b.fam}`.trim();
      for (const line of wrapLines(b.text, font)) { out.push({ line, font, color: b.color, y }); y += b.lh * k; }
    }
    return { out, end: y };
  };
  let laid = layout(1);
  for (const k of [.92, .84, .76, .68, .6, .54, .48]) { if (laid.end <= 1264) break; laid = layout(k); }
  for (const t of laid.out) { x.font = t.font; x.fillStyle = t.color; x.fillText(t.line, 80, t.y); }
  x.fillStyle = "#9aa3b8"; x.font = "30px system-ui, sans-serif";
  x.fillText(`${s.total} moments · ${s.highlights} highlights · kept with YearKeep`, 80, 1288);
  const a = document.createElement("a");
  a.download = `yearkeep-2026-${String(recap.name).toLowerCase().replace(/[^\w]+/g, "-")}.png`;
  a.href = c.toDataURL("image/png"); a.click();
}
