export const STEP = { width: 1.26, depth: 1.4, gap: 0.07 };
export const SPOTS = [
    { x: 0, h: 1.0 },
    { x: -(STEP.width + STEP.gap), h: 0.66 },
    { x: STEP.width + STEP.gap, h: 0.4 }
];
export const FIGURE = { radius: 0.32, height: 1.38 };
export const LIFT = 0.26;
export const LANES = { front: [1.32, 2.2], back: [-1.32, -2.2] };
export const TIMING = { duration: 1.25, stagger: 0.08 };
export const HOP = 0.08;
export const KICK = { window: 0.4, reach: 0.3, rise: 0.16 };
const HOME_DURATION = 0.6;
const CEILING = Math.max(...SPOTS.map(spot => spot.h)) + LIFT;
export const REACH = CEILING + HOP + KICK.rise + 0.05;

const EPS = 1e-4;
const SIDE_SLACK = 0.05;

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
    return lineup.map(spot => ({ x: SPOTS[spot].x, y: SPOTS[spot].h, z: 0, lane: 0, spot }));
}

export function surfaceUnder(x, z) {
    let top = 0;
    for (const spot of SPOTS) {
        if (Math.abs(x - spot.x) <= STEP.width / 2 && Math.abs(z) <= STEP.depth / 2) top = Math.max(top, spot.h);
    }
    return top;
}

function heightAcross(x) {
    let top = 0;
    for (const spot of SPOTS) {
        if (Math.abs(x - spot.x) < STEP.width / 2 + FIGURE.radius) top = Math.max(top, spot.h);
    }
    return top;
}

function assignLanes(figures, movers) {
    const lanes = new Map();
    const travelling = movers.filter(i => Math.abs(figures[i].z) > SIDE_SLACK);
    const resting = movers.filter(i => Math.abs(figures[i].z) <= SIDE_SLACK);
    const front = travelling.filter(i => figures[i].z > 0);
    const back = travelling.filter(i => figures[i].z < 0);
    const balance = (full, other) => {
        while (full.length > LANES.front.length) {
            full.sort((a, b) => Math.abs(figures[b].z) - Math.abs(figures[a].z));
            other.push(full.pop());
        }
    };
    balance(front, back);
    balance(back, front);
    resting.forEach(i => {
        if (back.length <= front.length) back.push(i);
        else front.push(i);
    });
    front.sort((a, b) => figures[a].z - figures[b].z).forEach((i, k) => lanes.set(i, LANES.front[k]));
    back.sort((a, b) => figures[b].z - figures[a].z).forEach((i, k) => lanes.set(i, LANES.back[k]));
    return lanes;
}

const speedOf = v => Math.hypot(v.x, v.y, v.z);
const ZERO = { x: 0, y: 0, z: 0 };
const bump = s => Math.sin(Math.PI * s) ** 2;

function kickWindow(dv, reach = KICK.reach) {
    const size = Math.abs(dv);
    return size < 1e-9 ? 0 : Math.min(KICK.window, (27 * Math.max(reach, 1e-4)) / (4 * size));
}

function clearance(figure) {
    let floor = 0;
    for (const spot of SPOTS) {
        const dx = Math.max(0, Math.abs(figure.x - spot.x) - STEP.width / 2);
        const dz = Math.max(0, Math.abs(figure.z) - STEP.depth / 2);
        if (dx * dx + dz * dz < (FIGURE.radius + 0.15) ** 2) floor = Math.max(floor, spot.h);
    }
    return figure.y - floor;
}

function kickAt(path, time) {
    let out = { x: 0, y: 0, z: 0 };
    for (const axis of ["x", "y", "z"]) {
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
        const settled = still && Math.abs(figure.x - target.x) < EPS && Math.abs(figure.z) < EPS && Math.abs(figure.y - target.h) < EPS;
        if (!settled) movers.push(i);
    });
    const homing = new Set(movers.filter(i => {
        const figure = figures[i];
        const target = SPOTS[lineup[i]];
        return Math.abs(figure.x - target.x) < 0.05 && Math.abs(figure.z) < 0.3 && figure.y >= target.h - EPS;
    }));
    const lanes = assignLanes(figures, movers.filter(i => !homing.has(i)));
    const flying = movers.filter(i => speedOf(figures[i].v || ZERO) >= EPS);
    const resting = movers.filter(i => speedOf(figures[i].v || ZERO) < EPS).sort((a, b) => a - b);
    const paths = figures.map((figure, i) => {
        const spot = lineup[i];
        const target = SPOTS[spot];
        const start = { x: figure.x, y: figure.y, z: figure.z };
        if (!movers.includes(i)) return { start: { x: target.x, y: target.h, z: 0 }, spot, moving: false, delay: 0, duration, from: spot };
        const delay = flying.includes(i) ? 0 : (resting.indexOf(i) + (flying.length ? 1 : 0)) * stagger;
        const common = { start, spot, moving: true, target: { x: target.x, y: target.h }, delay, from: figure.spot ?? spot, kick: ZERO, kickT: ZERO };
        let path;
        if (homing.has(i)) {
            path = { ...common, home: true, lane: 0, duration: HOME_DURATION };
        } else {
            const lane = lanes.get(i);
            const crossing = Math.max(heightAcross(figure.x), heightAcross(target.x));
            const travelY = Math.min(CEILING, Math.max(crossing, target.h, figure.y - LIFT) + LIFT);
            const alreadyOut = Math.abs(figure.z - lane) < 0.02;
            path = { ...common, lane, travelY, glideFrom: alreadyOut || flying.includes(i) ? 0 : 0.18, duration, hopOut: alreadyOut ? 0 : HOP };
        }
        const v = figure.v || ZERO;
        const base0 = basePath(path, delay);
        const base1 = basePath(path, delay + 1e-5);
        const kick = {};
        const kickT = {};
        for (const axis of ["x", "y", "z"]) {
            kick[axis] = v[axis] - (base1[axis] - base0[axis]) / 1e-5;
            let reach = KICK.reach;
            if (axis === "y") reach = kick.y < 0 ? Math.min(KICK.reach, 0.8 * clearance(figure)) : Math.min(KICK.rise, Math.max(0.05, REACH - figure.y));
            kickT[axis] = kickWindow(kick[axis], reach);
        }
        return { ...path, kick, kickT };
    });
    const total = paths.reduce((max, path) => Math.max(max, path.delay + path.duration, path.moving ? Math.max(path.kickT.x, path.kickT.y, path.kickT.z) : 0), 0);
    return { paths, total, lineup: [...lineup] };
}

function basePath(path, time) {
    const u = clamp01((time - path.delay) / path.duration);
    if (path.home) {
        const s = easeInOut(u);
        return { x: lerp(path.start.x, path.target.x, s), y: lerp(path.start.y, path.target.y, s), z: lerp(path.start.z, 0, s), u, land: s };
    }
    const outS = window01(u, 0, 0.32);
    const backS = window01(u, 0.68, 0.98);
    const out = easeInOut(outS);
    const glide = easeInOut(window01(u, path.glideFrom, 0.8));
    const back = easeInOut(backS);
    const rise = easeInOut(window01(u, 0, 0.2));
    const settle = easeInOut(window01(u, 0.76, 1));
    const zOut = lerp(path.start.z, path.lane, out);
    const z = lerp(zOut, 0, back);
    const x = lerp(path.start.x, path.target.x, glide);
    const hop = path.hopOut * bump(outS) + HOP * bump(backS);
    const y = lerp(lerp(path.start.y, path.travelY, rise), path.target.y, settle) + hop;
    return { x, y, z, u, land: settle };
}

export function samplePath(path, time) {
    if (!path.moving) return { x: path.start.x, y: path.start.y, z: path.start.z, lane: 0, spot: path.spot, land: 1 };
    const base = basePath(path, time);
    const kick = kickAt(path, time);
    const done = base.u >= 1 && time >= Math.max(path.kickT.x, path.kickT.y, path.kickT.z);
    return {
        x: base.x + kick.x,
        y: base.y + kick.y,
        z: base.z + kick.z,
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
