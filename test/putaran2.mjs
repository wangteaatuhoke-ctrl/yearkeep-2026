import { spawn } from "node:child_process";
import { analyze, SAMPLE, ringLayout, buildStory, parseMomentLines, readiness, communityContext } from "../public/insights.js";
let f=0; const check=(n,ok)=>{console.log(`${ok?"PASS":"FAIL"} ${n}`); if(!ok)f++;};
const rl=ringLayout(SAMPLE.moments);
check("ring: 12 bulan, 10 titik, Januari di atas", rl.months.length===12&&rl.dots.length===10&&rl.dots[0].x===110&&rl.dots[0].y===26);
const oct=rl.dots.filter(d=>d.month===10);
check("ring: 3 momen Oktober melangkah ke dalam, highlight lebih besar",
  oct.length===3&&new Set(oct.map(d=>d.x+","+d.y)).size===3&&rl.dots.filter(d=>d.highlight).every(d=>d.r>6.5));
check("ring kosong tidak crash", ringLayout([]).dots.length===0);
const st=buildStory(SAMPLE);
check("story sample 6 slide, ring+turning point+angka", st.length===6&&st[1].visual==="ring"&&/turning/i.test(st[3].kicker)&&/412/.test(st[4].title));
const sparse=buildStory({name:"Uji",moments:[{title:"a",category:"Life",month:1},{title:"b",category:"Life",month:6}]});
check("story tipis lebih pendek+jujur", sparse.length===4&&/beginning, honestly/.test(sparse.at(-1).body));
const imp=parseMomentLines("October | Build | *Shipped it | quiet day\n10 | Plain one\nbukan bulan | x\n\nFeb | Family | Trip");
check("impor: 3 momen, highlight+kategori+catatan", imp.moments.length===3&&imp.moments[0].highlight&&imp.moments[0].category==="Build"&&imp.moments[0].note==="quiet day"&&imp.moments[1].category==="Life");
check("impor: baris rusak disebut nomornya", imp.errors.length===1&&/Line 3/.test(imp.errors[0]));
check("readiness kosong+tipis+siap", readiness([]).label==="Nothing kept yet"
  && readiness(SAMPLE.moments.slice(0,2)).nudges.length>0 && readiness(SAMPLE.moments).label==="Ready to keep");
const s=analyze(SAMPLE.moments);
check("konteks DB <3 tahun: tanpa rata-rata karangan",
  communityContext(s,{years:1,moments:2},{sample:true}).ready===false
  && /does not invent an average/.test(communityContext(s,{years:1,moments:2},{sample:true}).lines[0]));
check("konteks DB >=3: rata-rata nyata", communityContext(s,{years:4,moments:20,top_category:"Build",busiest_month:10}).lines[0].includes("5.0"));
check("konteks DB null aman", communityContext(s,null)===null);
const port=8897, base=`http://localhost:${port}`;
const srv=spawn("node",["server.mjs"],{env:{...process.env,PORT:port},stdio:"ignore"});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(let i=0;i<30;i++){try{await fetch(base);break}catch{await wait(200)}}
 const home=await (await fetch(base)).text();
 check("beranda: impor+readiness+OG+skip", home.includes('id="importText"')&&home.includes('id="readiness"')&&home.includes('og:title')&&home.includes('class="skip"'));
 const c=await (await fetch(base+"/api/recaps",{method:"POST",headers:{"content-type":"application/json"},
   body:JSON.stringify({name:"Uji",moments:[{title:"x",category:"Build",month:10,highlight:true},{title:"y",category:"Build",month:10},{title:"z",category:"Life",month:2}]})})).json();
 const w=await (await fetch(base+"/api/recaps")).json();
 check("distribusi DB: by_month Okt=2 Feb=1, by_category Build=2",
   w.community.by_month[9]===2&&w.community.by_month[1]===1&&w.community.by_category.Build===2);
 const one=await (await fetch(base+"/api/recaps/"+c.recap.id)).json();
 check("endpoint recap membawa community, tanpa token", one.community.years===1&&!JSON.stringify(one).includes("edit_token"));
 const app=await (await fetch(base+"/app.js")).text();
 check("app: ring+story keyboard+tanpa CDN", app.includes("ringSVG")&&app.includes("ArrowRight")&&app.includes("Escape")&&!app.includes("http://")&&!app.includes("cdn"));
 await fetch(base+"/api/recaps",{method:"POST",headers:{"content-type":"application/json"},
   body:JSON.stringify({name:"Seri",moments:[{title:"a",category:"Life",month:2}]})});
 const w2=await (await fetch(base+"/api/recaps")).json();
 check("seri agregat: kategori+bulan seri tidak diklaim pemenang", w2.community.top_category===null&&w2.community.busiest_month===null);
} finally { srv.kill(); }
console.log(f?`\n${f} FAILURE(S)`:"\nALL PASS"); process.exit(f?1:0);
