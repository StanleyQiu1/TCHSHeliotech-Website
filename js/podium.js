var g={width:1.26,depth:1.4,gap:.07},S=[{x:0,h:1},{x:-(g.width+g.gap),h:.66},{x:g.width+g.gap,h:.4}],G={radius:.32,height:1.38},H={lag:.55,rise:.5,travel:1.1,lead:.12,fall:.7,hold:.05},E={x:.26,y:.16,z:.3,shimmer:.012},Ft=.3,ft=.7,pt=.45,$=32,$t=Math.max(...S.map(t=>t.h))+G.height+E.y+E.shimmer,U={x:Math.max(...S.map(t=>Math.abs(t.x)))+G.radius*(1+ft)+E.x+E.shimmer,z:E.z+E.shimmer},dt=t=>Math.min(1,Math.max(0,t)),ut=(t,o,e)=>t+(o-t)*e,de=(t,o,e)=>{let n=dt((e-t)/(o-t));return n*n*(3-2*n)},fe=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,pe=t=>1-Math.pow(1-t,3);function Gt(t){return Math.min(2,Math.max(0,(Number(t)||1)-1))}function Vt(t){let o=0;for(let e of S){let n=Math.max(0,Math.abs(t-e.x)-g.width/2);o=Math.max(o,e.h*(1-de(0,pt,n)))}return o}var me={inOut:fe,out:pe};function Yt(t){let o={x:S[t].x,w:0},e=[],n=[{t:-1/0,x:o.x,w:0}],s=t,i=-1/0,r=h=>{let a=h-H.lag-.25,d=0;for(;d<n.length-2&&n[d+1].t<a;)d++;d&&(n=n.slice(d))},c=h=>{let a=n[n.length-1],d=a.x===o.x&&a.w===o.w;d||(i=h),d&&n.length>1&&n[n.length-2].x===o.x&&n[n.length-2].w===o.w?a.t=h:n.push({t:h,x:o.x,w:o.w}),r(h)},f=h=>{for(let a of e){if(h<a.start)continue;a.from===void 0&&(a.from=o[a.prop]);let d=a.dur>0?dt((h-a.start)/a.dur):1;o[a.prop]=ut(a.from,a.to,me[a.ease](d)),d>=1&&(a.done=!0)}e=e.filter(a=>!a.done),c(h)},u=(h,a)=>{s=h,e=[];let d=S[h].x-o.x,b=Math.abs(d)>1e-4,M=Math.max(.08,H.rise*(1-o.w));e.push({prop:"w",to:1,start:a,dur:M,ease:"out"});let C=a+M,T;if(b){let A=H.travel*(.7+.3*Math.min(1,Math.abs(d)/(2*(g.width+g.gap)))),x=a+H.lead,y=x+A;e.push({prop:"x",to:S[h].x,start:x,dur:A,ease:"inOut"});let V=Math.max(C+H.hold,y-H.fall+.1);e.push({prop:"w",to:0,start:V,dur:H.fall,ease:"inOut"}),T=y-a}else{let A=C+H.hold;e.push({prop:"w",to:0,start:A,dur:H.fall,ease:"inOut"}),T=A+H.fall*.45-a}return Math.max(0,T+H.lag*.45)},m=(h,a=0)=>{s=h,e=[],o.x=S[h].x,o.w=0,n=[{t:a,x:o.x,w:0}],i=-1/0},l=(h,a)=>{let d=h-a*H.lag,b=n.length-1;for(;b>0&&n[b].t>d;)b--;let M=n[b],C=n[b+1];if(!C||!Number.isFinite(M.t)||d<=M.t)return{x:M.x,w:M.w};let T=dt((d-M.t)/(C.t-M.t));return{x:ut(M.x,C.x,T),w:ut(M.w,C.w,T)}};return{state:o,tick:f,go:u,settle:m,lagged:l,trail:(h,a)=>{for(let d=0;d<$;d++){let b=l(h,d/($-1));a[d*2]=b.x,a[d*2+1]=b.w}return a},busy:h=>e.length>0||h-i<H.lag+.05,target:()=>s}}import{AdditiveBlending as Jt,BufferAttribute as yt,BufferGeometry as Ce,CanvasTexture as oe,Color as R,DirectionalLight as gt,ExtrudeGeometry as ze,Fog as Se,HemisphereLight as ke,Mesh as J,MeshBasicMaterial as vt,MeshStandardMaterial as te,NeutralToneMapping as Te,PerspectiveCamera as He,PlaneGeometry as ne,Points as Pe,Scene as Ae,ShaderMaterial as Ee,SRGBColorSpace as bt,Vector3 as I,WebGLRenderer as Le}from"three";function xe(t){let o=t>>>0;return()=>{o=o+1831565813>>>0;let e=o;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}var Zt=G.height,it=(t,...o)=>({kind:"tube",density:t,keys:o.map(([e,n,s,i,r])=>({x:e,y:n,z:s,rx:i,rz:r}))}),xt=(t,o,e,n,s,i,r)=>({kind:"ellipsoid",density:t,c:{x:o,y:e,z:n},r:{x:s,y:i,z:r}}),q={cy:Zt-.115,rx:.095,ry:.115,rz:.108},mt={y:q.cy+.008,half:.034,nz:.2};function Bt(t){let o=t;return[it(1,[o*.196,1.04,0,.04,.04],[o*.226,.81,0,.034,.034],[o*.236,.58,.02,.024,.024]),xt(.5,o*.239,.535,.022,.026,.046,.022),it(1,[o*.07,.64,0,.062,.062],[o*.076,.33,0,.044,.046],[o*.078,.07,0,.028,.03]),xt(.38,o*.078,.03,.04,.034,.03,.07)]}var st=[xt(1,0,q.cy,.005,q.rx,q.ry,q.rz),it(1,[0,1.15,0,.038,.038],[0,1.1,0,.044,.044]),it(1,[0,1.1,0,.06,.05],[0,1.065,0,.19,.075],[0,.98,0,.17,.085],[0,.84,0,.134,.075],[0,.72,0,.11,.066],[0,.63,0,.128,.075],[0,.55,0,.115,.07]),...Bt(-1),...Bt(1)],K=(t,o)=>Math.PI*(3*(t+o)-Math.sqrt((3*t+o)*(t+3*o)));function we(t){if(t.kind==="ellipsoid"){let{x:e,y:n,z:s}=t.r,i=1.6075,r=4*Math.PI*Math.pow((Math.pow(e*n,i)+Math.pow(e*s,i)+Math.pow(n*s,i))/3,1/i);return[{part:t,area:r*t.density}]}let o=[];for(let e=0;e<t.keys.length-1;e++){let n=t.keys[e],s=t.keys[e+1],i=Math.hypot(s.x-n.x,s.y-n.y,s.z-n.z),r=(K(n.rx,n.rz)+K(s.rx,s.rz))/2;o.push({part:t,a:n,b:s,area:i*r*t.density})}return o}var Dt=t=>.82+.18*(1-Math.pow(Math.min(1,Math.abs(t)),1.4));function Nt(t,o){let{a:e,b:n}=t,s=Math.max(K(e.rx,e.rz),K(n.rx,n.rz));for(;;){let i=o(),r=K(e.rx+(n.rx-e.rx)*i,e.rz+(n.rz-e.rz)*i);if(o()*s>r)continue;let c=o()*Math.PI*2,f=e.rx+(n.rx-e.rx)*i,u=e.rz+(n.rz-e.rz)*i,m=Math.sin(c)/u,l=Math.cos(c)/f,w=m/Math.hypot(l,m);if(!(o()>Dt(w)))return{x:e.x+(n.x-e.x)*i+Math.cos(c)*f,y:e.y+(n.y-e.y)*i,z:e.z+(n.z-e.z)*i+Math.sin(c)*u,nz:w}}}function Wt(t,o){let{r:e,c:n}=t;for(;;){let s=o()*2-1,i=o()*Math.PI*2,r=Math.sqrt(1-s*s),c={x:r*Math.cos(i),y:s,z:r*Math.sin(i)},f=c.x*e.y*e.z,u=c.y*e.x*e.z,m=c.z*e.x*e.y,l=Math.hypot(f,u,m),w=Math.max(e.x*e.y,e.x*e.z,e.y*e.z);if(o()*w>l)continue;let v=m/l;if(!(o()>Dt(v)))return{x:n.x+c.x*e.x,y:n.y+c.y*e.y,z:n.z+c.z*e.z,nz:v,dir:c}}}var Xt=t=>t.nz>mt.nz&&Math.abs(t.y-mt.y)<mt.half;function Me(t){for(;;){let o=Wt(st[0],t);if(Xt(o))return o}}function jt(t,o=7,e=.03){let n=xe(o),s=st.flatMap(we),i=s.reduce((a,d)=>a+d.area,0),r=new Float32Array(t*3),c=new Float32Array(t*4),f=new Float32Array(t*4),u=Math.round(t*e),m=t-u,l=0,w=(a,d)=>{r[l*3]=a.x+(n()-.5)*.0035,r[l*3+1]=Math.max(0,a.y+(n()-.5)*.0035),r[l*3+2]=a.z+(n()-.5)*.0035;let M=n();c[l*4]=n(),c[l*4+1]=n(),c[l*4+2]=n(),c[l*4+3]=n();let C=Math.min(1,Math.max(0,r[l*3+1]/Zt));f[l*4]=Math.min(1,Math.max(0,.5*(1-C)+.5*n())),f[l*4+1]=.0105+.007*M*M,f[l*4+2]=Math.pow(n(),4),f[l*4+3]=d?1:0,l++},v=0;for(let a of s){let d=m*a.area/i+v,b=Math.min(m-l,Math.round(d));v=d-b;for(let M=0;M<b;M++){let C=a.part.kind==="tube"?Nt(a,n):Wt(a.part,n);w(C,a.part===st[0]&&Xt(C))}}let h=s.find(a=>a.part===st[2]);for(;l<m;)w(Nt(h,n),!1);for(;l<t;)w(Me(n),!0);return{count:t,rest:r,seeds:c,meta:f}}var P=t=>t.toFixed(5),ye=`
float floorHeight(float x) {
    float top = 0.0;
${S.map(t=>`    top = max(top, ${P(t.h)} * (1.0 - smoothstep(0.0, ${P(pt)}, max(0.0, abs(x - ${P(t.x)}) - ${P(g.width/2)}))));`).join(`
`)}
    return top;
}
float floorMask(float z) {
    return 1.0 - smoothstep(${P(g.depth/2)}, ${P(g.depth/2+.15)}, abs(z));
}
`,ge=`
float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
vec4 noised(vec3 x) {
    vec3 p = floor(x);
    vec3 w = fract(x);
    vec3 u = w * w * w * (w * (w * 6.0 - 15.0) + 10.0);
    vec3 du = 30.0 * w * w * (w * (w - 2.0) + 1.0);
    float a = hash(p);
    float b = hash(p + vec3(1.0, 0.0, 0.0));
    float c = hash(p + vec3(0.0, 1.0, 0.0));
    float d = hash(p + vec3(1.0, 1.0, 0.0));
    float e = hash(p + vec3(0.0, 0.0, 1.0));
    float g = hash(p + vec3(1.0, 0.0, 1.0));
    float h = hash(p + vec3(0.0, 1.0, 1.0));
    float i = hash(p + vec3(1.0, 1.0, 1.0));
    float k1 = b - a;
    float k2 = c - a;
    float k3 = e - a;
    float k4 = a - b - c + d;
    float k5 = a - c - e + h;
    float k6 = a - b - e + g;
    float k7 = -a + b + c - d + e - g - h + i;
    float v = -1.0 + 2.0 * (a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z);
    vec3 grad = 2.0 * du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y);
    return vec4(v, grad);
}
vec3 curl(vec3 p) {
    vec4 a = noised(p);
    vec4 b = noised(p + vec3(31.416, 17.13, 5.7));
    vec4 c = noised(p + vec3(7.9, 43.2, 21.1));
    return vec3(c.z - b.w, a.w - c.y, b.y - a.z);
}
vec3 bounded(vec3 v) {
    return v / (1.0 + length(v));
}
`,Ut=()=>`
uniform float uTime;
uniform float uScale;
uniform float uDpr;
uniform vec2 uTrail[${$}];
attribute vec4 aSeed;
attribute vec4 aMeta;
varying vec3 vColor;
varying float vAlpha;
${ge}
${ye}
vec2 trailAt(float d) {
    float at = d * ${P($-1)};
    int i = int(floor(at));
    int j = min(i + 1, ${$-1});
    return mix(uTrail[i], uTrail[j], at - float(i));
}
void main() {
    vec2 tr = trailAt(aMeta.x);
    float w = tr.y;
    float heat = aMeta.z;
    float visor = aMeta.w;
    vec3 rest = position;
    vec3 p = rest;
    p.y *= 1.0 - ${P(Ft)} * w;
    p.xz *= 1.0 + ${P(ft)} * w;
    float spread = w * (0.55 + 0.45 * aSeed.y);
    vec3 field = rest * 1.9 + aSeed.xyz * 9.0 + vec3(uTime * 0.34, uTime * 0.21, -uTime * 0.29);
    vec3 drift = bounded(curl(field) * 1.6);
    vec3 phase = aSeed.zxy * 6.2831 + vec3(uTime * 0.7, uTime * 0.55, uTime * 0.63);
    vec3 shimmerOffset = sin(phase) * ${P(E.shimmer)};
    vec3 push = vec3(drift.x * ${P(E.x)}, (drift.y * 0.6 + 0.4) * ${P(E.y)}, drift.z * ${P(E.z)}) * spread;
    float x = tr.x + p.x;
    float y = floorHeight(x) + p.y;
    vec3 world = vec3(x, y, p.z) + push + shimmerOffset * (1.0 - w);
    world.y = max(world.y, floorHeight(world.x) * floorMask(world.z));
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = aMeta.y * (1.0 + 0.15 * w);
    gl_PointSize = max(size * 1.9 * uScale / -mv.z, 2.6 * uDpr);
    vec3 gold = mix(vec3(1.0, 0.624, 0.11), vec3(1.0, 0.71, 0.28), aSeed.w);
    vec3 hot = vec3(1.0, 0.93, 0.74);
    vec3 col = mix(gold, hot, smoothstep(0.35, 0.95, heat));
    col = mix(col, vec3(1.0, 0.82, 0.5), 0.15 * w);
    vec3 cool = vec3(0.1, 0.28, 1.0);
    col = mix(col, cool, visor);
    vColor = col;
    vAlpha = (mix(0.17 + 0.4 * heat, 0.34, visor)) * (1.0 - 0.3 * w);
}
`,qt=`
varying vec3 vColor;
varying float vAlpha;
void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c) * 4.0;
    if (r2 > 1.0) discard;
    float a = (exp(-r2 * 11.0) * 0.85 + exp(-r2 * 3.0) * 0.14) * vAlpha;
    gl_FragColor = vec4(vColor, a);
}
`;var Kt={0:{w:938,d:"M469 680C179 680 42 569 42 335C42 100 180 -11 469 -11C759 -11 895 100 895 335C895 569 759 680 469 680ZM469 506C645 506 691 471 691 337C691 200 644 163 468 163C293 163 246 199 246 336C246 470 293 506 469 506Z"},1:{w:445,d:"M381 0V669H137L7 497H175V0Z"},2:{w:935,d:"M758 0 893 174H248V216C248 250 264 261 311 261H637C794 261 887 336 887 465C887 597 789 669 601 669H210L76 495H624C667 495 687 482 687 451C687 421 668 409 625 409H298C136 409 48 342 48 218V0Z"},3:{w:911,d:"M598 0C778 0 869 63 869 188C869 255 843 304 790 339C835 373 856 419 856 481C856 605 770 669 602 669H177L42 495H605C643 495 659 482 659 453C659 424 643 409 611 409H313L199 262H613C646 262 663 248 663 219C663 189 644 174 606 174H140L9 0Z"},4:{w:960,d:"M563 0H762V80H830L954 246H762V554C762 644 724 681 651 681C624 681 588 671 558 647L72 251C-3 190 19 80 128 80H563ZM336 246 563 430V246Z"},5:{w:898,d:"M580 0C763 0 857 73 857 209C857 341 768 410 607 410H283V495H700L834 669H77V262H593C634 262 653 247 653 216C653 187 636 174 592 174H175L42 0Z"},6:{w:971,d:"M412 495H743L877 669H444C202 669 42 527 42 313C42 98 202 -11 524 -11C791 -11 929 65 929 214C929 336 836 408 678 408H260C284 465 336 495 412 495ZM256 254H667C715 254 732 244 732 220C732 179 682 163 544 163C366 163 284 186 256 254Z"},7:{w:845,d:"M374 0 806 508C869 583 828 669 722 669H143L12 495H532L102 0Z"},8:{w:953,d:"M639 0C819 0 910 64 910 189C910 255 884 308 833 343C875 376 897 423 897 481C897 601 802 669 634 669H317C151 669 55 601 55 480C55 420 79 374 127 342C69 305 42 256 42 187C42 64 133 0 313 0ZM642 262C683 262 704 247 704 217C704 188 683 174 639 174H313C270 174 248 189 248 218C248 246 270 262 309 262ZM645 495C682 495 702 481 702 454C702 427 681 409 649 409H304C272 409 250 427 250 454C250 481 271 495 307 495Z"},9:{w:971,d:"M535 174H238L104 0H526C766 0 929 142 929 354C929 571 771 680 456 680C181 680 42 602 42 446C42 331 144 259 308 259C459 259 593 268 714 286C693 214 630 174 535 174ZM320 414C260 414 239 424 239 454C239 494 285 506 446 506C618 506 686 491 710 427C608 418 471 414 320 414Z"}};import{BoxGeometry as ve,ShapePath as be,Vector3 as wt}from"three";function Mt(t,o,e,n,s){let i=n*2+1,r=Math.min(t/2,o/2,e/2,s),c=new ve(1,1,1,i,i,i).toNonIndexed();c.deleteAttribute("uv");let f=c.attributes.position.array,u=c.attributes.normal.array,m=.5/i,l=new wt(t,o,e).divideScalar(2).subScalar(r),w=new wt,v=new wt;for(let h=0;h<f.length;h+=3)w.fromArray(f,h),v.set(w.x-Math.sign(w.x)*m,w.y-Math.sign(w.y)*m,w.z-Math.sign(w.z)*m).normalize(),f[h]=l.x*Math.sign(w.x)+v.x*r,f[h+1]=l.y*Math.sign(w.y)+v.y*r,f[h+2]=l.z*Math.sign(w.z)+v.z*r,u[h]=v.x,u[h+1]=v.y,u[h+2]=v.z;return c}function Qt(t){let o=new be,e=t.match(/[MLHVCZ]|-?\d*\.?\d+/g)||[],n="",s=0,i=0,r=0,c=()=>Number(e[r++]);for(;r<e.length;)if(/[MLHVCZ]/.test(e[r])&&(n=e[r++]),n==="M")s=c(),i=c(),o.moveTo(s,i),n="L";else if(n==="L")s=c(),i=c(),o.lineTo(s,i);else if(n==="H")s=c(),o.lineTo(s,i);else if(n==="V")i=c(),o.lineTo(s,i);else if(n==="C"){let[f,u,m,l]=[c(),c(),c(),c()];s=c(),i=c(),o.bezierCurveTo(f,u,m,l,s,i)}else n==="Z"?(o.currentPath&&o.currentPath.closePath(),n=""):r++;return o.toShapes(!0)}var O={ink:new R("#06143f"),deep:new R("#0a2472"),cobalt:new R("#0f3fb5"),tint:new R("#eaf0fc"),amber:new R("#ff9f1c"),gold:new R("#ffad33"),backdrop:new R("#0d359d")},Ie=(t,o,e)=>t.clone().lerp(o,e),Re=24,Oe=48,_e=600;var ct=28,ee={width:g.width*3+.9,depth:g.depth+1.3};function Fe(){let t=document.createElement("canvas");t.width=t.height=128;let o=t.getContext("2d"),e=o.createRadialGradient(64,64,0,64,64,64);e.addColorStop(0,"rgba(2,8,23,0.85)"),e.addColorStop(.45,"rgba(2,8,23,0.4)"),e.addColorStop(1,"rgba(2,8,23,0)"),o.fillStyle=e,o.fillRect(0,0,128,128);let n=new oe(t);return n.colorSpace=bt,n}function $e(){let t=document.createElement("canvas");t.width=t.height=256;let o=t.getContext("2d"),e=o.createRadialGradient(128,128,0,128,128,128);e.addColorStop(0,"rgba(255,255,255,0.9)"),e.addColorStop(.4,"rgba(255,255,255,0.35)"),e.addColorStop(1,"rgba(255,255,255,0)"),o.fillStyle=e,o.fillRect(0,0,256,256);let n=new oe(t);return n.colorSpace=bt,n}function Ge(t,o){let e=new ze(Qt(Kt[t].d),{depth:40,bevelEnabled:!0,bevelThickness:10,bevelSize:8,bevelSegments:2,curveSegments:6}),n=o/669;e.scale(n,n,n),e.computeBoundingBox();let s=e.boundingBox;return e.translate(-(s.min.x+s.max.x)/2,-(s.min.y+s.max.y)/2,-s.min.z),e}function Ve(t,o){let e=new te({color:Ie(O.ink,O.deep,.55),roughness:.46,metalness:.05}),n=new vt({color:O.amber,toneMapped:!1}),s=new te({color:O.amber,roughness:.32,metalness:.2,emissive:O.amber,emissiveIntensity:.3}),i=new J(new ne(1,1),new vt({map:o,transparent:!0,depthWrite:!1,opacity:.9}));i.rotation.x=-Math.PI/2,i.scale.set(ee.width,ee.depth,1),i.position.y=.001,t.add(i),S.forEach((r,c)=>{let f=new J(Mt(g.width,r.h,g.depth,3,.05),e);f.position.set(r.x,r.h/2,0),t.add(f);let u=new J(Mt(g.width-.16,.014,.014,1,.006),n);u.position.set(r.x,r.h-.055,g.depth/2+.002),t.add(u);let m=new J(Ge(String(c+1),Math.min(.2,r.h*.42)),s);m.position.set(r.x,(r.h-.07)/2,g.depth/2-.004),t.add(m)})}function Ye(){let t=[];return S.forEach(o=>{for(let e of[-1,1]){for(let n of[-1,1])t.push(new I(o.x+e*g.width/2,0,n*g.depth/2)),t.push(new I(o.x+e*g.width/2,o.h,n*g.depth/2));t.push(new I(o.x+e*G.radius*.8,o.h+G.height,0))}}),t}function Be(){let t=[];for(let o of[-U.x,0,U.x])for(let e of[-U.z,U.z])t.push(new I(o,$t,e)),t.push(new I(o,.3,e));return t}function Ne(){let t=document.createElement("canvas").getContext("webgl2");if(!t)return null;let o=t.getExtension("WEBGL_debug_renderer_info"),e=o?String(t.getParameter(o.UNMASKED_RENDERER_WEBGL)):"",n=t.getExtension("WEBGL_lose_context");return n&&n.loseContext(),{software:/swiftshader|llvmpipe|software|basic render/i.test(e)}}var Q=()=>new Promise(t=>requestAnimationFrame(()=>setTimeout(t,0)));async function re(t,{gsap:o,count:e=38e3}){let n=t.querySelector(".hx-podium-stage"),s=t.querySelector(".hx-podium-stick"),i=t.querySelector(".hx-podium-head"),r=t.querySelector(".hx-podium-foot"),c=Ne();if(!c)return null;await Q();let{software:f}=c,u;try{u=new Le({antialias:!f,alpha:!0})}catch{return null}u.setPixelRatio(f?.75:Math.min(window.devicePixelRatio||1,2)),u.outputColorSpace=bt,u.toneMapping=Te,u.toneMappingExposure=1.05,u.setClearColor(0,0);let m=u.domElement;m.setAttribute("aria-hidden","true"),await Q();let l=new Ae;l.fog=new Se(O.backdrop,10,30),l.add(new ke(O.tint,new R("#020817"),1.3));let w=new gt(16777215,2.4);w.position.set(3,6,6),l.add(w);let v=new gt(new R("#3d6ae0"),3);v.position.set(-5,4,-5),l.add(v);let h=new gt(O.amber,.8);h.position.set(1,.6,6),l.add(h);let a=Fe(),d=$e();Ve(l,a),await Q();let b=jt(f?Math.min(e,24e3):e),M=new Ce;M.setAttribute("position",new yt(b.rest,3)),M.setAttribute("aSeed",new yt(b.seeds,4)),M.setAttribute("aMeta",new yt(b.meta,4));let C={uTime:{value:0},uScale:{value:1},uDpr:{value:u.getPixelRatio()},uTrail:{value:new Float32Array($*2)}},T=new Ee({uniforms:C,vertexShader:Ut(),fragmentShader:qt,transparent:!0,depthWrite:!1,blending:Jt}),A=new Pe(M,T);A.frustumCulled=!1,A.renderOrder=3,l.add(A);let x=new J(new ne(1.5,1.5),new vt({map:d,color:O.amber,transparent:!0,depthWrite:!1,blending:Jt,opacity:0,toneMapped:!1}));x.rotation.x=-Math.PI/2,x.renderOrder=2,l.add(x),await Q();let y=new He(28,1,.1,80),V=new I(0,1,.35),Ct=new I,zt=Ye(),St=Be(),lt=new I,tt=(p,z,_)=>{let Y=1/0,B=-1/0,D=1/0,N=-1/0;for(let ht of p){lt.copy(ht).project(y);let ot=(lt.x+1)/2*z,X=(1-lt.y)/2*_;Y=Math.min(Y,ot),B=Math.max(B,ot),D=Math.min(D,X),N=Math.max(N,X)}return{minX:Y,maxX:B,minY:D,maxY:N}},kt=p=>{y.position.copy(V).addScaledVector(Ct,p),y.lookAt(V),y.updateMatrixWorld()},Tt={width:0,height:0},Ht={},Pt=()=>{let p=n.clientWidth,z=n.clientHeight;if(!p||!z)return!1;let _=s.getBoundingClientRect(),Y=i.getBoundingClientRect().bottom-_.top+Re,B=p/z<.8,D=B&&p<=_e,N=r.getBoundingClientRect().top-_.top-(D?Oe:12),ht=Math.max(8,p*.025),ot=p-ht*2,X=Math.max(80,N-Y);y.aspect=p/z,Ct.set(0,B?.4:.3,1).normalize(),y.clearViewOffset(),y.updateProjectionMatrix();let se=rt=>{kt(rt);let F=tt(zt,p,z),at=tt(St,p,z),he=Math.min(F.minY,at.minY),ue=Math.max(F.maxY,at.maxY);return F.maxX-F.minX<=ot&&at.maxX-at.minX<=p-8&&ue-he<=X},_t=2,j=80;for(let rt=0;rt<40;rt++){let F=(_t+j)/2;se(F)?j=F:_t=F}kt(j),l.fog.near=j-.5,l.fog.far=j+14;let W=tt(zt,p,z),nt=tt(St,p,z),L={minX:Math.min(W.minX,nt.minX),maxX:Math.max(W.maxX,nt.maxX),minY:Math.min(W.minY,nt.minY),maxY:Math.max(W.maxY,nt.maxY)},ie=Math.max(0,X-(L.maxY-L.minY)),Z=D?L.maxY-N:L.minY-(Y+ie*(B?.3:.42)),k={x:Math.max(0,Math.floor(L.minX-ct)),y:Math.max(0,Math.floor(L.minY-Z-ct))};k.width=Math.min(p,Math.ceil(L.maxX+ct))-k.x,k.height=Math.min(z,Math.ceil(L.maxY-Z+ct))-k.y,u.setSize(k.width,k.height,!1),Object.assign(m.style,{left:`${k.x}px`,top:`${k.y}px`,width:`${k.width}px`,height:`${k.height}px`}),y.setViewOffset(p,z,k.x,k.y+Z,k.width,k.height),y.updateProjectionMatrix(),Tt={width:p,height:z},C.uScale.value=u.getPixelRatio()*z/(2*Math.tan(y.fov*Math.PI/360));let ce=new I(S[0].x,S[0].h+G.height,0).project(y),le=new I(S[0].x,S[0].h,0).project(y);return Ht={top:Math.round(Y),reachTop:Math.round(L.minY-Z),restTop:Math.round(W.minY-Z),floor:Math.round(L.maxY-Z),bottom:Math.round(N),figure:Math.round((ce.y-le.y)/2*k.height)},s.style.setProperty("--floor",`${Math.round(W.maxY-Z)}px`),!0},ae=(p,z)=>{p.trail(z,C.uTrail.value),C.uTime.value=z;let _=p.lagged(z,.5);x.position.set(_.x,Vt(_.x)+.004,0),x.material.opacity=.22*(1-_.w)},At=!1,Et=()=>{Tt.width&&(u.render(l,y),At||(At=!0,t.classList.add("is-ready"),o?o.fromTo(m,{opacity:0},{opacity:1,duration:.9,ease:"power2.out"}):m.style.opacity="1"))},Lt="",It=()=>{let p=`${n.clientWidth}x${n.clientHeight}x${i.offsetHeight}`;p!==Lt&&(Lt=p,Pt()&&Et())};n.append(m),Pt(),u.extensions.has("KHR_parallel_shader_compile")&&await u.compileAsync(l,y);let et=2,Rt=[];l.traverse(p=>{p.isLight&&p.layers.enable(et),(p.isMesh||p.isPoints)&&Rt.push(p)}),y.layers.set(et);for(let p of Rt)p.layers.enable(et),u.render(l,y),p.layers.disable(et),await Q();y.layers.set(0),u.clear();let Ot=new ResizeObserver(It);return Ot.observe(n),Ot.observe(i),{canvas:m,draw:ae,render:Et,resize:It,frame:()=>Ht,camera:y,count:b.count,software:f}}var Ze=600,De=2;async function lo(t,{gsap:o=window.gsap||null,reduced:e=!1}={}){let n=[...t.querySelectorAll(".hx-podium-data li")].map(x=>Gt(x.dataset.place));if(!n.length)return null;let s=t.querySelector(".hx-podium-stage"),i=s&&s.clientWidth<=Ze?16e3:38e3,r=null;try{r=await re(t,{gsap:o,count:i})}catch{r=null}if(!r)return null;let c=Yt(n[0]),f=()=>performance.now()/1e3,u=-1,m=!0,l=!1,w=0,v=0,h=null,a=()=>{let x=f();if(c.tick(x),!c.busy(x)){if(!m||r.software)return C();if(++w%De)return}r.draw(c,x),r.render()},d=()=>{l||(l=!0,o?o.ticker.add(a):M())},b=0,M=()=>{l&&(a(),b=requestAnimationFrame(M))};function C(){l=!1,o&&o.ticker.remove(a),cancelAnimationFrame(b)}let T=x=>{c.settle(n[x],f()),r.draw(c,f()),r.render()},A=(x,y=!1)=>{if(!n[x]&&n[x]!==0)return 0;if(x===u&&!y)return Math.max(0,v-f());if(u=x,h&&h.kill(),h=null,y)return T(x),v=0,0;if(e)return v=f()+.22,o?(h=o.timeline().to(r.canvas,{opacity:0,duration:.16,ease:"power1.in"}).add(()=>T(x)).to(r.canvas,{opacity:1,duration:.22,ease:"power1.out"}),.22):(T(x),0);let V=c.go(n[x],f());return v=f()+V,d(),V};return"IntersectionObserver"in window&&new IntersectionObserver(x=>{m=x[x.length-1].isIntersecting,m&&d()}).observe(t),r.resize(),T(0),u=0,d(),{show:A,frame:r.frame,count:r.count}}export{lo as mountPodium};
