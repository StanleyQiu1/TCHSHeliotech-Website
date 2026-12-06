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

export const particleVertex = layout => `
uniform float uTime;
uniform float uScale;
uniform float uDpr;
uniform float uDir;
uniform float uActive;
uniform float uAlpha;
uniform float uSize;
uniform vec2 uTrail[${TRAIL}];
attribute vec3 aNormal;
attribute vec4 aSeed;
attribute vec4 aMeta;
varying vec3 vColor;
varying float vAlpha;
${NOISE_GLSL}
${floorGlsl(layout)}
vec2 trailAt(float d) {
    float at = clamp(d, 0.0, 1.0) * ${f(TRAIL - 1)};
    int i = int(floor(at));
    int j = min(i + 1, ${TRAIL - 1});
    return mix(uTrail[i], uTrail[j], at - float(i));
}
void main() {
    vec3 rest = position;
    float side = clamp(rest.x / ${f(SIDE_SPAN)}, -1.0, 1.0);
    float along = abs(uDir);
    float k = ${f(DIR_WEIGHT)} * along;
    float delay = mix(aMeta.x, 0.5 - 0.5 * uDir * side, k);
    vec2 tr = trailAt(delay);
    float w = tr.y;
    float height = clamp(rest.y / ${f(FIGURE.height)}, 0.0, 1.0);
    vec3 p = rest;
    p.y *= 1.0 - ${f(SQUASH)} * w;
    p.xz *= 1.0 + ${f(layout.spread)} * w;
    float spread = w * (0.55 + 0.45 * aSeed.y);
    vec3 push = vec3(0.0);
    if (uActive > 0.5) {
        vec3 field = rest * 1.9 + aSeed.xyz * 9.0 + vec3(uTime * 0.34, uTime * 0.21, -uTime * 0.29);
        field.x *= mix(1.0, ${f(STREAM.stretch)}, along);
        vec3 drift = bounded(curl(field) * 1.6);
        push = vec3(drift.x * ${f(layout.noise.x)} * mix(${f(STREAM.quiet)}, ${f(STREAM.along)}, along), (drift.y * 0.6 + 0.4) * ${f(layout.noise.y)} * mix(1.0, ${f(STREAM.rise)}, along), drift.z * ${f(layout.noise.z)} * mix(1.0, ${f(STREAM.across)}, along)) * spread;
    }
    vec3 phase = aSeed.zxy * 6.2831 + vec3(uTime * 0.7, uTime * 0.55, uTime * 0.63);
    vec3 shimmerOffset = sin(phase) * ${f(layout.noise.shimmer)};
    float x = tr.x + p.x;
    float y = floorHeight(x) + p.y + ${f(LIFT)} * w * (0.35 + 0.65 * aSeed.w);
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
`;

export const motesVertex = layout => `
uniform float uTime;
uniform float uScale;
uniform float uDpr;
uniform float uActive;
uniform float uAlpha;
uniform vec2 uTrail[${TRAIL}];
attribute vec4 aSeed;
attribute vec4 aMote;
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
${floorGlsl(layout)}
vec2 trailAt(float d) {
    float at = clamp(d, 0.0, 1.0) * ${f(TRAIL - 1)};
    int i = int(floor(at));
    int j = min(i + 1, ${TRAIL - 1});
    return mix(uTrail[i], uTrail[j], at - float(i));
}
void main() {
    vec2 tr = trailAt(aMote.x);
    float w = tr.y;
    float rise = fract(aSeed.z + uTime * (0.012 + 0.02 * aSeed.y));
    float life = smoothstep(0.0, 0.18, rise) * (1.0 - smoothstep(0.78, 1.0, rise));
    vec3 p = position;
    p.y = rise * ${f(MOTE_REACH.y)};
    p.x += sin(uTime * (0.22 + 0.3 * aSeed.x) + aSeed.w * 6.2831) * 0.05;
    p.z += cos(uTime * (0.18 + 0.25 * aSeed.y) + aSeed.x * 6.2831) * 0.05;
    p.x *= 1.0 + 0.55 * w;
    float x = clamp(tr.x + p.x, ${f(-(layout.bounds.x - 0.04))}, ${f(layout.bounds.x - 0.04)});
    float y = min(floorHeight(x) + 0.08 + p.y, ${f(layout.top - 0.05)});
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
`;

export const PARTICLE_FRAGMENT = `
varying vec3 vColor;
varying float vAlpha;
void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c) * 4.0;
    if (r2 > 1.0) discard;
    gl_FragColor = vec4(vColor, exp(-r2 * 3.2) * vAlpha);
}
`;

export const MOTE_FRAGMENT = `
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
`;
