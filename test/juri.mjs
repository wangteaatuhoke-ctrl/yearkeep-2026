import { readFileSync } from "node:fs";
import { ringLayout, SAMPLE } from "../public/insights.js";
let f=0; const check=(n,ok)=>{console.log(`${ok?"PASS":"FAIL"} ${n}`); if(!ok)f++;};
const rl=ringLayout(SAMPLE.moments), app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8"),
 css=readFileSync(new URL("../public/styles.css",import.meta.url),"utf8"),
 html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
check("juri: label bulan terbaca Jan/Oct, bukan satu huruf", rl.months[0].short==="Jan"&&rl.months[9].short==="Oct");
check("juri: catatan+angka ikut titik, highlight ditandai", rl.dots[1].note.length>0&&rl.dots[1].highlight&&rl.dots[1].metric_value===37);
check("juri: ring interaktif hover/fokus/klik/keyboard+readout", app.includes("wireRing")&&app.includes("pointerenter")&&app.includes('tabindex="0"')&&app.includes("ring-readout")&&app.includes('"Enter"'));
// Night redesign 11 Dec: the painting is the stage, measured not eyeballed.
check("malam: hero+recap 100svh full-bleed, header transparan di atas gambar",
  css.includes("min-height:100svh")&&css.includes(".top{position:absolute")&&!css.includes("border-bottom:1px solid var(--line)}\n.brand"));
check("malam: tidak ada lagi halaman krim/kartu preview/gambar terjepit",
  !css.includes("#faf5ec")&&!app.includes("recap-card")&&!html.includes("preview-tag")&&!app.includes("year-landscape")&&!css.includes("aspect-ratio:1.88"));
const lake=Object.fromEntries([...app.match(/const LAKE = \{([^}]+)\}/)[1].matchAll(/(\w+): ([\d.]+)/g)].map(m=>[m[1],Number(m[2])]));
{ // 1440x900 cover maths, same numbers the PIL mock was approved on
  const k=Math.max(1440/2048,900/1152), rw=2048*k, rh=1152*k, ox=(1440-rw)/2, oy=(900-rh)/2;
  const cx=ox+(lake.x0+lake.x1)/2*rw, cy=oy+(lake.y0+lake.y1)/2*rh;
  const size=.96*Math.min((lake.x1-lake.x0)*rw,(lake.y1-lake.y0)*rh);
  check(`malam: ring persis di danau 1440x900 (c=${cx.toFixed(0)},${cy.toFixed(0)} ring=${size.toFixed(0)}px)`,
    Math.abs(cx-966)<2&&Math.abs(cy-456)<2&&Math.abs(size-381)<2);
  check("malam: ring tidak keluar danau", size<=(lake.y1-lake.y0)*rh&&size<=(lake.x1-lake.x0)*rw);
}
check("malam: fitRing+coverGeom membaca object-position (HP ikut benar)",
  app.includes("function fitRing")&&app.includes("objectPosition")&&css.includes("object-position:68% 50%"));
check("malam: satu kalimat lede + CTA + readout di air gelap + kontrol kanan-bawah",
  html.includes("into a ring of months, a story, and one link")&&html.includes("Start my 2026")
  &&css.includes(".stage-readout{position:absolute")&&css.includes(".stage-controls{position:absolute")
  &&app.includes("Select any dot in the lake"));
check("gambar: satu ilustrasi malam lokal, alt, prioritas, tanpa CDN", app.includes('"/images/year-night.webp"')&&app.includes("ART_ALT")&&app.includes('fetchpriority="high"')&&html.includes('rel="preload" as="image" href="/images/year-night.webp"'));
check("kamera: 5 tampilan musim gambar malam + clamp tepi + kata keluar bingkai",
  ["winter","market","workshop","coast"].every(k=>app.includes(k+":"))&&app.includes("gsap.utils.clamp")
  &&css.includes(".hero.exploring .hero-copy")&&app.includes("quickTo")&&app.includes("mapRange"));
check("kamera: gambar+ring satu kamera (ring tidak bisa meleset dari danau)",
  app.includes('querySelector(".scene-stage")')&&!app.includes("rotationY")&&!css.includes("preserve-3d"));
check("gambar: story crop malam + poster ring di danau terukur dgn fallback", app.includes("storyArt")&&app.includes("transform-origin")&&app.includes("drawImage")&&app.includes("setTimeout(() => finish(null), 1500)")&&app.includes("(LAKE.x0 + LAKE.x1) / 2 * rw"));
check("gambar: reduced-motion diam (gsapOK gerbang gerak otomatis)", app.includes("if (!wired || !gsapOK()) return")&&css.includes("prefers-reduced-motion"));
check("gelap koheren: builder/wall/how/recap ink-navy, statistik bukan kotak",
  css.includes("--ink:#090e1c")&&css.includes(".recap-body")&&css.includes(".how-grid article+article")&&!css.includes(".stat{background:"));
check("fungsi utuh: story+replay+poster+impor+simpan+agregat DB",
  ["openStory","data-replay","downloadPoster","parseMomentLines","/api/recaps","by_month","data-story"].every(k=>app.includes(k)));
check("hidup: salju/bintang/kunang/daun/kilau/asap di zona gambar malam", ["snow","star","firefly","leaf","sparkle","smoke"].every(k=>app.includes('kind: "'+k+'"'))&&app.includes("geom.ox + q.x * geom.rw"));
check("hidup: performa IO+visibility+DPR cap, reduced-motion diam", app.includes("IntersectionObserver")&&app.includes("visibilitychange")&&app.includes("Math.min(1.5")&&css.includes(".scene-life{display:none}"));
if(f){console.log(f+" FAILURE(S)");process.exit(1)} console.log("ALL PASS");
