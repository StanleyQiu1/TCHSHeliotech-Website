export const FIGURE = { radius: 0.27, height: 1.38, slack: 0.01 };
export const SCRUB = { edge: 0.2, lag: 0.9, rise: 0.34, fall: 0.34, leave: 0.12, arrive: 0.88, glow: 0.002 };
export const FOLLOW = 0.2;
export const SQUASH = 0.3;
export const LIFT = 0.18;
export const FLOOR_RAMP = 0.45;
export const TRAIL = 32;
export const DIR_WEIGHT = 0.2;
export const HEIGHT_ORDER = 0.8;
export const FIELD_RATE = 1.5;
export const SHIMMER_TIME = 0.008;
export const REFORMED = 0.65;
export const SIDE_SPAN = 0.3;
export const STREAM = { along: 1, across: 0.45, rise: 0.6, quiet: 0.75, stretch: 0.5 };

const LAYOUTS = {
    wide: {
        step: { width: 1.26, depth: 1.0, gap: 0.07 },
        heights: [0.62, 0.42, 0.26],
        spread: 0.12,
        noise: { x: 0.12, y: 0.16, z: 0.16, shimmer: SHIMMER_TIME }
    },
    compact: {
        step: { width: 0.66, depth: 0.8, gap: 0.03 },
        heights: [0.46, 0.31, 0.19],
        spread: 0.1,
        noise: { x: 0.1, y: 0.08, z: 0.12, shimmer: SHIMMER_TIME }
    }
};

const clamp01 = value => Math.min(1, Math.max(0, value));
const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (from, to, x) => {
    const t = clamp01((x - from) / (to - from));
    return t * t * (3 - 2 * t);
};
export const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = t => 1 - Math.pow(1 - t, 3);

export function spotForPlace(place) {
    return Math.min(2, Math.max(0, (Number(place) || 1) - 1));
}

export const sideOf = x => Math.min(1, Math.max(-1, x / SIDE_SPAN));

export function delayFor(base, side, dir) {
    const lead = 0.5 - 0.5 * dir * side;
    const k = DIR_WEIGHT * Math.abs(dir);
    return base * (1 - k) + lead * k;
}

export const orderFor = (height, random) => clamp01(HEIGHT_ORDER * (1 - height) + (1 - HEIGHT_ORDER) * random);

export const reformedAt = t => clamp01((t * (1 + SCRUB.lag) - 1 + SCRUB.fall / 2) / SCRUB.lag);

export const SWITCH = (REFORMED * SCRUB.lag + 1 - SCRUB.fall / 2) / (1 + SCRUB.lag);

export function labelStep(position, count, current, hold = 0.04) {
    if (count < 2) return 0;
    const { k, t } = transitionAt(position, count);
    const next = k + 1;
    return t > (current === next ? SWITCH - hold : SWITCH) ? next : k;
}

export function createLayout(name = "wide") {
    const config = LAYOUTS[name] || LAYOUTS.wide;
    const { step, spread, noise } = config;
    const pitch = step.width + step.gap;
    const spots = [
        { x: 0, h: config.heights[0] },
        { x: -pitch, h: config.heights[1] },
        { x: pitch, h: config.heights[2] }
    ];
    const top = Math.max(...spots.map(spot => spot.h)) + FIGURE.height + FIGURE.slack + noise.y + noise.shimmer;
    const bounds = {
        x: Math.max(...spots.map(spot => Math.abs(spot.x))) + FIGURE.radius * (1 + spread) + noise.x + noise.shimmer,
        z: noise.z + noise.shimmer
    };

    const surfaceUnder = (x, z) => {
        let height = 0;
        for (const spot of spots) {
            if (Math.abs(x - spot.x) <= step.width / 2 && Math.abs(z) <= step.depth / 2) height = Math.max(height, spot.h);
        }
        return height;
    };
    const floorHeight = x => {
        let height = 0;
        for (const spot of spots) {
            const d = Math.max(0, Math.abs(x - spot.x) - step.width / 2);
            height = Math.max(height, spot.h * (1 - smoothstep(0, FLOOR_RAMP, d)));
        }
        return height;
    };
    const floorMask = z => 1 - smoothstep(step.depth / 2, step.depth / 2 + 0.15, Math.abs(z));
    const clampAboveSteps = (y, x, z) => Math.max(y, floorHeight(x) * floorMask(z));
    const particleBase = (rest, channel) => {
        const x = channel.x + rest.x * (1 + spread * channel.w);
        return { x, y: floorHeight(x) + rest.y * (1 - SQUASH * channel.w) + LIFT * channel.w, z: rest.z * (1 + spread * channel.w) };
    };
    return { name, step, spots, spread, noise, top, bounds, surfaceUnder, floorHeight, floorMask, clampAboveSteps, particleBase };
}


export const transitionAt = (s, count, edge = SCRUB.edge) => {
    const last = Math.max(0, count - 1);
    if (last === 0) return { k: 0, t: 0 };
    const c = clamp01(s / last) * last;
    const k = Math.min(last - 1, Math.floor(c));
    return { k, t: clamp01((c - k - edge) / (1 - 2 * edge)) };
};

export function createPath(layout, places, edge = SCRUB.edge) {
    const { spots } = layout;
    const xs = places.map(place => spots[place].x);
    const count = places.length;
    const { lag, rise, fall, leave, arrive } = SCRUB;

    const at = s => {
        const { k, t } = transitionAt(s, count, edge);
        const from = xs[k];
        const to = xs[Math.min(count - 1, k + 1)];
        return { k, t, from, to };
    };

    const channel = (move, t, delay, out = {}) => {
        const v = clamp01(t * (1 + lag) - delay * lag);
        out.w = smoothstep(0, rise, v) * (1 - smoothstep(1 - fall, 1, v));
        out.x = lerp(move.from, move.to, easeInOut(clamp01((v - leave) / (arrive - leave))));
        return out;
    };

    const trail = (s, out) => {
        const move = at(s);
        const sample = {};
        for (let k = 0; k < TRAIL; k++) {
            channel(move, move.t, k / (TRAIL - 1), sample);
            out[k * 2] = sample.x;
            out[k * 2 + 1] = sample.w;
        }
        return out;
    };

    const lagged = (s, delay) => channel(at(s), at(s).t, delay);
    const direction = s => {
        const move = at(s);
        return Math.sign(move.to - move.from);
    };
    const active = s => {
        const { t } = at(s);
        return t > 0 && t < 1;
    };
    const restX = s => {
        const move = at(s);
        return move.t < 0.5 ? move.from : move.to;
    };

    const uniformsAt = (s, out = {}) => {
        const move = at(s);
        out.trail = trail(s, out.trail || new Float32Array(TRAIL * 2));
        let widest = 0;
        for (let k = 1; k < out.trail.length; k += 2) widest = Math.max(widest, out.trail[k]);
        out.active = widest > SCRUB.glow ? 1 : 0;
        out.dir = direction(s);
        out.field = s * FIELD_RATE;
        out.t = move.t;
        return out;
    };

    return { at, channel: (s, delay) => lagged(s, delay), trail, direction, active, restX, count, uniformsAt };
}
