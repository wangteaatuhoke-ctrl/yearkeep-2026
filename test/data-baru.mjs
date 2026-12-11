// Uji data baru 11 Des 2026 (IWAN: "uji lagi pakai data baru").
// Lima bentuk tahun yang belum pernah dipakai — bukan Maya, bukan uji lama.
// Data uji lokal saja: tidak pernah masuk Database live atau wall.
import { analyze, ringLayout, buildStory, parseMomentLines, readiness } from "../public/insights.js";
import { validateRecap } from "../lib/store.mjs";
let f = 0;
const check = (n, ok, x = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${n}${x ? " — " + x : ""}`); if (!ok) f++; };
const M = (title, category, month, extra = {}) =>
  ({ title, category, month, metric_label: "", metric_value: null, note: "", highlight: false, ...extra });

export const PENUH = { name: "Rani Puspita", handle: "", headline: "Twelve months, none of them blank", moments: [
  M("Reopened the bakery after the flood", "Work", 1, { metric_value: 18, metric_label: "days closed", note: "Neighbours carried the ovens back in." }),
  M("First sourdough class sold out", "Build", 2, { metric_value: 24, metric_label: "seats" }),
  M("Learned to cost a recipe properly", "Learn", 3),
  M("Morning swims before opening", "Health", 4, { metric_value: 61, metric_label: "swims" }),
  M("Mother moved two streets away", "Family", 5, { highlight: true, note: "Sunday lunch stopped being a trip." }),
  M("Built the pre-order notebook system", "Build", 6),
  M("Cleared the equipment loan", "Money", 7, { metric_value: 4, metric_label: "months early" }),
  M("Night train to see my sister", "Travel", 8),
  M("Hired a second baker", "Build", 9, { highlight: true }),
  M("Market stall every Saturday", "Build", 10, { metric_value: 312, metric_label: "loaves a month" }),
  M("Recipe zine for regulars", "Build", 10),
  M("Oven repaired, not replaced", "Work", 10),
  M("Ran the river path end to end", "Health", 11),
  M("Closed for a full quiet week", "Life", 12, { note: "On purpose this time." }),
]};
export const SEDIKIT = { name: "Bimo", handle: "", headline: "", moments: [
  M("Moved into the small flat by the station", "Life", 3, { note: "One room, good light." }),
]};
export const DUA = { name: "Sinta", handle: "", headline: "", moments: [
  M("Passed the driving test", "Learn", 2),
  M("Drove my father to his old village", "Family", 9, { highlight: true }),
]};
export const MENUMPUK = { name: "Dewi Lestari", handle: "", headline: "March did everything", moments: [
  ...["Signed the lease", "Painted the studio", "First client signed", "Bought the big table",
      "Website went live", "Hired an assistant", "First invoice paid", "Opened the doors",
      "Neighbourhood open house"].map((t, i) =>
    M(t, i % 3 ? "Build" : "Work", 3, { highlight: i === 7, note: i === 7 ? "The day it became real." : "" })),
  M("A quiet stocktake", "Money", 11, { metric_value: 9, metric_label: "months open" }),
]};
const JUDUL_PANJANG = "Finished restoring my grandfather's 1972 motorcycle with my daughter, one Sunday at a time, and rode it to the coast".slice(0, 120);
export const PANJANG = { name: "Agus Salim Wijaya Kusuma", handle: "",
  headline: "The year a rusted motorcycle, a patient daughter and fifty Sundays taught me that slow work is still work worth keeping".slice(0, 120),
  moments: [
    M(JUDUL_PANJANG, "Family", 8, { highlight: true, metric_value: 50, metric_label: "Sundays in the garage",
      note: "We labelled every bolt in jam jars, argued about the paint for a month, found the original badge in a biscuit tin, and on the last Sunday she kicked it over herself while the whole street pretended not to watch from their porches.".slice(0, 280) }),
    M("Found the workshop manual in a second-hand stall two towns away, misfiled under cookbooks", "Learn", 2),
    M("Savings jar for parts finally emptied", "Money", 6),
    M("First long ride without a single stop for repairs, tools untouched in the bag", "Travel", 10),
  ]};
export const CAMPURAN = { name: "Tari", handle: "", headline: "", moments: [
  M("Shipped the clinic queue app", "Build", 1), M("Weekend with the twins", "Family", 3),
  M("Rebuilt the queue app offline-first", "Build", 5), M("Father's surgery went well", "Family", 7, { highlight: true }),
  M("Swam every week for a season", "Health", 9), M("Ferry to the small islands", "Travel", 11),
]};

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [n, r] of Object.entries({ PENUH, SEDIKIT, DUA, MENUMPUK, PANJANG, CAMPURAN }))
    check(`${n}: lolos validasi server apa adanya`, !validateRecap(r).error
      && validateRecap(r).value.moments.length === r.moments.length
      && validateRecap(r).value.moments.every((m, i) => m.title === r.moments[i].title));

  const p = analyze(PENUH.moments), pr = ringLayout(PENUH.moments);
  check("penuh: 14 momen, 12 bulan terisi, streak 12, tidak ada bulan kosong",
    p.total === 14 && p.quiet === 0 && p.streak === 12 && pr.dots.length === 14 && pr.months.every(m => m.count >= 1));
  check("penuh: busiest October (3, unik), archetype Builder dari 5 Build",
    p.busiest === "October" && p.busiestCount === 3 && p.archetype.name === "The Builder"
    && p.dominant.category === "Build" && p.dominant.count === 5, `${p.archetype.name} ${p.shape}`);
  check("penuh: angka teratas 312 loaves, titik balik highlight pertama (Mei)",
    p.top.metric_value === 312 && p.turningPoint.month === 5 && p.highlights === 2);
  check("penuh: story 6 slide, semua dari data ini",
    buildStory(PENUH).length === 6 && buildStory(PENUH).some(s => s.title.includes("312")));

  const s1 = analyze(SEDIKIT.moments), st1 = buildStory(SEDIKIT);
  check("sedikit: 1 momen = Still Taking Shape, tanpa drama karangan",
    s1.archetype.name === "Still Taking Shape" && s1.shape === "A short record, honestly kept.");
  check("sedikit: tidak ada '1 moments' dan tidak ada bulan tersibuk dari 1 momen",
    !s1.lines.join(" ").includes("1 moments") && !st1.map(s => s.title + s.body).join(" ").includes("1 moments")
    && !s1.lines.join(" ").includes("all happened at once"), s1.lines.join(" | "));
  check("sedikit: story pendek jujur (tanpa slide bentuk/angka)",
    st1.length === 4 && !st1.some(s => s.kicker === "The number worth keeping"));
  const s2 = analyze(DUA.moments);
  check("dua momen: seri bulan bukan busiest, highlight tetap titik balik",
    s2.busiest === null && s2.turningPoint.month === 9 && s2.archetype.name === "Still Taking Shape");

  const c = analyze(MENUMPUK.moments), cr = ringLayout(MENUMPUK.moments);
  const keys = cr.dots.map(d => `${d.x},${d.y}`);
  check("menumpuk: 9 di Maret + 1, busiest March, bentuk bursts/front-loaded jujur",
    c.busiest === "March" && c.busiestCount === 9 && c.quiet === 10, c.shape);
  check("menumpuk: setiap titik punya posisi sendiri (tidak ada yang tertutup persis)",
    new Set(keys).size === cr.dots.length, keys.join(" "));
  const centre = cr.dots.map(d => Math.hypot(d.x - 110, d.y - 110));
  check("menumpuk: tidak ada titik menimpa tulisan 2026 di tengah (jarak >= 30)",
    Math.min(...centre) >= 30, `terdekat ${Math.min(...centre).toFixed(1)}`);
  const padat = ringLayout(Array.from({ length: 40 }, (_, i) => M("Moment " + i, "Life", 6)));
  check("ekstrem sah: 40 momen satu bulan tetap 40 posisi unik di dalam ring",
    new Set(padat.dots.map(d => `${d.x},${d.y}`)).size === 40
    && padat.dots.every(d => d.x > 0 && d.x < 220 && d.y > 0 && d.y < 220
      && Math.hypot(d.x - 110, d.y - 110) >= 30));

  check("panjang: judul panjang + catatan panjang utuh di ring/story/insight",
    ringLayout(PANJANG.moments).dots.find(d => d.month === 8).title === JUDUL_PANJANG
    && buildStory(PANJANG).some(s => s.title === JUDUL_PANJANG)
    && analyze(PANJANG.moments).lines.join(" ").includes("1972 motorcycle"),
    `judul ${JUDUL_PANJANG.length} karakter`);

  const x = analyze(CAMPURAN.moments);
  check("campuran seri 2-2: tidak mengarang kategori dominan",
    !x.dominant && !x.lines.join(" ").includes("that is where the year went"),
    `${x.archetype.name} | ${x.lines.join(" | ")}`);
  check("campuran: archetype netral, bukan milik salah satu yang seri",
    !["The Builder", "The Keeper"].includes(x.archetype.name), x.archetype.name);
  check("readiness 2 kategori: tidak bilang 'satu jenis tahun'",
    !readiness(CAMPURAN.moments.slice(0, 4)).nudges.join(" ").includes("one kind of year"),
    readiness(CAMPURAN.moments.slice(0, 4)).nudges.join(" "));

  const imp = parseMomentLines([
    "March | Build | *Opened the studio | the whole street came",
    "11 | A quiet stocktake",
    "Sept | Health | River swims",
    "13 | Bulan tidak ada",
    "June |  ",
    "",
    "December | Family | Lunch at mother's | with | pipes in the note",
  ].join("\n"));
  check("impor baru: 4 baris sah (termasuk Sept), highlight+kategori+catatan pipa utuh",
    imp.moments.length === 4 && imp.moments[0].highlight && imp.moments[0].category === "Build"
    && imp.moments[2].month === 9 && imp.moments[3].note === "with | pipes in the note"
    && imp.moments[1].category === "Life");
  check("impor baru: baris rusak disebut nomornya, tidak ditebak (4, 5)",
    imp.errors.length === 2 && imp.errors[0].startsWith("Line 4")
    && imp.errors[1].startsWith("Line 5"), imp.errors.join(" | "));

  console.log(f ? `\n${f} FAILURE(S)` : "\nALL PASS");
  if (f) process.exit(1);
}
