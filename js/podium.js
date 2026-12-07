var T={radius:.27,height:1.38,slack:.01},U={edge:.2,lag:.9,rise:.34,fall:.34,leave:.12,arrive:.88,glow:.002};var zt=.3,Tt=.18,Et=.45,O=32,le=.2,ie=.8,Ue=1.5,se=.008,Ze=.65,he=.3,nt={along:1,across:.45,rise:.6,quiet:.75,stretch:.5},ce={wide:{step:{width:1.26,depth:1,gap:.07},heights:[.62,.42,.26],spread:.12,noise:{x:.12,y:.16,z:.16,shimmer:se}},compact:{step:{width:.66,depth:.8,gap:.03},heights:[.46,.31,.19],spread:.1,noise:{x:.1,y:.08,z:.12,shimmer:se}}},ot=t=>Math.min(1,Math.max(0,t)),Ve=(t,n,e)=>t+(n-t)*e,gt=(t,n,e)=>{let o=ot((e-t)/(n-t));return o*o*(3-2*o)},Ye=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;function me(t){return Math.min(2,Math.max(0,(Number(t)||1)-1))}var pe=(t,n)=>ot(ie*(1-t)+(1-ie)*n);var ko=(Ze*U.lag+1-U.fall/2)/(1+U.lag);function ue(t="wide"){let n=ce[t]||ce.wide,{step:e,spread:o,noise:a}=n,r=e.width+e.gap,h=[{x:0,h:n.heights[0]},{x:-r,h:n.heights[1]},{x:r,h:n.heights[2]}],s=Math.max(...h.map(i=>i.h))+T.height+T.slack+a.y+a.shimmer,c={x:Math.max(...h.map(i=>Math.abs(i.x)))+T.radius*(1+o)+a.x+a.shimmer,z:a.z+a.shimmer},f=(i,u)=>{let b=0;for(let E of h)Math.abs(i-E.x)<=e.width/2&&Math.abs(u)<=e.depth/2&&(b=Math.max(b,E.h));return b},l=i=>{let u=0;for(let b of h){let E=Math.max(0,Math.abs(i-b.x)-e.width/2);u=Math.max(u,b.h*(1-gt(0,Et,E)))}return u},x=i=>1-gt(e.depth/2,e.depth/2+.15,Math.abs(i));return{name:t,step:e,spots:h,spread:o,noise:a,top:s,bounds:c,surfaceUnder:f,floorHeight:l,floorMask:x,clampAboveSteps:(i,u,b)=>Math.max(i,l(u)*x(b)),particleBase:(i,u)=>{let b=u.x+i.x*(1+o*u.w);return{x:b,y:l(b)+i.y*(1-zt*u.w)+Tt*u.w,z:i.z*(1+o*u.w)}}}}var We=(t,n,e=U.edge)=>{let o=Math.max(0,n-1);if(o===0)return{k:0,t:0};let a=ot(t/o)*o,r=Math.min(o-1,Math.floor(a));return{k:r,t:ot((a-r-e)/(1-2*e))}};function de(t,n,e=U.edge){let{spots:o}=t,a=n.map(w=>o[w].x),r=n.length,{lag:h,rise:s,fall:c,leave:f,arrive:l}=U,x=w=>{let{k:m,t:A}=We(w,r,e),v=a[m],g=a[Math.min(r-1,m+1)];return{k:m,t:A,from:v,to:g}},p=(w,m,A,v={})=>{let g=ot(m*(1+h)-A*h);return v.w=gt(0,s,g)*(1-gt(1-c,1,g)),v.x=Ve(w.from,w.to,Ye(ot((g-f)/(l-f)))),v},C=(w,m)=>{let A=x(w),v={};for(let g=0;g<O;g++)p(A,A.t,g/(O-1),v),m[g*2]=v.x,m[g*2+1]=v.w;return m},i=(w,m)=>p(x(w),x(w).t,m),u=w=>{let m=x(w);return Math.sign(m.to-m.from)};return{at:x,channel:(w,m)=>i(w,m),trail:C,direction:u,active:w=>{let{t:m}=x(w);return m>0&&m<1},restX:w=>{let m=x(w);return m.t<.5?m.from:m.to},count:r,uniformsAt:(w,m={})=>{let A=x(w);m.trail=C(w,m.trail||new Float32Array(O*2));let v=0;for(let g=1;g<m.trail.length;g+=2)v=Math.max(v,m.trail[g]);return m.active=v>U.glow?1:0,m.dir=u(w),m.field=w*Ue,m.t=A.t,m}}}function xe(t){let n=t>>>0;return()=>{n=n+1831565813>>>0;let e=n;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}var vt=40,fe=t=>t>=0?1:-1;function we(t){let n=new DataView(t);if(String.fromCharCode(n.getUint8(0),n.getUint8(1),n.getUint8(2),n.getUint8(3))!=="PFG1")throw new Error("not a figure point file");let o=n.getUint32(4,!0),a=[0,1,2].map(f=>n.getFloat32(8+f*4,!0)),r=[0,1,2].map(f=>n.getFloat32(20+f*4,!0)),h=new Uint16Array(t.slice(vt,vt+o*6)),s=new Int8Array(t,vt+o*6,o*2),c=new Uint8Array(t,vt+o*8,o);return{count:o,lo:a,hi:r,positions:h,normals:s,depths:c}}function Xe(t,n,e=[0,0,0]){let o=t.normals[n*2]/127,a=t.normals[n*2+1]/127,r=1-Math.abs(o)-Math.abs(a);if(r<0){let s=o;o=(1-Math.abs(a))*fe(s),a=(1-Math.abs(s))*fe(a)}let h=Math.hypot(o,a,r)||1;return e[0]=o/h,e[1]=a/h,e[2]=r/h,e}function ge(t,{take:n=t.count,expand:e=3,seed:o=7,spread:a=.0024}={}){let r=xe(o),h=Math.min(n,t.count),s=h*e,c=new Float32Array(s*3),f=new Float32Array(s*3),l=new Float32Array(s*4),x=new Float32Array(s*4),{lo:p,hi:C}=t,i=[0,0,0],u=0;for(let b=0;b<h;b++){Xe(t,b,i);let E=p[0]+t.positions[b*3]/65535*(C[0]-p[0]),W=p[1]+t.positions[b*3+1]/65535*(C[1]-p[1]),w=p[2]+t.positions[b*3+2]/65535*(C[2]-p[2]);for(let m=0;m<e;m++){let A=E,v=W,g=w;if(m>0){let Z=r()-.5,N=r()-.5,V=r()-.5,X=Z*i[0]+N*i[1]+V*i[2];A+=(Z-X*i[0])*2*a,v+=(N-X*i[1])*2*a,g+=(V-X*i[2])*2*a}v=Math.max(0,v),c[u*3]=A,c[u*3+1]=v,c[u*3+2]=g,f[u*3]=i[0],f[u*3+1]=i[1],f[u*3+2]=i[2];let L=r();l[u*4]=r(),l[u*4+1]=r(),l[u*4+2]=r(),l[u*4+3]=r();let at=Math.min(1,Math.max(0,v/T.height));x[u*4]=pe(at,r()),x[u*4+1]=.75+.6*L*L,x[u*4+2]=t.depths[b]/255,x[u*4+3]=r(),u++}}return{count:s,position:c,normal:f,seed:l,meta:x}}var lt={x:.62,y:1.7,z:.45};function ve(t,n,e=31){let o=xe(e),a=t+n,r=new Float32Array(a*3),h=new Float32Array(a*4),s=new Float32Array(a*4);for(let c=0;c<a;c++){let f=c>=t,l=(o()+o()+o()-1.5)/1.5;r[c*3]=l*lt.x*(f?.75:1.25),r[c*3+1]=o()*lt.y,r[c*3+2]=(o()-.5)*2*lt.z,h[c*4]=o(),h[c*4+1]=o(),h[c*4+2]=o(),h[c*4+3]=o(),s[c*4]=o(),s[c*4+1]=f?.55+.45*o():.4+.6*o()*o(),s[c*4+2]=f?1:0,s[c*4+3]=f?.5+.5*o():.35+.65*o()}return{count:a,position:r,seed:h,mote:s}}import{AdditiveBlending as $t,BufferAttribute as K,BufferGeometry as Pt,CanvasTexture as Ee,Color as G,DirectionalLight as Lt,ExtrudeGeometry as Qe,Fog as Je,HemisphereLight as to,Mesh as mt,NormalBlending as eo,MeshBasicMaterial as Ot,MeshStandardMaterial as ke,NeutralToneMapping as oo,PerspectiveCamera as no,PlaneGeometry as Fe,Points as It,Scene as ao,ShaderMaterial as _t,SRGBColorSpace as Dt,Vector3 as $,WebGLRenderer as ro}from"three";var y=t=>t.toFixed(5),Me=({spots:t,step:n})=>`
float floorHeight(float x) {
    float top = 0.0;
${t.map(e=>`    top = max(top, ${y(e.h)} * (1.0 - smoothstep(0.0, ${y(Et)}, max(0.0, abs(x - ${y(e.x)}) - ${y(n.width/2)}))));`).join(`
`)}
    return top;
}
float floorMask(float z) {
    return 1.0 - smoothstep(${y(n.depth/2)}, ${y(n.depth/2+.15)}, abs(z));
}
`,je=`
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
`,R=t=>{let n=parseInt(t.slice(1),16);return`vec3(${y((n>>16&255)/255)}, ${y((n>>8&255)/255)}, ${y((n&255)/255)})`},H={crown:"#FFF1D6",chest:"#FFC566",waist:"#FFB547",thigh:"#FF9F1C",ankle:"#B8620E",rim:"#FFF6E6",under:"#06143F",ember:"#3B2410"},ye=`
vec2 trailAt(float d) {
    float at = clamp(d, 0.0, 1.0) * ${y(O-1)};
    int i = int(floor(at));
    int j = min(i + 1, ${O-1});
    return mix(uTrail[i], uTrail[j], at - float(i));
}
`,Ft=(t,{under:n=!1}={})=>`
uniform float uTime;
uniform float uField;
uniform float uPx;
uniform float uRefZ;
uniform float uDir;
uniform float uActive;
uniform float uAlpha;
uniform vec2 uTrail[${O}];
attribute vec3 aNormal;
attribute vec4 aSeed;
attribute vec4 aMeta;
varying vec3 vColor;
varying float vAlpha;
varying float vStretch;
${je}
${Me(t)}
${ye}
void main() {
    vec3 rest = position;
    float side = clamp(rest.x / ${y(he)}, -1.0, 1.0);
    float along = abs(uDir);
    float delay = mix(aMeta.x, 0.5 - 0.5 * uDir * side, ${y(le)} * along);
    vec2 tr = trailAt(delay);
    float w = tr.y;
    float height = clamp(rest.y / ${y(T.height)}, 0.0, 1.0);
    vec3 p = rest;
    p.y *= 1.0 - ${y(zt)} * w;
    p.xz *= 1.0 + ${y(t.spread)} * w;
    float spread = w * (0.55 + 0.45 * aSeed.y);
    vec3 push = vec3(0.0);
    if (uActive > 0.5) {
        vec3 field = rest * 1.9 + aSeed.xyz * 9.0 + vec3(uField, uField * 0.62, -uField * 0.85);
        field.x *= mix(1.0, ${y(nt.stretch)}, along);
        vec3 drift = bounded(curl(field) * 1.6);
        push = vec3(drift.x * ${y(t.noise.x)} * mix(${y(nt.quiet)}, ${y(nt.along)}, along), (drift.y * 0.6 + 0.4) * ${y(t.noise.y)} * mix(1.0, ${y(nt.rise)}, along), drift.z * ${y(t.noise.z)} * mix(1.0, ${y(nt.across)}, along)) * spread;
    }
    vec3 shimmer = sin(aSeed.zxy * 6.2831 + vec3(uTime * 0.7, uTime * 0.55, uTime * 0.63)) * ${y(t.noise.shimmer)};
    float x = tr.x + p.x;
    float y = floorHeight(x) + p.y + ${y(Tt)} * w * (0.35 + 0.65 * aSeed.w);
    vec3 world = vec3(x, y, p.z) + push + shimmer;
    world.y = max(world.y, floorHeight(world.x) * floorMask(world.z));
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mv;
    float depthScale = uRefZ / -mv.z;
    float flight = w * along;
    vStretch = 1.0 + 1.6 * flight;
${n?`
    float glowUp = smoothstep(0.42, 0.78, clamp(rest.y / ${y(T.height)}, 0.0, 1.0));
    vColor = mix(${R(H.under)}, ${R(H.ember)}, glowUp);
    vAlpha = uAlpha * (1.0 - w);
    vStretch = 1.0;
    gl_PointSize = max(aMeta.y * uPx * depthScale, 1.0);
}
`:`
    vec3 nv = normalize(normalMatrix * aNormal);
    float rim = pow(1.0 - abs(nv.z), 3.0);
    float upper = smoothstep(0.5, 0.74, height);
    float legs = smoothstep(0.06, 0.5, height);
    float lambert = clamp(dot(nv, normalize(vec3(-0.45, 0.6, 0.65))), 0.0, 1.0);
    float lit = 0.5 + 0.85 * lambert;
    vec3 low = mix(${R(H.ankle)}, ${R(H.thigh)}, legs) * mix(0.42, 0.62, legs);
    vec3 mid = ${R(H.waist)} * 0.78;
    vec3 top = mix(${R(H.chest)}, ${R(H.crown)}, smoothstep(0.62, 0.95, height) * 0.7 + 0.3 * nv.y) * 0.96;
    vec3 col = mix(mix(low, mid, smoothstep(0.38, 0.56, height)), top, upper) * lit;
    col = mix(col, ${R(H.rim)} * mix(0.75, 1.15, upper), rim * mix(0.5, 1.0, upper) * (1.0 - aMeta.z * 0.4));
    col *= mix(1.0, 0.4, aMeta.z);
    float tw = step(0.93, aMeta.w) * pow(0.5 + 0.5 * sin(uTime * (1.3 + 2.4 * aSeed.x) + aSeed.y * 6.2831), 6.0);
    float spark = w * step(0.82, aMeta.w);
    col = mix(col, ${R(H.rim)}, clamp(tw * 0.7 + spark * 0.5, 0.0, 0.8));
    vColor = col * (1.0 + 0.4 * flight + 0.6 * tw) * (1.0 - 0.25 * w * (1.0 - along));
    vAlpha = uAlpha * (1.0 + 0.6 * tw + 0.4 * spark) * (1.0 + rim * mix(1.2, 2.0, upper) * (1.0 - aMeta.z));
    gl_PointSize = max(aMeta.y * uPx * depthScale * (1.0 + 0.6 * tw) * vStretch, 1.0);
}
`}`,be=t=>`
uniform float uTime;
uniform float uPx;
uniform float uRefZ;
uniform float uAlpha;
uniform vec2 uTrail[${O}];
attribute vec4 aSeed;
attribute vec4 aMote;
varying vec3 vColor;
varying float vAlpha;
varying float vStretch;
${Me(t)}
${ye}
void main() {
    vec2 tr = trailAt(aMote.x);
    float w = tr.y;
    float bokeh = aMote.z;
    float rise = fract(aSeed.z + uTime * (0.012 + 0.02 * aSeed.y));
    float life = smoothstep(0.0, 0.18, rise) * (1.0 - smoothstep(0.78, 1.0, rise));
    vec3 p = position;
    p.y = rise * ${y(lt.y)};
    p.x += sin(uTime * (0.22 + 0.3 * aSeed.x) + aSeed.w * 6.2831) * 0.05;
    p.z += cos(uTime * (0.18 + 0.25 * aSeed.y) + aSeed.x * 6.2831) * 0.05;
    p.x *= 1.0 + 0.45 * w;
    float x = clamp(tr.x + p.x, ${y(-(t.bounds.x-.04))}, ${y(t.bounds.x-.04)});
    float y = min(floorHeight(x) + 0.08 + p.y, ${y(t.top-.05)});
    vec4 mv = modelViewMatrix * vec4(x, y, p.z, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.5 + 0.5 * sin(uTime * (0.8 + 2.0 * aSeed.x) + aSeed.w * 6.2831);
    float gold = step(0.3, aSeed.y);
    vec3 sparkColor = mix(${R(H.chest)}, ${R(H.rim)}, 0.4 + 0.6 * aSeed.x);
    vec3 bokehColor = mix(vec3(0.431, 0.576, 1.0), ${R(H.waist)}, gold);
    vColor = mix(sparkColor, bokehColor, bokeh);
    vStretch = 1.0;
    float bokehAlpha = mix(0.08, 0.1 + 0.08 * aMote.w, gold);
    vAlpha = uAlpha * life * mix(aMote.w * (0.15 + 0.85 * tw * tw), bokehAlpha, bokeh) * (1.0 + 0.8 * w);
    float css = mix(1.0 + 0.5 * aMote.y, 6.0 + 10.0 * aMote.y, bokeh);
    gl_PointSize = css * uPx * uRefZ / -mv.z;
}
`,Mt=`
varying vec3 vColor;
varying float vAlpha;
varying float vStretch;
void main() {
    vec2 c = gl_PointCoord - 0.5;
    c.y *= vStretch;
    float r2 = dot(c, c) * 4.0;
    if (r2 > 1.0) discard;
    gl_FragColor = vec4(vColor, exp(-r2 * 3.2) * vAlpha);
}
`,Ce=Mt;var Se={0:{w:938,d:"M469 680C179 680 42 569 42 335C42 100 180 -11 469 -11C759 -11 895 100 895 335C895 569 759 680 469 680ZM469 506C645 506 691 471 691 337C691 200 644 163 468 163C293 163 246 199 246 336C246 470 293 506 469 506Z"},1:{w:445,d:"M381 0V669H137L7 497H175V0Z"},2:{w:935,d:"M758 0 893 174H248V216C248 250 264 261 311 261H637C794 261 887 336 887 465C887 597 789 669 601 669H210L76 495H624C667 495 687 482 687 451C687 421 668 409 625 409H298C136 409 48 342 48 218V0Z"},3:{w:911,d:"M598 0C778 0 869 63 869 188C869 255 843 304 790 339C835 373 856 419 856 481C856 605 770 669 602 669H177L42 495H605C643 495 659 482 659 453C659 424 643 409 611 409H313L199 262H613C646 262 663 248 663 219C663 189 644 174 606 174H140L9 0Z"},4:{w:960,d:"M563 0H762V80H830L954 246H762V554C762 644 724 681 651 681C624 681 588 671 558 647L72 251C-3 190 19 80 128 80H563ZM336 246 563 430V246Z"},5:{w:898,d:"M580 0C763 0 857 73 857 209C857 341 768 410 607 410H283V495H700L834 669H77V262H593C634 262 653 247 653 216C653 187 636 174 592 174H175L42 0Z"},6:{w:971,d:"M412 495H743L877 669H444C202 669 42 527 42 313C42 98 202 -11 524 -11C791 -11 929 65 929 214C929 336 836 408 678 408H260C284 465 336 495 412 495ZM256 254H667C715 254 732 244 732 220C732 179 682 163 544 163C366 163 284 186 256 254Z"},7:{w:845,d:"M374 0 806 508C869 583 828 669 722 669H143L12 495H532L102 0Z"},8:{w:953,d:"M639 0C819 0 910 64 910 189C910 255 884 308 833 343C875 376 897 423 897 481C897 601 802 669 634 669H317C151 669 55 601 55 480C55 420 79 374 127 342C69 305 42 256 42 187C42 64 133 0 313 0ZM642 262C683 262 704 247 704 217C704 188 683 174 639 174H313C270 174 248 189 248 218C248 246 270 262 309 262ZM645 495C682 495 702 481 702 454C702 427 681 409 649 409H304C272 409 250 427 250 454C250 481 271 495 307 495Z"},9:{w:971,d:"M535 174H238L104 0H526C766 0 929 142 929 354C929 571 771 680 456 680C181 680 42 602 42 446C42 331 144 259 308 259C459 259 593 268 714 286C693 214 630 174 535 174ZM320 414C260 414 239 424 239 454C239 494 285 506 446 506C618 506 686 491 710 427C608 418 471 414 320 414Z"}};import{BoxGeometry as qe,ShapePath as Ke,Vector3 as Rt}from"three";function Ht(t,n,e,o,a){let r=o*2+1,h=Math.min(t/2,n/2,e/2,a),s=new qe(1,1,1,r,r,r).toNonIndexed();s.deleteAttribute("uv");let c=s.attributes.position.array,f=s.attributes.normal.array,l=.5/r,x=new Rt(t,n,e).divideScalar(2).subScalar(h),p=new Rt,C=new Rt;for(let i=0;i<c.length;i+=3)p.fromArray(c,i),C.set(p.x-Math.sign(p.x)*l,p.y-Math.sign(p.y)*l,p.z-Math.sign(p.z)*l).normalize(),c[i]=x.x*Math.sign(p.x)+C.x*h,c[i+1]=x.y*Math.sign(p.y)+C.y*h,c[i+2]=x.z*Math.sign(p.z)+C.z*h,f[i]=C.x,f[i+1]=C.y,f[i+2]=C.z;return s}function Ae(t){let n=new Ke,e=t.match(/[MLHVCZ]|-?\d*\.?\d+/g)||[],o="",a=0,r=0,h=0,s=()=>Number(e[h++]);for(;h<e.length;)if(/[MLHVCZ]/.test(e[h])&&(o=e[h++]),o==="M")a=s(),r=s(),n.moveTo(a,r),o="L";else if(o==="L")a=s(),r=s(),n.lineTo(a,r);else if(o==="H")a=s(),n.lineTo(a,r);else if(o==="V")r=s(),n.lineTo(a,r);else if(o==="C"){let[c,f,l,x]=[s(),s(),s(),s()];a=s(),r=s(),n.bezierCurveTo(c,f,l,x,a,r)}else o==="Z"?(n.currentPath&&n.currentPath.closePath(),o=""):h++;return n.toShapes(!0)}var B={ink:new G("#06143f"),deep:new G("#0a2472"),cobalt:new G("#0f3fb5"),tint:new G("#eaf0fc"),amber:new G("#ff9f1c"),gold:new G("#ffad33"),backdrop:new G("#0d359d"),glow:new G("#3d6ae0")},io=(t,n,e)=>t.clone().lerp(n,e),so=24,co=38,lo=600;var yt=28,bt=.95,ze=2.5,Te=3,ho=2.6,mo=.88,po=.15,D={width:2.3,ratio:3.2,outer:.5,core:.32};function uo(){let t=document.createElement("canvas");t.width=t.height=128;let n=t.getContext("2d"),e=n.createRadialGradient(64,64,0,64,64,64);e.addColorStop(0,"rgba(2,8,23,0.85)"),e.addColorStop(.45,"rgba(2,8,23,0.4)"),e.addColorStop(1,"rgba(2,8,23,0)"),n.fillStyle=e,n.fillRect(0,0,128,128);let o=new Ee(t);return o.colorSpace=Dt,o}function fo(){let n=document.createElement("canvas");n.width=n.height=256;let e=n.getContext("2d"),o=e.createImageData(256,256);for(let r=0;r<256;r++)for(let h=0;h<256;h++){let s=Math.min(1,Math.hypot(h-128,r-128)/128),c=Math.pow(1-s*s,2.2),f=Math.max(0,Math.min(255,c*255+(Math.random()-.5)*3)),l=(r*256+h)*4;o.data[l]=o.data[l+1]=o.data[l+2]=255,o.data[l+3]=f}e.putImageData(o,0,0);let a=new Ee(n);return a.colorSpace=Dt,a}function xo(t,n){let e=new Qe(Ae(Se[t].d),{depth:40,bevelEnabled:!0,bevelThickness:10,bevelSize:8,bevelSegments:2,curveSegments:6}),o=n/669;e.scale(o,o,o),e.computeBoundingBox();let a=e.boundingBox;return e.translate(-(a.min.x+a.max.x)/2,-(a.min.y+a.max.y)/2,-a.min.z),e}function wo(t,n,{spots:e,step:o}){let a=new ke({color:io(B.ink,B.deep,.55),roughness:.46,metalness:.05}),r=new Ot({color:B.amber,toneMapped:!1}),h=new ke({color:B.amber,roughness:.32,metalness:.2,emissive:B.amber,emissiveIntensity:.3}),s=new mt(new Fe(1,1),new Ot({map:n,transparent:!0,depthWrite:!1,opacity:.9}));s.rotation.x=-Math.PI/2,s.scale.set(o.width*3+.9,o.depth+1.3,1),s.position.y=.001,t.add(s),e.forEach((c,f)=>{let l=new mt(Ht(o.width,c.h,o.depth,3,.05),a);l.position.set(c.x,c.h/2,0),t.add(l);let x=new mt(Ht(o.width-.16,.014,.014,1,.006),r);x.position.set(c.x,c.h-.055,o.depth/2+.002),t.add(x);let p=new mt(xo(String(f+1),Math.min(.2,c.h*.42)),h);p.position.set(c.x,(c.h-.07)/2,o.depth/2-.004),t.add(p)})}function go({spots:t,step:n}){let e=[];return t.forEach(o=>{for(let a of[-1,1]){for(let r of[-1,1])e.push(new $(o.x+a*n.width/2,0,r*n.depth/2)),e.push(new $(o.x+a*n.width/2,o.h,r*n.depth/2));e.push(new $(o.x+a*T.radius*.8,o.h+T.height,0))}}),e}function vo({bounds:t,top:n}){let e=[];for(let o of[-t.x,0,t.x])for(let a of[-t.z,t.z])e.push(new $(o,n,a)),e.push(new $(o,.3,a));return e}function Mo(){let t=document.createElement("canvas").getContext("webgl2");if(!t)return null;let n=t.getExtension("WEBGL_debug_renderer_info"),e=n?String(t.getParameter(n.UNMASKED_RENDERER_WEBGL)):"",o=t.getExtension("WEBGL_lose_context");return o&&o.loseContext(),{software:/swiftshader|llvmpipe|software|basic render/i.test(e)}}var ht=()=>new Promise(t=>requestAnimationFrame(()=>setTimeout(t,0)));async function Re(t,{gsap:n,layout:e,build:o}){let a=t.querySelector(".hx-podium-stage"),r=t.querySelector(".hx-podium-stick"),h=t.querySelector(".hx-podium-head"),s=t.querySelector(".hx-podium-foot"),c=Mo();if(!c)return null;await ht();let{software:f}=c,{figure:l,motes:x}=o(f),p;try{p=new ro({antialias:!f,alpha:!0})}catch{return null}p.setPixelRatio(f?.75:Math.min(window.devicePixelRatio||1,2)),p.outputColorSpace=Dt,p.toneMapping=oo,p.toneMappingExposure=1.05,p.setClearColor(0,0);let C=p.domElement;C.setAttribute("aria-hidden","true"),await ht();let i=new ao;i.fog=new Je(B.backdrop,10,30),i.add(new to(B.tint,new G("#020817"),1.3));let u=new Lt(16777215,2.4);u.position.set(3,6,6),i.add(u);let b=new Lt(new G("#3d6ae0"),3);b.position.set(-5,4,-5),i.add(b);let E=new Lt(B.amber,.8);E.position.set(1,.6,6),i.add(E);let W=uo(),w=fo();wo(i,W,e),await ht();let m=new Pt;m.setAttribute("position",new K(l.position,3)),m.setAttribute("aNormal",new K(l.normal,3)),m.setAttribute("aSeed",new K(l.seed,4)),m.setAttribute("aMeta",new K(l.meta,4));let A=new Float32Array(O*2),v=p.getPixelRatio(),g={uTime:{value:0},uField:{value:0},uRefZ:{value:10},uDir:{value:0},uActive:{value:0},uTrail:{value:A}},L={...g,uPx:{value:bt*v},uAlpha:{value:.3}},at=new _t({uniforms:L,vertexShader:Ft(e),fragmentShader:Mt,transparent:!0,depthWrite:!1,depthTest:!1,blending:$t}),Z=new It(m,at);Z.frustumCulled=!1,Z.renderOrder=3,i.add(Z);let N=new Pt;for(let d of["position","aNormal","aSeed","aMeta"])N.setAttribute(d,m.getAttribute(d));N.setDrawRange(0,Math.floor(l.count/Te));let V={...g,uPx:{value:bt*ze*v},uAlpha:{value:.25}},X=new _t({uniforms:V,vertexShader:Ft(e,{under:!0}),fragmentShader:Mt,transparent:!0,depthWrite:!1,depthTest:!1,blending:eo}),M=new It(N,X);M.frustumCulled=!1,M.renderOrder=2,i.add(M);let P=new Pt;P.setAttribute("position",new K(x.position,3)),P.setAttribute("aSeed",new K(x.seed,4)),P.setAttribute("aMote",new K(x.mote,4));let He={uTime:g.uTime,uRefZ:g.uRefZ,uTrail:g.uTrail,uPx:{value:v},uAlpha:{value:1}},$e=new _t({uniforms:He,vertexShader:be(e),fragmentShader:Ce,transparent:!0,depthWrite:!1,blending:$t}),Ct=new It(P,$e);Ct.frustumCulled=!1,Ct.renderOrder=4,i.add(Ct);let Bt=(d,k)=>new mt(new Fe(1,1),new Ot({map:w,color:d,transparent:!0,depthWrite:!1,blending:$t,opacity:k,toneMapped:!1,fog:!1})),rt=Bt(B.glow,D.outer);rt.scale.set(D.width,D.width/D.ratio,1),rt.renderOrder=1,i.add(rt);let it=Bt(B.amber,D.core);it.scale.set(D.width*.55,D.width*.55/D.ratio,1),it.renderOrder=1,i.add(it),await ht();let S=new no(28,1,.1,80),St=new $(0,1,.35),Nt=new $,Ut=go(e),Zt=vo(e),At=new $,pt=(d,k,J)=>{let F=1/0,I=-1/0,tt=1/0,j=-1/0;for(let kt of d){At.copy(kt).project(S);let dt=(At.x+1)/2*k,st=(1-At.y)/2*J;F=Math.min(F,dt),I=Math.max(I,dt),tt=Math.min(tt,st),j=Math.max(j,st)}return{minX:F,maxX:I,minY:tt,maxY:j}},Vt=d=>{S.position.copy(St).addScaledVector(Nt,d),S.lookAt(St),S.updateMatrixWorld()},Yt={width:0,height:0},Wt={},Xt=()=>{let d=a.clientWidth,k=a.clientHeight;if(!d||!k)return!1;let J=r.getBoundingClientRect(),F=h.getBoundingClientRect().bottom-J.top+so,I=d/k<.8,tt=I&&d<=lo,j=s.getBoundingClientRect().top-J.top-(tt?co:12),kt=Math.max(8,d*.025),dt=d-kt*2,st=Math.max(80,j-F);S.aspect=d/k,Nt.set(0,I?.4:.3,1).normalize(),S.clearViewOffset(),S.updateProjectionMatrix();let Le=xt=>{Vt(xt);let Y=pt(Ut,d,k),wt=pt(Zt,d,k),Be=Math.min(Y.minY,wt.minY),Ne=Math.max(Y.maxY,wt.maxY);return Y.maxX-Y.minX<=dt&&wt.maxX-wt.minX<=d-14&&Ne-Be<=st},ee=2,ct=80;for(let xt=0;xt<40;xt++){let Y=(ee+ct)/2;Le(Y)?ct=Y:ee=Y}Vt(ct),i.fog.near=ct-.5,i.fog.far=ct+14;let et=pt(Ut,d,k),ft=pt(Zt,d,k),_={minX:Math.min(et.minX,ft.minX),maxX:Math.max(et.maxX,ft.maxX),minY:Math.min(et.minY,ft.minY),maxY:Math.max(et.maxY,ft.maxY)},Ie=Math.max(0,st-(_.maxY-_.minY)),q=tt?_.maxY-j:_.minY-(F+Ie*(I?.3:.42)),z={x:Math.max(0,Math.floor(_.minX-yt)),y:Math.max(0,Math.floor(_.minY-q-yt))};z.width=Math.min(d,Math.ceil(_.maxX+yt))-z.x,z.height=Math.min(k,Math.ceil(_.maxY-q+yt))-z.y,p.setSize(z.width,z.height,!1),Object.assign(C.style,{left:`${z.x}px`,top:`${z.y}px`,width:`${z.width}px`,height:`${z.height}px`}),S.setViewOffset(d,k,z.x,z.y+q,z.width,z.height),S.updateProjectionMatrix(),Yt={width:d,height:k};let oe=(new $(0,e.spots[0].h+T.height,0).project(S).y-new $(0,e.spots[0].h,0).project(S).y)/2*z.height;g.uRefZ.value=S.position.distanceTo(St);let ne=Math.max(1,oe*oe*po)*v*v,ae=Math.max(1,bt*v),_e=l.count*ae*ae*.35/ne;L.uAlpha.value=Math.min(.85,Math.max(.05,ho/_e));let re=bt*ze*v,Oe=l.count/Te*re*re*.3/ne;V.uAlpha.value=Math.min(.8,1-Math.pow(1-mo,1/Math.max(1,Oe)));let De=new $(e.spots[0].x,e.spots[0].h+T.height,0).project(S),Ge=new $(e.spots[0].x,e.spots[0].h,0).project(S);return Wt={top:Math.round(F),reachTop:Math.round(_.minY-q),restTop:Math.round(et.minY-q),floor:Math.round(_.maxY-q),bottom:Math.round(j),figure:Math.round((De.y-Ge.y)/2*z.height)},r.style.setProperty("--floor",`${Math.round(et.maxY-q)}px`),!0},Q={},Pe=(d,k,J)=>{Q.trail=A,d.uniformsAt(k,Q),g.uActive.value=Q.active,g.uDir.value=Q.dir,g.uField.value=Q.field,g.uTime.value=J;let F=d.channel(k,.5),I=e.floorHeight(F.x);return rt.position.set(F.x,I+T.height*.8,-.45),rt.material.opacity=D.outer*(1-.65*F.w),it.position.set(F.x,I+T.height*.8,-.3),it.material.opacity=D.core*(1-.8*F.w),Q.active===1},jt=!1,qt=()=>{Yt.width&&(p.render(i,S),jt||(jt=!0,t.classList.add("is-ready"),n?n.fromTo(C,{opacity:0},{opacity:1,duration:.9,ease:"power2.out"}):C.style.opacity="1"))},Kt="",Qt=()=>{let d=`${a.clientWidth}x${a.clientHeight}x${h.offsetHeight}`;d!==Kt&&(Kt=d,Xt()&&qt())};a.append(C),Xt(),p.extensions.has("KHR_parallel_shader_compile")&&await p.compileAsync(i,S);let ut=2,Jt=[];i.traverse(d=>{d.isLight&&d.layers.enable(ut),(d.isMesh||d.isPoints)&&Jt.push(d)}),S.layers.set(ut);for(let d of Jt)d.layers.enable(ut),p.render(i,S),d.layers.disable(ut),await ht();S.layers.set(0),p.clear();let te=new ResizeObserver(Qt);return te.observe(a),te.observe(h),{canvas:C,draw:Pe,render:qt,resize:Qt,frame:()=>Wt,camera:S,count:l.count,motes:x.count,software:f,uniforms:L}}var yo=600,bo=8,Co=30,Gt={desktop:{take:45e3,expand:3,sparks:1400,bokeh:22},phone:{take:3e4,expand:3,sparks:520,bokeh:16},software:{take:8e3,expand:3,sparks:500,bokeh:20}},So=new URL("../models/podium-figure-points.bin?v=3",import.meta.url);async function Ao(){let t=await fetch(So);if(!t.ok)throw new Error("figure points missing");return we(await t.arrayBuffer())}async function Vo(t,{gsap:n=window.gsap||null,reduced:e=!1,edge:o=U.edge}={}){let a=[...t.querySelectorAll(".hx-podium-data li")].map(M=>me(M.dataset.place));if(a.length<1)return null;let r=t.querySelector(".hx-podium-stage"),h=!!r&&r.clientWidth<=yo,s=ue(h?"compact":"wide"),c=de(s,a,o),f;try{f=await Ao()}catch{return null}let l=null;try{l=await Re(t,{gsap:n,layout:s,build:M=>{let P=M?Gt.software:h?Gt.phone:Gt.desktop;return{figure:ge(f,P),motes:ve(P.sparks,P.bokeh)}}})}catch{l=null}if(!l)return null;let x=()=>performance.now()/1e3,p=0,C=Number.NaN,i=!0,u=!1,b=!1,E=0,W=0,w=null,m=0,A=M=>{C=p,W=M,b=l.draw(c,p,M),l.render()},v=()=>{let M=x();if(p!==C)return E=M,A(M);if(!i||l.software||e||M-E>bo)return at();(b||M-W>=1/Co-.002)&&A(M)},g=()=>{u&&(v(),m=requestAnimationFrame(g))},L=()=>{u||(u=!0,E=x(),n?n.ticker.add(v):g())};function at(){u=!1,n&&n.ticker.remove(v),cancelAnimationFrame(m)}let Z=M=>{p=M,L()},N=M=>{p=M,A(x())},V=-1,X=(M,P=!1)=>{if(!(M===V&&!P)){if(V=M,w&&w.kill(),w=null,P||!n)return N(M);w=n.timeline().to(l.canvas,{opacity:0,duration:.16,ease:"power1.in"}).add(()=>N(M)).to(l.canvas,{opacity:1,duration:.22,ease:"power1.out"})}};return"IntersectionObserver"in window&&new IntersectionObserver(M=>{i=M[M.length-1].isIntersecting,i&&L()}).observe(t),l.resize(),A(x()),L(),{show:X,scrub:Z,frame:l.frame,count:l.count,motes:l.motes}}export{Vo as mountPodium};
