export const WINDOW = 0.9;
export const LAG = 0.45;
export const NOISE_RATE = 3;
export const POSES = [
    { yaw: -0.42, align: 0.92 },
    { yaw: 0.36, align: 0.58 },
    { yaw: -0.3, align: 0.92 },
    { yaw: 0.44, align: 0.58 }
];
export const PITCH = 0.12;
export const CAR = { length: 5.02, height: 1.48, width: 1.7 };

export const clamp01 = value => Math.min(1, Math.max(0, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (from, to, x) => {
    const t = clamp01((x - from) / (to - from));
    return t * t * (3 - 2 * t);
};

export const focusFromE = es => {
    let sum = 0;
    let at = 0;
    es.forEach((e, i) => {
        const w = clamp01(e);
        sum += w;
        at += w * i;
    });
    return sum > 0 ? at / sum : 0;
};

export const segmentAt = (focus, count) => {
    const last = Math.max(0, count - 1);
    const f = Math.min(last, Math.max(0, focus));
    const a = Math.min(Math.max(0, last - 1), Math.floor(f));
    const b = Math.min(last, a + 1);
    return { a, b, t: b === a ? 0 : f - a };
};

export const windowed = (t, width = WINDOW) => smoothstep(0.5 - width / 2, 0.5 + width / 2, t);

export const particleT = (t, delay, lag = LAG) => clamp01(t * (1 + lag) - delay * lag);

export const silverOf = place => (Number(place) >= 2 ? 1 : 0);

export const stateAt = (focus, places) => {
    const { a, b, t } = segmentAt(focus, places.length);
    const w = windowed(t);
    const pa = POSES[Math.min(a, POSES.length - 1)];
    const pb = POSES[Math.min(b, POSES.length - 1)];
    return {
        a,
        b,
        w,
        silverA: silverOf(places[a]),
        silverB: silverOf(places[b]),
        yawA: pa.yaw,
        yawB: pb.yaw,
        alignA: pa.align,
        alignB: pb.align
    };
};

export const silverAmount = (state, delay, lag = LAG) => lerp(state.silverA, state.silverB, particleT(state.w, delay, lag));

export const extent = (yaw, pitch = PITCH) => {
    const c = Math.abs(Math.cos(yaw));
    const s = Math.abs(Math.sin(yaw));
    return {
        w: CAR.length * c + CAR.width * s,
        h: CAR.height * Math.cos(pitch) + (CAR.length * s + CAR.width * c) * Math.sin(pitch)
    };
};

export const WORST = POSES.reduce((acc, { yaw }) => {
    const e = extent(yaw);
    return { w: Math.max(acc.w, e.w), h: Math.max(acc.h, e.h) };
}, { w: 0, h: 0 });

export const fitBox = (box, align) => {
    const bw = Math.max(0, box.x1 - box.x0);
    const bh = Math.max(0, box.y1 - box.y0);
    const scale = Math.min(bw / WORST.w, bh / WORST.h);
    const w = WORST.w * scale;
    const h = WORST.h * scale;
    return {
        scale,
        cx: box.x0 + w / 2 + (bw - w) * clamp01(align),
        cy: box.y0 + bh / 2
    };
};

export const bandOf = (row, text, tileLeft, gap = 12, pad = 8) => {
    const above = { x0: row.left + pad, x1: tileLeft - gap, y0: row.top + pad, y1: text.top - gap };
    const below = { x0: row.left + pad, x1: tileLeft - gap, y0: text.bottom + gap, y1: row.bottom - pad };
    const room = box => Math.max(0, box.y1 - box.y0);
    return room(above) + 40 >= room(below) ? above : below;
};

export const blendBoxes = (boxes, weights) => {
    let sum = 0;
    const out = { x0: 0, x1: 0, y0: 0, y1: 0 };
    boxes.forEach((box, i) => {
        const w = weights[i];
        if (!box || w <= 0) return;
        sum += w;
        for (const key of Object.keys(out)) out[key] += box[key] * w;
    });
    if (sum <= 0) return null;
    for (const key of Object.keys(out)) out[key] /= sum;
    return out;
};

export const poolSize = (width, memory) => (width < 600 || (memory && memory <= 4) ? 25000 : 90000);
