export const STEP = { width: 1.26, depth: 1.4, gap: 0.07 };
export const SPOTS = [
    { x: 0, h: 1.0 },
    { x: -(STEP.width + STEP.gap), h: 0.66 },
    { x: STEP.width + STEP.gap, h: 0.4 }
];
export const FIGURE = { radius: 0.32, height: 1.38 };
export const TIMING = { lag: 0.55, rise: 0.5, travel: 1.1, lead: 0.12, fall: 0.7, hold: 0.05 };
export const NOISE = { x: 0.26, y: 0.16, z: 0.3, shimmer: 0.012 };
export const SQUASH = 0.3;
export const SPREAD = 0.7;
export const FLOOR_RAMP = 0.45;
export const TRAIL = 32;
export const TOP = Math.max(...SPOTS.map(spot => spot.h)) + FIGURE.height + NOISE.y + NOISE.shimmer;
export const BOUNDS = { x: Math.max(...SPOTS.map(spot => Math.abs(spot.x))) + FIGURE.radius * (1 + SPREAD) + NOISE.x + NOISE.shimmer, z: NOISE.z + NOISE.shimmer };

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

export function surfaceUnder(x, z) {
    let top = 0;
    for (const spot of SPOTS) {
        if (Math.abs(x - spot.x) <= STEP.width / 2 && Math.abs(z) <= STEP.depth / 2) top = Math.max(top, spot.h);
    }
    return top;
}

export function floorHeight(x) {
    let top = 0;
    for (const spot of SPOTS) {
        const d = Math.max(0, Math.abs(x - spot.x) - STEP.width / 2);
        top = Math.max(top, spot.h * (1 - smoothstep(0, FLOOR_RAMP, d)));
    }
    return top;
}

export const floorMask = z => 1 - smoothstep(STEP.depth / 2, STEP.depth / 2 + 0.15, Math.abs(z));

export function clampAboveSteps(y, x, z) {
    return Math.max(y, floorHeight(x) * floorMask(z));
}

export function particleBase(rest, channel) {
    const x = channel.x + rest.x * (1 + SPREAD * channel.w);
    return { x, y: floorHeight(x) + rest.y * (1 - SQUASH * channel.w), z: rest.z * (1 + SPREAD * channel.w) };
}

const TWEEN_EASE = { inOut: easeInOut, out: easeOut };

export function createMotion(spot) {
    const state = { x: SPOTS[spot].x, w: 0 };
    let tweens = [];
    let samples = [{ t: -Infinity, x: state.x, w: 0 }];
    let target = spot;

    let changedAt = -Infinity;

    const trim = now => {
        const keep = now - TIMING.lag - 0.25;
        let drop = 0;
        while (drop < samples.length - 2 && samples[drop + 1].t < keep) drop++;
        if (drop) samples = samples.slice(drop);
    };

    const record = now => {
        const last = samples[samples.length - 1];
        const same = last.x === state.x && last.w === state.w;
        if (!same) changedAt = now;
        if (same && samples.length > 1 && samples[samples.length - 2].x === state.x && samples[samples.length - 2].w === state.w) last.t = now;
        else samples.push({ t: now, x: state.x, w: state.w });
        trim(now);
    };

    const tick = now => {
        for (const tween of tweens) {
            if (now < tween.start) continue;
            if (tween.from === undefined) tween.from = state[tween.prop];
            const u = tween.dur > 0 ? clamp01((now - tween.start) / tween.dur) : 1;
            state[tween.prop] = lerp(tween.from, tween.to, TWEEN_EASE[tween.ease](u));
            if (u >= 1) tween.done = true;
        }
        tweens = tweens.filter(tween => !tween.done);
        record(now);
    };

    const go = (next, now) => {
        target = next;
        tweens = [];
        const dx = SPOTS[next].x - state.x;
        const moving = Math.abs(dx) > 1e-4;
        const rise = Math.max(0.08, TIMING.rise * (1 - state.w));
        tweens.push({ prop: "w", to: 1, start: now, dur: rise, ease: "out" });
        const upEnd = now + rise;
        let landing;
        if (moving) {
            const dur = TIMING.travel * (0.7 + 0.3 * Math.min(1, Math.abs(dx) / (2 * (STEP.width + STEP.gap))));
            const start = now + TIMING.lead;
            const end = start + dur;
            tweens.push({ prop: "x", to: SPOTS[next].x, start, dur, ease: "inOut" });
            const fall = Math.max(upEnd + TIMING.hold, end - TIMING.fall + 0.1);
            tweens.push({ prop: "w", to: 0, start: fall, dur: TIMING.fall, ease: "inOut" });
            landing = end - now;
        } else {
            const fall = upEnd + TIMING.hold;
            tweens.push({ prop: "w", to: 0, start: fall, dur: TIMING.fall, ease: "inOut" });
            landing = fall + TIMING.fall * 0.45 - now;
        }
        return Math.max(0, landing + TIMING.lag * 0.45);
    };

    const settle = (next, now = 0) => {
        target = next;
        tweens = [];
        state.x = SPOTS[next].x;
        state.w = 0;
        samples = [{ t: now, x: state.x, w: 0 }];
        changedAt = -Infinity;
    };

    const lagged = (now, delay) => {
        const t = now - delay * TIMING.lag;
        let n = samples.length - 1;
        while (n > 0 && samples[n].t > t) n--;
        const a = samples[n];
        const b = samples[n + 1];
        if (!b || !Number.isFinite(a.t) || t <= a.t) return { x: a.x, w: a.w };
        const f = clamp01((t - a.t) / (b.t - a.t));
        return { x: lerp(a.x, b.x, f), w: lerp(a.w, b.w, f) };
    };

    const trail = (now, out) => {
        for (let k = 0; k < TRAIL; k++) {
            const sample = lagged(now, k / (TRAIL - 1));
            out[k * 2] = sample.x;
            out[k * 2 + 1] = sample.w;
        }
        return out;
    };

    const busy = now => tweens.length > 0 || now - changedAt < TIMING.lag + 0.05;

    return { state, tick, go, settle, lagged, trail, busy, target: () => target };
}
