import { spawn } from "node:child_process";
import { analyze, SAMPLE, PROMPTS } from "../public/insights.js";
let f=0; const check=(n,ok)=>{console.log(`${ok?"PASS":"FAIL"} ${n}`); if(!ok)f++;};
const s=analyze(SAMPLE.moments);
check("sample 10 momen, busiest Oktober unik (3)", s.total===10 && s.busiest==="October" && s.busiestCount===3);
check("archetype Builder dari kategori dominan", s.archetype.name==="The Builder" && s.dominant.category==="Build");
check("turning point = highlight pertama Feb", s.turningPoint.month===2);
check("3 baris insight terhitung", s.lines.length===3);
const tie=analyze([{title:"a",category:"Life",month:1},{title:"b",category:"Life",month:6}]);
check("seri bulan tidak diklaim busiest + sparse jujur", tie.busiest===null && tie.archetype.name==="Still Taking Shape");
check("kosong tidak crash", analyze([]).total===0);
check("8 prompt terpandu", PROMPTS.length===8);
const port=8898, base=`http://localhost:${port}`;
const srv=spawn("node",["server.mjs"],{env:{...process.env,PORT:port},stdio:"ignore"});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(let i=0;i<30;i++){try{await fetch(base);break}catch{await wait(200)}}
 const home=await (await fetch(base)).text();
 check("beranda: prompt+dbStrip+link sample, tanpa demoBtn", home.includes('id="prompts"')&&home.includes('id="dbStrip"')&&home.includes('/r/sample')&&!home.includes("demoBtn"));
 const ins=await fetch(base+"/insights.js");
 check("insights.js disajikan sbg JS", ins.ok && /javascript/.test(ins.headers.get("content-type")));
 let w=await (await fetch(base+"/api/recaps")).json();
 check("agregat kosong jujur 0", w.community.years===0 && w.community.moments===0 && w.community.top_category===null);
 await fetch(base+"/api/recaps",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name:"Uji",moments:[{title:"x",category:"Build",month:10,highlight:true},{title:"y",category:"Build",month:10},{title:"z",category:"Life",month:2}]})});
 w=await (await fetch(base+"/api/recaps")).json();
 check("agregat DB: 1 thn/3 momen/1 hl/Build/Okt", w.community.years===1&&w.community.moments===3&&w.community.highlights===1&&w.community.top_category==="Build"&&w.community.busiest_month===10);
 check("sample tidak masuk wall/agregat", w.recaps.length===1 && w.recaps[0].name==="Uji");
 const app=await (await fetch(base+"/app.js")).text();
 check("poster+label sample ada di app", app.includes("downloadPoster")&&app.includes("Sample recap — invented"));
} finally { srv.kill(); }
console.log(f?`\n${f} FAILURE(S)`:"\nALL PASS"); process.exit(f?1:0);
