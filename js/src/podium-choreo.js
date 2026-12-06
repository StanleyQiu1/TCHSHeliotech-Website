export const STEP = { width: 1.5, depth: 1.4, gap: 0.1 };
export const SPOTS = [
    { x: 0, h: 1.0 },
    { x: -(STEP.width + STEP.gap), h: 0.66 },
    { x: STEP.width + STEP.gap, h: 0.4 }
];
export const FIGURE = { radius: 0.32, height: 1.18 };
export const LIFT = 0.34;
export const LANES = { front: [1.32, 2.2], back: [-1.32, -2.2] };
export const TIMING = { duration: 1.25, stagger: 0.08 };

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
    const travelling = movers.filter(i => Math.abs(figures[i].z) > EPS);
    const resting = movers.filter(i => Math.abs(figures[i].z) <= EPS);
    const front = travelling.filter(i => figures[i].z > 0);
    const back = travelling.filter(i => figures[i].z < 0);
    resting.forEach(i => {
        if (back.length <= front.length) back.push(i);
        else front.push(i);
    });
    front.sort((a, b) => figures[a].z - figures[b].z).forEach((i, k) => lanes.set(i, LANES.front[k]));
    back.sort((a, b) => figures[b].z - figures[a].z).forEach((i, k) => lanes.set(i, LANES.back[k]));
    return lanes;
}

export function plan(figures, lineup, options = {}) {
    const duration = options.duration ?? TIMING.duration;
    const stagger = options.stagger ?? TIMING.stagger;
    const movers = [];
    figures.forEach((figure, i) => {
        const target = SPOTS[lineup[i]];
        const settled = Math.abs(figure.x - target.x) < EPS && Math.abs(figure.z) < EPS && Math.abs(figure.y - target.h) < EPS;
        if (!settled) movers.push(i);
    });
    const lanes = assignLanes(figures, movers);
    const order = [...movers].sort((a, b) => Math.abs(figures[b].z) - Math.abs(figures[a].z) || a - b);
    const paths = figures.map((figure, i) => {
        const spot = lineup[i];
        const target = SPOTS[spot];
        const start = { x: figure.x, y: figure.y, z: figure.z };
        if (!lanes.has(i)) return { start: { x: target.x, y: target.h, z: 0 }, spot, moving: false, delay: 0, duration, from: spot };
        const lane = lanes.get(i);
        const crossing = Math.max(heightAcross(figure.x), heightAcross(target.x));
        const travelY = Math.max(crossing, target.h, figure.y - LIFT) + LIFT;
        const alreadyOut = Math.abs(figure.z - lane) < 0.02;
        return {
            start,
            spot,
            moving: true,
            lane,
            travelY,
            target: { x: target.x, y: target.h },
            glideFrom: alreadyOut ? 0 : 0.18,
            delay: order.indexOf(i) * stagger,
            duration,
            from: figure.spot ?? spot
        };
    });
    const total = paths.reduce((max, path) => Math.max(max, path.delay + path.duration), 0);
    return { paths, total, lineup: [...lineup] };
}

export function samplePath(path, time) {
    if (!path.moving) return { x: path.start.x, y: path.start.y, z: path.start.z, lane: 0, spot: path.spot, land: 1 };
    const u = clamp01((time - path.delay) / path.duration);
    const out = easeInOut(window01(u, 0, 0.32));
    const glide = easeInOut(window01(u, path.glideFrom, 0.8));
    const back = easeInOut(window01(u, 0.68, 0.98));
    const rise = easeOut(window01(u, 0, 0.26));
    const settle = easeInOut(window01(u, 0.76, 1));
    const zOut = lerp(path.start.z, path.lane, out);
    const z = lerp(zOut, 0, back);
    const x = lerp(path.start.x, path.target.x, glide);
    const y = lerp(lerp(path.start.y, path.travelY, rise), path.target.y, settle);
    return { x, y, z, lane: u >= 1 ? 0 : path.lane, spot: u >= 1 ? path.spot : path.from, land: settle };
}

export function sample(current, time) {
    return current.paths.map(path => samplePath(path, time));
}

export function retarget(current, time, lineup, options) {
    const figures = sample(current, time).map(figure => {
        const snapped = { ...figure };
        if (Math.abs(snapped.z) < EPS) snapped.z = 0;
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
