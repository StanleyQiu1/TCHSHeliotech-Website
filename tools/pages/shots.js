const {chromium}=require('playwright');
const [,,url,out,...fr]=process.argv;
(async()=>{const b=await chromium.launch();
for (const [name,vp] of [['d',{width:1440,height:900}],['m',{width:390,height:844}]]){
const p=await b.newPage({viewport:vp});const errs=[];p.on('pageerror',e=>errs.push(e.message));
p.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+r.url())});
await p.goto(url);await p.waitForTimeout(1800);
const H=await p.evaluate(()=>document.documentElement.scrollHeight);const vh=vp.height;
let i=0;for(let y=0;y<H;y+=vh*.5){await p.evaluate(v=>scrollTo(0,v),y);await p.waitForTimeout(350);}
await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(500);
for(let y=0;y<H && i<40;y+=Math.round(vh*.8)){await p.evaluate(v=>scrollTo(0,v),y);await p.waitForTimeout(700);await p.screenshot({path:`${out}-${name}-${String(i).padStart(2,'0')}.png`});i++;}
const info=await p.evaluate(()=>({ovf:document.documentElement.scrollWidth-innerWidth,broken:[...document.images].filter(im=>im.complete&&im.naturalWidth===0&&im.getAttribute('src')).map(im=>im.getAttribute('src')).slice(0,5)}));
console.log(name,JSON.stringify(info),errs.filter(e=>!/jsdelivr|jspm|unpkg|googleapis|gstatic/.test(e)).slice(0,8));await p.close();}
await b.close();})();
