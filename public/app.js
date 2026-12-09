const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MONTHS_FULL = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const CATEGORIES = ["Work","Build","Learn","Health","Family","Money","Travel","Life"];
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const SAMPLE = {
  name: "Maya", handle: "maya_builds", headline: "The year small bets compounded",
  moments: [
    {title:"Shipped my first paid product",category:"Build",month:2,metric_label:"first customers",metric_value:37,note:"Launched ugly, listened hard.",highlight:true},
    {title:"Ran a half marathon",category:"Health",month:4,metric_label:"km trained",metric_value:412,note:"",highlight:false},
    {title:"Taught a weekend workshop",category:"Learn",month:6,metric_label:"students",metric_value:24,note:"Teaching clarified everything I thought I knew.",highlight:false},
    {title:"Road trip with my parents",category:"Family",month:8,metric_label:"",metric_value:null,note:"Three generations, one very patient car.",highlight:false},
    {title:"Paid off the credit card",category:"Money",month:10,metric_label:"months early",metric_value:5,note:"",highlight:true},
    {title:"Open-sourced the tool I needed",category:"Build",month:11,metric_label:"GitHub stars",metric_value:1280,note:"Built for me, kept by strangers.",highlight:false},
  ],
};

let draft = loadDraft();
function loadDraft() {
  try { return JSON.parse(localStorage.getItem("yearkeep-draft")) || {name:"",handle:"",headline:"",moments:[]}; }
  catch { return {name:"",handle:"",headline:"",moments:[]}; }
}
function persist() { localStorage.setItem("yearkeep-draft", JSON.stringify(draft)); }

function stats(moments) {
  const byMonth = Array(12).fill(0);
  const cats = new Set();
  let highlights = 0, top = null;
  for (const m of moments) {
    byMonth[m.month - 1]++; cats.add(m.category);
    if (m.highlight) highlights++;
    if (m.metric_value != null && m.metric_label && (!top || m.metric_value > top.metric_value)) top = m;
  }
  const busiest = byMonth.indexOf(Math.max(...byMonth));
  return { total: moments.length, categories: cats.size, highlights, byMonth,
           busiest: moments.length ? MONTHS_FULL[busiest] : "—", top };
}

function bars(byMonth) {
  const max = Math.max(1, ...byMonth);
  return `<div class="month-bars">${byMonth.map((n) => `<i style="height:${Math.max(6, n / max * 100)}%"></i>`).join("")}</div>
          <div class="month-labels">${MONTHS.map((m) => `<span>${m[0]}</span>`).join("")}</div>`;
}

function renderPreview() {
  const s = stats(draft.moments);
  $("#previewCard").innerHTML = `<div class="recap-card">
    <div class="year">2026</div>
    <h3>${esc(draft.name || "Your name")}${draft.handle ? ` <small>@${esc(draft.handle)}</small>` : ""}</h3>
    <p class="headline">${esc(draft.headline || "Your headline will live here.")}</p>
    <div class="stat-row">
      <div class="stat"><b>${s.total}</b><span>moments kept</span></div>
      <div class="stat"><b>${s.highlights}</b><span>highlights</span></div>
      <div class="stat"><b>${s.categories}</b><span>kinds of year</span></div>
    </div>${bars(s.byMonth)}</div>`;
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
    const value = $("#mValue").value;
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
  $("#demoBtn").onclick = () => {
    draft = JSON.parse(JSON.stringify(SAMPLE)); persist();
    $("#fName").value = draft.name; $("#fHandle").value = draft.handle; $("#fHeadline").value = draft.headline;
    renderAll(); document.querySelector("#build").scrollIntoView({behavior:"smooth"});
  };
  $("#saveBtn").onclick = save;
  renderAll();
  loadWall();
}

async function loadWall() {
  try {
    const r = await fetch("/api/recaps"); const data = await r.json();
    $("#storageNote").textContent = data.storage === "netlify-database"
      ? "● Live on Netlify Database — saved years persist across visits."
      : "● Local demo mode — saves live in memory here; on Netlify they persist in Netlify Database.";
    $("#wallGrid").innerHTML = data.recaps.length ? data.recaps.map((r) => `
      <a class="wall-card" href="/r/${esc(r.id)}"><div class="year">2026</div>
        <h3>${esc(r.name)}${r.handle ? ` <small>@${esc(r.handle)}</small>` : ""}</h3>
        <p>${esc(r.headline || "A year, kept.")}</p>
        <p><strong>${r.moment_count}</strong> moments · ${new Date(r.created_at).toLocaleDateString()}</p></a>`).join("")
      : `<p class="fineprint">No years kept yet — yours could be the first on the wall.</p>`;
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
  view.innerHTML = `<section class="recap-hero"><p class="fineprint">Opening this year…</p></section>`;
  let recap = null, local = false;
  if (slug.startsWith("local-")) {
    try { recap = JSON.parse(localStorage.getItem(`yearkeep-recap-${slug}`)); local = true; } catch {}
  } else {
    try { const r = await fetch(`/api/recaps/${encodeURIComponent(slug)}`); if (r.ok) recap = (await r.json()).recap; } catch {}
  }
  if (!recap) {
    view.innerHTML = `<section class="recap-hero"><div class="year">2026</div>
      <h1>No year lives at this link.</h1><p class="headline">It may have been deleted by its owner.</p>
      <div class="share-row"><a class="btn primary" href="/">Build your own 2026</a></div></section>`;
    return;
  }
  const s = stats(recap.moments);
  document.title = `${recap.name} — 2026, kept`;
  const owner = localStorage.getItem(`yearkeep-owner-${slug}`);
  view.innerHTML = `
    <section class="recap-hero">
      <div class="year">2026</div>
      <h1>${esc(recap.name)}${recap.handle ? ` <small>@${esc(recap.handle)}</small>` : ""}</h1>
      ${recap.headline ? `<p class="headline">“${esc(recap.headline)}”</p>` : ""}
      ${local ? `<p class="fineprint">Local-only copy (this browser). Save again while online to get a shareable link.</p>` : ""}
      <div class="recap-stats">
        <div class="stat"><b>${s.total}</b><span>moments kept</span></div>
        <div class="stat"><b>${s.highlights}</b><span>highlights</span></div>
        <div class="stat"><b>${esc(s.busiest)}</b><span>busiest month</span></div>
        <div class="stat"><b>${s.top ? esc(s.top.metric_value) : "—"}</b><span>${s.top ? esc(s.top.metric_label) : "no numbers kept"}</span></div>
      </div>
      <div style="max-width:560px;margin:0 auto">${bars(s.byMonth)}</div>
    </section>
    <section class="timeline"><div class="moment-list">
      ${[...recap.moments].sort((a,b)=>a.month-b.month).map((m) => `<article class="moment">
        <div class="when"><b>${MONTHS[m.month-1]}</b><span>2026</span></div>
        <div><h4>${esc(m.title)}</h4>
        <p><span class="pill">${esc(m.category)}</span>${m.highlight?`<span class="pill star">★ highlight</span>`:""}
        ${m.metric_value!=null&&m.metric_label?`<span class="pill metric">${esc(m.metric_value)} ${esc(m.metric_label)}</span>`:""}</p>
        ${m.note?`<p>${esc(m.note)}</p>`:""}</div></article>`).join("")}
    </div></section>
    <div class="share-row">
      <button class="btn primary" id="copyBtn">Copy share link</button>
      <button class="btn ghost" onclick="window.print()">Print / save PDF</button>
      <a class="btn ghost" href="/">Build your own 2026</a>
      ${owner ? `<button class="btn ghost" id="deleteBtn">Delete this recap</button>` : ""}
    </div>`;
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
