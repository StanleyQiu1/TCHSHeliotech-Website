import { DIR_WEIGHT, FLOOR_RAMP, LIFT, SIDE_SPAN, SQUASH, STREAM, TRAIL } from "./podium-choreo.js";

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
uniform vec2 uTrail[${TRAIL}];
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
    float grounded = smoothstep(0.0, 0.25, rest.y);
    float heat = aMeta.z * mix(0.1, 1.0, grounded);
    float visor = aMeta.w;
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
`;

export const PARTICLE_FRAGMENT = `
varying vec3 vColor;
varying float vAlpha;
void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c) * 4.0;
    if (r2 > 1.0) discard;
    float a = (exp(-r2 * 11.0) * 0.85 + exp(-r2 * 3.0) * 0.14) * vAlpha;
    gl_FragColor = vec4(vColor, a);
}
`;
