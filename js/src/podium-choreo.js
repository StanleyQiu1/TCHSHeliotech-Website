export const STEP = { width: 1.26, depth: 1.4, gap: 0.07 };
export const SPOTS = [
    { x: 0, h: 1.0 },
    { x: -(STEP.width + STEP.gap), h: 0.66 },
    { x: STEP.width + STEP.gap, h: 0.4 }
];
export const FIGURE = { radius: 0.32, height: 1.38 };
export const RAMP = 0.45;
export const LANES = { front: [1.64], back: [-1.64, -2.6] };
export const TIMING = { duration: 1.6, stagger: 0.08 };
export const LEDGE = { from: STEP.depth / 2 + FIGURE.radius - 0.12, to: STEP.depth / 2 + FIGURE.radius + RAMP + 0.08, taper: 0.4, slow: 3 };
export const HOP = 0.12;
export const KICK = { window: 0.7, reach: 0.5 };
const HOME_DURATION = 0.6;
export const SHARED_STRETCH = 1.5;
const HOME_REACH = 0.6;

const EPS = 1e-4;

const clamp01 = value => Math.min(1, Math.max(0, value));
const lerp = (a, b, t) => a + (b - a) * t;
const window01 = (u, from, to) => clamp01((u - from) / (to - from));
export const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = t => 1 - Math.pow(1 - t, 3);

export function lineups(places) {
    const result = [];
    places.forEach((place, index) => {
        const ours = Math.min(2, Math.max(0, place - 1));
        const [a, b] = [0, 1, 2].filter(spot => spot !== ours);
        const options = [[ours, a, b], [ours, b, a]];
        const previous = result[index - 1];
        if (!previous) return result.push(options[0]);
        if (previous[0] === ours) return result.push(options.find(option => option[1] !== previous[1]));
        result.push(countMovers(previous, options[0]) <= countMovers(previous, options[1]) ? options[0] : options[1]);
    });
    return result;
}

function countMovers(a, b) {
    return a.reduce((count, spot, i) => count + (spot === b[i] ? 0 : 1), 0);
}

export function restingState(lineup) {
    return lineup.map(spot => ({ x: SPOTS[spot].x, y: groundAt(SPOTS[spot].x, 0), z: 0, lane: 0, spot }));
}

export function surfaceUnder(x, z) {
    let top = 0;
    for (const spot of SPOTS) {
        if (Math.abs(x - spot.x) <= STEP.width / 2 && Math.abs(z) <= STEP.depth / 2) top = Math.max(top, spot.h);
    }
    return top;
}

const smooth = f => f * f * (3 - 2 * f);
const BLEND = 12;

export function groundAt(x, z) {
    let top = 0;
    for (const spot of SPOTS) {
        const dx = Math.max(0, Math.abs(x - spot.x) - STEP.width / 2);
        const dz = Math.max(0, Math.abs(z) - STEP.depth / 2);
        const d = Math.hypot(dx, dz);
        let height = 0;
        if (d <= FIGURE.radius) height = spot.h;
        else if (d < FIGURE.radius + RAMP) {
            const f = (d - FIGURE.radius) / RAMP;
            height = spot.h * (1 - smooth(clamp01((f - 0.2) / 0.8))) + HOP * Math.sin(Math.PI * f) ** 2;
        }
        top += height ** BLEND;
    }
    return top ** (1 / BLEND);
}

export const REACH = (() => {
    let top = 0;
    for (let x = -2.6; x <= 2.6; x += 0.01) {
        for (let z = 0; z <= 1.6; z += 0.01) top = Math.max(top, groundAt(x, z));
    }
    return Math.ceil(top * 100 + 1) / 100;
})();

export const OURS = 0;

function assignLanes(figures, movers) {
    const lanes = new Map();
    if (movers.includes(OURS)) lanes.set(OURS, LANES.front[0]);
    movers
        .filter(i => i !== OURS)
        .sort((a, b) => figures[b].z - figures[a].z || SPOTS[figures[b].spot ?? 0].h - SPOTS[figures[a].spot ?? 0].h || a - b)
        .forEach((i, k) => lanes.set(i, LANES.back[k]));
    return lanes;
}

const speedOf = v => Math.hypot(v.x, v.z);
const ZERO = { x: 0, y: 0, z: 0 };

export const BOUNDS = { x: Math.max(...SPOTS.map(spot => Math.abs(spot.x))) + 0.2, front: LANES.front[LANES.front.length - 1] + 0.2 };

function kickWindow(dv, reach = KICK.reach) {
    const size = Math.abs(dv);
    return size < 1e-9 ? 0 : Math.min(KICK.window, (27 * reach) / (4 * size));
}

function outwardReach(kick, position, limit) {
    if (Math.sign(kick) !== Math.sign(position) || Math.abs(position) < 1e-6) return KICK.reach;
    return Math.min(KICK.reach, Math.max(0.04, limit - Math.abs(position)));
}

function kickAt(path, time) {
    const out = { x: 0, z: 0 };
    for (const axis of ["x", "z"]) {
        const span = path.kickT[axis];
        if (!span || time >= span) continue;
        const s = 1 - time / span;
        out[axis] = path.kick[axis] * time * s * s;
    }
    return out;
}

export function plan(figures, lineup, options = {}) {
    const duration = options.duration ?? TIMING.duration;
    const stagger = options.stagger ?? TIMING.stagger;
    const movers = [];
    figures.forEach((figure, i) => {
        const target = SPOTS[lineup[i]];
        const still = speedOf(figure.v || ZERO) < EPS;
        const settled = still && Math.abs(figure.x - target.x) < EPS && Math.abs(figure.z) < EPS;
        if (!settled) movers.push(i);
    });
    const homing = new Set(movers.filter(i => Math.abs(figures[i].x - SPOTS[lineup[i]].x) < 0.05 && Math.abs(figures[i].z) < HOME_REACH));
    const lanes = assignLanes(figures, movers.filter(i => !homing.has(i)));
    const flying = movers.filter(i => speedOf(figures[i].v || ZERO) >= EPS);
    const resting = movers.filter(i => speedOf(figures[i].v || ZERO) < EPS).sort((a, b) => a - b);
    const paths = figures.map((figure, i) => {
        const spot = lineup[i];
        const target = SPOTS[spot];
        const start = { x: figure.x, z: figure.z };
        if (!movers.includes(i)) return { start: { x: target.x, z: 0 }, spot, moving: false, delay: 0, duration, from: spot };
        const delay = flying.includes(i) ? 0 : (resting.indexOf(i) + (flying.length ? 1 : 0)) * stagger;
        const common = { start, spot, moving: true, target: { x: target.x }, delay, from: figure.spot ?? spot, kick: ZERO, kickT: ZERO };
        let path;
        if (homing.has(i)) {
            path = { ...common, home: true, lane: 0, duration: HOME_DURATION };
        } else {
            const lane = lanes.get(i);
            const alreadyOut = Math.abs(figure.z - lane) < 0.02;
            const shared = [...lanes.values()].filter(other => Math.sign(other) === Math.sign(lane)).length > 1;
            const far = Math.abs(lane) > Math.abs(LANES.back[0]) + 0.01;
            const phases = shared ? (far ? { out: 0.34, glide: [0.34, 0.68], back: 0.66 } : { out: 0.26, glide: [0.3, 0.72], back: 0.74 }) : { out: 0.44, glide: [alreadyOut || flying.includes(i) ? 0 : 0.24, 0.78], back: 0.56 };
            path = { ...common, lane, phases, duration: shared ? duration * SHARED_STRETCH : duration };
        }
        const v = figure.v || ZERO;
        const base0 = basePath(path, delay);
        const base1 = basePath(path, delay + 1e-5);
        const kick = {};
        const kickT = {};
        kick.x = v.x - (base1.x - base0.x) / 1e-5;
        kick.z = v.z * effortSlope(figure.z) - (base1.c - base0.c) / 1e-5;
        kickT.x = kickWindow(kick.x, outwardReach(kick.x, figure.x, BOUNDS.x - 0.06));
        kickT.z = kickWindow(kick.z, figure.z > 0 ? outwardReach(kick.z, figure.z, BOUNDS.front) : KICK.reach);
        if (i === OURS) kickT.z = keepInFront({ ...path, kick, kickT });
        return { ...path, kick, kickT };
    });
    const total = paths.reduce((max, path) => Math.max(max, path.delay + path.duration, path.moving ? Math.max(path.kickT.x, path.kickT.z) : 0), 0);
    return { paths, total, lineup: [...lineup] };
}

const FRONT_SAMPLES = 240;
const FRONT_MARGIN = 0.004;

function lowestC(path) {
    const end = path.kickT.z;
    let lowest = Infinity;
    for (let n = 0; n <= FRONT_SAMPLES; n++) {
        const t = (end * n) / FRONT_SAMPLES;
        lowest = Math.min(lowest, basePath(path, t).c + kickAt(path, t).z);
    }
    return lowest;
}

function keepInFront(path) {
    const floor = Math.min(FRONT_MARGIN, effort(path.start.z) / 2);
    if (path.kick.z >= 0 || lowestC(path) >= floor) return path.kickT.z;
    let lo = 0;
    let hi = path.kickT.z;
    for (let n = 0; n < 30; n++) {
        const mid = (lo + hi) / 2;
        if (lowestC({ ...path, kickT: { ...path.kickT, z: mid } }) >= floor) lo = mid;
        else hi = mid;
    }
    return lo;
}

const rampIntegral = f => f * f * f - (f * f * f * f) / 2;

function effort(z) {
    const a = Math.abs(z);
    const { from, to, taper, slow } = LEDGE;
    const up = Math.min(Math.max(a - (from - taper), 0), taper);
    const flat = Math.min(Math.max(a - from, 0), to - from);
    const down = Math.min(Math.max(a - to, 0), taper);
    const extra = taper * rampIntegral(up / taper) + flat + down - taper * rampIntegral(down / taper);
    return Math.sign(z) * (a + slow * extra);
}

function unEffort(c) {
    const target = Math.abs(c);
    let lo = 0;
    let hi = target;
    for (let n = 0; n < 40; n++) {
        const mid = (lo + hi) / 2;
        if (effort(mid) < target) lo = mid;
        else hi = mid;
    }
    return Math.sign(c) * (lo + hi) / 2;
}

const walkC = (from, to, s) => lerp(effort(from), effort(to), s * s * (3 - 2 * s));

function effortSlope(z) {
    const a = Math.abs(z);
    const { from, to, taper, slow } = LEDGE;
    let weight = 0;
    if (a >= from && a <= to) weight = 1;
    else if (a > from - taper && a < from) weight = smooth((a - (from - taper)) / taper);
    else if (a > to && a < to + taper) weight = 1 - smooth((a - to) / taper);
    return 1 + slow * weight;
}

function basePath(path, time) {
    const u = clamp01((time - path.delay) / path.duration);
    if (path.home) {
        const s = easeInOut(u);
        return { x: lerp(path.start.x, path.target.x, s), c: walkC(path.start.z, 0, s), u, land: s };
    }
    const out = window01(u, 0, path.phases.out);
    const glide = easeInOut(window01(u, path.phases.glide[0], path.phases.glide[1]));
    const back = window01(u, path.phases.back, 1);
    const c = back > 0 ? walkC(path.lane, 0, back) : walkC(path.start.z, path.lane, out);
    const x = lerp(path.start.x, path.target.x, glide);
    return { x, c, u, land: easeInOut(window01(u, 0.72, 1)) };
}

export function samplePath(path, time) {
    if (!path.moving) return { x: path.start.x, y: groundAt(path.start.x, path.start.z), z: path.start.z, lane: 0, spot: path.spot, land: 1 };
    const base = basePath(path, time);
    const kick = kickAt(path, time);
    const done = base.u >= 1 && time >= Math.max(path.kickT.x, path.kickT.z);
    const x = base.x + kick.x;
    const z = unEffort(base.c + kick.z);
    return {
        x,
        y: groundAt(x, z),
        z,
        lane: done ? 0 : path.lane,
        spot: done ? path.spot : path.from,
        land: base.land
    };
}

export function sample(current, time) {
    return current.paths.map(path => samplePath(path, time));
}

export function velocities(current, time) {
    const h = 1e-5;
    const a = time >= h ? time - h : time;
    const p = sample(current, a);
    const q = sample(current, a + h);
    return p.map((pi, i) => ({ x: (q[i].x - pi.x) / h, y: (q[i].y - pi.y) / h, z: (q[i].z - pi.z) / h }));
}

export function retarget(current, time, lineup, options) {
    const v = velocities(current, time);
    const figures = sample(current, time).map((figure, i) => {
        const snapped = { ...figure, v: v[i] };
        if (Math.abs(snapped.z) < EPS && speedOf(v[i]) < EPS) snapped.z = 0;
        return snapped;
    });
    return plan(figures, lineup, options);
}

export function overlapsStep(figure) {
    const bottom = figure.y;
    return SPOTS.some(spot => {
        const dx = Math.max(0, Math.abs(figure.x - spot.x) - STEP.width / 2);
        const dz = Math.max(0, Math.abs(figure.z) - STEP.depth / 2);
        const touchesFootprint = dx * dx + dz * dz < FIGURE.radius * FIGURE.radius - EPS;
        return touchesFootprint && bottom < spot.h - 1e-3;
    });
}

export const LANDED = 0.5;

export function landsAt(current, index = OURS) {
    const path = current.paths[index];
    if (!path || !path.moving) return 0;
    const end = Math.max(current.total, path.delay + path.duration);
    for (let t = 0; t <= end + 1e-9; t += 1 / 240) {
        if (samplePath(path, t).land >= LANDED) return t;
    }
    return end;
}
