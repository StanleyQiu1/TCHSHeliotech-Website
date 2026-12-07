import { DIR_WEIGHT, FIGURE, FLOOR_RAMP, LIFT, SIDE_SPAN, SQUASH, STREAM, TRAIL } from "./podium-choreo.js";
import { MOTE_REACH } from "./podium-points.js";

const f = value => value.toFixed(5);

const floorGlsl = ({ spots, step }) => `
float floorHeight(float x) {
    float top = 0.0;
${spots.map(spot => `    top = max(top, ${f(spot.h)} * (1.0 - smoothstep(0.0, ${f(FLOOR_RAMP)}, max(0.0, abs(x - ${f(spot.x)}) - ${f(step.width / 2)}))));`).join("\n")}
    return top;
}
float floorMask(float z) {
    return 1.0 - smoothstep(${f(step.depth / 2)}, ${f(step.depth / 2 + 0.15)}, abs(z));
}
`;

const NOISE_GLSL = `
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
`;

const hex = value => {
    const n = parseInt(value.slice(1), 16);
    return `vec3(${f(((n >> 16) & 255) / 255)}, ${f(((n >> 8) & 255) / 255)}, ${f((n & 255) / 255)})`;
};

export const BODY = {
    crown: "#FFF1D6",
    chest: "#FFC566",
    waist: "#FFB547",
    thigh: "#FF9F1C",
    ankle: "#B8620E",
    rim: "#FFF6E6",
    under: "#06143F",
    ember: "#3B2410"
};

const TRAIL_GLSL = `
vec2 trailAt(float d) {
    float at = clamp(d, 0.0, 1.0) * ${f(TRAIL - 1)};
    int i = int(floor(at));
    int j = min(i + 1, ${TRAIL - 1});
    return mix(uTrail[i], uTrail[j], at - float(i));
}
`;

export const particleVertex = (layout, { under = false } = {}) => `
uniform float uTime;
uniform float uField;
uniform float uPx;
uniform float uRefZ;
uniform float uDir;
uniform float uActive;
uniform float uAlpha;
uniform vec2 uTrail[${TRAIL}];
attribute vec3 aNormal;
attribute vec4 aSeed;
attribute vec4 aMeta;
varying vec3 vColor;
varying float vAlpha;
varying float vStretch;
${NOISE_GLSL}
${floorGlsl(layout)}
${TRAIL_GLSL}
void main() {
    vec3 rest = position;
    float side = clamp(rest.x / ${f(SIDE_SPAN)}, -1.0, 1.0);
    float along = abs(uDir);
    float delay = mix(aMeta.x, 0.5 - 0.5 * uDir * side, ${f(DIR_WEIGHT)} * along);
    vec2 tr = trailAt(delay);
    float w = tr.y;
    float height = clamp(rest.y / ${f(FIGURE.height)}, 0.0, 1.0);
    vec3 p = rest;
    p.y *= 1.0 - ${f(SQUASH)} * w;
    p.xz *= 1.0 + ${f(layout.spread)} * w;
    float spread = w * (0.55 + 0.45 * aSeed.y);
    vec3 push = vec3(0.0);
    if (uActive > 0.5) {
        vec3 field = rest * 1.9 + aSeed.xyz * 9.0 + vec3(uField, uField * 0.62, -uField * 0.85);
        field.x *= mix(1.0, ${f(STREAM.stretch)}, along);
        vec3 drift = bounded(curl(field) * 1.6);
        push = vec3(drift.x * ${f(layout.noise.x)} * mix(${f(STREAM.quiet)}, ${f(STREAM.along)}, along), (drift.y * 0.6 + 0.4) * ${f(layout.noise.y)} * mix(1.0, ${f(STREAM.rise)}, along), drift.z * ${f(layout.noise.z)} * mix(1.0, ${f(STREAM.across)}, along)) * spread;
    }
    vec3 shimmer = sin(aSeed.zxy * 6.2831 + vec3(uTime * 0.7, uTime * 0.55, uTime * 0.63)) * ${f(layout.noise.shimmer)};
    float x = tr.x + p.x;
    float y = floorHeight(x) + p.y + ${f(LIFT)} * w * (0.35 + 0.65 * aSeed.w);
    vec3 world = vec3(x, y, p.z) + push + shimmer;
    world.y = max(world.y, floorHeight(world.x) * floorMask(world.z));
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mv;
    float depthScale = uRefZ / -mv.z;
    float flight = w * along;
    vStretch = 1.0 + 1.6 * flight;
${under ? `
    float glowUp = smoothstep(0.42, 0.78, clamp(rest.y / ${f(FIGURE.height)}, 0.0, 1.0));
    vColor = mix(${hex(BODY.under)}, ${hex(BODY.ember)}, glowUp);
    vAlpha = uAlpha * (1.0 - w);
    vStretch = 1.0;
    gl_PointSize = max(aMeta.y * uPx * depthScale, 1.0);
}
` : `
    vec3 nv = normalize(normalMatrix * aNormal);
    float rim = pow(1.0 - abs(nv.z), 3.0);
    float upper = smoothstep(0.5, 0.74, height);
    float legs = smoothstep(0.06, 0.5, height);
    float lambert = clamp(dot(nv, normalize(vec3(-0.45, 0.6, 0.65))), 0.0, 1.0);
    float lit = 0.5 + 0.85 * lambert;
    vec3 low = mix(${hex(BODY.ankle)}, ${hex(BODY.thigh)}, legs) * mix(0.42, 0.62, legs);
    vec3 mid = ${hex(BODY.waist)} * 0.78;
    vec3 top = mix(${hex(BODY.chest)}, ${hex(BODY.crown)}, smoothstep(0.62, 0.95, height) * 0.7 + 0.3 * nv.y) * 0.96;
    vec3 col = mix(mix(low, mid, smoothstep(0.38, 0.56, height)), top, upper) * lit;
    col = mix(col, ${hex(BODY.rim)} * mix(0.75, 1.15, upper), rim * mix(0.5, 1.0, upper) * (1.0 - aMeta.z * 0.4));
    col *= mix(1.0, 0.4, aMeta.z);
    float tw = step(0.93, aMeta.w) * pow(0.5 + 0.5 * sin(uTime * (1.3 + 2.4 * aSeed.x) + aSeed.y * 6.2831), 6.0);
    float spark = w * step(0.82, aMeta.w);
    col = mix(col, ${hex(BODY.rim)}, clamp(tw * 0.7 + spark * 0.5, 0.0, 0.8));
    vColor = col * (1.0 + 0.4 * flight + 0.6 * tw) * (1.0 - 0.25 * w * (1.0 - along));
    vAlpha = uAlpha * (1.0 + 0.6 * tw + 0.4 * spark) * (1.0 + rim * mix(1.2, 2.0, upper) * (1.0 - aMeta.z));
    gl_PointSize = max(aMeta.y * uPx * depthScale * (1.0 + 0.6 * tw) * vStretch, 1.0);
}
`}`;

export const motesVertex = layout => `
uniform float uTime;
uniform float uPx;
uniform float uRefZ;
uniform float uAlpha;
uniform vec2 uTrail[${TRAIL}];
attribute vec4 aSeed;
attribute vec4 aMote;
varying vec3 vColor;
varying float vAlpha;
varying float vStretch;
${floorGlsl(layout)}
${TRAIL_GLSL}
void main() {
    vec2 tr = trailAt(aMote.x);
    float w = tr.y;
    float bokeh = aMote.z;
    float rise = fract(aSeed.z + uTime * (0.012 + 0.02 * aSeed.y));
    float life = smoothstep(0.0, 0.18, rise) * (1.0 - smoothstep(0.78, 1.0, rise));
    vec3 p = position;
    p.y = rise * ${f(MOTE_REACH.y)};
    p.x += sin(uTime * (0.22 + 0.3 * aSeed.x) + aSeed.w * 6.2831) * 0.05;
    p.z += cos(uTime * (0.18 + 0.25 * aSeed.y) + aSeed.x * 6.2831) * 0.05;
    p.x *= 1.0 + 0.45 * w;
    float x = clamp(tr.x + p.x, ${f(-(layout.bounds.x - 0.04))}, ${f(layout.bounds.x - 0.04)});
    float y = min(floorHeight(x) + 0.08 + p.y, ${f(layout.top - 0.05)});
    vec4 mv = modelViewMatrix * vec4(x, y, p.z, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.5 + 0.5 * sin(uTime * (0.8 + 2.0 * aSeed.x) + aSeed.w * 6.2831);
    float gold = step(0.3, aSeed.y);
    vec3 sparkColor = mix(${hex(BODY.chest)}, ${hex(BODY.rim)}, 0.4 + 0.6 * aSeed.x);
    vec3 bokehColor = mix(vec3(0.431, 0.576, 1.0), ${hex(BODY.waist)}, gold);
    vColor = mix(sparkColor, bokehColor, bokeh);
    vStretch = 1.0;
    float bokehAlpha = mix(0.08, 0.1 + 0.08 * aMote.w, gold);
    vAlpha = uAlpha * life * mix(aMote.w * (0.15 + 0.85 * tw * tw), bokehAlpha, bokeh) * (1.0 + 0.8 * w);
    float css = mix(1.0 + 0.5 * aMote.y, 6.0 + 10.0 * aMote.y, bokeh);
    gl_PointSize = css * uPx * uRefZ / -mv.z;
}
`;

export const PARTICLE_FRAGMENT = `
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
`;

export const MOTE_FRAGMENT = PARTICLE_FRAGMENT;
