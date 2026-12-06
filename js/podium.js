var Y={radius:.32,height:1.38},H={lag:.9,rise:.5,travel:1,lead:.1,fall:.7,hold:.05,steer:.5},gt=.3,Mt=.18,yt=.45,B=32,Ot=.7;var ue=.5,Dt=.3,Q={along:1,across:.45,rise:.6,quiet:.75,stretch:.5},_t={wide:{step:{width:1.26,depth:1.4,gap:.07},heights:[1,.66,.4],spread:.35,noise:{x:.34,y:.16,z:.3,shimmer:.012}},compact:{step:{width:.8,depth:1.1,gap:.03},heights:[1,.66,.4],spread:.16,noise:{x:.16,y:.14,z:.2,shimmer:.012}}},wt=e=>Math.min(1,Math.max(0,e)),xt=(e,n,t)=>e+(n-e)*t,Ft=(e,n,t)=>{let o=wt((t-e)/(n-e));return o*o*(3-2*o)},fe=e=>e<.5?4*e*e*e:1-Math.pow(-2*e+2,3)/2,me=e=>1-Math.pow(1-e,3);function Gt(e){return Math.min(2,Math.max(0,(Number(e)||1)-1))}function Vt(e="wide"){let n=_t[e]||_t.wide,{step:t,spread:o,noise:a}=n,r=t.width+t.gap,i=[{x:0,h:n.heights[0]},{x:-r,h:n.heights[1]},{x:r,h:n.heights[2]}],c=Math.max(...i.map(w=>w.h))+Y.height+a.y+a.shimmer,s={x:Math.max(...i.map(w=>Math.abs(w.x)))+Y.radius*(1+o)+a.x+a.shimmer,z:a.z+a.shimmer},d=(w,p)=>{let v=0;for(let z of i)Math.abs(w-z.x)<=t.width/2&&Math.abs(p)<=t.depth/2&&(v=Math.max(v,z.h));return v},l=w=>{let p=0;for(let v of i){let z=Math.max(0,Math.abs(w-v.x)-t.width/2);p=Math.max(p,v.h*(1-Ft(0,yt,z)))}return p},h=w=>1-Ft(t.depth/2,t.depth/2+.15,Math.abs(w));return{name:e,step:t,spots:i,spread:o,noise:a,top:c,bounds:s,surfaceUnder:d,floorHeight:l,floorMask:h,clampAboveSteps:(w,p,v)=>Math.max(w,l(p)*h(v)),particleBase:(w,p)=>{let v=p.x+w.x*(1+o*p.w);return{x:v,y:l(v)+w.y*(1-gt*p.w)+Mt*p.w,z:w.z*(1+o*p.w)}}}}var pe={inOut:fe,out:me};function Yt(e,n){let{spots:t,step:o}=e,a={x:t[n].x,w:0},r=0,i=0,c=-1/0,s=[],d=[{t:-1/0,x:a.x,w:0}],l=n,h=-1/0,u=y=>{let f=y-H.lag-.25,g=0;for(;g<d.length-2&&d[g+1].t<f;)g++;g&&(d=d.slice(g))},b=y=>{let f=d[d.length-1],g=f.x===a.x&&f.w===a.w;g||(h=y),g&&d.length>1&&d[d.length-2].x===a.x&&d[d.length-2].w===a.w?f.t=y:d.push({t:y,x:a.x,w:a.w}),u(y)},w=y=>{if(Number.isFinite(c)&&r!==i){let f=(y-c)/H.steer;r=r<i?Math.min(i,r+f):Math.max(i,r-f)}c=y;for(let f of s){if(y<f.start)continue;f.from===void 0&&(f.from=a[f.prop]);let g=f.dur>0?wt((y-f.start)/f.dur):1;a[f.prop]=xt(f.from,f.to,pe[f.ease](g)),g>=1&&(f.done=!0)}s=s.filter(f=>!f.done),b(y)},p=y=>a.w===0&&y-h>H.lag+.05&&s.length===0,v=(y,f)=>{let g=p(f);l=y,s=[];let M=t[y].x-a.x,m=Math.abs(M)>1e-4;i=m?Math.sign(M):0,g&&(r=i);let E=Math.max(.08,H.rise*(1-a.w));s.push({prop:"w",to:1,start:f,dur:E,ease:"out"});let I=f+E,X,O;if(m){let j=H.travel*(.7+.3*Math.min(1,Math.abs(M)/(2*(o.width+o.gap)))),U=f+H.lead,st=U+j;s.push({prop:"x",to:t[y].x,start:U,dur:j,ease:"inOut"}),O=Math.max(I+H.hold,st-H.fall+.1),X=U+j*.85}else O=I+H.hold,X=O;s.push({prop:"w",to:0,start:O,dur:H.fall,ease:"inOut"});let q=Math.max(X,O+H.fall*.67);return Math.max(0,q+H.lag*ue-f)},z=(y,f=0)=>{l=y,s=[],a.x=t[y].x,a.w=0,r=0,i=0,d=[{t:f,x:a.x,w:0}],h=-1/0},S=(y,f)=>{let g=y-f*H.lag,M=d.length-1;for(;M>0&&d[M].t>g;)M--;let m=d[M],E=d[M+1];if(!E||!Number.isFinite(m.t)||g<=m.t)return{x:m.x,w:m.w};let I=wt((g-m.t)/(E.t-m.t));return{x:xt(m.x,E.x,I),w:xt(m.w,E.w,I)}};return{state:a,tick:w,go:v,settle:z,lagged:S,trail:(y,f)=>{for(let g=0;g<B;g++){let M=S(y,g/(B-1));f[g*2]=M.x,f[g*2+1]=M.w}return f},busy:y=>s.length>0||y-h<H.lag+.05,direction:()=>r,target:()=>l}}import{AdditiveBlending as te,BufferAttribute as zt,BufferGeometry as Ce,CanvasTexture as oe,Color as D,DirectionalLight as St,ExtrudeGeometry as ze,Fog as Se,HemisphereLight as ke,Mesh as rt,MeshBasicMaterial as kt,MeshStandardMaterial as ee,NeutralToneMapping as Ae,PerspectiveCamera as Te,PlaneGeometry as ne,Points as He,Scene as Ee,ShaderMaterial as Ie,SRGBColorSpace as At,Vector3 as F,WebGLRenderer as Le}from"three";function xe(e){let n=e>>>0;return()=>{n=n+1831565813>>>0;let t=n;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}}var Wt=Y.height,ft=(e,...n)=>({kind:"tube",density:e,keys:n.map(([t,o,a,r,i])=>({x:t,y:o,z:a,rx:r,rz:i}))}),et=(e,n,t,o,a,r,i)=>({kind:"ellipsoid",density:e,c:{x:n,y:t,z:o},r:{x:a,y:r,z:i}}),ot={cy:Wt-.115,rx:.095,ry:.115,rz:.108},vt={y:ot.cy+.008,half:.034,nz:.2};function Bt(e){let n=e>0,t=n?[[.192,1.04,0,.041,.04],[.248,.82,.026,.033,.034],[.268,.62,.066,.021,.022]]:[[-.192,1.04,0,.041,.04],[-.232,.81,-.018,.033,.034],[-.246,.61,-.034,.021,.022]],o=n?[.272,.555,.082]:[-.25,.552,-.04],a=n?[[.074,.64,0,.064,.064],[.082,.34,.012,.045,.047],[.086,.07,0,.028,.03]]:[[-.074,.64,0,.064,.064],[-.1,.34,.03,.045,.047],[-.116,.07,.006,.028,.03]],r=n?[.088,.03,.04]:[-.122,.03,.05];return[ft(1,...t),et(.55,o[0],o[1],o[2],.024,.04,.03),et(.3,o[0]+e*.004,o[1]-.05,o[2]+.006,.017,.032,.02),et(.25,o[0]-e*.02,o[1]+.012,o[2]+.026,.009,.026,.01),ft(1,...a),et(.2,r[0],r[1],r[2],.034,.03,.072)]}var ut=[et(1,.004,ot.cy,.005,ot.rx,ot.ry,ot.rz),ft(1,[.004,1.15,0,.038,.038],[.004,1.1,0,.044,.044]),ft(1,[.004,1.1,0,.06,.05],[.006,1.065,0,.19,.075],[.004,.98,0,.17,.085],[0,.84,0,.134,.075],[-.006,.72,0,.11,.066],[-.01,.63,0,.128,.075],[-.01,.55,0,.115,.07]),...Bt(-1),...Bt(1)],nt=(e,n)=>Math.PI*(3*(e+n)-Math.sqrt((3*e+n)*(e+3*n)));function we(e){if(e.kind==="ellipsoid"){let{x:t,y:o,z:a}=e.r,r=1.6075,i=4*Math.PI*Math.pow((Math.pow(t*o,r)+Math.pow(t*a,r)+Math.pow(o*a,r))/3,1/r);return[{part:e,area:i*e.density}]}let n=[];for(let t=0;t<e.keys.length-1;t++){let o=e.keys[t],a=e.keys[t+1],r=Math.hypot(a.x-o.x,a.y-o.y,a.z-o.z),i=(nt(o.rx,o.rz)+nt(a.rx,a.rz))/2;n.push({part:e,a:o,b:a,area:r*i*e.density})}return n}var Zt=e=>.82+.18*(1-Math.pow(Math.min(1,Math.abs(e)),1.4));function Nt(e,n){let{a:t,b:o}=e,a=Math.max(nt(t.rx,t.rz),nt(o.rx,o.rz));for(;;){let r=n(),i=nt(t.rx+(o.rx-t.rx)*r,t.rz+(o.rz-t.rz)*r);if(n()*a>i)continue;let c=n()*Math.PI*2,s=t.rx+(o.rx-t.rx)*r,d=t.rz+(o.rz-t.rz)*r,l=Math.sin(c)/d,h=Math.cos(c)/s,u=l/Math.hypot(h,l);if(!(n()>Zt(u)))return{x:t.x+(o.x-t.x)*r+Math.cos(c)*s,y:t.y+(o.y-t.y)*r,z:t.z+(o.z-t.z)*r+Math.sin(c)*d,nz:u}}}function Xt(e,n){let{r:t,c:o}=e;for(;;){let a=n()*2-1,r=n()*Math.PI*2,i=Math.sqrt(1-a*a),c={x:i*Math.cos(r),y:a,z:i*Math.sin(r)},s=c.x*t.y*t.z,d=c.y*t.x*t.z,l=c.z*t.x*t.y,h=Math.hypot(s,d,l),u=Math.max(t.x*t.y,t.x*t.z,t.y*t.z);if(n()*u>h)continue;let b=l/h;if(!(n()>Zt(b)))return{x:o.x+c.x*t.x,y:o.y+c.y*t.y,z:o.z+c.z*t.z,nz:b,dir:c}}}var qt=e=>e.nz>vt.nz&&Math.abs(e.y-vt.y)<vt.half;function ge(e){for(;;){let n=Xt(ut[0],e);if(qt(n))return n}}function jt(e,n=7,t=.03){let o=xe(n),a=ut.flatMap(we),r=a.reduce((p,v)=>p+v.area,0),i=new Float32Array(e*3),c=new Float32Array(e*4),s=new Float32Array(e*4),d=Math.round(e*t),l=e-d,h=0,u=(p,v)=>{i[h*3]=p.x+(o()-.5)*.0035,i[h*3+1]=Math.max(0,p.y+(o()-.5)*.0035),i[h*3+2]=p.z+(o()-.5)*.0035;let S=o();c[h*4]=o(),c[h*4+1]=o(),c[h*4+2]=o(),c[h*4+3]=o();let T=Math.min(1,Math.max(0,i[h*3+1]/Wt));s[h*4]=Math.min(1,Math.max(0,.5*(1-T)+.5*o())),s[h*4+1]=.0105+.007*S*S,s[h*4+2]=Math.pow(o(),4),s[h*4+3]=v?1:0,h++},b=0;for(let p of a){let v=l*p.area/r+b,z=Math.min(l-h,Math.round(v));b=v-z;for(let S=0;S<z;S++){let T=p.part.kind==="tube"?Nt(p,o):Xt(p.part,o);u(T,p.part===ut[0]&&qt(T))}}let w=a.find(p=>p.part===ut[2]);for(;h<l;)u(Nt(w,o),!1);for(;h<e;)u(ge(o),!0);return{count:e,rest:i,seeds:c,meta:s}}var C=e=>e.toFixed(5),Me=({spots:e,step:n})=>`
float floorHeight(float x) {
    float top = 0.0;
${e.map(t=>`    top = max(top, ${C(t.h)} * (1.0 - smoothstep(0.0, ${C(yt)}, max(0.0, abs(x - ${C(t.x)}) - ${C(n.width/2)}))));`).join(`
`)}
    return top;
}
float floorMask(float z) {
    return 1.0 - smoothstep(${C(n.depth/2)}, ${C(n.depth/2+.15)}, abs(z));
}
`,ye=`
float hash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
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
`,Ut=e=>`
uniform float uTime;
uniform float uScale;
uniform float uDpr;
uniform float uDir;
uniform float uActive;
uniform vec2 uTrail[${B}];
attribute vec4 aSeed;
attribute vec4 aMeta;
varying vec3 vColor;
varying float vAlpha;
${ye}
${Me(e)}
vec2 trailAt(float d) {
    float at = clamp(d, 0.0, 1.0) * ${C(B-1)};
    int i = int(floor(at));
    int j = min(i + 1, ${B-1});
    return mix(uTrail[i], uTrail[j], at - float(i));
}
void main() {
    vec3 rest = position;
    float side = clamp(rest.x / ${C(Dt)}, -1.0, 1.0);
    float along = abs(uDir);
    float k = ${C(Ot)} * along;
    float delay = mix(aMeta.x, 0.5 - 0.5 * uDir * side, k);
    vec2 tr = trailAt(delay);
    float w = tr.y;
    float grounded = smoothstep(0.0, 0.25, rest.y);
    float heat = aMeta.z * mix(0.1, 1.0, grounded);
    float visor = aMeta.w;
    vec3 p = rest;
    p.y *= 1.0 - ${C(gt)} * w;
    p.xz *= 1.0 + ${C(e.spread)} * w;
    float spread = w * (0.55 + 0.45 * aSeed.y);
    vec3 push = vec3(0.0);
    if (uActive > 0.5) {
        vec3 field = rest * 1.9 + aSeed.xyz * 9.0 + vec3(uTime * 0.34, uTime * 0.21, -uTime * 0.29);
        field.x *= mix(1.0, ${C(Q.stretch)}, along);
        vec3 drift = bounded(curl(field) * 1.6);
        push = vec3(drift.x * ${C(e.noise.x)} * mix(${C(Q.quiet)}, ${C(Q.along)}, along), (drift.y * 0.6 + 0.4) * ${C(e.noise.y)} * mix(1.0, ${C(Q.rise)}, along), drift.z * ${C(e.noise.z)} * mix(1.0, ${C(Q.across)}, along)) * spread;
    }
    vec3 phase = aSeed.zxy * 6.2831 + vec3(uTime * 0.7, uTime * 0.55, uTime * 0.63);
    vec3 shimmerOffset = sin(phase) * ${C(e.noise.shimmer)};
    float x = tr.x + p.x;
    float y = floorHeight(x) + p.y + ${C(Mt)} * w * (0.35 + 0.65 * aSeed.w);
    vec3 world = vec3(x, y, p.z) + push + shimmerOffset * (1.0 - w);
    world.y = max(world.y, floorHeight(world.x) * floorMask(world.z));
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = aMeta.y * (1.0 + 0.15 * w);
    gl_PointSize = max(size * 1.9 * uScale / -mv.z, 2.6 * uDpr);
    vec3 gold = mix(vec3(1.0, 0.624, 0.11), vec3(1.0, 0.71, 0.28), aSeed.w);
    vec3 hot = vec3(1.0, 0.84, 0.52);
    vec3 col = mix(gold, hot, 0.55 * smoothstep(0.4, 0.97, heat));
    col = mix(col, vec3(1.0, 0.8, 0.46), 0.15 * w);
    col = mix(col, vec3(1.0, 0.48, 0.02), 0.6 * (1.0 - grounded));
    vec3 cool = vec3(0.1, 0.28, 1.0);
    col = mix(col, cool, visor);
    vColor = col;
    vAlpha = (mix(0.17 + 0.36 * heat, 0.34, visor)) * (1.0 - 0.3 * w) * mix(1.3, 1.0, grounded);
}
`,Kt=`
varying vec3 vColor;
varying float vAlpha;
void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c) * 4.0;
    if (r2 > 1.0) discard;
    float a = (exp(-r2 * 11.0) * 0.85 + exp(-r2 * 3.0) * 0.14) * vAlpha;
    gl_FragColor = vec4(vColor, a);
}
`;var Qt={0:{w:938,d:"M469 680C179 680 42 569 42 335C42 100 180 -11 469 -11C759 -11 895 100 895 335C895 569 759 680 469 680ZM469 506C645 506 691 471 691 337C691 200 644 163 468 163C293 163 246 199 246 336C246 470 293 506 469 506Z"},1:{w:445,d:"M381 0V669H137L7 497H175V0Z"},2:{w:935,d:"M758 0 893 174H248V216C248 250 264 261 311 261H637C794 261 887 336 887 465C887 597 789 669 601 669H210L76 495H624C667 495 687 482 687 451C687 421 668 409 625 409H298C136 409 48 342 48 218V0Z"},3:{w:911,d:"M598 0C778 0 869 63 869 188C869 255 843 304 790 339C835 373 856 419 856 481C856 605 770 669 602 669H177L42 495H605C643 495 659 482 659 453C659 424 643 409 611 409H313L199 262H613C646 262 663 248 663 219C663 189 644 174 606 174H140L9 0Z"},4:{w:960,d:"M563 0H762V80H830L954 246H762V554C762 644 724 681 651 681C624 681 588 671 558 647L72 251C-3 190 19 80 128 80H563ZM336 246 563 430V246Z"},5:{w:898,d:"M580 0C763 0 857 73 857 209C857 341 768 410 607 410H283V495H700L834 669H77V262H593C634 262 653 247 653 216C653 187 636 174 592 174H175L42 0Z"},6:{w:971,d:"M412 495H743L877 669H444C202 669 42 527 42 313C42 98 202 -11 524 -11C791 -11 929 65 929 214C929 336 836 408 678 408H260C284 465 336 495 412 495ZM256 254H667C715 254 732 244 732 220C732 179 682 163 544 163C366 163 284 186 256 254Z"},7:{w:845,d:"M374 0 806 508C869 583 828 669 722 669H143L12 495H532L102 0Z"},8:{w:953,d:"M639 0C819 0 910 64 910 189C910 255 884 308 833 343C875 376 897 423 897 481C897 601 802 669 634 669H317C151 669 55 601 55 480C55 420 79 374 127 342C69 305 42 256 42 187C42 64 133 0 313 0ZM642 262C683 262 704 247 704 217C704 188 683 174 639 174H313C270 174 248 189 248 218C248 246 270 262 309 262ZM645 495C682 495 702 481 702 454C702 427 681 409 649 409H304C272 409 250 427 250 454C250 481 271 495 307 495Z"},9:{w:971,d:"M535 174H238L104 0H526C766 0 929 142 929 354C929 571 771 680 456 680C181 680 42 602 42 446C42 331 144 259 308 259C459 259 593 268 714 286C693 214 630 174 535 174ZM320 414C260 414 239 424 239 454C239 494 285 506 446 506C618 506 686 491 710 427C608 418 471 414 320 414Z"}};import{BoxGeometry as ve,ShapePath as be,Vector3 as bt}from"three";function Ct(e,n,t,o,a){let r=o*2+1,i=Math.min(e/2,n/2,t/2,a),c=new ve(1,1,1,r,r,r).toNonIndexed();c.deleteAttribute("uv");let s=c.attributes.position.array,d=c.attributes.normal.array,l=.5/r,h=new bt(e,n,t).divideScalar(2).subScalar(i),u=new bt,b=new bt;for(let w=0;w<s.length;w+=3)u.fromArray(s,w),b.set(u.x-Math.sign(u.x)*l,u.y-Math.sign(u.y)*l,u.z-Math.sign(u.z)*l).normalize(),s[w]=h.x*Math.sign(u.x)+b.x*i,s[w+1]=h.y*Math.sign(u.y)+b.y*i,s[w+2]=h.z*Math.sign(u.z)+b.z*i,d[w]=b.x,d[w+1]=b.y,d[w+2]=b.z;return c}function Jt(e){let n=new be,t=e.match(/[MLHVCZ]|-?\d*\.?\d+/g)||[],o="",a=0,r=0,i=0,c=()=>Number(t[i++]);for(;i<t.length;)if(/[MLHVCZ]/.test(t[i])&&(o=t[i++]),o==="M")a=c(),r=c(),n.moveTo(a,r),o="L";else if(o==="L")a=c(),r=c(),n.lineTo(a,r);else if(o==="H")a=c(),n.lineTo(a,r);else if(o==="V")r=c(),n.lineTo(a,r);else if(o==="C"){let[s,d,l,h]=[c(),c(),c(),c()];a=c(),r=c(),n.bezierCurveTo(s,d,l,h,a,r)}else o==="Z"?(n.currentPath&&n.currentPath.closePath(),o=""):i++;return n.toShapes(!0)}var G={ink:new D("#06143f"),deep:new D("#0a2472"),cobalt:new D("#0f3fb5"),tint:new D("#eaf0fc"),amber:new D("#ff9f1c"),gold:new D("#ffad33"),backdrop:new D("#0d359d")},Pe=(e,n,t)=>e.clone().lerp(n,t),Re=24,$e=48,_e=600;var mt=28;function Fe(){let e=document.createElement("canvas");e.width=e.height=128;let n=e.getContext("2d"),t=n.createRadialGradient(64,64,0,64,64,64);t.addColorStop(0,"rgba(2,8,23,0.85)"),t.addColorStop(.45,"rgba(2,8,23,0.4)"),t.addColorStop(1,"rgba(2,8,23,0)"),n.fillStyle=t,n.fillRect(0,0,128,128);let o=new oe(e);return o.colorSpace=At,o}function Oe(){let e=document.createElement("canvas");e.width=e.height=256;let n=e.getContext("2d"),t=n.createRadialGradient(128,128,0,128,128,128);t.addColorStop(0,"rgba(255,255,255,0.9)"),t.addColorStop(.4,"rgba(255,255,255,0.35)"),t.addColorStop(1,"rgba(255,255,255,0)"),n.fillStyle=t,n.fillRect(0,0,256,256);let o=new oe(e);return o.colorSpace=At,o}function De(e,n){let t=new ze(Jt(Qt[e].d),{depth:40,bevelEnabled:!0,bevelThickness:10,bevelSize:8,bevelSegments:2,curveSegments:6}),o=n/669;t.scale(o,o,o),t.computeBoundingBox();let a=t.boundingBox;return t.translate(-(a.min.x+a.max.x)/2,-(a.min.y+a.max.y)/2,-a.min.z),t}function Ge(e,n,{spots:t,step:o}){let a=new ee({color:Pe(G.ink,G.deep,.55),roughness:.46,metalness:.05}),r=new kt({color:G.amber,toneMapped:!1}),i=new ee({color:G.amber,roughness:.32,metalness:.2,emissive:G.amber,emissiveIntensity:.3}),c=new rt(new ne(1,1),new kt({map:n,transparent:!0,depthWrite:!1,opacity:.9}));c.rotation.x=-Math.PI/2,c.scale.set(o.width*3+.9,o.depth+1.3,1),c.position.y=.001,e.add(c),t.forEach((s,d)=>{let l=new rt(Ct(o.width,s.h,o.depth,3,.05),a);l.position.set(s.x,s.h/2,0),e.add(l);let h=new rt(Ct(o.width-.16,.014,.014,1,.006),r);h.position.set(s.x,s.h-.055,o.depth/2+.002),e.add(h);let u=new rt(De(String(d+1),Math.min(.2,s.h*.42)),i);u.position.set(s.x,(s.h-.07)/2,o.depth/2-.004),e.add(u)})}function Ve({spots:e,step:n}){let t=[];return e.forEach(o=>{for(let a of[-1,1]){for(let r of[-1,1])t.push(new F(o.x+a*n.width/2,0,r*n.depth/2)),t.push(new F(o.x+a*n.width/2,o.h,r*n.depth/2));t.push(new F(o.x+a*Y.radius*.8,o.h+Y.height,0))}}),t}function Ye({bounds:e,top:n}){let t=[];for(let o of[-e.x,0,e.x])for(let a of[-e.z,e.z])t.push(new F(o,n,a)),t.push(new F(o,.3,a));return t}function Be(){let e=document.createElement("canvas").getContext("webgl2");if(!e)return null;let n=e.getExtension("WEBGL_debug_renderer_info"),t=n?String(e.getParameter(n.UNMASKED_RENDERER_WEBGL)):"",o=e.getExtension("WEBGL_lose_context");return o&&o.loseContext(),{software:/swiftshader|llvmpipe|software|basic render/i.test(t)}}var at=()=>new Promise(e=>requestAnimationFrame(()=>setTimeout(e,0)));async function ae(e,{gsap:n,layout:t,count:o=38e3}){let a=e.querySelector(".hx-podium-stage"),r=e.querySelector(".hx-podium-stick"),i=e.querySelector(".hx-podium-head"),c=e.querySelector(".hx-podium-foot"),s=Be();if(!s)return null;await at();let{software:d}=s,l;try{l=new Le({antialias:!d,alpha:!0})}catch{return null}l.setPixelRatio(d?.75:Math.min(window.devicePixelRatio||1,2)),l.outputColorSpace=At,l.toneMapping=Ae,l.toneMappingExposure=1.05,l.setClearColor(0,0);let h=l.domElement;h.setAttribute("aria-hidden","true"),await at();let u=new Ee;u.fog=new Se(G.backdrop,10,30),u.add(new ke(G.tint,new D("#020817"),1.3));let b=new St(16777215,2.4);b.position.set(3,6,6),u.add(b);let w=new St(new D("#3d6ae0"),3);w.position.set(-5,4,-5),u.add(w);let p=new St(G.amber,.8);p.position.set(1,.6,6),u.add(p);let v=Fe(),z=Oe();Ge(u,v,t),await at();let S=jt(d?Math.min(o,24e3):o),T=new Ce;T.setAttribute("position",new zt(S.rest,3)),T.setAttribute("aSeed",new zt(S.seeds,4)),T.setAttribute("aMeta",new zt(S.meta,4));let R={uTime:{value:0},uScale:{value:1},uDpr:{value:l.getPixelRatio()},uDir:{value:0},uActive:{value:0},uTrail:{value:new Float32Array(B*2)}},y=new Ie({uniforms:R,vertexShader:Ut(t),fragmentShader:Kt,transparent:!0,depthWrite:!1,blending:te}),f=new He(T,y);f.frustumCulled=!1,f.renderOrder=3,u.add(f);let g=new rt(new ne(1.5,1.5),new kt({map:z,color:G.amber,transparent:!0,depthWrite:!1,blending:te,opacity:0,toneMapped:!1}));g.rotation.x=-Math.PI/2,g.renderOrder=2,u.add(g),await at();let M=new Te(28,1,.1,80),m=new F(0,1,.35),E=new F,I=Ve(t),X=Ye(t),O=new F,q=(x,k,N)=>{let L=1/0,P=-1/0,$=1/0,W=-1/0;for(let pt of x){O.copy(pt).project(M);let ct=(O.x+1)/2*k,J=(1-O.y)/2*N;L=Math.min(L,ct),P=Math.max(P,ct),$=Math.min($,J),W=Math.max(W,J)}return{minX:L,maxX:P,minY:$,maxY:W}},j=x=>{M.position.copy(m).addScaledVector(E,x),M.lookAt(m),M.updateMatrixWorld()},U={width:0,height:0},st={},Tt=()=>{let x=a.clientWidth,k=a.clientHeight;if(!x||!k)return!1;let N=r.getBoundingClientRect(),L=i.getBoundingClientRect().bottom-N.top+Re,P=x/k<.8,$=P&&x<=_e,W=c.getBoundingClientRect().top-N.top-($?$e:12),pt=Math.max(8,x*.025),ct=x-pt*2,J=Math.max(80,W-L);M.aspect=x/k,E.set(0,P?.4:.3,1).normalize(),M.clearViewOffset(),M.updateProjectionMatrix();let se=ht=>{j(ht);let V=q(I,x,k),dt=q(X,x,k),he=Math.min(V.minY,dt.minY),de=Math.max(V.maxY,dt.maxY);return V.maxX-V.minX<=ct&&dt.maxX-dt.minX<=x-14&&de-he<=J},$t=2,tt=80;for(let ht=0;ht<40;ht++){let V=($t+tt)/2;se(V)?tt=V:$t=V}j(tt),u.fog.near=tt-.5,u.fog.far=tt+14;let K=q(I,x,k),lt=q(X,x,k),_={minX:Math.min(K.minX,lt.minX),maxX:Math.max(K.maxX,lt.maxX),minY:Math.min(K.minY,lt.minY),maxY:Math.max(K.maxY,lt.maxY)},ie=Math.max(0,J-(_.maxY-_.minY)),Z=$?_.maxY-W:_.minY-(L+ie*(P?.3:.42)),A={x:Math.max(0,Math.floor(_.minX-mt)),y:Math.max(0,Math.floor(_.minY-Z-mt))};A.width=Math.min(x,Math.ceil(_.maxX+mt))-A.x,A.height=Math.min(k,Math.ceil(_.maxY-Z+mt))-A.y,l.setSize(A.width,A.height,!1),Object.assign(h.style,{left:`${A.x}px`,top:`${A.y}px`,width:`${A.width}px`,height:`${A.height}px`}),M.setViewOffset(x,k,A.x,A.y+Z,A.width,A.height),M.updateProjectionMatrix(),U={width:x,height:k},R.uScale.value=l.getPixelRatio()*k/(2*Math.tan(M.fov*Math.PI/360));let ce=new F(t.spots[0].x,t.spots[0].h+Y.height,0).project(M),le=new F(t.spots[0].x,t.spots[0].h,0).project(M);return st={top:Math.round(L),reachTop:Math.round(_.minY-Z),restTop:Math.round(K.minY-Z),floor:Math.round(_.maxY-Z),bottom:Math.round(W),figure:Math.round((ce.y-le.y)/2*A.height)},r.style.setProperty("--floor",`${Math.round(K.maxY-Z)}px`),!0},re=(x,k)=>{let N=x.trail(k,R.uTrail.value),L=0;for(let $=1;$<N.length;$+=2)L=Math.max(L,N[$]);R.uActive.value=L>.002?1:0,R.uDir.value=x.direction(),R.uTime.value=k;let P=x.lagged(k,.5);g.position.set(P.x,t.floorHeight(P.x)+.004,0),g.material.opacity=.04*(1-P.w)},Ht=!1,Et=()=>{U.width&&(l.render(u,M),Ht||(Ht=!0,e.classList.add("is-ready"),n?n.fromTo(h,{opacity:0},{opacity:1,duration:.9,ease:"power2.out"}):h.style.opacity="1"))},It="",Lt=()=>{let x=`${a.clientWidth}x${a.clientHeight}x${i.offsetHeight}`;x!==It&&(It=x,Tt()&&Et())};a.append(h),Tt(),l.extensions.has("KHR_parallel_shader_compile")&&await l.compileAsync(u,M);let it=2,Pt=[];u.traverse(x=>{x.isLight&&x.layers.enable(it),(x.isMesh||x.isPoints)&&Pt.push(x)}),M.layers.set(it);for(let x of Pt)x.layers.enable(it),l.render(u,M),x.layers.disable(it),await at();M.layers.set(0),l.clear();let Rt=new ResizeObserver(Lt);return Rt.observe(a),Rt.observe(i),{canvas:h,draw:re,render:Et,resize:Lt,frame:()=>st,camera:M,count:S.count,software:d}}var Ne=600,We=2,Ze=4;async function ho(e,{gsap:n=window.gsap||null,reduced:t=!1}={}){let o=[...e.querySelectorAll(".hx-podium-data li")].map(m=>Gt(m.dataset.place));if(!o.length)return null;let a=e.querySelector(".hx-podium-stage"),r=!!a&&a.clientWidth<=Ne,i=Vt(r?"compact":"wide"),c=r?16e3:38e3,s=null;try{s=await ae(e,{gsap:n,layout:i,count:c})}catch{s=null}if(!s)return null;let d=Yt(i,o[0]),l=()=>performance.now()/1e3,h=-1,u=!0,b=!1,w=0,p=0,v=0,z=null,S=()=>{let m=l();if(d.tick(m),d.busy(m))p=m;else{if(!u||s.software||m-p>Ze)return f();if(++w%We)return}s.draw(d,m),s.render()},T=()=>{b||(b=!0,p=l(),n?n.ticker.add(S):y())},R=0,y=()=>{b&&(S(),R=requestAnimationFrame(y))};function f(){b=!1,n&&n.ticker.remove(S),cancelAnimationFrame(R)}let g=m=>{d.settle(o[m],l()),s.draw(d,l()),s.render()},M=(m,E=!1)=>{if(!o[m]&&o[m]!==0)return 0;if(m===h&&!E)return Math.max(0,v-l());if(h=m,z&&z.kill(),z=null,E)return g(m),v=0,0;if(t)return v=l()+.22,n?(z=n.timeline().to(s.canvas,{opacity:0,duration:.16,ease:"power1.in"}).add(()=>g(m)).to(s.canvas,{opacity:1,duration:.22,ease:"power1.out"}),.22):(g(m),0);let I=d.go(o[m],l());return v=l()+I,T(),I};return"IntersectionObserver"in window&&new IntersectionObserver(m=>{u=m[m.length-1].isIntersecting,u&&T()}).observe(e),s.resize(),g(0),h=0,T(),{show:M,frame:s.frame,count:s.count}}export{ho as mountPodium};
