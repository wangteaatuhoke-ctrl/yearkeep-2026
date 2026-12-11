// YearKeep insight engine — pure, deterministic, no network, no AI service.
// Every line it produces is computed from the moments the person actually
// entered, so a sparse year reads as sparse instead of being dressed up.
export const MONTHS_FULL = ["January","February","March","April","May","June",
  "July","August","September","October","November","December"];

const ARCHETYPES = {
  Build:  ["The Builder", "You did not just have ideas in 2026. You shipped them."],
  Work:   ["The Climber", "A year measured in rungs, and you took them one at a time."],
  Learn:  ["The Student", "You spent 2026 becoming harder to fool, including by yourself."],
  Health: ["The Endurance Artist", "Your body kept the score this year, and the score improved."],
  Family: ["The Keeper", "The moments you kept were mostly people. That is the whole point."],
  Money:  ["The Steady Hand", "Unflashy, compounding, and very hard to undo."],
  Travel: ["The Wanderer", "Home was a base camp in 2026, not a boundary."],
  Life:   ["The Collector", "No single theme — just a life, noticed while it happened."],
};

export function analyze(moments = []) {
  const ms = [...moments].filter((m) => m && m.month >= 1 && m.month <= 12)
    .sort((a, b) => a.month - b.month);
  const byMonth = Array(12).fill(0), byCat = new Map();
  let highlights = 0, top = null;
  for (const m of ms) {
    byMonth[m.month - 1]++;
    byCat.set(m.category, (byCat.get(m.category) || 0) + 1);
    if (m.highlight) highlights++;
    if (m.metric_value != null && m.metric_label && (!top || m.metric_value > top.metric_value)) top = m;
  }
  const total = ms.length;
  const maxMonth = Math.max(0, ...byMonth);
  const busiestIdx = byMonth.map((n, i) => [n, i]).filter(([n]) => n === maxMonth && n > 0);
  // A tie is not a busiest month; say so instead of picking the first one.
  const busiest = busiestIdx.length === 1 ? MONTHS_FULL[busiestIdx[0][1]] : null;
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  // A tie is not a dominant category either (data-baru test, 11 Dec: a 2-2
  // year was crowned "The Builder" only because B sorts before F).
  const dominant = cats[0] && (cats.length === 1 || cats[0][1] > cats[1][1])
    ? { category: cats[0][0], count: cats[0][1] } : null;
  const quiet = byMonth.filter((n) => n === 0).length;
  let streak = 0, run = 0;
  for (const n of byMonth) { run = n ? run + 1 : 0; streak = Math.max(streak, run); }
  const firstHalf = byMonth.slice(0, 6).reduce((a, b) => a + b, 0);
  const secondHalf = total - firstHalf;

  let archetype;
  if (total < 3) archetype = { name: "Still Taking Shape",
    line: "A few moments kept so far. The year is in there — it just needs more of it written down." };
  else if (cats.length >= 5 && cats[0][1] <= Math.ceil(total / 4))
    archetype = { name: "The Juggler", line: "Work, people, body, money — nothing got the whole year, and nothing got dropped." };
  else { const [name, line] = (dominant && ARCHETYPES[dominant.category]) || ARCHETYPES.Life; archetype = { name, line }; }

  let shape = "A short record, honestly kept.";
  if (total >= 3) {
    if (secondHalf >= firstHalf + 3) shape = "A late bloom — the second half did the heavy lifting.";
    else if (firstHalf >= secondHalf + 3) shape = "Front-loaded — you spent your courage early and coasted on it.";
    else if (quiet <= 2) shape = "Steady all year — almost no month went unrecorded.";
    else shape = "In bursts — quiet stretches, then everything at once.";
  }
  const turningPoint = ms.find((m) => m.highlight) || null;
  const lines = [];
  if (busiest && maxMonth >= 2) lines.push(`${busiest} was the month it all happened at once — ${maxMonth} moments.`);
  if (turningPoint) lines.push(`The turn came in ${MONTHS_FULL[turningPoint.month - 1]}: “${turningPoint.title}.”`);
  if (top) lines.push(`The number worth keeping: ${top.metric_value} ${top.metric_label}.`);
  if (streak >= 3) lines.push(`${streak} months in a row with something worth writing down.`);
  if (dominant && total >= 3) lines.push(`${dominant.count} of ${total} moments were ${dominant.category} — that is where the year went.`);
  if (!lines.length) lines.push(`${total} moment${total === 1 ? "" : "s"} kept. Add more and the shape appears.`);
  return { total, byMonth, highlights, categories: cats.length, busiest, busiestCount: maxMonth,
    dominant, quiet, streak, firstHalf, secondHalf, archetype, shape, turningPoint, top,
    lines: lines.slice(0, 3) };
}

// A transparent sample. It is labelled as a sample everywhere it appears,
// it never enters the database, and it never sits on the wall of real years.
export const SAMPLE = {
  name: "Maya", handle: "", headline: "The year small bets compounded",
  moments: [
    {title:"Stopped doom-scrolling before bed",category:"Life",month:1,metric_label:"books finished",metric_value:9,note:"Small, boring, and it changed every morning.",highlight:false},
    {title:"Shipped my first paid product",category:"Build",month:2,metric_label:"first customers",metric_value:37,note:"Launched ugly, listened hard.",highlight:true},
    {title:"Ran a half marathon",category:"Health",month:4,metric_label:"km trained",metric_value:412,note:"Slow. Finished anyway.",highlight:false},
    {title:"Taught a weekend workshop",category:"Learn",month:6,metric_label:"students",metric_value:24,note:"Teaching clarified everything I thought I knew.",highlight:false},
    {title:"Road trip with my parents",category:"Family",month:8,metric_label:"",metric_value:null,note:"Three generations, one very patient car.",highlight:false},
    {title:"Rebuilt the product's onboarding",category:"Build",month:9,metric_label:"signups a month",metric_value:180,note:"Deleted more than I added.",highlight:false},
    {title:"Paid off the credit card",category:"Money",month:10,metric_label:"months early",metric_value:5,note:"The quietest big day of the year.",highlight:true},
    {title:"Hired my first contractor",category:"Build",month:10,metric_label:"",metric_value:null,note:"Trusting someone else with it was the hard part.",highlight:false},
    {title:"Moved to a place with a window desk",category:"Life",month:10,metric_label:"",metric_value:null,note:"Light is a feature.",highlight:false},
    {title:"Open-sourced the tool I needed",category:"Build",month:11,metric_label:"GitHub stars",metric_value:214,note:"Built for me, kept by strangers.",highlight:true},
  ],
};

export const PROMPTS = [
  ["Something you shipped", "Build"], ["Something you survived", "Life"],
  ["A number you are proud of", "Money"], ["Someone who showed up", "Family"],
  ["Something you learned the hard way", "Learn"], ["Your body, one win", "Health"],
  ["A place that changed you", "Travel"], ["Work, the honest version", "Work"],
];

// --- Round two: signature ring, story, paste-import, honest DB context ---
// All pure and deterministic. No network, no invented people or metrics.
export const CATEGORIES = ["Work","Build","Learn","Health","Family","Money","Travel","Life"];
const MONTH_LOOKUP = new Map([...MONTHS_FULL.flatMap((m,i)=>[[m.toLowerCase(),i+1],[m.slice(0,3).toLowerCase(),i+1],[String(i+1),i+1]]), ["sept",9]]);

// The year as a ring, not a bar chart: January at the top, one dot per real
// moment, highlights larger, extra moments in a month stepping inward.
export function ringLayout(moments = []) {
  const ms = [...moments].filter(m=>m&&m.month>=1&&m.month<=12).sort((a,b)=>a.month-b.month);
  const at = (month,r,deg=0)=>{ const a=(-90+(month-1)*30+deg)*Math.PI/180;
    return { x:+(110+r*Math.cos(a)).toFixed(1), y:+(110+r*Math.sin(a)).toFixed(1) }; };
  const seen = Array(12).fill(0), counts = Array(12).fill(0);
  for (const m of ms) counts[m.month-1]++;
  // Up to four in a month step inward on the month line. A crowded month
  // fans out inside its own sector instead (data-baru test, 11 Dec: nine
  // March moments used to stack five dots on one point, over the centre).
  const place = (month,i)=>{ const n=counts[month-1];
    if (n<=4) return at(month,84-i*17);
    const slots=Math.ceil(n/4), step=slots>1?Math.min(7,24/(slots-1)):0;
    return at(month,[84,69,54,39][i%4],(Math.floor(i/4)-(slots-1)/2)*step); };
  const dots = ms.map(m=>{ const i=seen[m.month-1]++; const p=place(m.month,i);
    return { ...p, r:m.highlight?9.5:6.5, month:m.month, category:m.category,
      highlight:Boolean(m.highlight), title:m.title, note:m.note||"",
      metric_label:m.metric_label||"", metric_value:m.metric_value??null }; });
  const months = MONTHS_FULL.map((name,i)=>({ month:i+1, name, short:name.slice(0,3),
    count:ms.filter(m=>m.month===i+1).length, ...at(i+1,102), tick:at(i+1,84) }));
  return { months, dots };
}

// A navigable story computed from this recap only. Sparse years get fewer,
// plainer slides rather than padded drama.
export function buildStory(recap) {
  const s = analyze(recap?.moments || []), ms=[...(recap?.moments||[])].sort((a,b)=>a.month-b.month);
  const slides = [
    { kicker:"2026, kept", title:recap?.name || "Your year",
      body:recap?.headline || `${s.total} moment${s.total===1?"":"s"}, written down before the year could blur.` },
    { kicker:"The shape of it", title:s.archetype.name, body:s.archetype.line, visual:"ring" },
  ];
  if (s.total >= 3) slides.push({ kicker:"How the year moved", title:s.shape.replace(/ —.*$/,""),
    body:s.shape + (s.busiest ? ` ${s.busiest} held ${s.busiestCount} of the ${s.total} moments.` : " No single month owned it.") });
  const turn = s.turningPoint || ms[0];
  if (turn) slides.push({ kicker:s.turningPoint?"The turning point":"Where the record starts",
    title:turn.title, body:`${MONTHS_FULL[turn.month-1]}${turn.note?` — ${turn.note}`:""}` });
  if (s.top) slides.push({ kicker:"The number worth keeping",
    title:`${s.top.metric_value} ${s.top.metric_label}`, body:`From “${s.top.title}” in ${MONTHS_FULL[s.top.month-1]}.` });
  slides.push({ kicker:"Kept", title:`${s.total} moment${s.total===1?"":"s"}. ${s.highlights} highlight${s.highlights===1?"":"s"}.`,
    body:s.total<3 ? "A beginning, honestly kept. More moments would give it a shape."
      : "Not the whole year. The parts worth being able to find again." });
  return slides;
}

// Paste-import, one moment per line:
//   October | Build | *Shipped it | optional note     (* = highlight)
//   10 | Shipped it                                    (category defaults to Life)
// Bad lines are reported by number, never silently guessed.
export function parseMomentLines(text = "") {
  const moments=[], errors=[];
  String(text).split(/\r?\n/).forEach((raw,idx)=>{
    const line=raw.trim(); if(!line) return;
    const p=line.split("|").map(x=>x.trim());
    const month=MONTH_LOOKUP.get((p[0]||"").toLowerCase());
    if(!month || p.length<2){ errors.push(`Line ${idx+1}: start with a month, then | and the moment.`); return; }
    let category="Life", title, note="";
    if(p.length>=3 && CATEGORIES.some(c=>c.toLowerCase()===p[1].toLowerCase())){
      category=CATEGORIES.find(c=>c.toLowerCase()===p[1].toLowerCase()); title=p[2]; note=p.slice(3).join(" | ");
    } else { title=p[1]; note=p.slice(2).join(" | "); }
    const highlight=/^\*/.test(title||""); title=(title||"").replace(/^\*\s*/,"").slice(0,120);
    if(!title){ errors.push(`Line ${idx+1}: the moment itself is missing.`); return; }
    moments.push({ title, category, month, metric_label:"", metric_value:null,
      note:note.slice(0,280), highlight });
  });
  return { moments, errors };
}

// Builder nudges derived from the draft — guidance, not a fake score.
export function readiness(moments = []) {
  const s=analyze(moments), nudges=[];
  if(s.total===0) return { label:"Nothing kept yet", nudges:["Add one moment, or paste several lines at once below."] };
  if(s.total<3) nudges.push(s.total===2 ? "One more moment and the shape of the year appears."
    : "Two more moments and the shape of the year appears.");
  if(!s.highlights) nudges.push("Mark the one moment the year turned on as a highlight.");
  if(!s.top) nudges.push("One real number — customers, kilometres, books — makes the recap yours.");
  if(s.total>=4 && s.categories===1) nudges.push("Everything so far is one kind of year. Was it, honestly?");
  if(s.total>=4 && (!s.firstHalf || !s.secondHalf)) nudges.push("Only half the year is written down so far.");
  return { label:nudges.length ? "Taking shape" : "Ready to keep",
    nudges:nudges.length ? nudges.slice(0,2) : ["Enough here for an archetype, a ring, a story and a poster."] };
}

// Database context with a fairness floor: below three real years there is
// no "average" worth printing, and the sample is never part of the numbers.
export function communityContext(s, c, { sample=false } = {}) {
  if(!c || !Number.isFinite(c.years)) return null;
  if(c.years < 3) return { ready:false, years:c.years,
    lines:[`Only ${c.years} real year${c.years===1?"":"s"} in the database so far — too few to compare anyone against fairly, so YearKeep does not invent an average.${sample?" This sample is not counted.":""}`] };
  const avg=c.moments/c.years, lines=[];
  if(!sample) lines.push(`Real years here keep ${avg.toFixed(1)} moments on average; this one keeps ${s.total}.`);
  else lines.push(`${c.years} real years keep ${avg.toFixed(1)} moments on average. This sample is not one of them.`);
  if(c.top_category) lines.push(`Across the database, ${c.top_category} is the most-kept kind of moment.`);
  if(c.busiest_month) lines.push(`${MONTHS_FULL[c.busiest_month-1]} is the busiest month on the wall.`);
  return { ready:true, years:c.years, lines };
}
