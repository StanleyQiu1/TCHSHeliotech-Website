const {chromium}=require('playwright');
const [,,url]=process.argv;
(async()=>{const b=await chromium.launch();let fail=0;
for (const [name,vp] of [['desktop',{width:1440,height:900}],['phone',{width:390,height:844}]]){
const p=await b.newPage({viewport:vp});const errs=[];p.on('pageerror',e=>errs.push('pageerror '+e.message));
p.on('response',r=>{if(r.status()>=400&&!/jsdelivr|jspm|unpkg|googleapis|gstatic/.test(r.url()))errs.push(r.status()+' '+r.url())});
await p.goto(url);await p.waitForTimeout(1500);
const H=await p.evaluate(()=>document.documentElement.scrollHeight);
for(let y=0;y<H;y+=vp.height*.5){await p.evaluate(v=>scrollTo(0,v),y);await p.waitForTimeout(150);}
await p.waitForTimeout(800);
const r=await p.evaluate(()=>{
const out={overflow:document.documentElement.scrollWidth-innerWidth,broken:[],lexendBody:[],emdash:[],missingAlt:[],headerMismatch:0};
document.querySelectorAll('img').forEach(im=>{if(!im.hasAttribute('alt'))out.missingAlt.push(im.getAttribute('src'));if(im.complete&&im.getAttribute('src')&&im.naturalWidth===0)out.broken.push(im.getAttribute('src'));});
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const seen=new Set();
while(n=w.nextNode()){const t=n.textContent.trim();if(!t)continue;const e=n.parentElement;if(seen.has(e)||e.closest('script,style,.visually-hidden'))continue;seen.add(e);
if(t.includes('—'))out.emdash.push(t.slice(0,60));
const cs=getComputedStyle(e);const words=e.textContent.trim().split(/\s+/).length;
if(cs.fontFamily.includes('Lexend')&&words>9&&!e.closest('nav,.site-header,.site-footer'))out.lexendBody.push(t.slice(0,60));}
if(!document.querySelector('.site-header .nav-toggle'))out.headerMismatch=1;
if(!document.querySelector('.site-footer .footer-wordmark'))out.headerMismatch=1;
return out;});
const bad=errs.length||r.overflow>0||r.broken.length||r.lexendBody.length||r.emdash.length||r.missingAlt.length||r.headerMismatch;
if(bad)fail=1;
console.log(name,bad?'FAIL':'PASS',JSON.stringify({errors:errs.slice(0,6),...r}));await p.close();}
await b.close();process.exit(fail);})();
