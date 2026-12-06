export const FIGURE = { radius: 0.32, height: 1.38 };
export const TIMING = { lag: 0.9, rise: 0.5, travel: 1.0, lead: 0.1, fall: 0.7, hold: 0.05, steer: 0.5 };
export const SQUASH = 0.3;
export const LIFT = 0.18;
export const FLOOR_RAMP = 0.45;
export const TRAIL = 32;
export const DIR_WEIGHT = 0.7;
export const HEAD_DELAY = 0.66;
export const HEAD_MEAN = 0.5;
export const SIDE_SPAN = 0.3;
export const STREAM = { along: 1, across: 0.45, rise: 0.6, quiet: 0.75, stretch: 0.5 };

const LAYOUTS = {
    wide: {
        step: { width: 1.26, depth: 1.4, gap: 0.07 },
        heights: [1.0, 0.66, 0.4],
        spread: 0.35,
        noise: { x: 0.34, y: 0.16, z: 0.3, shimmer: 0.012 }
    },
    compact: {
        step: { width: 0.8, depth: 1.1, gap: 0.03 },
        heights: [1.0, 0.66, 0.4],
        spread: 0.16,
        noise: { x: 0.16, y: 0.14, z: 0.2, shimmer: 0.012 }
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

export function createLayout(name = "wide") {
    const config = LAYOUTS[name] || LAYOUTS.wide;
    const { step, spread, noise } = config;
    const pitch = step.width + step.gap;
    const spots = [
        { x: 0, h: config.heights[0] },
        { x: -pitch, h: config.heights[1] },
        { x: pitch, h: config.heights[2] }
    ];
    const top = Math.max(...spots.map(spot => spot.h)) + FIGURE.height + noise.y + noise.shimmer;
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

const TWEEN_EASE = { inOut: easeInOut, out: easeOut };

export function createMotion(layout, spot) {
    const { spots, step } = layout;
    const state = { x: spots[spot].x, w: 0 };
    let dir = 0;
    let dirTarget = 0;
    let lastTick = -Infinity;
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
        if (Number.isFinite(lastTick) && dir !== dirTarget) {
            const reach = (now - lastTick) / TIMING.steer;
            dir = dir < dirTarget ? Math.min(dirTarget, dir + reach) : Math.max(dirTarget, dir - reach);
        }
        lastTick = now;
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

    const calm = now => state.w === 0 && now - changedAt > TIMING.lag + 0.05 && tweens.length === 0;

    const go = (next, now) => {
        const wasCalm = calm(now);
        target = next;
        tweens = [];
        const dx = spots[next].x - state.x;
        const moving = Math.abs(dx) > 1e-4;
        dirTarget = moving ? Math.sign(dx) : 0;
        if (wasCalm) dir = dirTarget;
        const rise = Math.max(0.08, TIMING.rise * (1 - state.w));
        tweens.push({ prop: "w", to: 1, start: now, dur: rise, ease: "out" });
        const upEnd = now + rise;
        let settled;
        let fall;
        if (moving) {
            const dur = TIMING.travel * (0.7 + 0.3 * Math.min(1, Math.abs(dx) / (2 * (step.width + step.gap))));
            const start = now + TIMING.lead;
            const end = start + dur;
            tweens.push({ prop: "x", to: spots[next].x, start, dur, ease: "inOut" });
            fall = Math.max(upEnd + TIMING.hold, end - TIMING.fall + 0.1);
            settled = start + dur * 0.85;
        } else {
            fall = upEnd + TIMING.hold;
            settled = fall;
        }
        tweens.push({ prop: "w", to: 0, start: fall, dur: TIMING.fall, ease: "inOut" });
        const formed = Math.max(settled, fall + TIMING.fall * 0.67);
        return Math.max(0, formed + TIMING.lag * HEAD_MEAN - now);
    };

    const settle = (next, now = 0) => {
        target = next;
        tweens = [];
        state.x = spots[next].x;
        state.w = 0;
        dir = 0;
        dirTarget = 0;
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

    return { state, tick, go, settle, lagged, trail, busy, direction: () => dir, target: () => target };
}
