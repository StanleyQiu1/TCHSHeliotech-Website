var P={radius:.32,height:1.38,slack:.01},Z={edge:.2,lag:.42,rise:.34,fall:.34,leave:.12,arrive:.88,glow:.002};var Mt=.3,yt=.18,bt=.45,$=32,Yt=.7,Wt=.3,J={along:1,across:.45,rise:.6,quiet:.75,stretch:.5},Ut={wide:{step:{width:1.26,depth:1,gap:.07},heights:[.62,.42,.26],spread:.35,noise:{x:.34,y:.16,z:.3,shimmer:.012}},compact:{step:{width:.8,depth:.9,gap:.03},heights:[.62,.42,.26],spread:.16,noise:{x:.16,y:.14,z:.2,shimmer:.012}}},at=t=>Math.min(1,Math.max(0,t)),Ce=(t,a,e)=>t+(a-t)*e,ut=(t,a,e)=>{let o=at((e-t)/(a-t));return o*o*(3-2*o)},Se=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;function Xt(t){return Math.min(2,Math.max(0,(Number(t)||1)-1))}function Zt(t="wide"){let a=Ut[t]||Ut.wide,{step:e,spread:o,noise:n}=a,r=e.width+e.gap,l=[{x:0,h:a.heights[0]},{x:-r,h:a.heights[1]},{x:r,h:a.heights[2]}],s=Math.max(...l.map(i=>i.h))+P.height+P.slack+n.y+n.shimmer,c={x:Math.max(...l.map(i=>Math.abs(i.x)))+P.radius*(1+o)+n.x+n.shimmer,z:n.z+n.shimmer},u=(i,h)=>{let y=0;for(let E of l)Math.abs(i-E.x)<=e.width/2&&Math.abs(h)<=e.depth/2&&(y=Math.max(y,E.h));return y},m=i=>{let h=0;for(let y of l){let E=Math.max(0,Math.abs(i-y.x)-e.width/2);h=Math.max(h,y.h*(1-ut(0,bt,E)))}return h},d=i=>1-ut(e.depth/2,e.depth/2+.15,Math.abs(i));return{name:t,step:e,spots:l,spread:o,noise:n,top:s,bounds:c,surfaceUnder:u,floorHeight:m,floorMask:d,clampAboveSteps:(i,h,y)=>Math.max(i,m(h)*d(y)),particleBase:(i,h)=>{let y=h.x+i.x*(1+o*h.w);return{x:y,y:m(y)+i.y*(1-Mt*h.w)+yt*h.w,z:i.z*(1+o*h.w)}}}}var Ae=(t,a,e=Z.edge)=>{let o=Math.max(0,a-1);if(o===0)return{k:0,t:0};let n=at(t/o)*o,r=Math.min(o-1,Math.floor(n));return{k:r,t:at((n-r-e)/(1-2*e))}};function jt(t,a,e=Z.edge){let{spots:o}=t,n=a.map(g=>o[g].x),r=a.length,{lag:l,rise:s,fall:c,leave:u,arrive:m}=Z,d=g=>{let{k:v,t:C}=Ae(g,r,e),S=n[v],w=n[Math.min(r-1,v+1)];return{k:v,t:C,from:S,to:w}},p=(g,v,C,S={})=>{let w=at(v*(1+l)-C*l);return S.w=ut(0,s,w)*(1-ut(1-c,1,w)),S.x=Ce(g.from,g.to,Se(at((w-u)/(m-u)))),S},b=(g,v)=>{let C=d(g),S={};for(let w=0;w<$;w++)p(C,C.t,w/($-1),S),v[w*2]=S.x,v[w*2+1]=S.w;return v},i=(g,v)=>p(d(g),d(g).t,v);return{at:d,channel:(g,v)=>i(g,v),trail:b,direction:g=>{let v=d(g);return Math.sign(v.to-v.from)},active:g=>{let{t:v}=d(g);return v>0&&v<1},restX:g=>{let v=d(g);return v.t<.5?v.from:v.to},count:r}}function Kt(t){let a=t>>>0;return()=>{a=a+1831565813>>>0;let e=a;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}var dt=40,qt=t=>t>=0?1:-1;function Qt(t){let a=new DataView(t);if(String.fromCharCode(a.getUint8(0),a.getUint8(1),a.getUint8(2),a.getUint8(3))!=="PFG1")throw new Error("not a figure point file");let o=a.getUint32(4,!0),n=[0,1,2].map(u=>a.getFloat32(8+u*4,!0)),r=[0,1,2].map(u=>a.getFloat32(20+u*4,!0)),l=new Uint16Array(t.slice(dt,dt+o*6)),s=new Int8Array(t,dt+o*6,o*2),c=new Uint8Array(t,dt+o*8,o);return{count:o,lo:n,hi:r,positions:l,normals:s,depths:c}}function ke(t,a,e=[0,0,0]){let o=t.normals[a*2]/127,n=t.normals[a*2+1]/127,r=1-Math.abs(o)-Math.abs(n);if(r<0){let s=o;o=(1-Math.abs(n))*qt(s),n=(1-Math.abs(s))*qt(n)}let l=Math.hypot(o,n,r)||1;return e[0]=o/l,e[1]=n/l,e[2]=r/l,e}function Jt(t,{take:a=t.count,expand:e=3,seed:o=7,spread:n=.0024}={}){let r=Kt(o),l=Math.min(a,t.count),s=l*e,c=new Float32Array(s*3),u=new Float32Array(s*3),m=new Float32Array(s*4),d=new Float32Array(s*4),{lo:p,hi:b}=t,i=[0,0,0],h=0;for(let y=0;y<l;y++){ke(t,y,i);let E=p[0]+t.positions[y*3]/65535*(b[0]-p[0]),g=p[1]+t.positions[y*3+1]/65535*(b[1]-p[1]),v=p[2]+t.positions[y*3+2]/65535*(b[2]-p[2]);for(let C=0;C<e;C++){let S=E,w=g,D=v;if(C>0){let Y=r()-.5,W=r()-.5,N=r()-.5,x=Y*i[0]+W*i[1]+N*i[2];S+=(Y-x*i[0])*2*n,w+=(W-x*i[1])*2*n,D+=(N-x*i[2])*2*n}w=Math.max(0,w),c[h*3]=S,c[h*3+1]=w,c[h*3+2]=D,u[h*3]=i[0],u[h*3+1]=i[1],u[h*3+2]=i[2];let B=r();m[h*4]=r(),m[h*4+1]=r(),m[h*4+2]=r(),m[h*4+3]=r();let V=Math.min(1,Math.max(0,w/P.height));d[h*4]=Math.min(1,Math.max(0,.42*(1-V)+.58*r())),d[h*4+1]=.75+.6*B*B,d[h*4+2]=t.depths[y]/255,d[h*4+3]=r(),h++}}return{count:s,position:c,normal:u,seed:m,meta:d}}var nt={x:.62,y:1.7,z:.45};function te(t,a,e=31){let o=Kt(e),n=t+a,r=new Float32Array(n*3),l=new Float32Array(n*4),s=new Float32Array(n*4);for(let c=0;c<n;c++){let u=c>=t,m=(o()+o()+o()-1.5)/1.5;r[c*3]=m*nt.x*1.25,r[c*3+1]=o()*nt.y,r[c*3+2]=(o()-.5)*2*nt.z,l[c*4]=o(),l[c*4+1]=o(),l[c*4+2]=o(),l[c*4+3]=o(),s[c*4]=o(),s[c*4+1]=u?.55+.45*o():.4+.6*o()*o(),s[c*4+2]=u?1:0,s[c*4+3]=u?.5+.5*o():.35+.65*o()}return{count:n,position:r,seed:l,mote:s}}import{AdditiveBlending as ft,BufferAttribute as j,BufferGeometry as ce,CanvasTexture as ue,Color as G,DirectionalLight as At,ExtrudeGeometry as He,Fog as Pe,HemisphereLight as Re,Mesh as q,NormalBlending as Le,MeshBasicMaterial as it,MeshStandardMaterial as le,NeutralToneMapping as Ie,PerspectiveCamera as $e,PlaneGeometry as wt,Points as me,Scene as Fe,ShaderMaterial as pe,SRGBColorSpace as kt,Vector3 as R,WebGLRenderer as _e}from"three";var M=t=>t.toFixed(5),ee=({spots:t,step:a})=>`
float floorHeight(float x) {
    float top = 0.0;
${t.map(e=>`    top = max(top, ${M(e.h)} * (1.0 - smoothstep(0.0, ${M(bt)}, max(0.0, abs(x - ${M(e.x)}) - ${M(a.width/2)}))));`).join(`
`)}
    return top;
}
float floorMask(float z) {
    return 1.0 - smoothstep(${M(a.depth/2)}, ${M(a.depth/2+.15)}, abs(z));
}
`,ze=`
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
`,oe=t=>`
uniform float uTime;
uniform float uScale;
uniform float uDpr;
uniform float uDir;
uniform float uActive;
uniform float uAlpha;
uniform float uSize;
uniform vec2 uTrail[${$}];
attribute vec3 aNormal;
attribute vec4 aSeed;
attribute vec4 aMeta;
varying vec3 vColor;
varying float vAlpha;
${ze}
${ee(t)}
vec2 trailAt(float d) {
    float at = clamp(d, 0.0, 1.0) * ${M($-1)};
    int i = int(floor(at));
    int j = min(i + 1, ${$-1});
    return mix(uTrail[i], uTrail[j], at - float(i));
}
void main() {
    vec3 rest = position;
    float side = clamp(rest.x / ${M(Wt)}, -1.0, 1.0);
    float along = abs(uDir);
    float k = ${M(Yt)} * along;
    float delay = mix(aMeta.x, 0.5 - 0.5 * uDir * side, k);
    vec2 tr = trailAt(delay);
    float w = tr.y;
    float height = clamp(rest.y / ${M(P.height)}, 0.0, 1.0);
    vec3 p = rest;
    p.y *= 1.0 - ${M(Mt)} * w;
    p.xz *= 1.0 + ${M(t.spread)} * w;
    float spread = w * (0.55 + 0.45 * aSeed.y);
    vec3 push = vec3(0.0);
    if (uActive > 0.5) {
        vec3 field = rest * 1.9 + aSeed.xyz * 9.0 + vec3(uTime * 0.34, uTime * 0.21, -uTime * 0.29);
        field.x *= mix(1.0, ${M(J.stretch)}, along);
        vec3 drift = bounded(curl(field) * 1.6);
        push = vec3(drift.x * ${M(t.noise.x)} * mix(${M(J.quiet)}, ${M(J.along)}, along), (drift.y * 0.6 + 0.4) * ${M(t.noise.y)} * mix(1.0, ${M(J.rise)}, along), drift.z * ${M(t.noise.z)} * mix(1.0, ${M(J.across)}, along)) * spread;
    }
    vec3 phase = aSeed.zxy * 6.2831 + vec3(uTime * 0.7, uTime * 0.55, uTime * 0.63);
    vec3 shimmerOffset = sin(phase) * ${M(t.noise.shimmer)};
    float x = tr.x + p.x;
    float y = floorHeight(x) + p.y + ${M(yt)} * w * (0.35 + 0.65 * aSeed.w);
    vec3 world = vec3(x, y, p.z) + push + shimmerOffset * (1.0 - w);
    world.y = max(world.y, floorHeight(world.x) * floorMask(world.z));
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mv;

    vec3 n = aNormal;
    float facing = clamp(dot(n, normalize(vec3(0.0, 0.3, 1.0))), 0.0, 1.0);
    float rim = pow(1.0 - facing, 2.2);
    float up = smoothstep(0.4, 1.0, height);
    float lit = clamp(dot(n, normalize(vec3(0.5, 0.7, 0.55))) * 0.5 + 0.5, 0.0, 1.0);
    float shade = smoothstep(0.15, -0.65, n.x);
    float glow = mix(0.3, 0.66, up) * (0.62 + 0.55 * lit) + rim * mix(0.35, 0.8, up);
    glow *= mix(1.0, 0.42, aMeta.z);
    float tw = step(0.9, aMeta.w) * pow(0.5 + 0.5 * sin(uTime * (1.3 + 2.4 * aSeed.x) + aSeed.y * 6.2831), 6.0);
    float spark = w * step(0.78, aMeta.w) * (0.5 + 0.5 * sin(uTime * 6.0 + aSeed.z * 40.0));
    vec3 gold = mix(vec3(1.0, 0.624, 0.11), vec3(1.0, 0.71, 0.28), aSeed.w);
    vec3 warm = vec3(1.0, 0.92, 0.76);
    vec3 col = mix(gold, warm, clamp(rim * 1.1 + up * 0.08 + (tw + spark) * 0.6, 0.0, 0.9));
    vec3 cool = vec3(0.3, 0.5, 1.0);
    col = mix(col, cool, clamp(0.55 * shade * (1.0 - 0.5 * up) * (1.0 - rim) + 0.1 * (1.0 - up), 0.0, 0.6));
    glow *= 1.0 - 0.35 * shade * (1.0 - up);
    vColor = col * clamp(glow * 1.6 + tw * 0.5 + spark * 0.3, 0.3, 1.6);
    vAlpha = clamp(uAlpha * (1.0 + 0.8 * tw + 0.4 * spark), 0.0, 0.95) * (1.0 - 0.3 * w);
    float size = aMeta.y * uSize * (1.0 + 0.1 * w + 0.8 * tw + 0.5 * spark);
    gl_PointSize = max(size * uScale / -mv.z, 1.5 * uDpr);
}
`,ae=t=>`
uniform float uTime;
uniform float uScale;
uniform float uDpr;
uniform float uActive;
uniform float uAlpha;
uniform vec2 uTrail[${$}];
attribute vec4 aSeed;
attribute vec4 aMote;
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
${ee(t)}
vec2 trailAt(float d) {
    float at = clamp(d, 0.0, 1.0) * ${M($-1)};
    int i = int(floor(at));
    int j = min(i + 1, ${$-1});
    return mix(uTrail[i], uTrail[j], at - float(i));
}
void main() {
    vec2 tr = trailAt(aMote.x);
    float w = tr.y;
    float rise = fract(aSeed.z + uTime * (0.012 + 0.02 * aSeed.y));
    float life = smoothstep(0.0, 0.18, rise) * (1.0 - smoothstep(0.78, 1.0, rise));
    vec3 p = position;
    p.y = rise * ${M(nt.y)};
    p.x += sin(uTime * (0.22 + 0.3 * aSeed.x) + aSeed.w * 6.2831) * 0.05;
    p.z += cos(uTime * (0.18 + 0.25 * aSeed.y) + aSeed.x * 6.2831) * 0.05;
    p.x *= 1.0 + 0.55 * w;
    float x = clamp(tr.x + p.x, ${M(-(t.bounds.x-.04))}, ${M(t.bounds.x-.04)});
    float y = min(floorHeight(x) + 0.08 + p.y, ${M(t.top-.05)});
    vec4 mv = modelViewMatrix * vec4(x, y, p.z, 1.0);
    gl_Position = projectionMatrix * mv;
    float bokeh = aMote.z;
    float tw = 0.65 + 0.35 * sin(uTime * (0.8 + 2.0 * aSeed.x) + aSeed.w * 6.2831);
    vec3 gold = vec3(1.0, 0.72, 0.28);
    vec3 warm = vec3(1.0, 0.93, 0.8);
    vec3 cool = vec3(0.24, 0.42, 0.88);
    vec3 spark = mix(gold, warm, aSeed.x);
    vec3 soft = mix(cool, gold, step(0.4, aSeed.y));
    vColor = mix(spark, soft, bokeh);
    vKind = bokeh;
    vAlpha = uAlpha * aMote.w * life * mix(tw, 1.0, bokeh) * mix(1.0, 0.3, bokeh) * (1.0 + 0.8 * w);
    float px = mix(aMote.y * 2.6, aMote.y * 20.0, bokeh);
    gl_PointSize = max(px * (uScale / 1800.0) * (10.0 / -mv.z), 1.2 * uDpr);
}
`,ne=`
varying vec3 vColor;
varying float vAlpha;
void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c) * 4.0;
    if (r2 > 1.0) discard;
    gl_FragColor = vec4(vColor, exp(-r2 * 3.2) * vAlpha);
}
`,re=`
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c) * 4.0;
    if (r2 > 1.0) discard;
    float spark = exp(-r2 * 7.0);
    float disc = smoothstep(1.0, 0.72, r2) * (0.6 + 0.4 * smoothstep(0.2, 0.9, r2));
    gl_FragColor = vec4(vColor, mix(spark, disc, vKind) * vAlpha);
}
`;var ie={0:{w:938,d:"M469 680C179 680 42 569 42 335C42 100 180 -11 469 -11C759 -11 895 100 895 335C895 569 759 680 469 680ZM469 506C645 506 691 471 691 337C691 200 644 163 468 163C293 163 246 199 246 336C246 470 293 506 469 506Z"},1:{w:445,d:"M381 0V669H137L7 497H175V0Z"},2:{w:935,d:"M758 0 893 174H248V216C248 250 264 261 311 261H637C794 261 887 336 887 465C887 597 789 669 601 669H210L76 495H624C667 495 687 482 687 451C687 421 668 409 625 409H298C136 409 48 342 48 218V0Z"},3:{w:911,d:"M598 0C778 0 869 63 869 188C869 255 843 304 790 339C835 373 856 419 856 481C856 605 770 669 602 669H177L42 495H605C643 495 659 482 659 453C659 424 643 409 611 409H313L199 262H613C646 262 663 248 663 219C663 189 644 174 606 174H140L9 0Z"},4:{w:960,d:"M563 0H762V80H830L954 246H762V554C762 644 724 681 651 681C624 681 588 671 558 647L72 251C-3 190 19 80 128 80H563ZM336 246 563 430V246Z"},5:{w:898,d:"M580 0C763 0 857 73 857 209C857 341 768 410 607 410H283V495H700L834 669H77V262H593C634 262 653 247 653 216C653 187 636 174 592 174H175L42 0Z"},6:{w:971,d:"M412 495H743L877 669H444C202 669 42 527 42 313C42 98 202 -11 524 -11C791 -11 929 65 929 214C929 336 836 408 678 408H260C284 465 336 495 412 495ZM256 254H667C715 254 732 244 732 220C732 179 682 163 544 163C366 163 284 186 256 254Z"},7:{w:845,d:"M374 0 806 508C869 583 828 669 722 669H143L12 495H532L102 0Z"},8:{w:953,d:"M639 0C819 0 910 64 910 189C910 255 884 308 833 343C875 376 897 423 897 481C897 601 802 669 634 669H317C151 669 55 601 55 480C55 420 79 374 127 342C69 305 42 256 42 187C42 64 133 0 313 0ZM642 262C683 262 704 247 704 217C704 188 683 174 639 174H313C270 174 248 189 248 218C248 246 270 262 309 262ZM645 495C682 495 702 481 702 454C702 427 681 409 649 409H304C272 409 250 427 250 454C250 481 271 495 307 495Z"},9:{w:971,d:"M535 174H238L104 0H526C766 0 929 142 929 354C929 571 771 680 456 680C181 680 42 602 42 446C42 331 144 259 308 259C459 259 593 268 714 286C693 214 630 174 535 174ZM320 414C260 414 239 424 239 454C239 494 285 506 446 506C618 506 686 491 710 427C608 418 471 414 320 414Z"}};import{BoxGeometry as Te,ShapePath as Ee,Vector3 as Ct}from"three";function St(t,a,e,o,n){let r=o*2+1,l=Math.min(t/2,a/2,e/2,n),s=new Te(1,1,1,r,r,r).toNonIndexed();s.deleteAttribute("uv");let c=s.attributes.position.array,u=s.attributes.normal.array,m=.5/r,d=new Ct(t,a,e).divideScalar(2).subScalar(l),p=new Ct,b=new Ct;for(let i=0;i<c.length;i+=3)p.fromArray(c,i),b.set(p.x-Math.sign(p.x)*m,p.y-Math.sign(p.y)*m,p.z-Math.sign(p.z)*m).normalize(),c[i]=d.x*Math.sign(p.x)+b.x*l,c[i+1]=d.y*Math.sign(p.y)+b.y*l,c[i+2]=d.z*Math.sign(p.z)+b.z*l,u[i]=b.x,u[i+1]=b.y,u[i+2]=b.z;return s}function se(t){let a=new Ee,e=t.match(/[MLHVCZ]|-?\d*\.?\d+/g)||[],o="",n=0,r=0,l=0,s=()=>Number(e[l++]);for(;l<e.length;)if(/[MLHVCZ]/.test(e[l])&&(o=e[l++]),o==="M")n=s(),r=s(),a.moveTo(n,r),o="L";else if(o==="L")n=s(),r=s(),a.lineTo(n,r);else if(o==="H")n=s(),a.lineTo(n,r);else if(o==="V")r=s(),a.lineTo(n,r);else if(o==="C"){let[c,u,m,d]=[s(),s(),s(),s()];n=s(),r=s(),a.bezierCurveTo(c,u,m,d,n,r)}else o==="Z"?(a.currentPath&&a.currentPath.closePath(),o=""):l++;return a.toShapes(!0)}var F={ink:new G("#06143f"),deep:new G("#0a2472"),cobalt:new G("#0f3fb5"),tint:new G("#eaf0fc"),amber:new G("#ff9f1c"),gold:new G("#ffad33"),backdrop:new G("#0d359d"),glow:new G("#3d6ae0")},Oe=(t,a,e)=>t.clone().lerp(a,e),Ge=24,De=48,Be=600;var xt=28,he=1.5,Ve=.9;function Ne(){let t=document.createElement("canvas");t.width=t.height=128;let a=t.getContext("2d"),e=a.createRadialGradient(64,64,0,64,64,64);e.addColorStop(0,"rgba(2,8,23,0.85)"),e.addColorStop(.45,"rgba(2,8,23,0.4)"),e.addColorStop(1,"rgba(2,8,23,0)"),a.fillStyle=e,a.fillRect(0,0,128,128);let o=new ue(t);return o.colorSpace=kt,o}function Ue(){let a=document.createElement("canvas");a.width=a.height=256;let e=a.getContext("2d"),o=e.createImageData(256,256);for(let r=0;r<256;r++)for(let l=0;l<256;l++){let s=Math.min(1,Math.hypot(l-128,r-128)/128),c=Math.pow(1-s*s,2.2),u=Math.max(0,Math.min(255,c*255+(Math.random()-.5)*3)),m=(r*256+l)*4;o.data[m]=o.data[m+1]=o.data[m+2]=255,o.data[m+3]=u}e.putImageData(o,0,0);let n=new ue(a);return n.colorSpace=kt,n}function Ye(t,a){let e=new He(se(ie[t].d),{depth:40,bevelEnabled:!0,bevelThickness:10,bevelSize:8,bevelSegments:2,curveSegments:6}),o=a/669;e.scale(o,o,o),e.computeBoundingBox();let n=e.boundingBox;return e.translate(-(n.min.x+n.max.x)/2,-(n.min.y+n.max.y)/2,-n.min.z),e}function We(t,a,{spots:e,step:o}){let n=new le({color:Oe(F.ink,F.deep,.55),roughness:.46,metalness:.05}),r=new it({color:F.amber,toneMapped:!1}),l=new le({color:F.amber,roughness:.32,metalness:.2,emissive:F.amber,emissiveIntensity:.3}),s=new q(new wt(1,1),new it({map:a,transparent:!0,depthWrite:!1,opacity:.9}));s.rotation.x=-Math.PI/2,s.scale.set(o.width*3+.9,o.depth+1.3,1),s.position.y=.001,t.add(s),e.forEach((c,u)=>{let m=new q(St(o.width,c.h,o.depth,3,.05),n);m.position.set(c.x,c.h/2,0),t.add(m);let d=new q(St(o.width-.16,.014,.014,1,.006),r);d.position.set(c.x,c.h-.055,o.depth/2+.002),t.add(d);let p=new q(Ye(String(u+1),Math.min(.2,c.h*.42)),l);p.position.set(c.x,(c.h-.07)/2,o.depth/2-.004),t.add(p)})}function Xe({spots:t,step:a}){let e=[];return t.forEach(o=>{for(let n of[-1,1]){for(let r of[-1,1])e.push(new R(o.x+n*a.width/2,0,r*a.depth/2)),e.push(new R(o.x+n*a.width/2,o.h,r*a.depth/2));e.push(new R(o.x+n*P.radius*.8,o.h+P.height,0))}}),e}function Ze({bounds:t,top:a}){let e=[];for(let o of[-t.x,0,t.x])for(let n of[-t.z,t.z])e.push(new R(o,a,n)),e.push(new R(o,.3,n));return e}function je(){let t=document.createElement("canvas").getContext("webgl2");if(!t)return null;let a=t.getExtension("WEBGL_debug_renderer_info"),e=a?String(t.getParameter(a.UNMASKED_RENDERER_WEBGL)):"",o=t.getExtension("WEBGL_lose_context");return o&&o.loseContext(),{software:/swiftshader|llvmpipe|software|basic render/i.test(e)}}var rt=()=>new Promise(t=>requestAnimationFrame(()=>setTimeout(t,0)));async function de(t,{gsap:a,layout:e,build:o}){let n=t.querySelector(".hx-podium-stage"),r=t.querySelector(".hx-podium-stick"),l=t.querySelector(".hx-podium-head"),s=t.querySelector(".hx-podium-foot"),c=je();if(!c)return null;await rt();let{software:u}=c,{figure:m,motes:d}=o(u),p;try{p=new _e({antialias:!u,alpha:!0})}catch{return null}p.setPixelRatio(u?.75:Math.min(window.devicePixelRatio||1,2)),p.outputColorSpace=kt,p.toneMapping=Ie,p.toneMappingExposure=1.05,p.setClearColor(0,0);let b=p.domElement;b.setAttribute("aria-hidden","true"),await rt();let i=new Fe;i.fog=new Pe(F.backdrop,10,30),i.add(new Re(F.tint,new G("#020817"),1.3));let h=new At(16777215,2.4);h.position.set(3,6,6),i.add(h);let y=new At(new G("#3d6ae0"),3);y.position.set(-5,4,-5),i.add(y);let E=new At(F.amber,.8);E.position.set(1,.6,6),i.add(E);let g=Ne(),v=Ue();We(i,g,e),await rt();let C=new ce;C.setAttribute("position",new j(m.position,3)),C.setAttribute("aNormal",new j(m.normal,3)),C.setAttribute("aSeed",new j(m.seed,4)),C.setAttribute("aMeta",new j(m.meta,4));let S=new Float32Array($*2),w={uTime:{value:0},uScale:{value:1},uDpr:{value:p.getPixelRatio()},uDir:{value:0},uActive:{value:0},uAlpha:{value:1},uSize:{value:.0065},uTrail:{value:S}},D=new pe({uniforms:w,vertexShader:oe(e),fragmentShader:ne,transparent:!0,depthWrite:!1,blending:Le}),B=new me(C,D);B.frustumCulled=!1,B.renderOrder=3,i.add(B);let V=new ce;V.setAttribute("position",new j(d.position,3)),V.setAttribute("aSeed",new j(d.seed,4)),V.setAttribute("aMote",new j(d.mote,4));let Y={uTime:w.uTime,uScale:w.uScale,uDpr:w.uDpr,uActive:w.uActive,uAlpha:{value:.8},uTrail:w.uTrail},W=new pe({uniforms:Y,vertexShader:ae(e),fragmentShader:re,transparent:!0,depthWrite:!1,blending:ft}),N=new me(V,W);N.frustumCulled=!1,N.renderOrder=4,i.add(N);let x=new q(new wt(1,1),new it({map:v,color:F.glow,transparent:!0,depthWrite:!1,blending:ft,opacity:.5,toneMapped:!1,fog:!1}));x.scale.set(2.5,1.55,1),x.renderOrder=1,i.add(x);let H=new q(new wt(1,1),new it({map:v,color:F.amber,transparent:!0,depthWrite:!1,blending:ft,opacity:.16,toneMapped:!1,fog:!1}));H.scale.set(1,1.1,1),H.renderOrder=1,i.add(H);let tt=new q(new wt(1.5,1.5),new it({map:v,color:F.amber,transparent:!0,depthWrite:!1,blending:ft,opacity:0,toneMapped:!1}));tt.rotation.x=-Math.PI/2,tt.renderOrder=2,i.add(tt),await rt();let A=new $e(28,1,.1,80),Tt=new R(0,1,.35),Et=new R,Ht=Xe(e),Pt=Ze(e),vt=new R,st=(f,k,K)=>{let L=1/0,T=-1/0,_=1/0,I=-1/0;for(let gt of f){vt.copy(gt).project(A);let lt=(vt.x+1)/2*k,et=(1-vt.y)/2*K;L=Math.min(L,lt),T=Math.max(T,lt),_=Math.min(_,et),I=Math.max(I,et)}return{minX:L,maxX:T,minY:_,maxY:I}},Rt=f=>{A.position.copy(Tt).addScaledVector(Et,f),A.lookAt(Tt),A.updateMatrixWorld()},Lt={width:0,height:0},It={},$t=()=>{let f=n.clientWidth,k=n.clientHeight;if(!f||!k)return!1;let K=r.getBoundingClientRect(),L=l.getBoundingClientRect().bottom-K.top+Ge,T=f/k<.8,_=T&&f<=Be,I=s.getBoundingClientRect().top-K.top-(_?De:12),gt=Math.max(8,f*.025),lt=f-gt*2,et=Math.max(80,I-L);A.aspect=f/k,Et.set(0,T?.4:.3,1).normalize(),A.clearViewOffset(),A.updateProjectionMatrix();let xe=pt=>{Rt(pt);let U=st(Ht,f,k),ht=st(Pt,f,k),ye=Math.min(U.minY,ht.minY),be=Math.max(U.maxY,ht.maxY);return U.maxX-U.minX<=lt&&ht.maxX-ht.minX<=f-14&&be-ye<=et},Vt=2,ot=80;for(let pt=0;pt<40;pt++){let U=(Vt+ot)/2;xe(U)?ot=U:Vt=U}Rt(ot),i.fog.near=ot-.5,i.fog.far=ot+14;let Q=st(Ht,f,k),mt=st(Pt,f,k),O={minX:Math.min(Q.minX,mt.minX),maxX:Math.max(Q.maxX,mt.maxX),minY:Math.min(Q.minY,mt.minY),maxY:Math.max(Q.maxY,mt.maxY)},we=Math.max(0,et-(O.maxY-O.minY)),X=_?O.maxY-I:O.minY-(L+we*(T?.3:.42)),z={x:Math.max(0,Math.floor(O.minX-xt)),y:Math.max(0,Math.floor(O.minY-X-xt))};z.width=Math.min(f,Math.ceil(O.maxX+xt))-z.x,z.height=Math.min(k,Math.ceil(O.maxY-X+xt))-z.y,p.setSize(z.width,z.height,!1),Object.assign(b.style,{left:`${z.x}px`,top:`${z.y}px`,width:`${z.width}px`,height:`${z.height}px`}),A.setViewOffset(f,k,z.x,z.y+X,z.width,z.height),A.updateProjectionMatrix(),Lt={width:f,height:k},w.uScale.value=p.getPixelRatio()*k/(2*Math.tan(A.fov*Math.PI/360));let Nt=(new R(0,e.spots[0].h+P.height,0).project(A).y-new R(0,e.spots[0].h,0).project(A).y)/2*z.height,ve=m.count*he*he*.45/Math.max(1,Nt*Nt*.28);w.uAlpha.value=Math.min(.9,Math.max(.05,1-Math.pow(1-Ve,1/ve)));let ge=new R(e.spots[0].x,e.spots[0].h+P.height,0).project(A),Me=new R(e.spots[0].x,e.spots[0].h,0).project(A);return It={top:Math.round(L),reachTop:Math.round(O.minY-X),restTop:Math.round(Q.minY-X),floor:Math.round(O.maxY-X),bottom:Math.round(I),figure:Math.round((ge.y-Me.y)/2*z.height)},r.style.setProperty("--floor",`${Math.round(Q.maxY-X)}px`),!0},fe=(f,k,K)=>{f.trail(k,S);let L=0;for(let I=1;I<S.length;I+=2)L=Math.max(L,S[I]);w.uActive.value=L>Z.glow?1:0,w.uDir.value=f.direction(k),w.uTime.value=K;let T=f.channel(k,.5),_=e.floorHeight(T.x);tt.position.set(T.x,_+.004,0),tt.material.opacity=.04*(1-T.w),x.position.set(T.x,_+P.height*.78,-.45),x.material.opacity=.5*(1-.65*T.w),H.position.set(T.x,_+P.height*.8,-.3),H.material.opacity=.16*(1-.8*T.w)},Ft=!1,_t=()=>{Lt.width&&(p.render(i,A),Ft||(Ft=!0,t.classList.add("is-ready"),a?a.fromTo(b,{opacity:0},{opacity:1,duration:.9,ease:"power2.out"}):b.style.opacity="1"))},Ot="",Gt=()=>{let f=`${n.clientWidth}x${n.clientHeight}x${l.offsetHeight}`;f!==Ot&&(Ot=f,$t()&&_t())};n.append(b),$t(),p.extensions.has("KHR_parallel_shader_compile")&&await p.compileAsync(i,A);let ct=2,Dt=[];i.traverse(f=>{f.isLight&&f.layers.enable(ct),(f.isMesh||f.isPoints)&&Dt.push(f)}),A.layers.set(ct);for(let f of Dt)f.layers.enable(ct),p.render(i,A),f.layers.disable(ct),await rt();A.layers.set(0),p.clear();let Bt=new ResizeObserver(Gt);return Bt.observe(n),Bt.observe(l),{canvas:b,draw:fe,render:_t,resize:Gt,frame:()=>It,camera:A,count:m.count,motes:d.count,software:u,uniforms:w}}var qe=600,Ke=4,zt={desktop:{take:3e4,expand:3,sparks:1800,bokeh:36},phone:{take:1e4,expand:3,sparks:640,bokeh:24},software:{take:8e3,expand:3,sparks:500,bokeh:20}},Qe=new URL("../models/podium-figure-points.bin?v=1",import.meta.url);async function Je(){let t=await fetch(Qe);if(!t.ok)throw new Error("figure points missing");return Qt(await t.arrayBuffer())}async function go(t,{gsap:a=window.gsap||null,reduced:e=!1,edge:o=Z.edge}={}){let n=[...t.querySelectorAll(".hx-podium-data li")].map(x=>Xt(x.dataset.place));if(n.length<1)return null;let r=t.querySelector(".hx-podium-stage"),l=!!r&&r.clientWidth<=qe,s=Zt(l?"compact":"wide"),c=jt(s,n,o),u;try{u=await Je()}catch{return null}let m=null;try{m=await de(t,{gsap:a,layout:s,build:x=>{let H=x?zt.software:l?zt.phone:zt.desktop;return{figure:Jt(u,H),motes:te(H.sparks,H.bokeh)}}})}catch{m=null}if(!m)return null;let d=()=>performance.now()/1e3,p=0,b=Number.NaN,i=!0,h=!1,y=0,E=0,g=null,v=0,C=x=>{b=p,m.draw(c,p,x),m.render()},S=()=>{let x=d();if(p!==b)return E=x,y=0,C(x);if(!i||m.software||e)return B();let H=x-E>Ke?4:2;++y%H||C(x)},w=()=>{h&&(S(),v=requestAnimationFrame(w))},D=()=>{h||(h=!0,E=d(),a?a.ticker.add(S):w())};function B(){h=!1,a&&a.ticker.remove(S),cancelAnimationFrame(v)}let V=x=>{p=x,D()},Y=x=>{p=x,C(d())},W=-1,N=(x,H=!1)=>{if(!(x===W&&!H)){if(W=x,g&&g.kill(),g=null,H||!a)return Y(x);g=a.timeline().to(m.canvas,{opacity:0,duration:.16,ease:"power1.in"}).add(()=>Y(x)).to(m.canvas,{opacity:1,duration:.22,ease:"power1.out"})}};return"IntersectionObserver"in window&&new IntersectionObserver(x=>{i=x[x.length-1].isIntersecting,i&&D()}).observe(t),m.resize(),C(d()),D(),{show:N,scrub:V,frame:m.frame,count:m.count,motes:m.motes}}export{go as mountPodium};
